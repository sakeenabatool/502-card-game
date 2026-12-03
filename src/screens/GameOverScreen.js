// Game Over screen: the winner, final totals, rounds played, Play again (same difficulty) and
// Back to Home. Android back goes Home, since the game is already finished. Shows a note if the
// game could not be saved to the online history.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGameStore } from '../store/gameStore';
import { goHome, goToGame, useHardwareBack } from '../utils/navigation';
import TotalsTable from '../components/TotalsTable';
import Button from '../components/Button';
import NoGame from '../components/NoGame';
import HistorySaveNote from '../components/HistorySaveNote';
import { colors, fontSizes, spacing } from '../theme/theme';

export default function GameOverScreen() {
  // Snapshot of the finished game, so the screen does not change while Play again closes it.
  const [game] = useState(() => useGameStore.getState().game);
  const difficulty = useGameStore((s) => s.difficulty);
  useHardwareBack(goHome);

  if (!game || game.phase !== 'gameEnd') return <NoGame text="No finished game to show" />;

  const won = game.gameWinner === 'human';
  const playAgain = () => {
    goToGame();
    useGameStore.getState().startNewGame(difficulty);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={styles.title}>{won ? 'You won' : 'The bot won'}</Text>
        <Text style={styles.subtitle}>
          {won ? 'The bot reached 502 points.' : 'You reached 502 points.'}
        </Text>
        <Text style={styles.meta}>
          Rounds played: {game.roundNumber} · Difficulty: {difficulty}
        </Text>
        <TotalsTable totals={game.totals} eliminated={game.eliminated} />
        <HistorySaveNote />
        <View style={styles.buttons}>
          <Button label="Play again" onPress={playAgain} />
          <Button label="Back to Home" variant="secondary" onPress={goHome} />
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
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: fontSizes.title * 0.7,
    fontWeight: '800',
    color: colors.accent,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSizes.large,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  meta: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  buttons: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
