// Scoreboard bar: round number, difficulty and both running totals.
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, spacing } from '../theme/theme';

export default function Scoreboard({ roundNumber, totals, difficulty }) {
  return (
    <View style={styles.bar}>
      <Text style={styles.meta}>Round {roundNumber} · {difficulty}</Text>
      <Text style={styles.score}>You {totals.human}</Text>
      <Text style={styles.score}>Bot {totals.bot}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.md,
  },
  meta: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  score: {
    fontSize: fontSizes.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
