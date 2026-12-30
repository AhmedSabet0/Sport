import { PermissionsAndroid, Platform, type EventSubscription, type Permission } from 'react-native';
import BleManager from 'react-native-ble-manager';

export interface FoundDevice {
  id: string;
  name: string;
  rssi: number | null;
  /** Paired with or already connected to this phone. */
  known: boolean;
  services: string[];
}

export interface GattCharacteristic {
  service: string;
  characteristic: string;
  properties: string[];
}

function toFound(p: { id: string; name?: string; rssi: number; advertising?: { localName?: string; serviceUUIDs?: string[] } }, known: boolean): FoundDevice {
  return {
    id: p.id,
    name: p.name || p.advertising?.localName || '',
    rssi: Number.isFinite(p.rssi) && p.rssi < 0 ? p.rssi : null,
    known,
    services: p.advertising?.serviceUUIDs ?? [],
  };
}

export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const needed: Permission[] =
    Platform.Version >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const result = await PermissionsAndroid.requestMultiple(needed);
  return needed.every((p) => result[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export async function hasBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 31) return true;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
}

let started: Promise<void> | null = null;

/** Starts the library and makes sure Bluetooth is on (asks the user to switch it on if needed). */
export async function startBluetooth(askToEnable: boolean): Promise<void> {
  started ??= BleManager.start({ showAlert: false });
  try {
    await started;
  } catch (e) {
    started = null;
    throw e;
  }
  if ((await BleManager.checkState()) === 'on') return;
  if (!askToEnable) throw new Error('Bluetooth is off.');
  await BleManager.enableBluetooth();
}

export async function knownDevices(): Promise<FoundDevice[]> {
  const [bonded, connected] = await Promise.all([
    BleManager.getBondedPeripherals().catch(() => []),
    BleManager.getConnectedPeripherals([]).catch(() => []),
  ]);
  const byId = new Map<string, FoundDevice>();
  for (const p of [...connected, ...bonded]) if (!byId.has(p.id)) byId.set(p.id, toFound(p, true));
  return [...byId.values()];
}

export async function scanDevices(seconds: number, onFound: (device: FoundDevice) => void): Promise<() => void> {
  const subscription = BleManager.onDiscoverPeripheral((p) => onFound(toFound(p, false)));
  try {
    await BleManager.scan({ seconds, scanMode: 2 });
  } catch (e) {
    subscription.remove();
    throw e;
  }
  return () => {
    subscription.remove();
    void BleManager.stopScan().catch(() => undefined);
  };
}

export function connectDevice(id: string, whenAvailable: boolean): Promise<void> {
  return BleManager.connect(id, { autoconnect: whenAvailable });
}

export function disconnectDevice(id: string): Promise<void> {
  return BleManager.disconnect(id, true);
}

export async function discover(id: string): Promise<GattCharacteristic[]> {
  const info = await BleManager.retrieveServices(id);
  return (info.characteristics ?? []).map((c) => ({
    service: c.service,
    characteristic: c.characteristic,
    properties: Object.keys(c.properties ?? {}),
  }));
}

/** The size actually agreed on; the Bluetooth default of 23 if the phone refuses. */
export function requestMtu(id: string, mtu: number): Promise<number> {
  return BleManager.requestMTU(id, mtu).catch(() => 23);
}

export function startNotifications(id: string, service: string, characteristic: string): Promise<void> {
  return BleManager.startNotification(id, service, characteristic);
}

export function writeFrame(id: string, service: string, characteristic: string, bytes: number[]): Promise<void> {
  return BleManager.writeWithoutResponse(id, service, characteristic, bytes, Math.max(20, bytes.length));
}

export function onValue(callback: (id: string, characteristic: string, value: number[]) => void): EventSubscription {
  return BleManager.onDidUpdateValueForCharacteristic((e) => callback(e.peripheral, e.characteristic, e.value));
}

export function onDisconnected(callback: (id: string) => void): EventSubscription {
  return BleManager.onDisconnectPeripheral((e) => callback(e.peripheral));
}
