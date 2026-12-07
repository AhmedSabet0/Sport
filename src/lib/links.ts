import { Linking } from 'react-native';

export function imageSearchUrl(query: string): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
}

export function howToVideoUrl(exercise: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise} exercise proper form`)}`;
}

/** Real photos of a machine, in the browser. */
export function openImageSearch(query: string): void {
  void Linking.openURL(imageSearchUrl(query)).catch(() => undefined);
}

/** Technique videos for an exercise (opens YouTube or the browser). */
export function openHowToVideo(exercise: string): void {
  void Linking.openURL(howToVideoUrl(exercise)).catch(() => undefined);
}
