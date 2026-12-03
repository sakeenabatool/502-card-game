// Plain-text note shown after a game ends when it could not be saved to the online history.
// The game stays in a retry queue and is sent again on the next app launch.
import { StyleSheet, Text } from 'react-native';
import { useGameStore } from '../store/gameStore';
import { colors, fontSizes } from '../theme/theme';

export const HISTORY_SAVE_FAILED = 'Could not save this game to history';

export default function HistorySaveNote() {
  const failed = useGameStore((s) => s.historySave === 'failed');
  if (!failed) return null;
  return <Text style={styles.text}>{HISTORY_SAVE_FAILED}</Text>;
}

const styles = StyleSheet.create({
  text: {
    fontSize: fontSizes.body,
    color: colors.error,
    textAlign: 'center',
  },
});
