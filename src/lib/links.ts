import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

export function imageSearchUrl(query: string): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
}

export function howToVideoUrl(exercise: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise} exercise proper form`)}`;
}

/** Google Images search words for a machine. */
export function machineImageQuery(name: string): string {
  return /machine/i.test(name) ? `${name} gym` : `${name} gym machine`;
}

/** Google Images search words for an exercise. */
export function exerciseImageQuery(name: string): string {
  return `${name} exercise`;
}

/** Opens a web page inside the app (Chrome Custom Tab), falling back to the system browser. */
export function openInAppBrowser(url: string): void {
  WebBrowser.openBrowserAsync(url, {
    toolbarColor: '#0B0F14',
    controlsColor: '#4ADE80',
    showTitle: true,
    enableBarCollapsing: true,
  })
    .catch(() => Linking.openURL(url))
    .catch(() => undefined);
}

/** "More pictures": Google Images for the query, inside the app. */
export function openImageSearch(query: string): void {
  openInAppBrowser(imageSearchUrl(query));
}

/** YouTube search; opens in the YouTube app when it is installed. */
export function openHowToVideo(exercise: string): void {
  void Linking.openURL(howToVideoUrl(exercise)).catch(() => undefined);
}

/** Opens a link (e.g. a photo's source page) in the system browser. */
export function openExternal(url: string): void {
  void Linking.openURL(url).catch(() => undefined);
}
