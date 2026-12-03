// Timeout helper for network calls: rejects if the work takes longer than the limit, so an offline
// or hanging Firebase call can never block the game.

export const FIREBASE_TIMEOUT_MS = 8000;

/**
 * Resolves like `promise`, or rejects with a timeout error after `ms` milliseconds.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {string} label  Used in the error message.
 * @returns {Promise<T>}
 */
export function withTimeout(promise, ms, label) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms);
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
}
