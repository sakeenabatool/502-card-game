// Tests for special card effects: 2 chains, Ace of Spades, plain Aces, 8 skips, 7 of Hearts,
// and going out on a penalty card.
import { getLegalMoves } from '..';
import { buildState, play, draw, eventTypes } from './helpers';

const playIds = (state, player) =>
  getLegalMoves(state, player).filter((m) => m.type === 'PLAY').map((m) => m.cardId);

describe('2 chains', () => {
  it('a single 2: the opponent with no 2 draws 2 automatically and the turn comes back', () => {
    const { state, events } = play(buildState({ human: ['2C', 'KH'], bot: ['3D', '4D'], top: '5C' }), '2C');
    expect(state.hands.bot).toHaveLength(4);
    expect(state.pending).toEqual({ type: 'none' });
    expect(state.currentPlayer).toBe('human');
    expect(eventTypes(events)).toEqual(['cardPlayed', 'penaltyApplied', 'cardDrawn', 'cardDrawn']);
    expect(events[1]).toEqual({ type: 'penaltyApplied', player: 'bot', kind: 'draw2', total: 2, automatic: true });
  });

  it('a chain of two 2s: the total grows to 4', () => {
    let { state } = play(buildState({ human: ['2C', 'KH'], bot: ['2D', '4D'], top: '5C' }), '2C');
    expect(state.pending).toEqual({ type: 'draw2', total: 2 });
    expect(state.currentPlayer).toBe('bot');
    ({ state } = play(state, '2D'));
    expect(state.hands.human).toHaveLength(5);
    expect(state.currentPlayer).toBe('bot');
  });

  it('a chain of three 2s: the total grows to 6', () => {
    let { state } = play(buildState({ human: ['2C', '2H', 'KH'], bot: ['2D', '4D'], top: '5C' }), '2C');
    ({ state } = play(state, '2D'));
    ({ state } = play(state, '2H'));
    expect(state.hands.bot).toHaveLength(7);
    expect(state.currentPlayer).toBe('human');
  });

  it('a chain of all four 2s: the total grows to 8', () => {
    let { state } = play(buildState({ human: ['2C', '2H', 'KH'], bot: ['2D', '2S', '4D'], top: '5C' }), '2C');
    ({ state } = play(state, '2D'));
    ({ state } = play(state, '2H'));
    expect(state.pending).toEqual({ type: 'draw2', total: 6 });
    const result = play(state, '2S');
    expect(result.events[1]).toMatchObject({ type: 'penaltyApplied', player: 'human', total: 8 });
    expect(result.state.hands.human).toHaveLength(9);
    expect(result.state.currentPlayer).toBe('bot');
  });

  it('while a 2 is pending only a 2 may be played, and the player may accept instead', () => {
    const { state } = play(buildState({ human: ['2C', 'KH'], bot: ['2D', '5H', '4D'], top: '5C' }), '2C');
    expect(getLegalMoves(state, 'bot')).toEqual([{ type: 'PLAY', cardId: '2D' }, { type: 'DRAW' }]);
    const accepted = draw(state);
    expect(accepted.state.hands.bot).toHaveLength(5);
    expect(accepted.events[0]).toMatchObject({ type: 'penaltyApplied', automatic: false, total: 2 });
    expect(accepted.state.currentPlayer).toBe('human');
  });
});

describe('Ace of Spades', () => {
  it('makes an opponent with no Ace draw 5 automatically', () => {
    const { state } = play(buildState({ human: ['AS', 'KH'], bot: ['3D', '4D'], top: '5S' }), 'AS');
    expect(state.hands.bot).toHaveLength(7);
    expect(state.currentPlayer).toBe('human');
  });

  it('can only be answered by another Ace, which passes the 5 on without growing it', () => {
    let { state } = play(buildState({ human: ['AS', 'KH'], bot: ['AH', '2D', '8D', 'JD'], top: '5S' }), 'AS');
    expect(playIds(state, 'bot')).toEqual(['AH']);
    const passed = play(state, 'AH');
    expect(passed.events[1]).toMatchObject({ type: 'penaltyApplied', player: 'human', kind: 'aceSpades', total: 5 });
    expect(passed.state.hands.human).toHaveLength(6);
  });

  it('can be passed back and forth and stays at 5', () => {
    let { state } = play(buildState({ human: ['AS', 'AD', 'KH'], bot: ['AH', '4D'], top: '5S' }), 'AS');
    ({ state } = play(state, 'AH'));
    expect(state.pending).toEqual({ type: 'aceSpades', total: 5 });
    ({ state } = play(state, 'AD'));
    expect(state.hands.bot).toHaveLength(6);
  });
});

describe('plain Aces', () => {
  it('have no effect when no Ace of Spades penalty is pending', () => {
    const { state } = play(buildState({ human: ['AH', 'KH'], bot: ['3D', '4D'], top: '5H' }), 'AH');
    expect(state.pending).toEqual({ type: 'none' });
    expect(state.hands.bot).toHaveLength(2);
    expect(state.currentPlayer).toBe('bot');
  });
});

describe('8 skip', () => {
  it('skips an opponent with no 8, who draws nothing, and the turn comes back', () => {
    const { state, events } = play(buildState({ human: ['8C', 'KH'], bot: ['3D'], top: '5C' }), '8C');
    expect(state.hands.bot).toHaveLength(1);
    expect(state.currentPlayer).toBe('human');
    expect(events[1]).toEqual({ type: 'skipApplied', player: 'bot', automatic: true });
  });

  it('8 chain in 1v1: answering with an 8 skips the first player instead', () => {
    let { state } = play(buildState({ human: ['8C', 'KH'], bot: ['8D', '3D'], top: '5C' }), '8C');
    expect(getLegalMoves(state, 'bot')).toEqual([{ type: 'PLAY', cardId: '8D' }, { type: 'DRAW' }]);
    const result = play(state, '8D');
    expect(result.events[1]).toEqual({ type: 'skipApplied', player: 'human', automatic: true });
    expect(result.state.currentPlayer).toBe('bot');
    expect(result.state.hands.human).toHaveLength(1);
  });

  it('a skip can be accepted with DRAW, which draws no card', () => {
    const { state } = play(buildState({ human: ['8C', 'KH'], bot: ['8D', '3D'], top: '5C' }), '8C');
    const accepted = draw(state);
    expect(accepted.state.hands.bot).toHaveLength(2);
    expect(accepted.events).toEqual([{ type: 'skipApplied', player: 'bot', automatic: false }]);
    expect(accepted.state.currentPlayer).toBe('human');
  });
});

describe('7 of Hearts', () => {
  it('can be played on any card and ends the round with the player as winner', () => {
    const { state, events } = play(buildState({ human: ['7H', 'KH', '3C'], top: '5S' }), '7H');
    expect(state.phase).toBe('roundEnd');
    expect(state.roundResult).toMatchObject({ winner: 'human', reason: 'sevenOfHearts' });
    expect(eventTypes(events)).toEqual(['cardPlayed', 'roundEnded']);
  });

  it.each([
    ['2 penalty', { type: 'draw2', total: 2 }, '2C'],
    ['Ace of Spades penalty', { type: 'aceSpades', total: 5 }, 'AS'],
    ['skip', { type: 'skip' }, '8C'],
  ])('is blocked while a %s is pending', (_label, pending, top) => {
    const state = buildState({ human: ['7H', '2H', 'AH', '8H'], top, pending });
    expect(playIds(state, 'human')).not.toContain('7H');
  });
});

describe('going out on a penalty card', () => {
  it('last card a 2: the opponent draws 2 before scoring, even holding a 2', () => {
    const { state, events } = play(buildState({ human: ['2C'], bot: ['2D', '4D'], top: '5C' }), '2C');
    expect(state.hands.bot).toHaveLength(4);
    expect(state.phase).toBe('roundEnd');
    expect(state.roundResult.winner).toBe('human');
    expect(eventTypes(events)).toEqual(['cardPlayed', 'penaltyApplied', 'cardDrawn', 'cardDrawn', 'roundEnded']);
    expect(state.roundResult.points.bot).toBeGreaterThanOrEqual(30 + 5 + 10);
  });

  it('last card the Ace of Spades: the opponent draws 5, even holding an Ace', () => {
    const { state } = play(buildState({ human: ['AS'], bot: ['AH'], top: '5S' }), 'AS');
    expect(state.hands.bot).toHaveLength(6);
    expect(state.phase).toBe('roundEnd');
  });

  it('last card a 2 that extends a chain: the opponent draws the whole total', () => {
    const state = buildState({ human: ['2C'], bot: ['2D'], top: '2H', pending: { type: 'draw2', total: 2 } });
    const result = play(state, '2C');
    expect(result.state.hands.bot).toHaveLength(5);
  });

  it('last card an 8: the round simply ends', () => {
    const { state, events } = play(buildState({ human: ['8C'], bot: ['3D'], top: '5C' }), '8C');
    expect(state.phase).toBe('roundEnd');
    expect(eventTypes(events)).toEqual(['cardPlayed', 'roundEnded']);
  });
});

describe('Jack while an effect is pending', () => {
  it.each([
    ['2 penalty', { type: 'draw2', total: 2 }, '2C'],
    ['Ace of Spades penalty', { type: 'aceSpades', total: 5 }, 'AS'],
    ['skip', { type: 'skip' }, '8C'],
  ])('is blocked while a %s is pending', (_label, pending, top) => {
    const state = buildState({ human: ['JH', 'JS', '2H', 'AH', '8H'], top, pending });
    expect(playIds(state, 'human').some((id) => id.startsWith('J'))).toBe(false);
  });
});
