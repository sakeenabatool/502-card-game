// Tests for store robustness: a bot that returns invalid actions still moves (random legal fallback
// with a warning), a game is saved after an action and cleared on restart, and a saved game can be
// resumed.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGameStore } from '../gameStore.js';
import { startGame } from '../../engine/index.js';
import { SAVE_KEY, buildSave, validateSave } from '../../services/saveValidation.js';

jest.mock('../../bot/heuristicBot.js', () => ({
  createBot: () => () => ({ type: 'PLAY', cardId: 'not-a-card' }), // always invalid
}));

const store = () => useGameStore.getState();
const botStartSeed = () => {
  for (let seed = 1; seed < 5000; seed += 1) if (startGame(seed).currentPlayer === 'bot') return seed;
  throw new Error('no seed found');
};
/** Lets queued storage promises run while fake timers are on. */
const flush = async () => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

let warn;
beforeEach(async () => {
  jest.useFakeTimers();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  store().quit();
  await AsyncStorage.clear();
});
afterEach(() => {
  warn.mockRestore();
  jest.useRealTimers();
});

it('plays a random legal move when the bot returns an invalid action, and saves the game', async () => {
  store().startNewGame('easy', botStartSeed());
  const before = store().game;
  await jest.advanceTimersByTimeAsync(3000);
  expect(store().game).not.toBe(before);
  expect(store().botThinking).toBe(false);
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid action'), expect.anything());
  await flush();
  const saved = validateSave(await AsyncStorage.getItem(SAVE_KEY));
  expect(saved.game).toEqual(store().game);
});

it('clears the save on restart and resumes a saved game without a deal animation', async () => {
  const game = startGame(5, 'human');
  await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(buildSave({ game, difficulty: 'easy', botSeed: 1, atRoundStart: true })));
  store().restartGame();
  await flush();
  expect(await AsyncStorage.getItem(SAVE_KEY)).toBeNull();

  expect(store().resumeGame(buildSave({ game, difficulty: 'easy', botSeed: 1, atRoundStart: true }))).toBe(true);
  expect(store().game).toEqual(game);
  expect(store().difficulty).toBe('easy');
  expect(store().events).toEqual([]);
  expect(store().resumeGame({ version: 1 })).toBe(false);
});
