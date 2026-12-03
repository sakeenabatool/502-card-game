// Face-down card: a flat accent-colored back with a plain inner frame, used for the bot hand and draw pile.
import { StyleSheet, View } from 'react-native';
import { colors, radius, cardSize } from '../theme/theme';

export default function CardBack({ width = cardSize.hand, style }) {
  return (
    <View style={[styles.back, { width, height: width * cardSize.ratio }, style]}>
      <View style={styles.frame} />
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.card,
    padding: 3,
  },
  frame: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.card,
    borderRadius: radius.sm - 2,
  },
});
