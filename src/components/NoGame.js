// Fallback shown when a game screen is opened without a matching game in the store (for example a
// deep link or a finished game), so stale state is never displayed.
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from './Button';
import { goHome } from '../utils/navigation';
import { colors, fontSizes, spacing } from '../theme/theme';

export default function NoGame({ text = 'No game in progress' }) {
  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.text}>{text}</Text>
      <Button label="Back to Home" onPress={goHome} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  text: {
    fontSize: fontSizes.large,
    color: colors.textSecondary,
  },
});
