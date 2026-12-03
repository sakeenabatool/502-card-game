// Suit picker shown after tapping a Jack: the player names the suit the bot must follow.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Dialog from './Dialog';
import Button from './Button';
import SuitIcon from './SuitIcon';
import { SUIT_NAMES } from '../store/eventText';
import { colors, fontSizes, radius, spacing } from '../theme/theme';

const SUITS = ['H', 'D', 'C', 'S'];

export default function SuitPicker({ visible, onPick, onCancel }) {
  return (
    <Dialog visible={visible} title="Name a suit" onRequestClose={onCancel}>
      <View style={styles.grid}>
        {SUITS.map((suit) => (
          <Pressable
            key={suit}
            onPress={() => onPick(suit)}
            accessibilityRole="button"
            accessibilityLabel={SUIT_NAMES[suit]}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <SuitIcon suit={suit} size={32} />
            <Text style={styles.name}>{SUIT_NAMES[suit]}</Text>
          </Pressable>
        ))}
      </View>
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  option: {
    width: '46%',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  pressed: {
    borderColor: colors.accent,
  },
  name: {
    fontSize: fontSizes.body,
    color: colors.textPrimary,
  },
});
