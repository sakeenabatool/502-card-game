// A player's hand revealed at round end: name, points scored this round and the cards as small faces.
import { StyleSheet, Text, View } from 'react-native';
import PlayingCard from './PlayingCard';
import { colors, fontSizes, spacing } from '../theme/theme';

const SMALL_CARD = 34;

export default function RevealedHand({ name, cards, points }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.points}>+{points}</Text>
      </View>
      {cards.length === 0 ? (
        <Text style={styles.empty}>No cards left</Text>
      ) : (
        <View style={styles.cards}>
          {cards.map((card) => (
            <PlayingCard key={card.id} card={card} width={SMALL_CARD} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: fontSizes.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  points: {
    fontSize: fontSizes.body,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  empty: {
    fontSize: fontSizes.small,
    color: colors.textMuted,
  },
});
