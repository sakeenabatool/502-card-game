// BotView: the only information a bot may see. Built from the full GameState, it leaves out the
// opponent hand (only its size is given) and the draw pile (not even its order).

import { getLegalMoves, topCard, opponentOf } from '../engine/index.js';

/**
 * Frozen plain object given to a bot each time it must act.
 * @typedef {Object} BotView
 * @property {import('../engine/types').Card[]} hand             The bot's own cards.
 * @property {import('../engine/types').Card[]} discardHistory   Discard pile, oldest first, top card last.
 * @property {import('../engine/types').Card} topCard             Top card of the discard pile.
 * @property {number} opponentHandSize                            How many cards the opponent holds.
 * @property {{own:number, opponent:number}} totals               Running scores.
 * @property {import('../engine/types').Pending} pending
 * @property {import('../engine/types').Suit|null} activeSuit
 * @property {import('../engine/types').Action[]} legalMoves     Every action the bot may take now.
 * @property {number} roundNumber
 */

/**
 * @param {import('../engine/types').GameState} state
 * @param {import('../engine/types').PlayerId} player  The player the view is for.
 * @returns {Readonly<BotView>}
 */
export function buildBotView(state, player) {
  const opponent = opponentOf(player);
  return Object.freeze({
    hand: Object.freeze(state.hands[player].slice()),
    discardHistory: Object.freeze(state.discardPile.slice()),
    topCard: topCard(state),
    opponentHandSize: state.hands[opponent].length,
    totals: Object.freeze({ own: state.totals[player], opponent: state.totals[opponent] }),
    pending: Object.freeze({ ...state.pending }),
    activeSuit: state.activeSuit,
    legalMoves: Object.freeze(getLegalMoves(state, player).map((move) => Object.freeze(move))),
    roundNumber: state.roundNumber,
  });
}
