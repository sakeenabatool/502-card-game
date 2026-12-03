// Yes/no confirmation dialog, used before Restart round, Restart game, Quit and leaving a game.
import { StyleSheet, Text, View } from 'react-native';
import Dialog from './Dialog';
import Button from './Button';
import { colors, fontSizes, spacing } from '../theme/theme';

export default function ConfirmDialog({ visible, title, message, confirmLabel, onConfirm, onCancel }) {
  return (
    <Dialog visible={visible} title={title} onRequestClose={onCancel}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.row}>
        <Button label="Cancel" variant="secondary" onPress={onCancel} style={styles.button} />
        <Button label={confirmLabel} onPress={onConfirm} style={styles.button} />
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  message: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
  },
});
