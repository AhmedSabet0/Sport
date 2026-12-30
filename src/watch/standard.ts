/** The Bluetooth SIG heart-rate service: chest straps, arm bands and watches that broadcast their pulse. */
export const HEART_RATE_SERVICE = '180d';
export const HEART_RATE_CHARACTERISTIC = '2a37';

/** Heart Rate Measurement: flags, then an 8-bit or (flag bit 0) 16-bit little-endian value. */
export function parseHeartRateMeasurement(data: number[]): number | null {
  if (data.length < 2) return null;
  const wide = (data[0] & 1) === 1;
  if (wide && data.length < 3) return null;
  return wide ? data[1] + data[2] * 256 : data[1];
}

/** "0000180d-0000-1000-8000-00805f9b34fb" and "180D" are the same service. */
export function shortUuid(uuid: string): string {
  const lower = uuid.toLowerCase();
  const match = /^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/.exec(lower);
  return match ? match[1] : lower;
}
