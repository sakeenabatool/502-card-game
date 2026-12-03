// Tests that the Firebase history calls never throw or block: in Jest there is no Firebase config,
// so every call fails, and each must report failure through its return value. A failed save stays
// in the AsyncStorage retry queue.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { saveGameResult, fetchHistory, fetchStats, retryPendingResults } from '../historyService.js';
import { getPending } from '../historyQueue.js';

const result = {
  id: 'g1', winner: 'human', difficulty: 'easy', humanTotal: 40, botTotal: 520, roundsPlayed: 2,
  rounds: [{ round: 1, human: 40, bot: 200 }, { round: 2, human: 0, bot: 320 }], playedAt: 1,
};

let warn;
beforeEach(async () => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await AsyncStorage.clear();
});
afterEach(() => warn.mockRestore());

it('saveGameResult returns false and keeps the game in the retry queue', async () => {
  await expect(saveGameResult(result)).resolves.toBe(false);
  expect(await getPending()).toEqual([result]);
});

it('retrying keeps the game queued while Firebase is unavailable', async () => {
  await saveGameResult(result);
  await expect(retryPendingResults()).resolves.toBeUndefined();
  expect(await getPending()).toHaveLength(1);
});

it('fetchHistory and fetchStats report failure instead of throwing', async () => {
  await expect(fetchHistory()).resolves.toEqual({ ok: false });
  await expect(fetchStats()).resolves.toBeNull();
});

it('drops corrupt entries from the retry queue', async () => {
  await AsyncStorage.setItem('game502.historyQueue.v1', JSON.stringify([{ id: 'bad' }, result]));
  expect(await getPending()).toEqual([result]);
});
