// Round lifecycle: dealing a new round (7 cards each, neutral start card) and finishing a round
// (scoring hands, elimination, game end). Pure JavaScript.

import { createDeck, deriveSeed, mulberry32, shuffle } from './cards.js';
import { handPoints, getEliminated } from './scoring.js';
import { PLAYERS, NO_PENDING, isNeutralStartCard } from './rules.js';

export const HAND_SIZE = 7;

/**
 * Turns up cards from the top of the deck until a neutral one appears. Each rejected card goes
 * to the bottom of the deck (CLAUDE.md decision 1). Returns a new array, the input is unchanged.
 * @param {import('./cards').Card[]} deck  Index 0 is the top.
 * @returns {{start: import('./cards').Card, drawPile: import('./cards').Card[]}}
 */
export function pickStartCard(deck) {
  const pile = deck.slice();
  for (let tries = 0; tries < pile.length; tries += 1) {
    const card = pile.shift();
    if (isNeutralStartCard(card)) return { start: card, drawPile: pile };
    pile.push(card);
  }
  throw new Error('Deck has no neutral start card');
}

/**
 * Builds the state for a new round on top of the carried-over fields (seed, totals, eliminated).
 * @param {Object} base             Previous state or starting fields.
 * @param {number} roundNumber
 * @param {import('./types').PlayerId} starter
 * @returns {import('./types').GameState}
 */
export function dealRound(base, roundNumber, starter) {
  const rng = mulberry32(deriveSeed(base.seed, roundNumber, 0));
  const deck = shuffle(createDeck(), rng);
  const hands = { human: [], bot: [] };
  for (let i = 0; i < HAND_SIZE; i += 1) {
    PLAYERS.forEach((player) => hands[player].push(deck.shift()));
  }
  const { start, drawPile } = pickStartCard(deck);
  return {
    seed: base.seed,
    totals: { ...base.totals },
    eliminated: { ...base.eliminated },
    drawPile,
    discardPile: [start],
    hands,
    currentPlayer: starter,
    activeSuit: null,
    pending: NO_PENDING,
    roundStarter: starter,
    roundNumber,
    phase: 'playing',
    roundResult: null,
    gameWinner: null,
    reshuffleCount: 0,
    stalemateCount: 0,
  };
}

/**
 * Scores the round, applies elimination (the round winner is exempt) and ends the game if one
 * player or fewer remains.
 * @param {import('./types').GameState} work  Working copy, changed in place.
 * @param {import('./types').PlayerId} winner
 * @param {import('./types').RoundResult['reason']} reason
 * @param {import('./types').GameEvent[]} events
 */
export function finishRound(work, winner, reason, events) {
  const points = {};
  PLAYERS.forEach((player) => {
    points[player] = handPoints(work.hands[player]);
    work.totals[player] += points[player];
  });

  const activeTotals = {};
  PLAYERS.filter((p) => !work.eliminated[p]).forEach((p) => {
    activeTotals[p] = work.totals[p];
  });
  const eliminatedNow = getEliminated(activeTotals, winner);

  work.pending = NO_PENDING;
  work.roundResult = { winner, reason, points, eliminated: eliminatedNow };
  events.push({ type: 'roundEnded', winner, reason, points });
  eliminatedNow.forEach((player) => {
    work.eliminated[player] = true;
    events.push({ type: 'playerEliminated', player });
  });

  const remaining = PLAYERS.filter((p) => !work.eliminated[p]);
  if (remaining.length > 1) {
    work.phase = 'roundEnd';
    return;
  }
  // Tie-break if nobody remains: lowest total wins.
  const gameWinner =
    remaining[0] ?? PLAYERS.reduce((best, p) => (work.totals[p] < work.totals[best] ? p : best));
  work.phase = 'gameEnd';
  work.gameWinner = gameWinner;
  events.push({ type: 'gameEnded', winner: gameWinner });
}
