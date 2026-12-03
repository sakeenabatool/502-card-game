// Tests for the game store: input guards, illegal-card message, bot turns after the think delay,
// auto-penalty banner, restart round and quit.
import { useGameStore, MESSAGES, canRestartRound } from '../gameStore.js';
import { startGame, getLegalMoves } from '../../engine/index.js';
import { buildState } from '../../engine/__tests__/helpers.js';
import { describeAutoEvents } from '../eventText.js';

const store = () => useGameStore.getState();

/** First seed whose game passes the test function. */
function findSeed(test) {
  for (let seed = 1; seed < 5000; seed += 1) if (test(startGame(seed))) return seed;
  throw new Error('no seed found');
}
const humanStarts = (g) => g.currentPlayer === 'human';
const hasIllegalCard = (g) => {
  const legal = new Set(getLegalMoves(g, 'human').filter((m) => m.type === 'PLAY').map((m) => m.cardId));
  return g.hands.human.some((c) => !legal.has(c.id));
};
const firstLegalPlay = (g) =>
  getLegalMoves(g, 'human').find((m) => m.type === 'PLAY' && !m.chosenSuit && g.hands.human.length > 1);

beforeEach(() => {
  jest.useFakeTimers();
  store().quit();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('input guards', () => {
  it('ignores taps when it is not the human turn', () => {
    store().startNewGame('easy', findSeed((g) => !humanStarts(g)));
    const before = store().game;
    expect(store().humanPlay(before.hands.human[0].id)).toBe(false);
    expect(store().humanDraw()).toBe(false);
    expect(store().game).toBe(before);
    expect(store().message).toBeNull();
  });

  it('ignores taps while the bot is thinking or an animation runs', () => {
    store().startNewGame('easy', findSeed((g) => humanStarts(g) && Boolean(firstLegalPlay(g))));
    const move = firstLegalPlay(store().game);
    useGameStore.setState({ botThinking: true });
    expect(store().humanPlay(move.cardId)).toBe(false);
    useGameStore.setState({ botThinking: false, animating: true });
    expect(store().humanPlay(move.cardId)).toBe(false);
    useGameStore.setState({ animating: false });
    expect(store().humanPlay(move.cardId)).toBe(true);
  });

  it('ignores taps at round end', () => {
    store().startNewGame('easy', 1);
    useGameStore.setState({ game: { ...store().game, phase: 'roundEnd' } });
    expect(store().humanDraw()).toBe(false);
  });

  it('shows a plain message for an illegal card and leaves the game unchanged', () => {
    store().startNewGame('easy', findSeed((g) => humanStarts(g) && hasIllegalCard(g)));
    const game = store().game;
    const legal = new Set(getLegalMoves(game, 'human').filter((m) => m.type === 'PLAY').map((m) => m.cardId));
    const illegal = game.hands.human.find((c) => !legal.has(c.id));
    expect(store().humanPlay(illegal.id)).toBe(false);
    expect(store().message.text).toBe(MESSAGES.illegalCard);
    expect(store().game).toBe(game);
    jest.advanceTimersByTime(2000);
    expect(store().message).toBeNull();
  });

  it('asks for a suit when a Jack is played without one', () => {
    useGameStore.setState({
      game: buildState({ human: ['JD', 'KH'], top: '5C' }),
      botThinking: false,
      animating: false,
    });
    expect(store().humanPlay('JD')).toBe(false);
    expect(store().message.text).toBe(MESSAGES.chooseSuit);
    expect(store().humanPlay('JD', 'S')).toBe(true);
    expect(store().game.activeSuit).toBe('S');
  });
});

describe('bot turns', () => {
  it('the bot acts after the think delay and the events are queued', async () => {
    store().startNewGame('medium', findSeed((g) => !humanStarts(g)));
    expect(store().botThinking).toBe(true);
    await jest.advanceTimersByTimeAsync(500);
    expect(store().game.currentPlayer).toBe('bot');
    await jest.advanceTimersByTimeAsync(5000);
    const events = store().takeEvents();
    expect(events.some((e) => e.player === 'bot')).toBe(true);
    expect(events.every((e) => typeof e.id === 'number')).toBe(true);
    expect(store().events).toEqual([]);
  });

  it('quitting stops a pending bot turn', async () => {
    store().startNewGame('medium', findSeed((g) => !humanStarts(g)));
    store().quit();
    await jest.advanceTimersByTimeAsync(2000);
    expect(store().game).toBeNull();
    expect(store().botThinking).toBe(false);
  });
});

describe('restart round', () => {
  it('is allowed before the first move and deals a new round with the same scores', () => {
    store().startNewGame('easy', findSeed((g) => humanStarts(g) && Boolean(firstLegalPlay(g))));
    expect(canRestartRound(store())).toBe(true);
    const before = store().game;
    expect(store().restartRound()).toBe(true);
    expect(store().game).not.toBe(before);
    expect(store().game.totals).toEqual(before.totals);
    expect(store().game.roundNumber).toBe(before.roundNumber);
  });

  it('is disabled once a move has been made', () => {
    store().startNewGame('easy', findSeed((g) => humanStarts(g) && Boolean(firstLegalPlay(g))));
    store().humanPlay(firstLegalPlay(store().game).cardId);
    expect(canRestartRound(store())).toBe(false);
    expect(store().restartRound()).toBe(false);
  });
});

describe('restart game', () => {
  it('abandons the current game and starts a fresh one with the same difficulty', () => {
    store().startNewGame('easy', 1);
    useGameStore.setState({ game: { ...store().game, totals: { human: 300, bot: 200 } } });
    const before = store().game;
    store().restartGame();
    expect(store().game).not.toBe(before);
    expect(store().game.totals).toEqual({ human: 0, bot: 0 });
    expect(store().game.roundNumber).toBe(1);
    expect(store().difficulty).toBe('easy');
  });
});

describe('auto-penalty banner text', () => {
  it('counts the cards actually drawn', () => {
    const text = describeAutoEvents([
      { type: 'cardPlayed', player: 'human' },
      { type: 'penaltyApplied', player: 'bot', kind: 'draw2', total: 4, automatic: true },
      { type: 'cardDrawn', player: 'bot', reason: 'penalty' },
      { type: 'reshuffled', count: 10 },
      { type: 'cardDrawn', player: 'bot', reason: 'penalty' },
    ]);
    expect(text).toBe('Bot drew 2 penalty cards.');
  });

  it('is empty when the player accepted the penalty themselves', () => {
    expect(describeAutoEvents([{ type: 'skipApplied', player: 'human', automatic: false }])).toBeNull();
  });
});
