// Tests for the heuristic bot: always legal, 7 of Hearts trigger, playing the other card before a
// penalty finisher, difficulty strength in tournaments, and the think delay helper.
import { createBot, shouldPlaySeven } from '../heuristicBot.js';
import { createRandomBot } from '../randomBot.js';
import { buildBotView } from '../botView.js';
import { runMatch, runTournament } from '../simulate.js';
import { thinkDelay, thinkDelayMs } from '../thinkDelay.js';
import { THINK_MIN_MS, THINK_MAX_MS } from '../config.js';
import { buildState } from '../../engine/__tests__/helpers.js';

/** BotView for the bot seat in a hand-built state where it is the bot's turn. */
const botView = (options) => buildBotView(buildState({ current: 'bot', ...options }), 'bot');

describe('heuristic bot legality', () => {
  it.each(['easy', 'medium'])('%s never returns an illegal action over 300 games', (difficulty) => {
    // runMatch throws if a bot returns an action that is not in its legal moves.
    for (let seed = 1; seed <= 300; seed += 1) {
      runMatch(createBot(difficulty, seed), createRandomBot(seed + 5000), seed);
    }
  });

  it('rejects an unknown difficulty', () => {
    expect(() => createBot('hard')).toThrow(/unknown difficulty/);
  });
});

describe('7 of Hearts decision', () => {
  const expensiveHand = ['7H', 'AS', '2D', '8D', 'KD', 'QS', '4C'];

  it('plays the 7 of Hearts when the opponent holds 1 card', () => {
    const view = botView({ bot: expensiveHand, human: ['3D'], top: '5C' });
    expect(shouldPlaySeven(view)).toBe(true);
    expect(createBot('medium')(view)).toEqual({ type: 'PLAY', cardId: '7H' });
  });

  it('keeps the 7 of Hearts with an expensive hand against a full opponent hand', () => {
    const view = botView({ bot: expensiveHand, human: ['3D', '4D', '6D', '9D', '3H', '4H', '6H'], top: '5C' });
    expect(shouldPlaySeven(view)).toBe(false);
    expect(createBot('medium')(view)).not.toEqual({ type: 'PLAY', cardId: '7H' });
  });

  it('plays the 7 of Hearts in safe mode near 502', () => {
    const view = botView({
      bot: expensiveHand,
      human: ['3D', '4D', '6D', '9D', '3H', '4H', '6H'],
      top: '5C',
      totals: { human: 0, bot: 420 },
    });
    expect(shouldPlaySeven(view)).toBe(true);
  });
});

describe('finishing on a penalty card', () => {
  it('with a 2 and one playable card, plays the other card first', () => {
    const view = botView({ bot: ['2C', '6C'], human: ['3D', '4D', '6D', '9D', '3H'], top: '5C' });
    expect(createBot('medium')(view)).toEqual({ type: 'PLAY', cardId: '6C' });
  });

  it('with the Ace of Spades and one playable card, plays the other card first', () => {
    const view = botView({ bot: ['AS', '9S'], human: ['3D', '4D', '6D', '9D', '3H'], top: '5S' });
    expect(createBot('medium')(view)).toEqual({ type: 'PLAY', cardId: '9S' });
  });
});

describe('difficulty strength (1000-game tournaments)', () => {
  it('medium beats easy and easy beats random by a clear margin', () => {
    const mediumVsEasy = runTournament(createBot('medium', 101), createBot('easy', 202), 1000);
    const easyVsRandom = runTournament(createBot('easy', 101), createRandomBot(202), 1000);
    expect(mediumVsEasy.winsA / 1000).toBeGreaterThan(0.6);
    expect(easyVsRandom.winsA / 1000).toBeGreaterThan(0.8);
  }, 180000);
});

describe('thinkDelay', () => {
  it('stays within the configured range', () => {
    expect(thinkDelayMs(() => 0)).toBe(THINK_MIN_MS);
    expect(thinkDelayMs(() => 0.99999)).toBe(THINK_MAX_MS);
    for (let i = 0; i < 100; i += 1) {
      const ms = thinkDelayMs();
      expect(ms).toBeGreaterThanOrEqual(600);
      expect(ms).toBeLessThanOrEqual(900);
    }
  });

  it('resolves after the delay', async () => {
    jest.useFakeTimers();
    const promise = thinkDelay(() => 0.5);
    jest.advanceTimersByTime(750);
    await expect(promise).resolves.toBe(750);
    jest.useRealTimers();
  });
});
