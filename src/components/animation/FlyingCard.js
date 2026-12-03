// One card flying across the table (reanimated): waits for its delay, then moves from one point to
// another with a slight scale. Face up when a card is given, otherwise a card back.
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import PlayingCard from '../PlayingCard';
import CardBack from '../CardBack';
import { cardSize } from '../../theme/theme';

export const FLYING_WIDTH = cardSize.hand;

export default function FlyingCard({ from, to, card, delay, duration }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [progress, delay, duration]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value > 0 ? 1 : 0,
    transform: [
      { translateX: from.x + (to.x - from.x) * progress.value },
      { translateY: from.y + (to.y - from.y) * progress.value },
      { scale: 0.92 + 0.08 * progress.value },
    ],
  }));

  return (
    <Animated.View style={[styles.sprite, style]}>
      {card ? <PlayingCard card={card} width={FLYING_WIDTH} /> : <CardBack width={FLYING_WIDTH} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sprite: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
