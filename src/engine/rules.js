// Rules of 502: card type checks, what may be played on what, and getLegalMoves,
// the single source of truth for which actions are legal. Pure JavaScript.

import { SUITS, SUIT_LIST } from './cards.js';

/** The two players in this app. */
export const PLAYERS = Object.freeze(['human', 'bot']);

/** @param {import('./types').PlayerId} player */
export function opponentOf(player) {
  return player === 'human' ? 'bot' : 'human';
}

/** Pending value meaning no effect is waiting. */
export const NO_PENDING = Object.freeze({ type: 'none' });

export const isJack = (card) => card.rank === 'J';
export const isTwo = (card) => card.rank === '2';
export const isEight = (card) => card.rank === '8';
export const isAce = (card) => card.rank === 'A';
export const isAceOfSpades = (card) => card.rank === 'A' && card.suit === SUITS.SPADES;
export const isSevenOfHearts = (card) => card.rank === '7' && card.suit === SUITS.HEARTS;

/**
 * A round may only start on a neutral card. Not neutral: any 2, 8, Jack, Ace, or the 7 of Hearts
 * (RULES.md setup step 3 plus CLAUDE.md decision 1, which adds the 8).
 */
export function isNeutralStartCard(card) {
  return !(isTwo(card) || isEight(card) || isJack(card) || isAce(card) || isSevenOfHearts(card));
}

/** @param {import('./types').GameState} state */
export function topCard(state) {
  return state.discardPile[state.discardPile.length - 1];
}

/** True if the card answers (passes on) the pending effect: 2 on 2, any Ace on Ace of Spades, 8 on 8. */
export function answersPending(card, pending) {
  if (pending.type === 'draw2') return isTwo(card);
  if (pending.type === 'aceSpades') return isAce(card);
  if (pending.type === 'skip') return isEight(card);
  return false;
}

/**
 * Normal matching with no pending effect. Jack and 7 of Hearts are wild. If a Jack named a suit,
 * only that suit matches; otherwise suit or value of the top card matches.
 */
export function matchesTop(card, top, activeSuit) {
  if (isJack(card) || isSevenOfHearts(card)) return true;
  if (activeSuit) return card.suit === activeSuit;
  return card.suit === top.suit || card.rank === top.rank;
}

/** True if the card may be played now. While an effect is pending only an answer is allowed. */
export function canPlayCard(state, card) {
  if (state.pending.type !== 'none') return answersPending(card, state.pending);
  return matchesTop(card, topCard(state), state.activeSuit);
}

/** How many cards a draw could still supply, counting a reshuffle of the discards under the top card. */
export function drawableCount(state) {
  return state.drawPile.length + Math.max(0, state.discardPile.length - 1);
}

/**
 * Every legal action for a player right now.
 * - roundEnd: only NEXT_ROUND. gameEnd, or not this player's turn: nothing.
 * - A Jack gives one PLAY per suit, except as the last card (no suit needed).
 * - DRAW is legal while an effect is pending (accept it), and on a normal turn as long as a card can be
 *   drawn. If nothing can be drawn, DRAW is only offered when no card is playable (a forced pass).
 * @param {import('./types').GameState} state
 * @param {import('./types').PlayerId} player
 * @returns {import('./types').Action[]}
 */
export function getLegalMoves(state, player) {
  if (state.phase === 'roundEnd') return [{ type: 'NEXT_ROUND' }];
  if (state.phase !== 'playing' || player !== state.currentPlayer) return [];

  const hand = state.hands[player];
  const moves = [];
  for (const card of hand) {
    if (!canPlayCard(state, card)) continue;
    if (isJack(card) && hand.length > 1) {
      SUIT_LIST.forEach((suit) => moves.push({ type: 'PLAY', cardId: card.id, chosenSuit: suit }));
    } else {
      moves.push({ type: 'PLAY', cardId: card.id });
    }
  }

  const pendingActive = state.pending.type !== 'none';
  if (pendingActive || moves.length === 0 || drawableCount(state) > 0) {
    moves.push({ type: 'DRAW' });
  }
  return moves;
}
