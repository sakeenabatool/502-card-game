// Test helpers for the engine: build a hand-crafted GameState from card ids, check state invariants,
// deep-freeze a state, and shortcuts for playing and drawing.
import { createDeck, getCard } from '../cards';
import { applyAction } from '../game';

/** Card object from an id such as "10H". */
export const c = (id) => {
  const card = getCard(id);
  if (!card) throw new Error(`helpers: bad card id ${id}`);
  return card;
};

/**
 * Builds a playing-phase state. Every card not named goes into the draw pile, or, when `draw` is
 * given, under the top card in the discard pile, so the state always holds exactly 52 cards.
 */
export function buildState({
  human = [],
  bot = [],
  top = '5C',
  draw = null,
  current = 'human',
  pending = { type: 'none' },
  activeSuit = null,
  roundStarter = 'human',
  totals = { human: 0, bot: 0 },
  roundNumber = 1,
  seed = 1,
} = {}) {
  const used = new Set([...human, ...bot, top, ...(draw ?? [])]);
  const rest = createDeck().filter((card) => !used.has(card.id));
  return {
    seed,
    drawPile: draw ? draw.map(c) : rest,
    discardPile: draw ? [...rest, c(top)] : [c(top)],
    hands: { human: human.map(c), bot: bot.map(c) },
    totals: { ...totals },
    eliminated: { human: false, bot: false },
    currentPlayer: current,
    activeSuit,
    pending,
    roundStarter,
    roundNumber,
    phase: 'playing',
    roundResult: null,
    gameWinner: null,
    reshuffleCount: 0,
    stalemateCount: 0,
  };
}

/** Plays a card for the current player. */
export const play = (state, cardId, chosenSuit) =>
  applyAction(state, chosenSuit ? { type: 'PLAY', cardId, chosenSuit } : { type: 'PLAY', cardId });

/** Draws (or accepts a pending effect) for the current player. */
export const draw = (state) => applyAction(state, { type: 'DRAW' });

export const ids = (cards) => cards.map((card) => card.id);
export const eventTypes = (events) => events.map((e) => e.type);

/** Recursively freezes a state so any mutation by the engine throws. */
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

const PENDING_TYPES = ['none', 'draw2', 'aceSpades', 'skip'];

/** Throws if the state breaks a basic invariant: 52 unique cards, valid fields. */
export function checkInvariants(state) {
  const all = [...state.drawPile, ...state.discardPile, ...state.hands.human, ...state.hands.bot];
  if (all.length !== 52) throw new Error(`expected 52 cards, found ${all.length}`);
  if (new Set(all.map((card) => card.id)).size !== 52) throw new Error('duplicate card found');
  if (state.discardPile.length < 1) throw new Error('discard pile is empty');
  if (!['human', 'bot'].includes(state.currentPlayer)) throw new Error('bad currentPlayer');
  if (!['playing', 'roundEnd', 'gameEnd'].includes(state.phase)) throw new Error('bad phase');
  if (!PENDING_TYPES.includes(state.pending.type)) throw new Error('bad pending type');
  if (state.pending.type === 'draw2' && ![2, 4, 6, 8].includes(state.pending.total)) {
    throw new Error(`bad draw2 total ${state.pending.total}`);
  }
  if (state.pending.type === 'aceSpades' && state.pending.total !== 5) throw new Error('bad ace total');
  if (state.phase !== 'playing' && state.pending.type !== 'none') throw new Error('pending after round end');
}
