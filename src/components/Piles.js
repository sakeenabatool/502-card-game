// Middle of the table: the draw pile (face down, with its size), the discard pile top card, and the
// active-suit indicator when a Jack has named a suit. Both piles are animation anchors. The discard
// pile bounces (reanimated) when the active suit changes, and keeps showing the card underneath while
// a played card is still flying in.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import CardBack from './CardBack';
import PlayingCard from './PlayingCard';
import SuitIcon from './SuitIcon';
import { useAnimation } from './animation/animationContext';
import { SUIT_NAMES } from '../store/eventText';
import { DURATIONS } from '../utils/animationConfig';
import { colors, cardSize, fontSizes, spacing, radius } from '../theme/theme';

function EmptySlot() {
  return <View style={styles.empty} />;
}

export default function Piles({ drawCount, discardPile, activeSuit }) {
  const { anchorProps, hidden, bounceKey } = useAnimation();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (bounceKey === 0) return;
    const half = DURATIONS.bounce / 2;
    scale.value = withSequence(withTiming(1.12, { duration: half }), withTiming(1, { duration: half }));
  }, [bounceKey, scale]);

  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  let shownCard = discardPile[discardPile.length - 1];
  if (hidden.discard === 'previous') shownCard = discardPile[discardPile.length - 2];
  if (hidden.discard === 'empty') shownCard = undefined;

  return (
    <View style={styles.wrap}>
      <View style={styles.piles}>
        <View style={styles.pile}>
          <View {...anchorProps('draw')}>
            {drawCount > 0 ? <CardBack width={cardSize.pile} /> : <EmptySlot />}
          </View>
          <Text style={styles.label}>Draw ({drawCount})</Text>
        </View>
        <View style={styles.pile}>
          <Animated.View {...anchorProps('discard')} style={bounceStyle}>
            {shownCard ? <PlayingCard card={shownCard} width={cardSize.pile} /> : <EmptySlot />}
          </Animated.View>
          <Text style={styles.label}>Discard</Text>
        </View>
      </View>
      {activeSuit ? (
        <View style={styles.suit}>
          <Text style={styles.suitText}>Suit to follow:</Text>
          <SuitIcon suit={activeSuit} size={18} />
          <Text style={styles.suitText}>{SUIT_NAMES[activeSuit]}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  piles: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  pile: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  empty: {
    width: cardSize.pile,
    height: cardSize.pile * cardSize.ratio,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
  },
  label: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
  },
  suit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  suitText: {
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
});
