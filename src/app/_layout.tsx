import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DATABASE_NAME, initDatabase } from '../db/expoDb';
import { colors } from '../ui/theme';

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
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
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="start" options={{ title: 'Start workout' }} />
          <Stack.Screen name="catalog" options={{ title: 'Gym checklist' }} />
          <Stack.Screen name="scan" options={{ title: 'Scan equipment' }} />
          <Stack.Screen name="equipment/[id]" options={{ title: 'Equipment' }} />
          <Stack.Screen name="plan/generate" options={{ title: 'AI plan' }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="exercise-picker" options={{ title: 'Add exercise', presentation: 'modal' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Exercise' }} />
          <Stack.Screen name="body" options={{ title: 'Body weight' }} />
          <Stack.Screen name="report" options={{ title: 'AI coach' }} />
          <Stack.Screen name="models" options={{ title: 'Choose model', presentation: 'modal' }} />
          <Stack.Screen name="credits" options={{ title: 'Picture credits' }} />
        </Stack>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
