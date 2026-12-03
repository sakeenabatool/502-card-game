// Segmented buttons for picking one option (used for the difficulty on Home). The selected
// segment is filled with the solid accent color.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSizes, radius, spacing } from '../theme/theme';

export default function SegmentedControl({ options, value, onChange }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[
              styles.segment,
              index > 0 && styles.divider,
              selected && styles.selected,
            ]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  divider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.accent,
  },
  selected: {
    backgroundColor: colors.accent,
  },
  label: {
    fontSize: fontSizes.body,
    fontWeight: '600',
    color: colors.accent,
  },
  selectedLabel: {
    color: colors.accentText,
  },
});
