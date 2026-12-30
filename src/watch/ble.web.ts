import type { FoundDevice, GattCharacteristic } from './ble';

export type { FoundDevice, GattCharacteristic } from './ble';

const unavailable = () => Promise.reject(new Error('Bluetooth works in the Android app only.'));

export const requestBluetoothPermissions = async (): Promise<boolean> => false;
export const hasBluetoothPermissions = async (): Promise<boolean> => false;
export const startBluetooth = unavailable;
export const knownDevices = async (): Promise<FoundDevice[]> => [];
export const scanDevices = unavailable;
export const connectDevice = unavailable;
export const disconnectDevice = async (): Promise<void> => undefined;
export const discover = async (): Promise<GattCharacteristic[]> => [];
export const requestMtu = async (): Promise<number> => 23;
export const startNotifications = unavailable;
export const writeFrame = unavailable;
export const onValue = () => ({ remove: () => undefined });
export const onDisconnected = () => ({ remove: () => undefined });
