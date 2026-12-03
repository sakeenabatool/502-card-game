// Small table of running totals for both players, with an optional "this round" column.
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, spacing } from '../theme/theme';

const NAMES = { human: 'You', bot: 'Bot' };

export default function TotalsTable({ totals, roundPoints, eliminated }) {
  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head]}>Player</Text>
        {roundPoints ? <Text style={[styles.cell, styles.head]}>This round</Text> : null}
        <Text style={[styles.cell, styles.head]}>Total</Text>
      </View>
      {['human', 'bot'].map((player) => (
        <View key={player} style={styles.row}>
          <Text style={[styles.cell, styles.name]}>
            {NAMES[player]}
            {eliminated?.[player] ? ' (out)' : ''}
          </Text>
          {roundPoints ? <Text style={styles.cell}>+{roundPoints[player]}</Text> : null}
          <Text style={[styles.cell, styles.total]}>{totals[player]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: colors.divider,
    paddingVertical: spacing.sm,
  },
  cell: {
    flex: 1,
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  head: {
    fontSize: fontSizes.small,
    color: colors.textMuted,
  },
  name: {
    fontWeight: '700',
  },
  total: {
    fontWeight: '700',
  },
});
