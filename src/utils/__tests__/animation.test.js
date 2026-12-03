// Tests for the animation config (every duration 150 to 400 ms, safety unlock 1 s) and the
// timeline built from engine events.
import { DURATIONS, MAX_SEQUENCE_MS, SAFETY_UNLOCK_MS } from '../animationConfig';
import { buildTimeline, applyReveal, NOTHING_HIDDEN } from '../animationTimeline';
import { startGame } from '../../engine/index.js';
import { c } from '../../engine/__tests__/helpers.js';

const context = { humanHand: [], startCard: undefined, prevActiveSuit: null };

describe('animationConfig', () => {
  it('keeps every animation between 150 and 400 ms', () => {
    Object.values(DURATIONS).forEach((ms) => {
      expect(ms).toBeGreaterThanOrEqual(150);
      expect(ms).toBeLessThanOrEqual(400);
    });
  });

  it('unlocks input after 1 second at most, after the longest sequence', () => {
    expect(SAFETY_UNLOCK_MS).toBe(1000);
    expect(MAX_SEQUENCE_MS).toBeLessThan(SAFETY_UNLOCK_MS);
  });
});

describe('buildTimeline', () => {
  it('deals 14 cards and the start card, hiding them until they land', () => {
    const game = startGame(4, 'human');
    const tl = buildTimeline([{ type: 'roundStarted', roundNumber: 1, starter: 'human' }], {
      humanHand: game.hands.human,
      startCard: game.discardPile[0],
      prevActiveSuit: null,
    });
    expect(tl.sprites).toHaveLength(15);
    expect(tl.hidden.humanIds).toHaveLength(7);
    expect(tl.hidden.botCount).toBe(7);
    expect(tl.hidden.discard).toBe('empty');
    expect(tl.total).toBeLessThanOrEqual(MAX_SEQUENCE_MS);
  });

  it('flies a played card to the discard pile and shows the card underneath meanwhile', () => {
    const tl = buildTimeline([{ type: 'cardPlayed', player: 'bot', card: c('7C') }], context);
    expect(tl.sprites).toEqual([expect.objectContaining({ from: 'botHand', to: 'discard', delay: 0, duration: DURATIONS.play })]);
    expect(tl.hidden.discard).toBe('previous');
    expect(tl.total).toBe(DURATIONS.play);
  });

  it('flashes when a penalty lands and staggers the drawn cards after the play', () => {
    const tl = buildTimeline(
      [
        { type: 'cardPlayed', player: 'human', card: c('2C') },
        { type: 'penaltyApplied', player: 'bot', kind: 'draw2', total: 2, automatic: true },
        { type: 'cardDrawn', player: 'bot', card: c('3D'), reason: 'penalty' },
        { type: 'cardDrawn', player: 'bot', card: c('4D'), reason: 'penalty' },
      ],
      context,
    );
    expect(tl.flashes).toEqual([DURATIONS.play]);
    expect(tl.sprites.slice(1).map((s) => s.delay)).toEqual([DURATIONS.play, DURATIONS.play + 55]);
    expect(tl.hidden.botCount).toBe(2);
  });

  it('bounces the discard pile when a Jack names a suit and when the suit is cleared', () => {
    const named = buildTimeline(
      [{ type: 'cardPlayed', player: 'human', card: c('JD') }, { type: 'jackSuitChosen', player: 'human', suit: 'S' }],
      context,
    );
    expect(named.bounces).toEqual([DURATIONS.play]);
    const cleared = buildTimeline([{ type: 'cardPlayed', player: 'bot', card: c('3S') }], { ...context, prevActiveSuit: 'S' });
    expect(cleared.bounces).toEqual([DURATIONS.play]);
  });

  it('shows a finish badge for the 7 of Hearts and for going out', () => {
    const seven = buildTimeline(
      [{ type: 'cardPlayed', player: 'human', card: c('7H') }, { type: 'roundEnded', winner: 'human', reason: 'sevenOfHearts', points: {} }],
      context,
    );
    expect(seven.finish).toEqual({ delay: DURATIONS.play, label: '7 of Hearts' });
    const out = buildTimeline([{ type: 'roundEnded', winner: 'bot', reason: 'emptyHand', points: {} }], context);
    expect(out.finish.label).toBe('Out');
  });

  it('compresses an 8-card penalty to fit under the safety unlock', () => {
    const draws = Array.from({ length: 8 }, (_, i) => ({ type: 'cardDrawn', player: 'human', card: c(`${i + 3}H`), reason: 'penalty' }));
    const tl = buildTimeline([{ type: 'cardPlayed', player: 'bot', card: c('2S') }, ...draws], context);
    expect(tl.total).toBeLessThanOrEqual(MAX_SEQUENCE_MS);
    tl.sprites.forEach((s) => expect(s.delay + s.duration).toBeLessThanOrEqual(MAX_SEQUENCE_MS));
  });

  it('has nothing to animate for events without visuals', () => {
    expect(buildTimeline([{ type: 'playerEliminated', player: 'bot' }], context).total).toBe(0);
  });
});

describe('applyReveal', () => {
  it('shows landed cards again', () => {
    const hidden = { humanIds: ['3H', '4H'], botCount: 2, discard: 'previous' };
    expect(applyReveal(hidden, { humanId: '3H' }).humanIds).toEqual(['4H']);
    expect(applyReveal(hidden, { bot: true }).botCount).toBe(1);
    expect(applyReveal(hidden, { discard: true }).discard).toBeNull();
    expect(applyReveal(NOTHING_HIDDEN, null)).toBe(NOTHING_HIDDEN);
  });
});
