// Game history in Firestore: saveGameResult writes a finished game to the 'games' collection,
// fetchHistory reads the current user's games (newest first), fetchStats counts games and wins, and
// retryPendingResults resends games that could not be saved earlier. Every call is wrapped in
// try/catch with a timeout and reports failure through its return value; none of them throw.

import {
  collection, doc, getCountFromServer, getDocs, limit, orderBy, query, serverTimestamp, setDoc, where,
} from 'firebase/firestore';
import { getFirebase } from './firebase.js';
import { withTimeout, FIREBASE_TIMEOUT_MS } from './timeout.js';
import { readHistoryEntry } from './gameResult.js';
import { addPending, getPending, removePending } from './historyQueue.js';

const GAMES = 'games';
const HISTORY_LIMIT = 50;

const warn = (what, error) => console.warn(`${what}:`, error?.message ?? error);

/** Writes one result. The document id is the result id, so writing it twice keeps one copy. */
async function writeResult(result) {
  try {
    await withTimeout(
      (async () => {
        const { db, uid } = await getFirebase();
        const { id, ...fields } = result;
        await setDoc(doc(db, GAMES, id), { ...fields, uid, finishedAt: serverTimestamp() });
      })(),
      FIREBASE_TIMEOUT_MS,
      'Saving game to history',
    );
    return true;
  } catch (error) {
    warn('Could not save game to history', error);
    return false;
  }
}

/**
 * Saves a finished game. It is queued first and removed from the queue once written, so a failed
 * write is retried on the next app launch.
 * @param {import('./gameResult').GameResult} result
 * @returns {Promise<boolean>}  true if it reached Firestore.
 */
export async function saveGameResult(result) {
  try {
    await addPending(result);
    const saved = await writeResult(result);
    if (saved) await removePending(result.id);
    return saved;
  } catch (error) {
    warn('Could not save game to history', error);
    return false;
  }
}

/** Resends queued results (called on app launch). Stops at the first failure, e.g. when offline. */
export async function retryPendingResults() {
  try {
    const pending = await getPending();
    for (const result of pending) {
      if (!(await writeResult(result))) return;
      await removePending(result.id);
    }
  } catch (error) {
    warn('Could not retry saving history', error);
  }
}

/** Query for the current user's games. */
const userGames = (db, uid) => query(collection(db, GAMES), where('uid', '==', uid));

/**
 * The current user's games, newest first.
 * @returns {Promise<{ok: true, games: Object[]} | {ok: false}>}
 */
export async function fetchHistory() {
  try {
    const snapshot = await withTimeout(
      (async () => {
        const { db, uid } = await getFirebase();
        return getDocs(query(userGames(db, uid), orderBy('finishedAt', 'desc'), limit(HISTORY_LIMIT)));
      })(),
      FIREBASE_TIMEOUT_MS,
      'Loading history',
    );
    const games = snapshot.docs.map((d) => readHistoryEntry(d.id, d.data())).filter(Boolean);
    return { ok: true, games };
  } catch (error) {
    warn('Could not load history', error);
    return { ok: false };
  }
}

/**
 * Games played, wins and losses, counted by Firestore over all of the user's games.
 * @returns {Promise<{played:number, wins:number, losses:number} | null>}  null on failure.
 */
export async function fetchStats() {
  try {
    return await withTimeout(
      (async () => {
        const { db, uid } = await getFirebase();
        const [all, won] = await Promise.all([
          getCountFromServer(userGames(db, uid)),
          getCountFromServer(query(userGames(db, uid), where('winner', '==', 'human'))),
        ]);
        const played = all.data().count;
        const wins = won.data().count;
        return { played, wins, losses: played - wins };
      })(),
      FIREBASE_TIMEOUT_MS,
      'Loading stats',
    );
  } catch (error) {
    warn('Could not load stats', error);
    return null;
  }
}
