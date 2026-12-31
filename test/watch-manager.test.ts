import { APRICOT_READ, APRICOT_SERVICE, APRICOT_WRITE, headerFrame, liveDataMessage } from '../src/watch/apricot';
import { connect, connectionLog, disconnect, onPulse, watchStore } from '../src/watch/manager';
import { bytesField, numberField } from '../src/watch/protobuf';

type Listener = (id: string, characteristic: string, value: number[]) => void;
const mockWatch = { listener: null as Listener | null, dropped: null as ((id: string) => void) | null, answers: true, written: [] as number[][], connects: [] as boolean[], services: 'apricot' };

jest.mock('../src/watch/ble', () => ({
  hasBluetoothPermissions: async () => true,
  requestBluetoothPermissions: async () => true,
  startBluetooth: async () => undefined,
  connectDevice: async (_id: string, wait: boolean) => void mockWatch.connects.push(wait),
  disconnectDevice: async () => undefined,
  discover: async () =>
    mockWatch.services === 'apricot'
      ? [{ service: '16186f00-0000-1000-8000-00807f9b34fb', characteristic: '16186f01-0000-1000-8000-00807f9b34fb', properties: ['Notify'] }]
      : [{ service: '1800', characteristic: '2a00', properties: ['Read'] }],
  requestMtu: async () => 247,
  startNotifications: async () => undefined,
  onValue: (l: Listener) => void (mockWatch.listener = l),
  onDisconnected: (l: (id: string) => void) => void (mockWatch.dropped = l),
  writeFrame: async (_id: string, _service: string, characteristic: string, bytes: number[]) => {
    if (!mockWatch.answers || !characteristic.startsWith('16186f02')) return;
    const say = (value: number[]) => void Promise.resolve().then(() => mockWatch.listener?.('w1', characteristic, value));
    if (bytes[0] === 0 && bytes[1] === 0) say([0, 0, 1, 1, 0, 0]);
    else {
      mockWatch.written.push(bytes.slice(2));
      say([0, 0, 1, 0, 0, 0]);
    }
  },
}));

const device = { id: 'w1', name: 'JR-FV1' };
const asksForPulse = () => mockWatch.written.filter((m) => m.join() === liveDataMessage(true).join()).length;
const sendPulse = (bpm: number) => {
  const message = [...numberField(1, 165), ...bytesField(12, bytesField(4, numberField(4, bpm)))];
  mockWatch.listener?.('w1', APRICOT_READ, headerFrame(1));
  mockWatch.listener?.('w1', APRICOT_READ, [1, 0, ...message]);
};

describe('connection to the watch, without a workout running', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    Object.assign(mockWatch, { answers: true, written: [], connects: [], services: 'apricot' });
  });
  afterEach(async () => {
    await disconnect();
    jest.useRealTimers();
  });

  it('shows the pulse the watch sends', async () => {
    const pulses: number[] = [];
    const off = onPulse((bpm) => pulses.push(bpm));
    await connect(device);
    await jest.advanceTimersByTimeAsync(100);
    expect(watchStore.get().phase).toBe('waiting');
    expect(asksForPulse()).toBe(1);
    sendPulse(88);
    expect(watchStore.get()).toMatchObject({ phase: 'live', bpm: 88 });
    expect(pulses).toEqual([88]);
    off();
  });

  it('carries on by itself when the watch did not answer at first', async () => {
    mockWatch.answers = false;
    await connect(device);
    await jest.advanceTimersByTimeAsync(3_000);
    expect(mockWatch.written).toEqual([]);
    mockWatch.answers = true;
    await jest.advanceTimersByTimeAsync(20_000);
    expect(asksForPulse()).toBeGreaterThanOrEqual(1);
  });

  it('asks again when no pulse comes, and stops showing an old one', async () => {
    await connect(device);
    await jest.advanceTimersByTimeAsync(100);
    sendPulse(90);
    await jest.advanceTimersByTimeAsync(70_000);
    expect(watchStore.get()).toMatchObject({ phase: 'waiting', bpm: null });
    expect(asksForPulse()).toBeGreaterThanOrEqual(3);
  });

  it('is quiet after disconnecting', async () => {
    await connect(device);
    await jest.advanceTimersByTimeAsync(100);
    await disconnect();
    const before = mockWatch.written.length;
    await jest.advanceTimersByTimeAsync(120_000);
    expect(mockWatch.written).toHaveLength(before);
    expect(watchStore.get().phase).toBe('off');
  });

  it('waits for the watch to come back when the connection drops', async () => {
    await connect(device);
    mockWatch.dropped?.('w1');
    await jest.advanceTimersByTimeAsync(100);
    expect(mockWatch.connects).toEqual([false, true]);
    expect(watchStore.get().phase).toBe('waiting');
  });

  it('says so when the watch cannot be read, and keeps a report', async () => {
    mockWatch.services = 'other';
    await connect(device);
    expect(watchStore.get().phase).toBe('unsupported');
    expect(connectionLog()).toContain('gatt 1800 2a00');
    expect([APRICOT_SERVICE, APRICOT_WRITE].every((u) => u.startsWith('16186f0'))).toBe(true);
  });
});
