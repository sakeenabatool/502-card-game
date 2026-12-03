// The bot's hand at the top of the game screen: small face-down cards and the card count. Cards
// still flying in are not counted until they land. The row is the "botHand" animation anchor.
import { StyleSheet, Text, View } from 'react-native';
import CardBack from './CardBack';
import { useAnimation } from './animation/animationContext';
import { colors, cardSize, fontSizes, spacing } from '../theme/theme';

const MAX_SHOWN = 14;

export default function OpponentHand({ count }) {
  const { anchorProps, hidden } = useAnimation();
  const visible = Math.max(0, count - hidden.botCount);
  const shown = Math.min(visible, MAX_SHOWN);
  return (
    <View style={styles.wrap}>
      <View style={styles.row} {...anchorProps('botHand')}>
        {Array.from({ length: shown }, (_, i) => (
          <CardBack key={i} width={cardSize.opponent} style={i > 0 ? styles.overlap : null} />
        ))}
      </View>
      <Text style={styles.count}>Bot: {visible} card{visible === 1 ? '' : 's'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    minHeight: cardSize.opponent * cardSize.ratio,
    minWidth: cardSize.opponent * 3,
    justifyContent: 'center',
  },
  overlap: {
    marginLeft: -cardSize.opponent * 0.55,
  },
  count: {
    marginTop: spacing.xs,
    fontSize: fontSizes.small,
    color: colors.textSecondary,
  },
});
