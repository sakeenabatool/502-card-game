// Tests that applyAction throws a clear Error for every kind of invalid action.
import { applyAction } from '..';
import { buildState } from './helpers';

const state = buildState({ human: ['7C', 'KD', 'JD'], bot: ['3H'], top: '5C' });

describe('invalid actions', () => {
  it.each([
    ['a missing action', undefined, /must have a type/],
    ['an unknown action type', { type: 'PASS' }, /unknown action type "PASS"/],
    ['an unknown card id', { type: 'PLAY', cardId: 'ZZ' }, /Unknown card id "ZZ"/],
    ['a card that is not in the hand', { type: 'PLAY', cardId: '3H' }, /not in human's hand/],
    ['an illegal card', { type: 'PLAY', cardId: 'KD' }, /Illegal move: KD/],
    ['a Jack without a suit', { type: 'PLAY', cardId: 'JD' }, /chosenSuit/],
    ['the wrong player playing', { type: 'PLAY', cardId: '3H', player: 'bot' }, /Wrong player/],
    ['the wrong player drawing', { type: 'DRAW', player: 'bot' }, /Wrong player/],
    ['NEXT_ROUND during a round', { type: 'NEXT_ROUND' }, /round end/],
  ])('throws for %s', (_label, action, message) => {
    expect(() => applyAction(state, action)).toThrow(message);
  });

  it('throws for PLAY after the round has ended', () => {
    const ended = applyAction(buildState({ human: ['7C'], top: '5C' }), { type: 'PLAY', cardId: '7C' }).state;
    expect(() => applyAction(ended, { type: 'PLAY', cardId: '3H' })).toThrow(/phase is roundEnd/);
  });

  it('accepts a correct player field', () => {
    expect(() => applyAction(state, { type: 'PLAY', cardId: '7C', player: 'human' })).not.toThrow();
  });
});
