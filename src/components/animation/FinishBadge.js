// Finish animation: a solid accent badge ("7 of Hearts", "Out" or "No cards left") that pops in over
// the discard pile when a round ends.
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { DURATIONS } from '../../utils/animationConfig';
import { colors, fontSizes, radius, spacing } from '../../theme/theme';

export default function FinishBadge({ at, label, delay }) {
  const scale = useSharedValue(0);

  useEffect(() => {
    const grow = DURATIONS.finish * 0.6;
    scale.value = withDelay(
      delay,
      withSequence(withTiming(1.15, { duration: grow }), withTiming(1, { duration: DURATIONS.finish - grow })),
    );
  }, [scale, delay]);

  const style = useAnimatedStyle(() => ({
    opacity: scale.value > 0 ? 1 : 0,
    transform: [{ translateX: at.x }, { translateY: at.y }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.badge, style]}>
      <Text style={styles.text}>{label}</Text>
    </Animated.View>
  );
}

export const BADGE_SIZE = { width: 150, height: 44 };

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: BADGE_SIZE.width,
    height: BADGE_SIZE.height,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  text: {
    color: colors.accentText,
    fontSize: fontSizes.large,
    fontWeight: '800',
  },
});
