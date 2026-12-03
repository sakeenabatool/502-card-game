// Drawing cards: takes cards from the draw pile and, when it is empty, reshuffles every discard
// except the top card into a new draw pile (CLAUDE.md decision 8). Works on a working copy of the
// state made by game.js, never on the caller's state.

import { deriveSeed, mulberry32, shuffle } from './cards.js';

/**
 * Moves all discards except the top card into the draw pile, shuffled. The top card and the
 * active suit stay as they are.
 * @param {import('./types').GameState} work  Working copy, changed in place.
 * @param {import('./types').GameEvent[]} events
 */
export function reshuffleDiscards(work, events) {
  if (work.discardPile.length <= 1) return;
  const top = work.discardPile[work.discardPile.length - 1];
  const rest = work.discardPile.slice(0, -1);
  work.reshuffleCount += 1;
  const rng = mulberry32(deriveSeed(work.seed, work.roundNumber, work.reshuffleCount));
  work.drawPile = work.drawPile.concat(shuffle(rest, rng));
  work.discardPile = [top];
  events.push({ type: 'reshuffled', count: rest.length });
}

/**
 * Draws up to `count` cards for a player. If there are not enough cards even after a reshuffle,
 * draws what is available. Returns the number of cards actually drawn.
 * @param {import('./types').GameState} work  Working copy, changed in place.
 * @param {import('./types').PlayerId} player
 * @param {number} count
 * @param {'voluntary'|'forced'|'penalty'} reason
 * @param {import('./types').GameEvent[]} events
 * @returns {number}
 */
export function drawCards(work, player, count, reason, events) {
  let drawn = 0;
  while (drawn < count) {
    if (work.drawPile.length === 0) reshuffleDiscards(work, events);
    if (work.drawPile.length === 0) break;
    const card = work.drawPile.shift();
    work.hands[player].push(card);
    events.push({ type: 'cardDrawn', player, card, reason });
    drawn += 1;
  }
  return drawn;
}
