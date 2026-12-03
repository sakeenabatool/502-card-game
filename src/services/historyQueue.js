// Small retry queue in AsyncStorage for game results not yet written to Firestore. A result is added
// before the write and removed after it succeeds, so a failed or interrupted write is retried on the
// next app launch. Corrupt entries are dropped. Storage errors are caught and never crash the app.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { isValidGameResult } from './gameResult.js';

export const QUEUE_KEY = 'game502.historyQueue.v1';
const MAX_QUEUED = 20; // oldest results are dropped beyond this

let chain = Promise.resolve();

/** Runs queue tasks one at a time, so two updates never overwrite each other. */
function locked(task) {
  const run = chain.then(task);
  chain = run.catch(() => {});
  return run;
}

async function readQueue() {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(isValidGameResult) : [];
  } catch {
    return [];
  }
}

async function writeQueue(list) {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-MAX_QUEUED)));
  } catch (error) {
    console.warn('Could not update the history retry queue:', error?.message ?? error);
  }
}

/** Adds (or replaces) a result in the queue. @param {import('./gameResult').GameResult} result */
export function addPending(result) {
  return locked(async () => {
    const list = await readQueue();
    await writeQueue([...list.filter((r) => r.id !== result.id), result]);
  });
}

/** Removes a result from the queue after it was written. */
export function removePending(id) {
  return locked(async () => writeQueue((await readQueue()).filter((r) => r.id !== id)));
}

/** All queued results, oldest first. */
export function getPending() {
  return locked(readQueue);
}
