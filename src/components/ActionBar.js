// Buttons under the table: Draw on a normal turn, Take penalty when a 2 or Ace of Spades penalty is
// pending and the human could answer it, Pass when a skip is pending and the human holds an 8.
import { StyleSheet, View } from 'react-native';
import Button from './Button';
import { spacing } from '../theme/theme';

export default function ActionBar({ pendingType, myTurn, canDraw, holdsAnswer, onDraw, onAccept }) {
  return (
    <View style={styles.row}>
      {pendingType === 'none' ? (
        <Button label="Draw" onPress={onDraw} disabled={!myTurn || !canDraw} style={styles.button} />
      ) : null}
      {(pendingType === 'draw2' || pendingType === 'aceSpades') && myTurn && holdsAnswer ? (
        <Button label="Take penalty" variant="secondary" onPress={onAccept} style={styles.button} />
      ) : null}
      {pendingType === 'skip' && myTurn && holdsAnswer ? (
        <Button label="Pass" variant="secondary" onPress={onAccept} style={styles.button} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  button: {
    minWidth: 140,
  },
});
