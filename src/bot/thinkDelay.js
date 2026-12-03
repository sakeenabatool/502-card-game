// Think delay for the bot in the UI: a random 600 to 900 ms pause so bot moves feel natural.

import { THINK_MIN_MS, THINK_MAX_MS } from './config.js';

/**
 * Random delay length in milliseconds, between THINK_MIN_MS and THINK_MAX_MS.
 * @param {() => number} [rng]  Defaults to Math.random; pass a seeded RNG in tests.
 * @returns {number}
 */
export function thinkDelayMs(rng = Math.random) {
  return Math.round(THINK_MIN_MS + rng() * (THINK_MAX_MS - THINK_MIN_MS));
}

/**
 * Waits for a random think delay.
 * @param {() => number} [rng]
 * @returns {Promise<number>}  Resolves with the delay that was used.
 */
export function thinkDelay(rng = Math.random) {
  const ms = thinkDelayMs(rng);
  return new Promise((resolve) => setTimeout(() => resolve(ms), ms));
}
