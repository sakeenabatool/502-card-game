// Tests for the pure history functions: converting a finished game into the saved document,
// checking records, the stats and the date format. No Firebase is involved.
import {
  buildGameResult, isValidGameResult, readHistoryEntry, computeStats, formatPlayedAt, createResultId,
} from '../gameResult.js';
import { startGame, applyAction, getLegalMoves } from '../../engine/index.js';
import { mulberry32 } from '../../engine/cards.js';

/** Plays a whole game with random moves, recording round points like the store does. */
function playWholeGame(seed) {
  const rng = mulberry32(seed);
  let state = startGame(seed);
  const rounds = [];
  while (state.phase !== 'gameEnd') {
    const action = state.phase === 'roundEnd'
      ? { type: 'NEXT_ROUND' }
      : (() => {
        const moves = getLegalMoves(state, state.currentPlayer);
        return moves[Math.floor(rng() * moves.length)];
      })();
    const result = applyAction(state, action);
    result.events
      .filter((e) => e.type === 'roundEnded')
      .forEach((e) => rounds.push({ round: result.state.roundNumber, human: e.points.human, bot: e.points.bot }));
    state = result.state;
  }
  return { game: state, rounds };
}

describe('buildGameResult', () => {
  it('converts the final game state into the history document', () => {
    const { game, rounds } = playWholeGame(11);
    const record = buildGameResult({ game, difficulty: 'medium', rounds, id: 'abc', playedAt: 1700000000000 });
    expect(record).toEqual({
      id: 'abc',
      winner: game.gameWinner,
      difficulty: 'medium',
      humanTotal: game.totals.human,
      botTotal: game.totals.bot,
      roundsPlayed: game.roundNumber,
      rounds,
      playedAt: 1700000000000,
    });
    expect(isValidGameResult(record)).toBe(true);
    expect(JSON.parse(JSON.stringify(record))).toEqual(record); // plain data, safe for Firestore and AsyncStorage
  });

  it('records every round, and the round points add up to the final totals', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const { game, rounds } = playWholeGame(seed);
      const record = buildGameResult({ game, difficulty: 'easy', rounds, id: `g${seed}`, playedAt: 0 });
      expect(record.rounds).toHaveLength(record.roundsPlayed);
      expect(record.rounds.map((r) => r.round)).toEqual(record.rounds.map((_, i) => i + 1));
      expect(record.rounds.reduce((sum, r) => sum + r.human, 0)).toBe(record.humanTotal);
      expect(record.rounds.reduce((sum, r) => sum + r.bot, 0)).toBe(record.botTotal);
      expect(['human', 'bot']).toContain(record.winner);
    }
  });

  it('returns null while the game is not over', () => {
    expect(buildGameResult({ game: startGame(3), difficulty: 'easy', rounds: [], id: 'x', playedAt: 0 })).toBeNull();
    expect(buildGameResult({ game: null, difficulty: 'easy', rounds: [], id: 'x', playedAt: 0 })).toBeNull();
  });
});

describe('history records', () => {
  const record = {
    id: 'r1', winner: 'bot', difficulty: 'easy', humanTotal: 510, botTotal: 90, roundsPlayed: 1,
    rounds: [{ round: 1, human: 510, bot: 90 }], playedAt: 5,
  };

  it('rejects malformed records', () => {
    expect(isValidGameResult({ ...record, winner: 'nobody' })).toBe(false);
    expect(isValidGameResult({ ...record, rounds: [{ round: 0, human: 1, bot: 1 }] })).toBe(false);
    expect(isValidGameResult({ ...record, id: '' })).toBe(false);
    expect(isValidGameResult(null)).toBe(false);
  });

  it('reads a Firestore document, converting the server timestamp', () => {
    const { id, ...data } = record;
    const entry = readHistoryEntry(id, { ...data, uid: 'u', finishedAt: { toMillis: () => 99 } });
    expect(entry).toEqual({ ...record, finishedAt: 99 });
    expect(readHistoryEntry('bad', { winner: 'human' })).toBeNull();
  });

  it('counts games, wins and losses for the player', () => {
    expect(computeStats([{ winner: 'human' }, { winner: 'bot' }, { winner: 'human' }])).toEqual({ played: 3, wins: 2, losses: 1 });
    expect(computeStats([])).toEqual({ played: 0, wins: 0, losses: 0 });
  });

  it('formats the date and makes distinct ids', () => {
    expect(formatPlayedAt(new Date(2026, 0, 5, 9, 7).getTime())).toBe('2026-01-05 09:07');
    expect(createResultId(1, () => 0.1)).not.toBe(createResultId(1, () => 0.2));
  });
});
