// Scoring: points for each card (RULES.md points table), hand totals, and the elimination check.
// Pure JavaScript, no React or Expo imports.

import { SUITS } from './cards.js';

/** A total of this many points or more eliminates a player. */
export const ELIMINATION_LIMIT = 502;

/**
 * Points a single card is worth when left in hand.
 * 7 of Hearts and Ace of Spades 100; 2, 8, Jack 30; other Aces 20; 10, Queen, King 10; all others 5.
 * @param {import('./cards').Card} card
 * @returns {number}
 */
export function cardPoints(card) {
  const { rank, suit } = card;
  if (rank === '7' && suit === SUITS.HEARTS) return 100;
  if (rank === 'A' && suit === SUITS.SPADES) return 100;
  if (rank === '2' || rank === '8' || rank === 'J') return 30;
  if (rank === 'A') return 20;
  if (rank === '10' || rank === 'Q' || rank === 'K') return 10;
  return 5;
}

/**
 * Sum of the points of every card in a hand. An empty hand scores 0.
 * @param {import('./cards').Card[]} hand
 * @returns {number}
 */
export function handPoints(hand) {
  return hand.reduce((sum, card) => sum + cardPoints(card), 0);
}

/**
 * Returns the ids of players eliminated after a round: total of 502 or more,
 * except the round winner, who is never eliminated in the round they won.
 * @param {Object<string, number>} totals  Running totals after this round, keyed by player id.
 * @param {string|null} roundWinnerId       Id of the player who won the round.
 * @returns {string[]}
 */
export function getEliminated(totals, roundWinnerId) {
  return Object.keys(totals).filter(
    (playerId) => playerId !== roundWinnerId && totals[playerId] >= ELIMINATION_LIMIT,
  );
}
