// Tests for round and game flow: start of game, start card redraw, reshuffles, short draws,
// scoring, elimination, next round, game end, stalemate and immutability.
import { startGame, applyAction, getLegalMoves, redealRound } from '..';
import { pickStartCard } from '../round';
import { isNeutralStartCard } from '../rules';
import { buildState, play, draw, ids, eventTypes, c, checkInvariants, deepFreeze } from './helpers';

const top = (state) => state.discardPile[state.discardPile.length - 1];

describe('startGame', () => {
  it('deals 7 cards each onto a neutral start card with 52 cards in play', () => {
    const state = startGame(123, 'human');
    expect(state.hands.human).toHaveLength(7);
    expect(state.hands.bot).toHaveLength(7);
    expect(state.discardPile).toHaveLength(1);
    expect(isNeutralStartCard(top(state))).toBe(true);
    expect(state).toMatchObject({ phase: 'playing', roundNumber: 1, currentPlayer: 'human', roundStarter: 'human' });
    expect(state.totals).toEqual({ human: 0, bot: 0 });
    checkInvariants(state);
  });

  it('is deterministic for a seed and differs between seeds', () => {
    expect(startGame(5, 'bot')).toEqual(startGame(5, 'bot'));
    expect(ids(startGame(5, 'bot').hands.human)).not.toEqual(ids(startGame(6, 'bot').hands.human));
  });

  it('uses a seeded coin toss when no starting player is given', () => {
    const starters = new Set();
    for (let seed = 0; seed < 50; seed += 1) starters.add(startGame(seed).currentPlayer);
    expect([...starters].sort()).toEqual(['bot', 'human']);
    expect(startGame(9).currentPlayer).toBe(startGame(9).currentPlayer);
  });

  it('rejects a non-integer seed', () => {
    expect(() => startGame('abc')).toThrow(/seed/);
  });

  it('start card redraw: 2, Jack, Ace, 8 and 7 of Hearts go to the bottom in order', () => {
    const deck = ['2C', 'JD', 'AH', '8H', '7H', '6C', 'KS'].map(c);
    const { start, drawPile } = pickStartCard(deck);
    expect(start.id).toBe('6C');
    expect(ids(drawPile)).toEqual(['KS', '2C', 'JD', 'AH', '8H', '7H']);
    expect(ids(deck)).toEqual(['2C', 'JD', 'AH', '8H', '7H', '6C', 'KS']);
  });
});

describe('reshuffling the draw pile', () => {
  it('reshuffles mid-penalty and keeps the top card', () => {
    const before = buildState({ human: ['2C', 'KH'], bot: ['3D'], top: '5C', draw: ['9H'] });
    const { state, events } = play(before, '2C');
    expect(state.hands.bot).toHaveLength(3);
    expect(ids(state.discardPile)).toEqual(['2C']);
    expect(eventTypes(events)).toEqual(['cardPlayed', 'penaltyApplied', 'cardDrawn', 'reshuffled', 'cardDrawn']);
    expect(events[3]).toEqual({ type: 'reshuffled', count: 48 });
    checkInvariants(state);
  });

  it('keeps the active suit through a reshuffle', () => {
    const before = buildState({ human: ['KH', 'QH'], top: 'JD', activeSuit: 'S', draw: [] });
    const { state, events } = draw(before);
    expect(eventTypes(events)).toEqual(['reshuffled', 'cardDrawn']);
    expect(ids(state.discardPile)).toEqual(['JD']);
    expect(state.activeSuit).toBe('S');
  });

  it('draws only what is available when even a reshuffle cannot supply enough', () => {
    const base = buildState({ human: ['AS'], bot: ['3D'], top: '5S', draw: ['9H'] });
    const before = {
      ...base,
      hands: { ...base.hands, human: [...base.hands.human, ...base.discardPile.slice(0, -1)] },
      discardPile: [c('5S')],
    };
    checkInvariants(before);
    const { state } = play(before, 'AS');
    expect(ids(state.hands.bot).sort()).toEqual(['3D', '5S', '9H']);
    expect(state.drawPile).toHaveLength(0);
    expect(ids(state.discardPile)).toEqual(['AS']);
    checkInvariants(state);
  });
});

describe('scoring', () => {
  it('after a normal win: winner scores 0, loser scores their hand', () => {
    const before = buildState({ human: ['7C'], bot: ['AS', 'JD', '4C'], top: '5C', totals: { human: 10, bot: 20 } });
    const { state, events } = play(before, '7C');
    expect(state.roundResult).toEqual({ winner: 'human', reason: 'emptyHand', points: { human: 0, bot: 135 }, eliminated: [] });
    expect(state.totals).toEqual({ human: 10, bot: 155 });
    expect(events[events.length - 1]).toEqual({ type: 'roundEnded', winner: 'human', reason: 'emptyHand', points: { human: 0, bot: 135 } });
  });

  it('after a 7 of Hearts win: the winner still scores the cards left in hand', () => {
    const before = buildState({ human: ['7H', 'KH', '3C'], bot: ['QD'], top: '5S' });
    const { state } = play(before, '7H');
    expect(state.roundResult.points).toEqual({ human: 15, bot: 10 });
    expect(state.totals).toEqual({ human: 15, bot: 10 });
  });
});

describe('elimination and game end', () => {
  it('a loser who stays below 502 is not eliminated', () => {
    const { state } = play(buildState({ human: ['7C'], bot: ['AS', 'JD', '4C'], top: '5C', totals: { human: 0, bot: 366 } }), '7C');
    expect(state.totals.bot).toBe(501);
    expect(state.phase).toBe('roundEnd');
    expect(state.eliminated.bot).toBe(false);
  });

  it('a loser reaching exactly 502 is eliminated and the game ends', () => {
    const { state, events } = play(buildState({ human: ['7C'], bot: ['AS', 'JD', '4C'], top: '5C', totals: { human: 0, bot: 367 } }), '7C');
    expect(state.totals.bot).toBe(502);
    expect(state.eliminated).toEqual({ human: false, bot: true });
    expect(state.phase).toBe('gameEnd');
    expect(state.gameWinner).toBe('human');
    expect(eventTypes(events).slice(-3)).toEqual(['roundEnded', 'playerEliminated', 'gameEnded']);
  });

  it('the round winner is not eliminated even past 502', () => {
    const { state } = play(buildState({ human: ['7H', 'AS'], top: '5C', totals: { human: 450, bot: 0 } }), '7H');
    expect(state.totals.human).toBe(550);
    expect(state.eliminated.human).toBe(false);
    expect(state.roundResult.eliminated).toEqual([]);
    expect(state.phase).toBe('roundEnd');
  });

  it('after the game ends no move is legal and NEXT_ROUND throws', () => {
    const { state } = play(buildState({ human: ['7C'], bot: ['AS', 'JD', '4C'], top: '5C', totals: { human: 0, bot: 400 } }), '7C');
    expect(getLegalMoves(state, 'human')).toEqual([]);
    expect(getLegalMoves(state, 'bot')).toEqual([]);
    expect(() => applyAction(state, { type: 'NEXT_ROUND' })).toThrow(/round end/);
    expect(() => applyAction(state, { type: 'DRAW' })).toThrow(/phase is gameEnd/);
  });
});

describe('next round', () => {
  it('the round winner starts the next round and totals carry over', () => {
    const ended = play(buildState({ human: ['KD', 'QH'], bot: ['7C'], top: '5C', current: 'bot' }), '7C').state;
    expect(getLegalMoves(ended, 'human')).toEqual([{ type: 'NEXT_ROUND' }]);
    const { state, events } = applyAction(ended, { type: 'NEXT_ROUND' });
    expect(events).toEqual([{ type: 'roundStarted', roundNumber: 2, starter: 'bot' }]);
    expect(state).toMatchObject({ roundNumber: 2, currentPlayer: 'bot', roundStarter: 'bot', phase: 'playing', roundResult: null });
    expect(state.totals).toEqual({ human: 20, bot: 0 });
    expect(state.hands.human).toHaveLength(7);
    expect(isNeutralStartCard(top(state))).toBe(true);
    checkInvariants(state);
  });
});

describe('redealRound', () => {
  it('deals the same round again from a new seed with the same totals and starter', () => {
    const game = { ...startGame(3, 'bot'), totals: { human: 40, bot: 75 } };
    const again = redealRound(game, 99);
    expect(again).toMatchObject({ roundNumber: 1, roundStarter: 'bot', currentPlayer: 'bot', totals: { human: 40, bot: 75 } });
    expect(ids(again.hands.human)).not.toEqual(ids(game.hands.human));
    checkInvariants(again);
  });

  it('is refused outside a round', () => {
    const ended = play(buildState({ human: ['7C'], top: '5C' }), '7C').state;
    expect(() => redealRound(ended, 1)).toThrow(/only allowed during a round/);
  });
});

describe('stalemate', () => {
  // Synthetic states: with all 52 cards in play a 1v1 stalemate cannot really occur (someone always
  // holds a matching card), so cards are removed here to exercise the rule directly.
  const stuck = (human, bot, roundStarter = 'human') => ({
    ...buildState({ human, bot, top: '5C', draw: [], roundStarter }),
    discardPile: [c('5C')],
  });

  it('when nothing can be drawn or played on consecutive turns, the lower hand wins', () => {
    let { state } = draw(stuck(['KH', 'QH'], ['KD', '3D']));
    expect(state.stalemateCount).toBe(1);
    expect(state.phase).toBe('playing');
    const result = draw(state);
    expect(result.state.phase).toBe('roundEnd');
    expect(result.state.roundResult).toEqual({ winner: 'bot', reason: 'stalemate', points: { human: 20, bot: 15 }, eliminated: [] });
  });

  it('on equal hands the player who did not start the round wins', () => {
    let { state } = draw(stuck(['KH'], ['QD'], 'human'));
    ({ state } = draw(state));
    expect(state.roundResult.winner).toBe('bot');
  });

  it('DRAW is not allowed when nothing can be drawn and a card is playable', () => {
    const state = stuck(['5H'], ['QD']);
    expect(getLegalMoves(state, 'human')).toEqual([{ type: 'PLAY', cardId: '5H' }]);
    expect(() => draw(state)).toThrow(/must be played/);
  });
});

describe('immutability', () => {
  it('never changes the input state', () => {
    const frozen = deepFreeze(buildState({ human: ['2C', '7C', 'KH'], bot: ['3D'], top: '5C', draw: ['9H'] }));
    const snapshot = JSON.stringify(frozen);
    let { state } = play(frozen, '2C');
    deepFreeze(state);
    ({ state } = play(state, '7C'));
    deepFreeze(state);
    ({ state } = draw(state));
    expect(JSON.stringify(frozen)).toBe(snapshot);
    const ended = deepFreeze(play(buildState({ human: ['7C'], top: '5C' }), '7C').state);
    expect(() => applyAction(ended, { type: 'NEXT_ROUND' })).not.toThrow();
  });
});
