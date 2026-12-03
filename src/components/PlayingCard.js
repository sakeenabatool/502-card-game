// Face-up playing card drawn in code: rank in two corners and a large suit symbol in the middle.
// Playable cards sit raised with an accent border, and lift a little more (reanimated) when pressed
// or selected; dimmed cards are faded.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import SuitIcon, { suitColor } from './SuitIcon';
import { colors, radius, cardSize } from '../theme/theme';
import { SUIT_NAMES } from '../store/eventText';
import { DURATIONS, LIFT } from '../utils/animationConfig';

const RANK_NAMES = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };

function liftFor({ selected, pressed, playable }) {
  if (selected) return LIFT.selected;
  if (pressed && playable) return LIFT.pressed;
  if (playable) return LIFT.playable;
  return 0;
}

export default function PlayingCard({
  card,
  width = cardSize.hand,
  playable = false,
  dimmed = false,
  selected = false,
  onPress,
}) {
  const [pressed, setPressed] = useState(false);
  const lift = useSharedValue(liftFor({ selected, pressed, playable }));

  useEffect(() => {
    lift.value = withTiming(liftFor({ selected, pressed, playable }), { duration: DURATIONS.lift });
  }, [lift, selected, pressed, playable]);

  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }));

  const height = width * cardSize.ratio;
  const color = suitColor(card.suit);
  const rankSize = Math.round(width * 0.27);
  const face = (
    <Animated.View
      style={[
        styles.card,
        { width, height },
        (playable || selected) && styles.playable,
        dimmed && !selected && styles.dimmed,
        liftStyle,
      ]}
    >
      <Text style={[styles.rank, { color, fontSize: rankSize }]}>{card.rank}</Text>
      <View style={styles.center}>
        <SuitIcon suit={card.suit} size={width * 0.46} />
      </View>
      <Text style={[styles.rank, styles.bottomRank, { color, fontSize: rankSize }]}>{card.rank}</Text>
    </Animated.View>
  );
  if (!onPress) return face;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityLabel={`${RANK_NAMES[card.rank] ?? card.rank} of ${SUIT_NAMES[card.suit]}`}
    >
      {face}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  playable: {
    borderColor: colors.accent,
    borderWidth: 2,
  },
  dimmed: {
    opacity: 0.55,
  },
  rank: {
    fontWeight: '700',
  },
  bottomRank: {
    alignSelf: 'flex-end',
    transform: [{ rotate: '180deg' }],
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
