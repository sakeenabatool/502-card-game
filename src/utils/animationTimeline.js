// Turns a batch of engine events into an animation timeline: flying cards, flashes, bounces and the
// finish badge, each with a start time. Pure function, no React, so it is easy to test. It only
// describes visuals; the game state has already been updated by the engine.

import { DURATIONS, STAGGERS, MAX_SEQUENCE_MS } from './animationConfig';

const HAND_ANCHOR = { human: 'humanHand', bot: 'botHand' };
const FINISH_LABELS = { sevenOfHearts: '7 of Hearts', emptyHand: 'Out', stalemate: 'No cards left' };
const HAND_SIZE = 7;

/**
 * @typedef {Object} Sprite  A card flying between two anchors.
 * @property {string} key
 * @property {'draw'|'discard'|'humanHand'|'botHand'} from
 * @property {'draw'|'discard'|'humanHand'|'botHand'} to
 * @property {import('../engine/types').Card|null} card  Face-up card, or null for a card back.
 * @property {number} delay
 * @property {number} duration
 * @property {{humanId?:string, bot?:boolean, discard?:boolean}|null} reveal  What to show again when it lands.
 */

/**
 * @typedef {Object} Hidden  What the table hides until a flying card lands.
 * @property {string[]} humanIds  Human cards not shown yet.
 * @property {number} botCount    Bot cards not shown yet.
 * @property {null|'previous'|'empty'} discard  Show the card under the top, or nothing.
 */

/**
 * @param {Array<import('../engine/types').GameEvent>} events
 * @param {{humanHand: import('../engine/types').Card[], startCard: import('../engine/types').Card|undefined,
 *   prevActiveSuit: string|null}} context  Current state facts needed to animate a deal.
 * @returns {{sprites: Sprite[], flashes: number[], bounces: number[],
 *   finish: {delay:number, label:string}|null, hidden: Hidden, total: number}}
 */
export function buildTimeline(events, context) {
  const sprites = [];
  const flashes = [];
  const bounces = [];
  const hidden = { humanIds: [], botCount: 0, discard: null };
  let finish = null;
  let t = 0;
  let drawRun = 0;
  let activeSuit = context.prevActiveSuit;

  const flushDraws = () => {
    if (drawRun > 0) t += (drawRun - 1) * STAGGERS.draw + DURATIONS.draw;
    drawRun = 0;
  };

  events.forEach((event, index) => {
    if (event.type !== 'cardDrawn' && event.type !== 'reshuffled') flushDraws();

    if (event.type === 'roundStarted') {
      const humanCards = context.humanHand.slice(0, HAND_SIZE);
      for (let i = 0; i < HAND_SIZE * 2; i += 1) {
        const human = i % 2 === 0;
        const card = human ? humanCards[i / 2] : null;
        sprites.push({
          key: `deal-${index}-${i}`,
          from: 'draw',
          to: human ? 'humanHand' : 'botHand',
          card: null,
          delay: t + i * STAGGERS.deal,
          duration: DURATIONS.deal,
          reveal: human ? { humanId: card?.id } : { bot: true },
        });
      }
      hidden.humanIds.push(...humanCards.map((c) => c.id));
      hidden.botCount += HAND_SIZE;
      if (context.startCard) {
        sprites.push({
          key: `deal-${index}-start`,
          from: 'draw',
          to: 'discard',
          card: context.startCard,
          delay: t + HAND_SIZE * 2 * STAGGERS.deal,
          duration: DURATIONS.deal,
          reveal: { discard: true },
        });
        hidden.discard = 'empty';
      }
      t += HAND_SIZE * 2 * STAGGERS.deal + DURATIONS.deal;
      activeSuit = null;
    }

    if (event.type === 'cardPlayed') {
      sprites.push({
        key: `play-${index}`,
        from: HAND_ANCHOR[event.player],
        to: 'discard',
        card: event.card,
        delay: t,
        duration: DURATIONS.play,
        reveal: { discard: true },
      });
      if (hidden.discard === null) hidden.discard = 'previous';
      t += DURATIONS.play;
      if (event.card.rank !== 'J' && activeSuit) {
        bounces.push(t);
        activeSuit = null;
      }
    }

    if (event.type === 'jackSuitChosen') {
      bounces.push(t);
      activeSuit = event.suit;
    }

    if (event.type === 'penaltyApplied' || event.type === 'skipApplied') flashes.push(t);

    if (event.type === 'cardDrawn') {
      const human = event.player === 'human';
      sprites.push({
        key: `draw-${index}`,
        from: 'draw',
        to: HAND_ANCHOR[event.player],
        card: human ? event.card : null,
        delay: t + drawRun * STAGGERS.draw,
        duration: DURATIONS.draw,
        reveal: human ? { humanId: event.card.id } : { bot: true },
      });
      if (human) hidden.humanIds.push(event.card.id);
      else hidden.botCount += 1;
      drawRun += 1;
    }

    if (event.type === 'roundEnded') {
      finish = { delay: t, label: FINISH_LABELS[event.reason] ?? 'Round over' };
      t += DURATIONS.finish;
    }
  });
  flushDraws();

  return compress({ sprites, flashes, bounces, finish, hidden, total: t });
}

/** Scales start times down when a sequence would run longer than MAX_SEQUENCE_MS. Durations stay. */
function compress(timeline) {
  if (timeline.total <= MAX_SEQUENCE_MS) return timeline;
  const longest = Math.max(DURATIONS.finish, DURATIONS.play, DURATIONS.draw, DURATIONS.deal);
  const factor = (MAX_SEQUENCE_MS - longest) / (timeline.total - longest);
  const scale = (ms) => Math.round(ms * factor);
  return {
    ...timeline,
    sprites: timeline.sprites.map((s) => ({ ...s, delay: scale(s.delay) })),
    flashes: timeline.flashes.map(scale),
    bounces: timeline.bounces.map(scale),
    finish: timeline.finish ? { ...timeline.finish, delay: scale(timeline.finish.delay) } : null,
    total: MAX_SEQUENCE_MS,
  };
}

/** Applies one landed sprite's reveal to the hidden state (returns a new object). */
export function applyReveal(hidden, reveal) {
  if (!reveal) return hidden;
  return {
    humanIds: reveal.humanId ? hidden.humanIds.filter((id) => id !== reveal.humanId) : hidden.humanIds,
    botCount: reveal.bot ? Math.max(0, hidden.botCount - 1) : hidden.botCount,
    discard: reveal.discard ? null : hidden.discard,
  };
}

export const NOTHING_HIDDEN = Object.freeze({ humanIds: [], botCount: 0, discard: null });
