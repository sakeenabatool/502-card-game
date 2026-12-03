// Root layout: a header-less stack navigator for all routes, with a dark status bar for the light theme.
// The whole app is wrapped in an ErrorBoundary, so a crash shows a plain screen instead of a white one.
// Swipe-back is turned off on game screens so a game is never left by accident (Android back is
// handled inside those screens with a confirmation). On launch, games that could not be saved to
// the online history earlier are sent again.
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import ErrorBoundary from '../src/components/ErrorBoundary';
import { retryPendingResults } from '../src/services/historyService';
import { colors } from '../src/theme/theme';

const NO_SWIPE_BACK = { gestureEnabled: false };

export default function RootLayout() {
  useEffect(() => {
    retryPendingResults(); // never throws; failures stay in the queue for the next launch
  }, []);

  return (
    <ErrorBoundary>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="game" options={NO_SWIPE_BACK} />
        <Stack.Screen name="summary" options={NO_SWIPE_BACK} />
        <Stack.Screen name="gameover" options={NO_SWIPE_BACK} />
        <Stack.Screen name="history" />
      </Stack>
    </ErrorBoundary>
  );
}
