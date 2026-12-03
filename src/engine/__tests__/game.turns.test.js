// Tests for normal turns: matching play, forced and voluntary draws, and every Jack case.
import { getLegalMoves, applyAction } from '..';
import { buildState, play, draw, ids, eventTypes } from './helpers';

const playIds = (state, player) =>
  getLegalMoves(state, player).filter((m) => m.type === 'PLAY').map((m) => m.cardId);

describe('normal play', () => {
  it('plays a card matching the top card by suit and passes the turn', () => {
    const { state, events } = play(buildState({ human: ['7C', 'KD'], top: '5C' }), '7C');
    expect(state.discardPile[state.discardPile.length - 1].id).toBe('7C');
    expect(ids(state.hands.human)).toEqual(['KD']);
    expect(state.currentPlayer).toBe('bot');
    expect(events).toEqual([{ type: 'cardPlayed', player: 'human', card: expect.objectContaining({ id: '7C' }) }]);
  });

  it('plays a card matching the top card by value', () => {
    const { state } = play(buildState({ human: ['5H', 'KD'], top: '5C' }), '5H');
    expect(state.discardPile[state.discardPile.length - 1].id).toBe('5H');
  });

  it('does not offer cards that match neither suit nor value', () => {
    expect(playIds(buildState({ human: ['7C', 'KD'], top: '5C' }), 'human')).toEqual(['7C']);
  });

  it('treats the 9 of Clubs as a normal card', () => {
    const state = buildState({ human: ['3C', '9H', 'KD'], top: '9C' });
    expect(playIds(state, 'human').sort()).toEqual(['3C', '9H']);
  });
});

describe('drawing', () => {
  it('forced draw: with no playable card the only move is DRAW, which adds one card and ends the turn', () => {
    const before = buildState({ human: ['KD', 'QH'], top: '5C' });
    expect(getLegalMoves(before, 'human')).toEqual([{ type: 'DRAW' }]);
    const { state, events } = draw(before);
    expect(state.hands.human).toHaveLength(3);
    expect(state.currentPlayer).toBe('bot');
    expect(events).toEqual([expect.objectContaining({ type: 'cardDrawn', player: 'human', reason: 'forced' })]);
  });

  it('voluntary draw: a player holding a playable card may still draw', () => {
    const before = buildState({ human: ['7C', 'KD'], top: '5C' });
    expect(getLegalMoves(before, 'human')).toContainEqual({ type: 'DRAW' });
    const { state, events } = draw(before);
    expect(state.hands.human).toHaveLength(3);
    expect(events[0]).toMatchObject({ type: 'cardDrawn', reason: 'voluntary' });
  });

  it('a drawn card cannot be played in the same turn', () => {
    const { state } = draw(buildState({ human: ['KD', 'QH'], top: '5C', draw: ['6C', '3D'] }));
    expect(ids(state.hands.human)).toContain('6C');
    expect(getLegalMoves(state, 'human')).toEqual([]);
    expect(() => applyAction(state, { type: 'PLAY', cardId: '6C', player: 'human' })).toThrow(/Wrong player/);
  });
});

describe('Jack', () => {
  it('is wild: playable on any card, with one move per suit to name', () => {
    const moves = getLegalMoves(buildState({ human: ['JD', 'KH'], top: '5C' }), 'human');
    expect(moves.filter((m) => m.cardId === 'JD').map((m) => m.chosenSuit).sort()).toEqual(['C', 'D', 'H', 'S']);
  });

  it('needs a chosen suit when it is not the last card', () => {
    const state = buildState({ human: ['JD', 'KH'], top: '5C' });
    expect(() => play(state, 'JD')).toThrow(/chosenSuit/);
    expect(() => play(state, 'JD', 'X')).toThrow(/chosenSuit/);
  });

  it('sets the active suit and the next player must follow it', () => {
    const { state, events } = play(buildState({ human: ['JD', 'KH'], bot: ['3S', '3D', 'QC'], top: '5C' }), 'JD', 'S');
    expect(state.activeSuit).toBe('S');
    expect(eventTypes(events)).toEqual(['cardPlayed', 'jackSuitChosen']);
    expect(events[1]).toEqual({ type: 'jackSuitChosen', player: 'human', suit: 'S' });
    expect(playIds(state, 'bot')).toEqual(['3S']);
  });

  it('can be answered with another Jack', () => {
    const { state } = play(buildState({ human: ['JD', 'KH'], bot: ['JH', '3D'], top: '5C' }), 'JD', 'S');
    expect(playIds(state, 'bot')).toContain('JH');
  });

  it('can be answered with the 7 of Hearts', () => {
    const { state } = play(buildState({ human: ['JD', 'KH'], bot: ['7H', '3D'], top: '5C' }), 'JD', 'S');
    expect(playIds(state, 'bot')).toEqual(['7H']);
  });

  it('active suit is cleared when a normal card is played', () => {
    const { state } = play(buildState({ human: ['3S', 'KH'], top: 'JD', activeSuit: 'S' }), '3S');
    expect(state.activeSuit).toBeNull();
  });

  it.each([
    ['2 penalty', { type: 'draw2', total: 2 }, '2C'],
    ['Ace of Spades penalty', { type: 'aceSpades', total: 5 }, 'AS'],
    ['skip', { type: 'skip' }, '8C'],
  ])('is blocked while a %s is pending', (_label, pending, top) => {
    const state = buildState({ human: ['JC', 'KH', '2H', 'AH', '8H'], top, pending });
    expect(playIds(state, 'human')).not.toContain('JC');
  });

  it('as the last card needs no suit and ends the round', () => {
    const before = buildState({ human: ['JD'], top: '5C' });
    expect(getLegalMoves(before, 'human')).toContainEqual({ type: 'PLAY', cardId: 'JD' });
    const { state, events } = play(before, 'JD');
    expect(state.phase).toBe('roundEnd');
    expect(state.roundResult).toMatchObject({ winner: 'human', reason: 'emptyHand' });
    expect(eventTypes(events)).not.toContain('jackSuitChosen');
  });
});
