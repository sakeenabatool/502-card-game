// Animation layer for the game screen. It reads the store's events queue, builds a timeline and
// plays it over the table (flying cards, flash, bounce, finish badge). It never touches game logic:
// it only locks input through store.animating while it runs, and always unlocks when the timeline
// ends or after SAFETY_UNLOCK_MS at the latest.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useGameStore } from '../../store/gameStore';
import { buildTimeline, applyReveal, NOTHING_HIDDEN } from '../../utils/animationTimeline';
import { SAFETY_UNLOCK_MS } from '../../utils/animationConfig';
import { AnimationContext } from './animationContext';
import FlyingCard, { FLYING_WIDTH } from './FlyingCard';
import FinishBadge, { BADGE_SIZE } from './FinishBadge';
import { cardSize } from '../../theme/theme';

const FLYING_HEIGHT = FLYING_WIDTH * cardSize.ratio;

const clearTimers = (timers) => {
  timers.current.forEach(clearTimeout);
  timers.current = [];
};
const later = (timers, ms, fn) => timers.current.push(setTimeout(fn, ms));

/** Top-left point that centers a box of the given size on an anchor, relative to the layer root. */
function pointFor(rects, name, width, height) {
  const root = rects.root;
  const rect = rects[name];
  if (!root || !rect) return null;
  return {
    x: rect.x - root.x + rect.width / 2 - width / 2,
    y: rect.y - root.y + rect.height / 2 - height / 2,
  };
}

export default function AnimationLayer({ children }) {
  const rootRef = useRef(null);
  const nodes = useRef({}); // anchor name -> native view
  const rects = useRef({}); // anchor name -> {x, y, width, height} in window coordinates
  const anchorCache = useRef({});
  const timers = useRef([]);
  const running = useRef(false);
  const batchId = useRef(0);
  const prevSuit = useRef(null);

  const [run, setRun] = useState(null); // {id, sprites, finish}
  const [hidden, setHidden] = useState(NOTHING_HIDDEN);
  const [bounceKey, setBounceKey] = useState(0);
  const [flashKey, setFlashKey] = useState(0);

  const measure = useCallback((name) => {
    const node = name === 'root' ? rootRef.current : nodes.current[name];
    node?.measureInWindow?.((x, y, width, height) => {
      rects.current[name] = { x, y, width, height };
    });
  }, []);

  /** Props a table component spreads on the View cards fly from or to. */
  const anchorProps = useCallback(
    (name) => {
      if (!anchorCache.current[name]) {
        anchorCache.current[name] = {
          ref: (node) => {
            nodes.current[name] = node;
          },
          onLayout: () => measure(name),
          collapsable: false,
        };
      }
      return anchorCache.current[name];
    },
    [measure],
  );

  const startRef = useRef(() => {});

  const finishBatch = useCallback((id) => {
    if (id !== batchId.current || !running.current) return;
    clearTimers(timers);
    running.current = false;
    setRun(null);
    setHidden(NOTHING_HIDDEN);
    prevSuit.current = useGameStore.getState().game?.activeSuit ?? null;
    ['root', ...Object.keys(nodes.current)].forEach(measure);
    useGameStore.getState().setAnimating(false);
    if (useGameStore.getState().events.length > 0) setTimeout(() => startRef.current(), 0);
  }, [measure]);

  const startBatch = useCallback(() => {
    const store = useGameStore.getState();
    if (running.current || !store.game || store.events.length === 0) return;
    const events = store.takeEvents();
    running.current = true;
    batchId.current += 1;
    const id = batchId.current;
    store.setAnimating(true);
    later(timers, SAFETY_UNLOCK_MS, () => finishBatch(id));

    const { game } = store;
    const timeline = buildTimeline(events, {
      humanHand: game.hands.human,
      startCard: game.discardPile[0],
      prevActiveSuit: prevSuit.current,
    });
    if (timeline.total === 0) {
      finishBatch(id);
      return;
    }
    const sprites = timeline.sprites
      .map((s) => ({
        ...s,
        fromXY: pointFor(rects.current, s.from, FLYING_WIDTH, FLYING_HEIGHT),
        toXY: pointFor(rects.current, s.to, FLYING_WIDTH, FLYING_HEIGHT),
      }))
      .filter((s) => s.fromXY && s.toXY);
    const finishAt = timeline.finish ? pointFor(rects.current, 'discard', BADGE_SIZE.width, BADGE_SIZE.height) : null;

    setHidden(timeline.hidden);
    setRun({ id, sprites, finish: timeline.finish && finishAt ? { ...timeline.finish, at: finishAt } : null });
    timeline.sprites.forEach((s) => {
      if (s.reveal) later(timers, s.delay + s.duration, () => setHidden((h) => applyReveal(h, s.reveal)));
    });
    timeline.bounces.forEach((ms) => later(timers, ms, () => setBounceKey((k) => k + 1)));
    timeline.flashes.forEach((ms) => later(timers, ms, () => setFlashKey((k) => k + 1)));
    later(timers, timeline.total, () => finishBatch(id));
  }, [finishBatch]);

  useEffect(() => {
    startRef.current = startBatch;
  }, [startBatch]);

  useEffect(() => {
    const unsubscribe = useGameStore.subscribe((state, prev) => {
      if (state.token !== prev.token) {
        // New game, restart or quit: drop whatever was playing.
        batchId.current += 1;
        clearTimers(timers);
        running.current = false;
        prevSuit.current = null;
        setRun(null);
        setHidden(NOTHING_HIDDEN);
      }
      if (state.events !== prev.events && state.events.length > 0) setTimeout(() => startRef.current(), 0);
    });
    const first = setTimeout(() => startRef.current(), 0);
    return () => {
      unsubscribe();
      clearTimeout(first);
      clearTimers(timers);
      running.current = false;
      useGameStore.getState().setAnimating(false);
    };
  }, []);

  const value = useMemo(() => ({ anchorProps, hidden, bounceKey, flashKey }), [anchorProps, hidden, bounceKey, flashKey]);

  return (
    <AnimationContext.Provider value={value}>
      <View ref={rootRef} style={styles.root} onLayout={() => measure('root')} collapsable={false}>
        {children}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {run?.sprites.map((s) => (
            <FlyingCard key={`${run.id}-${s.key}`} from={s.fromXY} to={s.toXY} card={s.card} delay={s.delay} duration={s.duration} />
          ))}
          {run?.finish ? <FinishBadge key={`finish-${run.id}`} at={run.finish.at} label={run.finish.label} delay={run.finish.delay} /> : null}
        </View>
      </View>
    </AnimationContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
