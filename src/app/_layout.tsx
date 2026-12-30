import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DATABASE_NAME, initDatabase } from '../db/expoDb';
import { LiveHost } from '../live/LiveHost';
import { colors, fonts } from '../ui/theme';

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
  },
};

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="dark" />
        <LiveHost />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontFamily: fonts.display, fontWeight: '700', fontSize: 22 },
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="start" options={{ title: 'New workout' }} />
          <Stack.Screen name="catalog" options={{ title: 'Machines in your gym' }} />
          <Stack.Screen name="scan" options={{ title: 'Add from a photo' }} />
          <Stack.Screen name="equipment/[id]" options={{ title: 'Machine' }} />
          <Stack.Screen name="plan/generate" options={{ title: 'Weekly plan' }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="exercise-picker" options={{ title: 'Add exercise', presentation: 'modal' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
          <Stack.Screen name="body" options={{ title: 'Body weight' }} />
          <Stack.Screen name="report" options={{ title: 'AI coach' }} />
          <Stack.Screen name="models" options={{ title: 'Choose a model', presentation: 'modal' }} />
          <Stack.Screen name="watch" options={{ title: 'Watch and pulse' }} />
          <Stack.Screen name="profile" options={{ title: 'Your profile' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="ai" options={{ title: 'AI coach settings' }} />
        </Stack>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
