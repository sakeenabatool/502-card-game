// Tests for the saved game: validation of good, outdated and corrupt data, states from whole games,
// and loading through AsyncStorage (the Jest mock), where corrupt data is discarded.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSave, validateSave, SAVE_KEY, SAVE_VERSION } from '../saveValidation.js';
import { loadSavedGame, writeSavedGame, clearSavedGame } from '../savedGame.js';
import { startGame, applyAction, getLegalMoves, getCard } from '../../engine/index.js';
import { mulberry32 } from '../../engine/cards.js';

const goodSave = (game = startGame(7)) =>
  JSON.parse(JSON.stringify(buildSave({ game, difficulty: 'medium', botSeed: 99, atRoundStart: true, now: 1000 })));

/** Returns a good save after `change` edits a copy of it. */
const broken = (change) => {
  const save = goodSave();
  change(save);
  return save;
};

describe('validateSave', () => {
  it('accepts a saved game after a JSON round trip and restores the real card objects', () => {
    const game = startGame(7);
    const save = validateSave(JSON.stringify(goodSave(game)));
    expect(save).not.toBeNull();
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.difficulty).toBe('medium');
    expect(save.botSeed).toBe(99);
    expect(save.game).toEqual(game);
    expect(save.game.hands.human[0]).toBe(getCard(game.hands.human[0].id));
  });

  it('accepts every state of whole games, and the engine can continue from it', () => {
    const rng = mulberry32(3);
    for (let seed = 1; seed <= 5; seed += 1) {
      let state = startGame(seed);
      while (state.phase !== 'gameEnd') {
        const save = validateSave(goodSave(state));
        expect(save).not.toBeNull();
        if (state.phase === 'roundEnd') {
          state = applyAction(save.game, { type: 'NEXT_ROUND' }).state;
        } else {
          const moves = getLegalMoves(save.game, save.game.currentPlayer);
          state = applyAction(save.game, moves[Math.floor(rng() * moves.length)]).state;
        }
      }
      expect(validateSave(goodSave(state))).toBeNull(); // a finished game is never resumed
    }
  });

  it('rejects data that is not a save', () => {
    expect(validateSave(null)).toBeNull();
    expect(validateSave(undefined)).toBeNull();
    expect(validateSave('{not json')).toBeNull();
    expect(validateSave('[]')).toBeNull();
    expect(validateSave(42)).toBeNull();
  });

  it('rejects other versions and bad settings', () => {
    expect(validateSave(broken((s) => { s.version = 0; }))).toBeNull();
    expect(validateSave(broken((s) => { s.difficulty = 'hard'; }))).toBeNull();
    expect(validateSave(broken((s) => { s.botSeed = 'x'; }))).toBeNull();
    expect(validateSave(broken((s) => { delete s.atRoundStart; }))).toBeNull();
    expect(validateSave(broken((s) => { s.savedAt = null; }))).toBeNull();
  });

  it('rejects missing, duplicated or unknown cards', () => {
    expect(validateSave(broken((s) => { s.game.drawPile.pop(); }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.drawPile[0] = s.game.hands.human[0]; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.drawPile[0] = { id: 'ZZ', suit: 'Z', rank: 'Z' }; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.hands.bot[0].suit = 'X'; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.hands.bot = null; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.discardPile = []; }))).toBeNull();
  });

  it('rejects a broken engine state', () => {
    expect(validateSave(broken((s) => { delete s.game; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.currentPlayer = 'nobody'; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.phase = 'gameEnd'; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.pending = { type: 'draw2', total: 3 }; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.pending = { type: 'aceSpades', total: 2 }; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.activeSuit = 'X'; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.totals.human = -5; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.roundNumber = 0; }))).toBeNull();
    expect(validateSave(broken((s) => { s.game.phase = 'roundEnd'; }))).toBeNull(); // no round result
  });
});

describe('savedGame storage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('writes, loads and clears a game under the versioned key', async () => {
    await writeSavedGame(goodSave());
    expect(await AsyncStorage.getItem(SAVE_KEY)).not.toBeNull();
    expect((await loadSavedGame()).game.roundNumber).toBe(1);
    await clearSavedGame();
    expect(await loadSavedGame()).toBeNull();
  });

  it('discards corrupt data on load', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.setItem(SAVE_KEY, '{"version":1,"game":');
    expect(await loadSavedGame()).toBeNull();
    expect(await AsyncStorage.getItem(SAVE_KEY)).toBeNull();
    warn.mockRestore();
  });
});
