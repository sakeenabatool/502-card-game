// A wait that survives the app going to the background. Timers can be paused or delayed while the
// app is in the background, so the wait is measured against the clock and is checked again as soon
// as the app becomes active. Used for the bot's think delay and pauses.

import { AppState } from 'react-native';

/**
 * Resolves once `ms` milliseconds of real time have passed.
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function resumableWait(ms) {
  const deadline = Date.now() + ms;
  return new Promise((resolve) => {
    let timer = null;
    let subscription = null;
    const finish = () => {
      clearTimeout(timer);
      subscription?.remove();
      resolve();
    };
    const check = () => {
      const left = deadline - Date.now();
      if (left <= 0) {
        finish();
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(check, left);
    };
    timer = setTimeout(check, ms);
    try {
      subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') check();
      });
    } catch {
      subscription = null; // the timer alone still finishes the wait
    }
  });
}
