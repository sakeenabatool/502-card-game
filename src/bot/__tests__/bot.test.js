// Tests for the bot layer: the random bot always picks a legal action, the BotView hides the
// opponent hand and draw pile, and the tournament runner reports sensible results.
import { startGame, applyAction, getLegalMoves } from '../../engine/index.js';
import { buildBotView } from '../botView.js';
import { createRandomBot } from '../randomBot.js';
import { runMatch, runTournament } from '../simulate.js';

const sameMove = (a, b) => a.type === b.type && a.cardId === b.cardId && a.chosenSuit === b.chosenSuit;

/** Plays a whole game with random bots, calling `check(state, player, view, action)` before each action. */
function playGame(seed, check) {
  const bots = { human: createRandomBot(seed * 3 + 1), bot: createRandomBot(seed * 3 + 2) };
  let state = startGame(seed);
  while (state.phase !== 'gameEnd') {
    if (state.phase === 'roundEnd') {
      state = applyAction(state, { type: 'NEXT_ROUND' }).state;
      continue;
    }
    const player = state.currentPlayer;
    const view = buildBotView(state, player);
    const action = bots[player](view);
    check(state, player, view, action);
    state = applyAction(state, { ...action, player }).state;
  }
}

describe('randomBot', () => {
  it('always returns a legal action over 500 seeded games', () => {
    let checked = 0;
    for (let seed = 1; seed <= 500; seed += 1) {
      playGame(seed, (state, player, _view, action) => {
        const legal = getLegalMoves(state, player);
        if (!legal.some((m) => sameMove(m, action))) {
          throw new Error(`seed ${seed}: illegal action ${JSON.stringify(action)}`);
        }
        checked += 1;
      });
    }
    expect(checked).toBeGreaterThan(500);
  });
});

describe('buildBotView', () => {
  it('contains only the allowed fields and is frozen', () => {
    const view = buildBotView(startGame(7, 'bot'), 'bot');
    expect(Object.keys(view).sort()).toEqual([
      'activeSuit', 'discardHistory', 'hand', 'legalMoves', 'opponentHandSize',
      'pending', 'roundNumber', 'topCard', 'totals',
    ]);
    expect(Object.isFrozen(view)).toBe(true);
    expect(Object.isFrozen(view.hand)).toBe(true);
    expect(view.opponentHandSize).toBe(7);
    expect(view.totals).toEqual({ own: 0, opponent: 0 });
  });

  it('never contains an opponent hand card or a draw pile card', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      playGame(seed, (state, player, view) => {
        const json = JSON.stringify(view);
        const opponent = player === 'human' ? 'bot' : 'human';
        const hidden = [...state.hands[opponent], ...state.drawPile];
        const leaked = hidden.find((card) => json.includes(`"${card.id}"`));
        if (leaked) throw new Error(`seed ${seed}: view leaks ${leaked.id}`);
      });
    }
  });
});

describe('simulate', () => {
  it('runMatch is deterministic for a seed', () => {
    const a = runMatch(createRandomBot(1), createRandomBot(2), 42);
    const b = runMatch(createRandomBot(1), createRandomBot(2), 42);
    expect(a).toEqual(b);
    expect(['A', 'B']).toContain(a.winner);
  });

  it('runTournament reports win counts and average rounds', () => {
    const result = runTournament(createRandomBot(1), createRandomBot(2), 50);
    expect(result.games).toBe(50);
    expect(result.winsA + result.winsB).toBe(50);
    expect(result.averageRounds).toBeGreaterThanOrEqual(1);
  });

  it('runMatch rejects an illegal bot action', () => {
    const cheater = () => ({ type: 'PLAY', cardId: 'XX' });
    expect(() => runMatch(cheater, cheater, 1)).toThrow(/illegal action/);
  });
});
