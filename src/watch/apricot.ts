import { bytesField, decodeProto, getMessage, getNumber, numberField } from './protobuf';

/**
 * Client for the Bluetooth protocol used by watches of the JR Smart / ZH family (Joyroom FV1 and relatives).
 * Format reference: https://github.com/monperrus/zeblaze_ble (protocol.md).
 *
 * Every message is a protobuf `{1: command, ...}` sent in numbered chunks with a small handshake:
 *   sender    00 00 00 00 NN NN      header with the number of chunks
 *   receiver  00 00 01 01 00 00      ready
 *   sender    II 00 <payload>        one frame per chunk, index from 1
 *   receiver  00 00 01 00 00 00      complete
 * Commands go out on 6f02; answers and messages the watch starts arrive on 6f01 with the roles reversed.
 *
 * This client only reads: it never binds, unbinds or changes a setting, so the watch stays paired with its own app.
 */
export const APRICOT_SERVICE = '16186f00-0000-1000-8000-00807f9b34fb';
export const APRICOT_READ = '16186f01-0000-1000-8000-00807f9b34fb';
export const APRICOT_WRITE = '16186f02-0000-1000-8000-00807f9b34fb';

const CMD_MTU = 0;
const CMD_DEVICE_INFO = 32;
const CMD_LIVE_DATA_SWITCH = 164;
const CMD_LIVE_DATA = 165;
/** Pulse push of newer firmware. Its layout is not documented, see parseLiveHeartRate. */
const CMD_LIVE_HEART_RATE = 733;

const MAX_CHUNK = 180;
const READY = [0, 0, 1, 1, 0, 0];
const COMPLETE = [0, 0, 1, 0, 0, 0];
/** If an answer of the watch gets lost, give up on that message after this long and send the next one. */
const SEND_TIMEOUT_MS = 6_000;

export interface ApricotEvents {
  /** Writes one frame without response. */
  write: (characteristic: string, bytes: number[]) => Promise<void>;
  onHeartRate: (bpm: number) => void;
  onBattery?: (percent: number) => void;
  /** Every message that arrived, for the connection log. */
  onMessage?: (command: number, bytes: number[]) => void;
}

function same(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function mtuMessage(mtu: number): number[] {
  return [...numberField(1, CMD_MTU), ...bytesField(99, [...numberField(1, mtu), ...numberField(2, 12), ...numberField(3, 12), ...numberField(4, 0)])];
}

export function liveDataMessage(on: boolean): number[] {
  return [...numberField(1, CMD_LIVE_DATA_SWITCH), ...bytesField(12, numberField(3, on ? 0 : 1))];
}

export function headerFrame(chunks: number): number[] {
  return [0, 0, 0, 0, chunks & 0xff, chunks >> 8];
}

/** Pulse from a "current data" push, or null when it holds none (0 = not measured yet). */
export function parseLiveData(message: Uint8Array): { bpm: number | null; battery: number | null } | null {
  let fields;
  try {
    fields = decodeProto(message);
  } catch {
    return null;
  }
  if (getNumber(fields, 1) !== CMD_LIVE_DATA) return null;
  const data = getMessage(getMessage(fields, 12), 4);
  return { bpm: getNumber(data, 4) || null, battery: getNumber(getMessage(data, 7), 1) };
}

/**
 * The undocumented pulse push is known to carry only a timestamp and the pulse, so the one number
 * between 35 and 230 next to a timestamp is taken. Anything ambiguous is ignored.
 */
export function parseLiveHeartRate(message: Uint8Array): number | null {
  const search = (data: Uint8Array, depth: number): number | null => {
    let fields;
    try {
      fields = decodeProto(data);
    } catch {
      return null;
    }
    const values = [...fields.values()].flat();
    const numbers = values.filter((v): v is number => typeof v === 'number');
    if (depth > 0 && numbers.some((n) => n > 1_500_000_000)) {
      const pulses = numbers.filter((n) => n >= 35 && n <= 230);
      return pulses.length === 1 ? pulses[0] : null;
    }
    if (depth >= 4) return null;
    for (const v of values) {
      const inner = v instanceof Uint8Array ? search(v, depth + 1) : null;
      if (inner !== null) return inner;
    }
    return null;
  };
  return search(message, 0);
}

export class ApricotClient {
  private queue: number[][] = [];
  private sending: { chunks: number[][]; startedAt: number; ready: boolean } | null = null;
  private receiving: { count: number; chunks: Map<number, number[]> } | null = null;
  /** Writes go out one after the other. */
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private events: ApricotEvents,
    private now: () => number = Date.now,
  ) {}

  /** Call once after connecting and switching notifications on. */
  start(mtu: number): void {
    this.send(mtuMessage(mtu));
    this.send([...numberField(1, CMD_DEVICE_INFO)]);
    this.send(liveDataMessage(true));
  }

  /** Asks for live data again; harmless when it is already on. */
  refresh(): void {
    this.send(liveDataMessage(true));
  }

  stop(): Promise<void> {
    this.queue = [];
    this.sending = null;
    this.send(liveDataMessage(false));
    return this.chain;
  }

  /** Feed every notification of the two characteristics in here. */
  handle(characteristic: string, bytes: number[]): void {
    const uuid = characteristic.toLowerCase();
    if (uuid === APRICOT_WRITE) this.handleAck(bytes);
    else if (uuid === APRICOT_READ) this.handleIncoming(bytes);
    this.tick();
  }

  /** Gives up on a message the watch never answered and sends the next one. */
  tick(): void {
    if (this.sending && this.now() - this.sending.startedAt > SEND_TIMEOUT_MS) {
      this.sending = null;
      this.pump();
    }
  }

  private send(message: number[]): void {
    this.queue.push(message);
    this.pump();
  }

  private pump(): void {
    if (this.sending && this.now() - this.sending.startedAt <= SEND_TIMEOUT_MS) return;
    const message = this.queue.shift();
    if (!message) {
      this.sending = null;
      return;
    }
    const chunks: number[][] = [];
    for (let i = 0; i < message.length; i += MAX_CHUNK) chunks.push(message.slice(i, i + MAX_CHUNK));
    this.sending = { chunks, startedAt: this.now(), ready: false };
    this.write(APRICOT_WRITE, headerFrame(chunks.length));
  }

  private handleAck(bytes: number[]): void {
    if (!this.sending) return;
    if (same(bytes, READY) && !this.sending.ready) {
      this.sending.ready = true;
      this.sending.chunks.forEach((chunk, i) => this.write(APRICOT_WRITE, [(i + 1) & 0xff, (i + 1) >> 8, ...chunk]));
    } else if (same(bytes, COMPLETE)) {
      this.sending = null;
      this.pump();
    }
  }

  private handleIncoming(bytes: number[]): void {
    if (bytes.length < 2) return;
    const index = bytes[0] + bytes[1] * 256;
    if (index === 0) {
      // A header starts a message (type 0). Acks for our own frames never arrive on this channel.
      if (bytes.length >= 6 && bytes[2] === 0 && bytes[3] === 0) {
        this.receiving = { count: bytes[4] + bytes[5] * 256, chunks: new Map() };
        this.write(APRICOT_READ, READY);
      }
      return;
    }
    const current = this.receiving;
    if (!current) return;
    current.chunks.set(index, bytes.slice(2));
    if (current.chunks.size < current.count) return;
    this.receiving = null;
    this.write(APRICOT_READ, COMPLETE);
    const message = [...current.chunks.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, chunk]) => chunk);
    this.dispatch(message);
  }

  private dispatch(message: number[]): void {
    const data = Uint8Array.from(message);
    let command = -1;
    try {
      command = getNumber(decodeProto(data), 1) ?? -1;
    } catch {
      // Not a message we understand; it is still in the log.
    }
    this.events.onMessage?.(command, message);
    if (command === CMD_LIVE_HEART_RATE) {
      const bpm = parseLiveHeartRate(data);
      if (bpm !== null) this.events.onHeartRate(bpm);
      return;
    }
    const live = parseLiveData(data);
    if (!live) return;
    if (live.battery !== null && live.battery <= 100) this.events.onBattery?.(live.battery);
    if (live.bpm !== null) this.events.onHeartRate(live.bpm);
  }

  private write(characteristic: string, bytes: number[]): void {
    this.chain = this.chain.then(() => this.events.write(characteristic, bytes)).catch(() => undefined);
  }
}
