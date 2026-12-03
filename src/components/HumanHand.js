// The human player's hand at the bottom of the game screen: a horizontal, overlapping row of cards.
// Cards that can be played now are raised; the rest are dimmed while it is the human's turn. Cards
// still flying in (deal or draw animation) are kept invisible until they land. The row is the
// "humanHand" animation anchor.
import { ScrollView, StyleSheet, View } from 'react-native';
import PlayingCard from './PlayingCard';
import { useAnimation } from './animation/animationContext';
import { cardSize, spacing } from '../theme/theme';

export default function HumanHand({ cards, legalIds, myTurn, selectedId, onCardPress }) {
  const { anchorProps, hidden } = useAnimation();
  const width = cardSize.hand;
  const overlap = cards.length > 7 ? -width * 0.42 : -width * 0.15;
  return (
    <View {...anchorProps('humanHand')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {cards.map((card, index) => (
          <View
            key={card.id}
            style={[index > 0 ? { marginLeft: overlap } : null, hidden.humanIds.includes(card.id) && styles.hidden]}
          >
            <PlayingCard
              card={card}
              width={width}
              playable={myTurn && legalIds.has(card.id)}
              dimmed={myTurn && !legalIds.has(card.id)}
              selected={card.id === selectedId}
              onPress={() => onCardPress(card)}
            />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    flexGrow: 1,
    justifyContent: 'center',
  },
  hidden: {
    opacity: 0,
  },
});
