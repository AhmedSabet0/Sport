import { isPlausibleBpm } from '../domain/heart';
import { errorMessage } from '../lib/errors';
import { createStore } from '../lib/store';
import { ApricotClient, APRICOT_READ, APRICOT_SERVICE, APRICOT_WRITE } from './apricot';
import * as ble from './ble';
import { HEART_RATE_CHARACTERISTIC, HEART_RATE_SERVICE, parseHeartRateMeasurement, shortUuid } from './standard';

export type WatchPhase =
  /** Nothing connected and nothing going on. */
  | 'off'
  | 'connecting'
  /** Connected, no pulse yet. */
  | 'waiting'
  | 'live'
  /** Connection dropped; the phone reconnects when the watch is back. */
  | 'lost'
  /** Connected, but the watch speaks a language this app does not know. */
  | 'unsupported'
  | 'error';

export interface SavedWatch {
  id: string;
  name: string;
}

export interface WatchState {
  phase: WatchPhase;
  device: SavedWatch | null;
  bpm: number | null;
  bpmAt: number | null;
  battery: number | null;
  message: string | null;
  scanning: boolean;
  found: ble.FoundDevice[];
}

export const watchStore = createStore<WatchState>({
  phase: 'off',
  device: null,
  bpm: null,
  bpmAt: null,
  battery: null,
  message: null,
  scanning: false,
  found: [],
});

const LOG_LIMIT = 400;
const log: string[] = [];

function note(text: string): void {
  const t = new Date();
  log.push(`${t.toISOString().slice(11, 23)} ${text}`);
  if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT);
}

/** Text the user can send when a watch does not work: services, characteristics and raw messages. No personal data. */
export function connectionLog(): string {
  return log.join('\n');
}

function hex(bytes: number[], limit = 48): string {
  const text = bytes.slice(0, limit).map((b) => b.toString(16).padStart(2, '0')).join('');
  return bytes.length > limit ? `${text}… (${bytes.length} bytes)` : text;
}

/** 2 = surely a pulse sensor we can read, 1 = looks like a watch, 0 = anything else. */
export function deviceScore(d: Pick<ble.FoundDevice, 'name' | 'services'>): number {
  const services = d.services.map(shortUuid);
  if (services.includes(HEART_RATE_SERVICE) || services.includes(APRICOT_SERVICE)) return 2;
  if (/\b(jr|vf|fv)-?\d|joyroom|jr-|fv1|vf1|venture/i.test(d.name)) return 2;
  if (/watch|band|fit|hrm|polar|garmin|amazfit|coospo|magene|beyond|zeblaze/i.test(d.name)) return 1;
  return 0;
}

type PulseListener = (bpm: number, at: number) => void;
const pulseListeners = new Set<PulseListener>();

export function onPulse(listener: PulseListener): () => void {
  pulseListeners.add(listener);
  return () => pulseListeners.delete(listener);
}

function receive(bpm: number): void {
  if (!isPlausibleBpm(bpm)) return;
  const at = Date.now();
  watchStore.set({ phase: 'live', bpm: Math.round(bpm), bpmAt: at, message: null });
  pulseListeners.forEach((l) => l(Math.round(bpm), at));
}

let stopScan: (() => void) | null = null;
let scanTimer: ReturnType<typeof setTimeout> | null = null;
let wanted: SavedWatch | null = null;
let client: ApricotClient | null = null;
let attempt = 0;
let listening = false;
let askedAt = 0;
let caretaker: ReturnType<typeof setInterval> | null = null;

const CHECK_MS = 5_000;
const STALE_MS = 60_000;
/** Without a pulse, ask the watch again after this long. */
const ASK_AGAIN_MS = 20_000;

/** Looks after the connection for as long as it is wanted, also outside a workout. */
function takeCare(on: boolean): void {
  if (caretaker) clearInterval(caretaker);
  caretaker = on ? setInterval(() => keepAlive(), CHECK_MS) : null;
}

function listen(): void {
  if (listening) return;
  listening = true;
  ble.onValue((id, characteristic, value) => {
    if (id !== wanted?.id) return;
    if (shortUuid(characteristic) === HEART_RATE_CHARACTERISTIC) {
      const bpm = parseHeartRateMeasurement(value);
      if (bpm !== null) receive(bpm);
    } else {
      note(`< ${characteristic.slice(4, 8)} ${hex(value)}`);
      client?.handle(characteristic, value);
    }
  });
  ble.onDisconnected((id) => {
    if (id !== wanted?.id) return;
    note('disconnected');
    client = null;
    watchStore.set({ phase: 'lost', bpm: null });
    void open(true);
  });
}

export async function scan(seconds = 12): Promise<void> {
  endScan();
  watchStore.set({ found: [], message: null, scanning: true });
  const add = (d: ble.FoundDevice) => {
    const { found } = watchStore.get();
    const old = found.find((f) => f.id === d.id);
    const merged = old
      ? { ...old, name: old.name || d.name, rssi: d.rssi ?? old.rssi, known: old.known || d.known, services: d.services.length ? d.services : old.services }
      : d;
    watchStore.set({ found: [...found.filter((f) => f.id !== d.id), merged] });
  };
  try {
    if (!(await ble.requestBluetoothPermissions())) {
      throw new Error('Allow “Nearby devices” for Sport AI in the phone settings, then try again.');
    }
    await ble.startBluetooth(true);
    (await ble.knownDevices()).forEach(add);
    stopScan = await ble.scanDevices(seconds, add);
    scanTimer = setTimeout(endScan, seconds * 1000 + 500);
  } catch (e) {
    watchStore.set({ scanning: false, message: errorMessage(e) });
  }
}

export function endScan(): void {
  if (scanTimer) clearTimeout(scanTimer);
  scanTimer = null;
  stopScan?.();
  stopScan = null;
  watchStore.set({ scanning: false });
}

export function connect(device: SavedWatch): Promise<void> {
  endScan();
  if (wanted && wanted.id !== device.id) void ble.disconnectDevice(wanted.id).catch(() => undefined);
  wanted = device;
  watchStore.set({ device, phase: 'connecting', bpm: null, bpmAt: null, battery: null, message: null });
  takeCare(true);
  return open(false);
}

async function open(whenAvailable: boolean): Promise<void> {
  const device = wanted;
  if (!device) return;
  const mine = ++attempt;
  const current = () => mine === attempt && wanted?.id === device.id;
  try {
    if (!(await ble.hasBluetoothPermissions()) && !(await ble.requestBluetoothPermissions())) {
      throw new Error('Allow “Nearby devices” for Sport AI in the phone settings, then try again.');
    }
    await ble.startBluetooth(!whenAvailable);
    listen();
    note(`connect ${device.name} (wait: ${whenAvailable})`);
    await ble.connectDevice(device.id, whenAvailable);
    if (!current()) return;
    watchStore.set({ phase: 'connecting' });
    const gatt = await ble.discover(device.id);
    gatt.forEach((g) => note(`gatt ${shortUuid(g.service)} ${shortUuid(g.characteristic)} ${g.properties.join(',')}`));
    if (!current()) return;

    const standard = gatt.find((g) => shortUuid(g.service) === HEART_RATE_SERVICE && shortUuid(g.characteristic) === HEART_RATE_CHARACTERISTIC);
    const apricot = gatt.some((g) => g.service.toLowerCase() === APRICOT_SERVICE);
    if (apricot) {
      const mtu = await ble.requestMtu(device.id, 247);
      note(`mtu ${mtu}`);
      if (!current()) return;
      const next = new ApricotClient({
        write: (characteristic, bytes) => {
          note(`> ${characteristic.slice(4, 8)} ${hex(bytes)}`);
          return ble.writeFrame(device.id, APRICOT_SERVICE, characteristic, bytes);
        },
        onHeartRate: receive,
        onBattery: (battery) => watchStore.set({ battery }),
      });
      client = next;
      await ble.startNotifications(device.id, APRICOT_SERVICE, APRICOT_READ);
      await ble.startNotifications(device.id, APRICOT_SERVICE, APRICOT_WRITE);
      if (!current()) return;
      askedAt = Date.now();
      next.start(Math.min(247, mtu));
    }
    if (standard) await ble.startNotifications(device.id, standard.service, standard.characteristic);
    if (!current()) return;
    watchStore.set(
      apricot || standard
        ? { phase: 'waiting', message: null }
        : { phase: 'unsupported', message: 'Connected, but this watch does not share its pulse in a way the app can read yet.' },
    );
  } catch (e) {
    if (!current()) return;
    note(`error ${errorMessage(e)}`);
    watchStore.set({ phase: whenAvailable ? 'lost' : 'error', message: errorMessage(e) });
  }
}

/** Moves on when the watch did not answer, and asks for the pulse again when none came for a while. */
export function keepAlive(now = Date.now()): void {
  const { phase, bpmAt } = watchStore.get();
  if (phase !== 'live' && phase !== 'waiting') return;
  client?.tick();
  if (phase === 'live' && bpmAt !== null && now - bpmAt > STALE_MS) watchStore.set({ phase: 'waiting', bpm: null });
  if (now - Math.max(bpmAt ?? 0, askedAt) > ASK_AGAIN_MS) {
    askedAt = now;
    client?.refresh();
  }
}

export async function disconnect(): Promise<void> {
  const device = wanted;
  wanted = null;
  attempt++;
  takeCare(false);
  const old = client;
  client = null;
  watchStore.set({ phase: 'off', bpm: null, bpmAt: null, message: null });
  if (!device) return;
  try {
    await old?.stop();
    await ble.disconnectDevice(device.id);
  } catch {
    // Already gone.
  }
}

export function isConnected(): boolean {
  return ['waiting', 'live', 'connecting', 'lost'].includes(watchStore.get().phase);
}
