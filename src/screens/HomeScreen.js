// Home screen: title, Easy or Medium difficulty selector, Start game and History buttons, and a
// Resume game button when a valid saved game is on the device. Coming back to Home ends any game
// still in the store (its save is kept) and checks for a saved game again.
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import Button from '../components/Button';
import SegmentedControl from '../components/SegmentedControl';
import { useGameStore } from '../store/gameStore';
import { loadSavedGame } from '../services/savedGame';
import { colors, spacing, fontSizes } from '../theme/theme';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
];

export default function HomeScreen() {
  const [difficulty, setDifficulty] = useState(() => useGameStore.getState().difficulty);
  const [saved, setSaved] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (useGameStore.getState().game) useGameStore.getState().quit();
      loadSavedGame().then((save) => {
        if (active) setSaved(save);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const start = () => {
    setSaved(null);
    useGameStore.getState().startNewGame(difficulty);
    router.push('/game');
  };

  const resume = () => {
    if (!saved || !useGameStore.getState().resumeGame(saved)) {
      setSaved(null);
      return;
    }
    router.push('/game');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <Text style={styles.title}>502</Text>
        <Text style={styles.subtitle}>Shed your cards. Stay under 502.</Text>
        <View style={styles.controls}>
          <Text style={styles.label}>Bot difficulty</Text>
          <SegmentedControl options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
          <View style={styles.startRow}>
            <Button label="Start game" onPress={start} style={styles.grow} />
            {saved ? <Button label="Resume game" variant="secondary" onPress={resume} style={styles.grow} /> : null}
          </View>
          {saved ? (
            <Text style={styles.savedNote}>
              Saved game: round {saved.game.roundNumber}, {saved.difficulty}
            </Text>
          ) : null}
          <Button label="History" variant="secondary" onPress={() => router.push('/history')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    fontSize: fontSizes.title,
    fontWeight: '800',
    color: colors.accent,
    letterSpacing: 2,
  },
  subtitle: {
    marginTop: spacing.sm,
    fontSize: fontSizes.body,
    color: colors.textSecondary,
  },
  controls: {
    marginTop: spacing.xl,
    width: '100%',
    maxWidth: 300,
    gap: spacing.sm,
  },
  label: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
  },
  startRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  grow: {
    flex: 1,
  },
  savedNote: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
