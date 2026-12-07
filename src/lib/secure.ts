import * as SecureStore from 'expo-secure-store';

const API_KEY = 'openrouter_api_key';

/** The OpenRouter key lives in the OS keystore (Android Keystore / iOS Keychain), never in SQLite or backups. */
export async function getApiKey(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(API_KEY);
  return value && value.trim() ? value.trim() : null;
}

export async function setApiKey(value: string): Promise<void> {
  const trimmed = value.trim();
  if (trimmed) await SecureStore.setItemAsync(API_KEY, trimmed);
  else await SecureStore.deleteItemAsync(API_KEY);
}

export function maskKey(key: string): string {
  return key.length <= 10 ? '••••' : `${key.slice(0, 6)}…${key.slice(-4)}`;
}
