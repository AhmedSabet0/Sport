import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { imageSearchUrl, openImageSearch, openInAppBrowser } from '../lib/links';
import { colors, radius } from './theme';

/**
 * Runs in the results page: scrolls so the first real picture sits at the top of the box.
 * It only scrolls; the page itself is left as it is.
 */
export const SCROLL_TO_FIRST_IMAGE = `(function () {
  function go() {
    var imgs = Array.prototype.slice.call(document.images || []);
    for (var i = 0; i < imgs.length; i++) {
      var r = imgs[i].getBoundingClientRect();
      if (r.width >= 90 && r.height >= 60 && r.top + window.scrollY > 80) {
        window.scrollTo(0, Math.max(0, r.top + window.scrollY - 6));
        return true;
      }
    }
    return false;
  }
  var tries = 0;
  var timer = setInterval(function () { if (go() || ++tries > 24) clearInterval(timer); }, 250);
})();
true;`;

/** Pages that may load inside the box: the image search itself (any Google country domain) and its assets. */
export function isImageSearchPage(url: string): boolean {
  return (
    /^(about:blank|data:)/.test(url) ||
    /^https:\/\/([a-z0-9-]+\.)*(google\.(com(\.[a-z]{2})?|co\.[a-z]{2}|[a-z]{2,3})|gstatic\.com)([/?:#]|$)/i.test(url)
  );
}

/**
 * The first pictures the web has for `query` (Google Images), shown live inside the app.
 * Used for machines that have no picture bundled in the app. Needs internet.
 */
export function WebImages({ query, style }: { query: string; style?: StyleProp<ViewStyle> }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  const retry = () => {
    setState('loading');
    setAttempt((a) => a + 1);
  };

  return (
    <View
      style={[
        { alignSelf: 'stretch', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#FFFFFF' },
        style,
      ]}
    >
      {state === 'error' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surfaceAlt, padding: 16 }}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.textFaint} />
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>No internet</Text>
          <Text style={{ color: colors.textDim, fontSize: 13, textAlign: 'center' }}>
            The pictures of this machine come from the web. Connect and try again.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.primaryDim }}
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <WebView
          key={attempt}
          source={{ uri: imageSearchUrl(query) }}
          originWhitelist={['https://*', 'about:*', 'data:*']}
          injectedJavaScript={SCROLL_TO_FIRST_IMAGE}
          javaScriptEnabled
          domStorageEnabled
          nestedScrollEnabled
          setSupportMultipleWindows={false}
          overScrollMode="never"
          onLoadEnd={() => setState((s) => (s === 'error' ? s : 'ready'))}
          onError={() => setState('error')}
          onShouldStartLoadWithRequest={(req) => {
            if (!req.isTopFrame || isImageSearchPage(req.url)) return true;
            openInAppBrowser(req.url);
            return false;
          }}
          style={{ flex: 1, backgroundColor: '#FFFFFF' }}
        />
      )}

      {state === 'loading' ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, gap: 8 }}
        >
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.textDim, fontSize: 13 }}>Loading photos from the web…</Text>
        </View>
      ) : null}

      {state === 'ready' ? (
        <>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 6, top: 6, backgroundColor: 'rgba(11,15,20,0.72)', borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 }}
          >
            <Text style={{ color: '#E8EEF5', fontSize: 10 }}>Photos from the web · scroll for more</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open the photos full screen"
            onPress={() => openImageSearch(query)}
            hitSlop={8}
            style={{
              position: 'absolute',
              right: 6,
              bottom: 6,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: 'rgba(11,15,20,0.8)',
              borderRadius: radius.pill,
              paddingHorizontal: 10,
              paddingVertical: 6,
            }}
          >
            <Ionicons name="expand-outline" size={14} color="#E8EEF5" />
            <Text style={{ color: '#E8EEF5', fontSize: 12, fontWeight: '700' }}>Full screen</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
