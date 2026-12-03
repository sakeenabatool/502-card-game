// Navigation helpers that keep the game store in step with the screens: going Home always ends
// the current game (so no stale state is left), and the Android back button can be intercepted.
import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useGameStore } from '../store/gameStore';

/** Closes every game screen, returns to Home and ends the game (also stops a pending bot turn). */
export function goHome() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
  useGameStore.getState().quit();
}

/** Returns to the game screen below, or opens it if it is not in the stack. */
export function goToGame() {
  if (router.canDismiss()) router.dismissTo('/game');
  else router.replace('/game');
}

/**
 * While the screen is focused, the Android back button calls `onBack` instead of leaving the screen.
 * @param {() => void} onBack  Should be stable (wrap in useCallback).
 */
export function useHardwareBack(onBack) {
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => subscription.remove();
    }, [onBack]),
  );
}
