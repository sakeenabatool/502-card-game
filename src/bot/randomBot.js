// Random bot: picks any legal action from a BotView. Used as a baseline and for testing.

import { mulberry32 } from '../engine/cards.js';

/**
 * A bot is a function that receives a BotView and returns one of its legal moves.
 * @typedef {(view: import('./botView').BotView) => import('../engine/types').Action} Bot
 */

/**
 * Creates a random bot with its own seeded RNG, so its choices are reproducible.
 * @param {number} seed
 * @returns {Bot}
 */
export function createRandomBot(seed) {
  const rng = mulberry32(seed);
  return function randomBot(view) {
    const moves = view.legalMoves;
    if (moves.length === 0) throw new Error('randomBot: no legal moves in view');
    return moves[Math.floor(rng() * moves.length)];
  };
}
