// Plain-text status lines in the middle of the table: the round 1 coin toss, whose turn it is, the
// pending-effect banner, the auto-penalty banner, and brief messages such as an illegal tap.
// The banner area flashes a solid color (reanimated) when a penalty or skip lands.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useAnimation } from './animation/animationContext';
import { DURATIONS } from '../utils/animationConfig';
import { colors, fontSizes, spacing, radius } from '../theme/theme';

export default function StatusText({ turnText, coinToss, pendingHint, banner, message }) {
  const { flashKey } = useAnimation();
  const flash = useSharedValue(0);

  useEffect(() => {
    if (flashKey === 0) return;
    const half = DURATIONS.flash / 2;
    flash.value = withSequence(withTiming(1, { duration: half }), withTiming(0, { duration: half }));
  }, [flashKey, flash]);

  const flashStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(flash.value, [0, 1], [colors.background, colors.flash]),
  }));

  return (
    <View style={styles.wrap}>
      {coinToss ? <Text style={styles.coinToss}>{coinToss}</Text> : null}
      <Text style={styles.turn}>{turnText}</Text>
      <Animated.View style={[styles.flashArea, flashStyle]}>
        {pendingHint ? <Text style={styles.pending}>{pendingHint}</Text> : null}
        {banner ? <Text style={styles.banner}>{banner}</Text> : null}
      </Animated.View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 96,
    paddingHorizontal: spacing.md,
  },
  coinToss: {
    fontSize: fontSizes.body,
    fontWeight: '600',
    color: colors.accent,
  },
  turn: {
    fontSize: fontSizes.large,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  flashArea: {
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    padding: spacing.xs,
    minWidth: 220,
    minHeight: 36,
  },
  pending: {
    fontSize: fontSizes.body,
    fontWeight: '600',
    color: colors.accentText,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  banner: {
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  message: {
    fontSize: fontSizes.body,
    color: colors.error,
  },
});
