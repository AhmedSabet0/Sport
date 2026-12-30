import { Linking } from 'react-native';

export function howToVideoUrl(exercise: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise} exercise proper form`)}`;
}

/** YouTube search; opens in the YouTube app when it is installed. */
export function openHowToVideo(exercise: string): void {
  openExternal(howToVideoUrl(exercise));
}

/** Opens a link in the system browser. */
export function openExternal(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}
