import {
  APRICOT_READ,
  APRICOT_WRITE,
  ApricotClient,
  headerFrame,
  liveDataMessage,
  mtuMessage,
  parseLiveData,
  parseLiveHeartRate,
} from '../src/watch/apricot';
import { bytesField, decodeProto, getNumber, numberField, varint } from '../src/watch/protobuf';
import { parseHeartRateMeasurement, shortUuid } from '../src/watch/standard';

const hex = (bytes: number[]) => bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ');
const READY = [0, 0, 1, 1, 0, 0];
const COMPLETE = [0, 0, 1, 0, 0, 0];

/** `{1:165, 12:{4:{1:steps, 4:pulse, 7:{1:battery}}}}`, the push the watch sends while live data is on. */
function livePush(pulse: number, battery = 77): number[] {
  const data = [...numberField(1, 4321), ...numberField(2, 120), ...numberField(4, pulse), ...bytesField(7, [...numberField(1, battery), ...numberField(2, 0)]), ...bytesField(16, new Array(200).fill(1))];
  return [...numberField(1, 165), ...bytesField(12, bytesField(4, data))];
}

/** Behaves like the watch: answers the handshake, collects commands, pushes messages. */
class FakeWatch {
  received: number[][] = [];
  frames: { characteristic: string; bytes: number[] }[] = [];
  silent = false;
  private expected = 0;
  private chunks: number[][] = [];
  client!: ApricotClient;

  write = async (characteristic: string, bytes: number[]) => {
    this.frames.push({ characteristic, bytes });
    if (this.silent || characteristic !== APRICOT_WRITE) return;
    if (bytes[0] === 0 && bytes[1] === 0) {
      this.expected = bytes[4] + bytes[5] * 256;
      this.chunks = [];
      this.client.handle(APRICOT_WRITE, READY);
      return;
    }
    this.chunks.push(bytes.slice(2));
    if (this.chunks.length === this.expected) {
      this.received.push(this.chunks.flat());
      this.client.handle(APRICOT_WRITE, COMPLETE);
    }
  };

  push(message: number[], size = 180) {
    const parts: number[][] = [];
    for (let i = 0; i < message.length; i += size) parts.push(message.slice(i, i + size));
    this.client.handle(APRICOT_READ, headerFrame(parts.length));
    parts.forEach((p, i) => this.client.handle(APRICOT_READ, [i + 1, 0, ...p]));
  }
}

const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

describe('protobuf', () => {
  it('writes and reads varints', () => {
    expect(varint(0)).toEqual([0]);
    expect(hex(varint(164))).toBe('a4 01');
    expect(getNumber(decodeProto(Uint8Array.from(numberField(1, 1_767_000_000))), 1)).toBe(1_767_000_000);
  });

  it('refuses broken data instead of guessing', () => {
    expect(() => decodeProto(Uint8Array.from([0x0a, 9, 1]))).toThrow();
    expect(() => decodeProto(Uint8Array.from([0xff, 0xff]))).toThrow();
  });
});

describe('messages of the JR Smart watch family', () => {
  it('match the documented bytes', () => {
    expect(hex(mtuMessage(247))).toBe('08 00 9a 06 09 08 f7 01 10 0c 18 0c 20 00');
    expect(hex(liveDataMessage(true))).toBe('08 a4 01 62 02 18 00');
    expect(hex(headerFrame(1))).toBe('00 00 00 00 01 00');
  });

  it('reads the pulse and the battery from a live push', () => {
    expect(parseLiveData(Uint8Array.from(livePush(128)))).toEqual({ bpm: 128, battery: 77 });
    expect(parseLiveData(Uint8Array.from(livePush(0)))?.bpm).toBeNull();
    expect(parseLiveData(Uint8Array.from(numberField(1, 32)))).toBeNull();
    expect(parseLiveData(Uint8Array.from([255, 1]))).toBeNull();
  });

  it('takes the undocumented pulse push only when it is unambiguous', () => {
    const push = (...inner: number[]) => Uint8Array.from([...numberField(1, 733), ...bytesField(12, bytesField(40, inner))]);
    expect(parseLiveHeartRate(push(...numberField(1, 1_767_000_000), ...numberField(2, 141)))).toBe(141);
    expect(parseLiveHeartRate(push(...numberField(1, 1_767_000_000), ...numberField(2, 141), ...numberField(3, 98)))).toBeNull();
    expect(parseLiveHeartRate(push(...numberField(2, 141)))).toBeNull();
  });
});

describe('connection with the watch', () => {
  function setup(now?: () => number) {
    const watch = new FakeWatch();
    const pulses: number[] = [];
    const commands: number[] = [];
    const batteries: number[] = [];
    const client = new ApricotClient({ write: watch.write, onHeartRate: (b) => pulses.push(b), onBattery: (b) => batteries.push(b), onMessage: (c) => commands.push(c) }, now);
    watch.client = client;
    return { watch, client, pulses, commands, batteries };
  }

  it('sends its commands one after the other through the handshake', async () => {
    const { watch, client } = setup();
    client.start(247);
    await settle();
    expect(watch.received.map(hex)).toEqual([hex(mtuMessage(247)), '08 20', hex(liveDataMessage(true))]);
  });

  it('answers messages of the watch, also long ones, and reports the pulse', async () => {
    const { watch, pulses, batteries, commands } = setup();
    watch.push(numberField(1, 27));
    watch.push(livePush(133), 60);
    await settle();
    expect(commands).toEqual([27, 165]);
    expect(pulses).toEqual([133]);
    expect(batteries).toEqual([77]);
    const acks = watch.frames.filter((f) => f.characteristic === APRICOT_READ).map((f) => hex(f.bytes));
    expect(acks).toEqual([hex(READY), hex(COMPLETE), hex(READY), hex(COMPLETE)]);
  });

  it('puts chunks that arrive out of order back together', () => {
    const { client, pulses } = setup();
    const m = livePush(119);
    client.handle(APRICOT_READ, headerFrame(2));
    client.handle(APRICOT_READ, [2, 0, ...m.slice(100)]);
    client.handle(APRICOT_READ, [1, 0, ...m.slice(0, 100)]);
    expect(pulses).toEqual([119]);
  });

  it('does not hang when the watch ignores a command', async () => {
    let now = 0;
    const { watch, client } = setup(() => now);
    watch.silent = true;
    client.start(247);
    await settle();
    expect(watch.frames).toHaveLength(1);
    watch.silent = false;
    now = 7_000;
    client.tick();
    await settle();
    expect(watch.received.map(hex)).toEqual(['08 20', hex(liveDataMessage(true))]);
  });

  it('switches the live data off when it leaves', async () => {
    const { watch, client } = setup();
    await client.stop();
    await settle();
    expect(watch.received.map(hex)).toEqual([hex(liveDataMessage(false))]);
  });
});

describe('standard heart rate sensors', () => {
  it('reads short and long values', () => {
    expect(parseHeartRateMeasurement([0x06, 72])).toBe(72);
    expect(parseHeartRateMeasurement([0x07, 0x2c, 0x01])).toBe(300);
    expect(parseHeartRateMeasurement([0x01, 72])).toBeNull();
    expect(shortUuid('0000180D-0000-1000-8000-00805F9B34FB')).toBe('180d');
    expect(shortUuid('180D')).toBe('180d');
  });
});
