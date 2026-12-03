// Saved game in AsyncStorage: write, load (validated) and clear. Calls run one after another in the
// order they were made, so a clear can never be overtaken by an older write. Storage errors are
// caught and logged; they never crash the app.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SAVE_KEY, validateSave } from './saveValidation.js';

let queue = Promise.resolve();

/** Runs a storage task after every earlier one; resolves with its result, or `fallback` on error. */
function enqueue(task, fallback) {
  const run = queue.then(task).catch((error) => {
    console.warn('Saved game storage failed:', error?.message ?? error);
    return fallback;
  });
  queue = run;
  return run;
}

/** Stores the game. @param {import('./saveValidation').SavedGame} save */
export function writeSavedGame(save) {
  return enqueue(() => AsyncStorage.setItem(SAVE_KEY, JSON.stringify(save)), undefined);
}

/** Removes the stored game, if any. */
export function clearSavedGame() {
  return enqueue(() => AsyncStorage.removeItem(SAVE_KEY), undefined);
}

/**
 * Reads and validates the stored game. Corrupt or outdated data is removed and null is returned.
 * @returns {Promise<import('./saveValidation').SavedGame|null>}
 */
export function loadSavedGame() {
  return enqueue(async () => {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    if (raw === null) return null;
    const save = validateSave(raw);
    if (!save) {
      console.warn('Saved game was corrupt and has been discarded.');
      await AsyncStorage.removeItem(SAVE_KEY);
    }
    return save;
  }, null);
}
