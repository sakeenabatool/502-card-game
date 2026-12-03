// Saved game format and its validation (pure JavaScript, no storage calls, so it is easy to test).
// buildSave makes the object that is stored; validateSave checks data read back from storage and
// returns a clean copy, or null when anything is missing, wrong or corrupt.

import { PLAYERS, SUIT_LIST, getCard } from '../engine/index.js';
import { readRounds } from './gameResult.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = `game502.savedGame.v${SAVE_VERSION}`;
export const DIFFICULTIES = Object.freeze(['easy', 'medium']);

const DECK_SIZE = 52;
const PHASES = ['playing', 'roundEnd']; // a finished game is never saved
const END_REASONS = ['emptyHand', 'sevenOfHearts', 'stalemate'];

/**
 * What is stored on the device.
 * @typedef {Object} SavedGame
 * @property {number} version         SAVE_VERSION; any other version is discarded.
 * @property {number} savedAt         Time of the save (ms since 1970).
 * @property {'easy'|'medium'} difficulty
 * @property {number} botSeed         Seed the bot was created with, so it can be created again.
 * @property {boolean} atRoundStart   True when nobody has moved yet this round (Restart round allowed).
 * @property {import('../engine/types').GameState} game
 * @property {import('./gameResult').RoundPoints[]} rounds  Points of each finished round (for history).
 */

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value) => Number.isInteger(value) && value >= 0;
const isPlayer = (value) => PLAYERS.includes(value);
const hasBothPlayers = (value, test) => isObject(value) && PLAYERS.every((p) => test(value[p]));

/** Returns the canonical card for a stored card, or undefined if it is not a real card. */
function readCard(card) {
  if (!isObject(card) || typeof card.id !== 'string') return undefined;
  const real = getCard(card.id);
  return real && real.suit === card.suit && real.rank === card.rank ? real : undefined;
}

/** Returns a list of canonical cards, or null if any entry is not a card. */
function readCards(list) {
  if (!Array.isArray(list)) return null;
  const cards = list.map(readCard);
  return cards.every(Boolean) ? cards : null;
}

function isValidPending(pending) {
  if (!isObject(pending)) return false;
  switch (pending.type) {
    case 'none':
    case 'skip':
      return true;
    case 'draw2':
      return [2, 4, 6, 8].includes(pending.total);
    case 'aceSpades':
      return pending.total === 5;
    default:
      return false;
  }
}

function isValidRoundResult(result) {
  return (
    isObject(result) &&
    isPlayer(result.winner) &&
    END_REASONS.includes(result.reason) &&
    hasBothPlayers(result.points, isCount) &&
    Array.isArray(result.eliminated) &&
    result.eliminated.every(isPlayer)
  );
}

/** Checks a stored engine state and returns a copy with canonical cards, or null. */
function readGame(game) {
  if (!isObject(game)) return null;
  const drawPile = readCards(game.drawPile);
  const discardPile = readCards(game.discardPile);
  const hands = isObject(game.hands) ? Object.fromEntries(PLAYERS.map((p) => [p, readCards(game.hands[p])])) : null;
  if (!drawPile || !discardPile || discardPile.length === 0 || !hands || PLAYERS.some((p) => !hands[p])) return null;

  // Every card of the deck must be somewhere, exactly once.
  const all = [...drawPile, ...discardPile, ...PLAYERS.flatMap((p) => hands[p])];
  if (all.length !== DECK_SIZE || new Set(all.map((c) => c.id)).size !== DECK_SIZE) return null;

  const valid =
    Number.isInteger(game.seed) &&
    hasBothPlayers(game.totals, isCount) &&
    hasBothPlayers(game.eliminated, (v) => typeof v === 'boolean') &&
    isPlayer(game.currentPlayer) &&
    isPlayer(game.roundStarter) &&
    (game.activeSuit === null || SUIT_LIST.includes(game.activeSuit)) &&
    isValidPending(game.pending) &&
    Number.isInteger(game.roundNumber) && game.roundNumber >= 1 &&
    PHASES.includes(game.phase) &&
    (game.phase === 'playing' ? game.roundResult === null : isValidRoundResult(game.roundResult)) &&
    game.gameWinner === null &&
    isCount(game.reshuffleCount) &&
    isCount(game.stalemateCount);
  if (!valid) return null;

  return {
    ...game,
    drawPile,
    discardPile,
    hands,
    totals: { ...game.totals },
    eliminated: { ...game.eliminated },
    pending: { ...game.pending },
  };
}

/**
 * Builds the object to store for a game in progress.
 * @returns {SavedGame}
 */
export function buildSave({ game, difficulty, botSeed, atRoundStart, rounds = [], now = Date.now() }) {
  return { version: SAVE_VERSION, savedAt: now, difficulty, botSeed, atRoundStart: Boolean(atRoundStart), game, rounds };
}

/**
 * Validates data read back from storage (already JSON-parsed, or a raw JSON string).
 * @param {unknown} data
 * @returns {SavedGame|null}  A clean copy, or null if the data is missing, outdated or corrupt.
 */
export function validateSave(data) {
  let parsed = data;
  if (typeof data === 'string') {
    try {
      parsed = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isObject(parsed) || parsed.version !== SAVE_VERSION) return null;
  if (!DIFFICULTIES.includes(parsed.difficulty)) return null;
  if (!Number.isInteger(parsed.botSeed) || typeof parsed.atRoundStart !== 'boolean') return null;
  if (typeof parsed.savedAt !== 'number' || !Number.isFinite(parsed.savedAt)) return null;
  const game = readGame(parsed.game);
  if (!game) return null;
  const rounds = readRounds(parsed.rounds ?? []); // missing in saves made before history existed
  if (!rounds || rounds.length > game.roundNumber) return null;
  return {
    version: SAVE_VERSION,
    savedAt: parsed.savedAt,
    difficulty: parsed.difficulty,
    botSeed: parsed.botSeed,
    atRoundStart: parsed.atRoundStart,
    game,
    rounds,
  };
}
