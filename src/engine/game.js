// Game flow: startGame creates a game, applyAction applies one action and returns a new state plus
// the events that happened. Invalid actions throw an Error. Legality comes only from getLegalMoves.

import { getCard, deriveSeed, mulberry32 } from './cards.js';
import {
  PLAYERS,
  NO_PENDING,
  opponentOf,
  getLegalMoves,
  answersPending,
  isTwo,
  isEight,
  isJack,
  isAce,
  isAceOfSpades,
  isSevenOfHearts,
} from './rules.js';
import { drawCards } from './draw.js';
import { dealRound, finishRound } from './round.js';
import { handPoints } from './scoring.js';

/**
 * Starts a new game at round 1.
 * @param {number} seed                         Integer seed; the same seed gives the same game.
 * @param {import('./types').PlayerId} [startingPlayer]  Round 1 starter. If omitted, a seeded coin toss decides.
 * @returns {import('./types').GameState}
 */
export function startGame(seed, startingPlayer) {
  if (!Number.isInteger(seed)) throw new Error(`startGame: seed must be an integer, got ${seed}`);
  const starter =
    startingPlayer ?? (mulberry32(deriveSeed(seed, 0xc0))() < 0.5 ? 'human' : 'bot');
  if (!PLAYERS.includes(starter)) throw new Error(`startGame: unknown player "${starter}"`);
  const base = {
    seed: seed >>> 0,
    totals: { human: 0, bot: 0 },
    eliminated: { human: false, bot: false },
  };
  return dealRound(base, 1, starter);
}

/**
 * Deals the current round again from a new seed (used by "Restart round"). Totals, round number
 * and starter stay the same; later rounds also follow the new seed.
 * @param {import('./types').GameState} state  Must be in the 'playing' phase.
 * @param {number} seed
 * @returns {import('./types').GameState}
 */
export function redealRound(state, seed) {
  if (!Number.isInteger(seed)) throw new Error(`redealRound: seed must be an integer, got ${seed}`);
  if (state.phase !== 'playing') throw new Error(`redealRound: only allowed during a round (phase is ${state.phase})`);
  return dealRound({ ...state, seed: seed >>> 0 }, state.roundNumber, state.roundStarter);
}

/**
 * Applies one action. Never changes the given state.
 * @param {import('./types').GameState} state
 * @param {import('./types').Action} action
 * @returns {{state: import('./types').GameState, events: import('./types').GameEvent[]}}
 */
export function applyAction(state, action) {
  if (!action || typeof action.type !== 'string') throw new Error('applyAction: action must have a type');
  const events = [];

  if (action.type === 'NEXT_ROUND') {
    if (state.phase !== 'roundEnd') throw new Error(`NEXT_ROUND is only allowed at round end (phase is ${state.phase})`);
    const starter = state.roundResult.winner;
    const next = dealRound(state, state.roundNumber + 1, starter);
    events.push({ type: 'roundStarted', roundNumber: next.roundNumber, starter });
    return { state: next, events };
  }

  if (action.type !== 'PLAY' && action.type !== 'DRAW') {
    throw new Error(`applyAction: unknown action type "${action.type}"`);
  }
  if (state.phase !== 'playing') throw new Error(`${action.type} is not allowed: phase is ${state.phase}`);
  if (action.player !== undefined && action.player !== state.currentPlayer) {
    throw new Error(`Wrong player: it is ${state.currentPlayer}'s turn, not ${action.player}'s`);
  }

  const work = copyState(state);
  if (action.type === 'PLAY') playCard(state, work, action, events);
  else drawTurn(state, work, events);
  return { state: work, events };
}

/** Copy with fresh arrays and objects, so the working copy can be changed without touching the input. */
function copyState(state) {
  return {
    ...state,
    drawPile: state.drawPile.slice(),
    discardPile: state.discardPile.slice(),
    hands: { human: state.hands.human.slice(), bot: state.hands.bot.slice() },
    totals: { ...state.totals },
    eliminated: { ...state.eliminated },
  };
}

function playCard(state, work, action, events) {
  const player = state.currentPlayer;
  const card = getCard(action.cardId);
  if (!card) throw new Error(`Unknown card id "${action.cardId}"`);
  const index = work.hands[player].findIndex((c) => c.id === card.id);
  if (index < 0) throw new Error(`Card ${card.id} is not in ${player}'s hand`);

  const legal = getLegalMoves(state, player).filter((m) => m.type === 'PLAY' && m.cardId === card.id);
  if (legal.length === 0) throw new Error(`Illegal move: ${card.id} cannot be played now`);
  const needsSuit = legal.some((m) => m.chosenSuit);
  if (needsSuit && !legal.some((m) => m.chosenSuit === action.chosenSuit)) {
    throw new Error(`A Jack needs a chosenSuit (H, D, C or S), got ${action.chosenSuit}`);
  }

  work.hands[player].splice(index, 1);
  work.discardPile.push(card);
  work.stalemateCount = 0;
  events.push({ type: 'cardPlayed', player, card });

  const pending = nextPending(card, state.pending);
  work.activeSuit = null;
  if (isJack(card) && needsSuit) {
    work.activeSuit = action.chosenSuit;
    events.push({ type: 'jackSuitChosen', player, suit: action.chosenSuit });
  }

  if (isSevenOfHearts(card)) {
    finishRound(work, player, 'sevenOfHearts', events);
    return;
  }
  if (work.hands[player].length === 0) {
    // Going out on a draw penalty: the opponent draws it before scoring, with no chance to answer.
    if (pending.type === 'draw2' || pending.type === 'aceSpades') {
      work.currentPlayer = opponentOf(player);
      work.pending = pending;
      consumePending(work, events, true);
    }
    finishRound(work, player, 'emptyHand', events);
    return;
  }

  work.pending = pending;
  work.currentPlayer = opponentOf(player);
  if (pending.type !== 'none' && !work.hands[work.currentPlayer].some((c) => answersPending(c, pending))) {
    consumePending(work, events, true);
  }
}

/** The pending effect after a card is played (2 stacks by 2, Ace of Spades stays 5, 8 skips). */
function nextPending(card, previous) {
  if (isTwo(card)) return { type: 'draw2', total: (previous.type === 'draw2' ? previous.total : 0) + 2 };
  if (isAceOfSpades(card)) return { type: 'aceSpades', total: 5 };
  if (isAce(card) && previous.type === 'aceSpades') return previous;
  if (isEight(card)) return { type: 'skip' };
  return NO_PENDING;
}

/** The current player takes the pending effect; their turn ends and play returns to the opponent. */
function consumePending(work, events, automatic) {
  const player = work.currentPlayer;
  const { pending } = work;
  if (pending.type === 'skip') {
    events.push({ type: 'skipApplied', player, automatic });
  } else {
    events.push({ type: 'penaltyApplied', player, kind: pending.type, total: pending.total, automatic });
    drawCards(work, player, pending.total, 'penalty', events);
  }
  work.pending = NO_PENDING;
  work.currentPlayer = opponentOf(player);
}

function drawTurn(state, work, events) {
  const player = state.currentPlayer;
  const legal = getLegalMoves(state, player);
  if (!legal.some((m) => m.type === 'DRAW')) {
    throw new Error('Illegal move: nothing can be drawn, a card must be played');
  }

  if (state.pending.type !== 'none') {
    work.stalemateCount = 0;
    consumePending(work, events, false);
    return;
  }

  const hadPlay = legal.some((m) => m.type === 'PLAY');
  const drawn = drawCards(work, player, 1, hadPlay ? 'voluntary' : 'forced', events);
  work.stalemateCount = drawn === 0 ? state.stalemateCount + 1 : 0;
  if (work.stalemateCount >= 2) {
    finishRound(work, stalemateWinner(work), 'stalemate', events);
    return;
  }
  work.currentPlayer = opponentOf(player);
}

/** Stalemate (CLAUDE.md decision 9): lower hand wins; on a tie the player who did not start wins. */
function stalemateWinner(work) {
  const human = handPoints(work.hands.human);
  const bot = handPoints(work.hands.bot);
  if (human === bot) return opponentOf(work.roundStarter);
  return human < bot ? 'human' : 'bot';
}
