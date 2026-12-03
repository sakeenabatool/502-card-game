// Hand facts the heuristic bot reasons with, all computed from a BotView only:
// unseen cards, the opponent's expected hand points, and suit counts.

import { createDeck, SUIT_LIST } from '../engine/cards.js';
import { cardPoints, handPoints } from '../engine/scoring.js';

/** Cards the bot has not seen: not in its hand and not in the discard history. */
export function unseenCards(view) {
  const seen = new Set([...view.hand, ...view.discardHistory].map((card) => card.id));
  return createDeck().filter((card) => !seen.has(card.id));
}

/** Average points of the unseen cards times the opponent's hand size. */
export function expectedOpponentPoints(view) {
  const unseen = unseenCards(view);
  if (unseen.length === 0) return 0;
  return (handPoints(unseen) / unseen.length) * view.opponentHandSize;
}

/** Points of the hand after removing one card (by id). */
export function remainderPoints(hand, cardId) {
  return handPoints(hand.filter((card) => card.id !== cardId));
}

/** How many 2s have already been played this round. */
export function twosPlayed(view) {
  return view.discardHistory.filter((card) => card.rank === '2').length;
}

/**
 * The suit a Jack should name: the suit the bot holds most of (Jacks and the 7 of Hearts excluded),
 * ties broken by the higher point total so expensive cards can follow.
 */
export function bestSuitToName(cards) {
  let best = SUIT_LIST[0];
  let bestKey = -1;
  for (const suit of SUIT_LIST) {
    const inSuit = cards.filter((c) => c.suit === suit && c.rank !== 'J' && !(c.rank === '7' && c.suit === 'H'));
    const key = inSuit.length * 1000 + inSuit.reduce((sum, c) => sum + cardPoints(c), 0);
    if (key > bestKey) {
      best = suit;
      bestKey = key;
    }
  }
  return best;
}
