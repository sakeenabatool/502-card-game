// Simple centered modal panel with a dimmed backdrop. The base for the suit picker, the
// confirmation dialogs and the game menu. Works the same on Android, iOS and web.
import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radius, spacing } from '../theme/theme';

export default function Dialog({ visible, title, onRequestClose, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
      <View style={styles.root}>
        <View style={styles.backdrop} />
        <View style={styles.panel}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
    opacity: 0.45,
  },
  panel: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: fontSizes.large,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
});
