// Round summary screen: who won and how (including stalemate), both hands revealed, points added this
// round, new totals, survival and elimination notes. Next round continues; after the last round it
// leads to the Game Over screen. Android back asks before leaving the game. After the last round
// it also shows a note if the game could not be saved to the online history.
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useGameStore } from '../store/gameStore';
import { roundWinnerText, roundEndNote, survivalNote } from '../store/eventText';
import { goHome, useHardwareBack } from '../utils/navigation';
import RevealedHand from '../components/RevealedHand';
import TotalsTable from '../components/TotalsTable';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import NoGame from '../components/NoGame';
import HistorySaveNote from '../components/HistorySaveNote';
import { colors, fontSizes, radius, spacing } from '../theme/theme';

export default function SummaryScreen() {
  // Snapshot of the finished round, so the screen does not change while it closes.
  const [game] = useState(() => useGameStore.getState().game);
  const [leaving, setLeaving] = useState(false);
  useHardwareBack(useCallback(() => setLeaving(true), []));

  const ended = game && (game.phase === 'roundEnd' || game.phase === 'gameEnd') && game.roundResult;
  if (!ended) return <NoGame text="No finished round to show" />;

  const result = game.roundResult;
  const gameOver = game.phase === 'gameEnd';
  const note = roundEndNote(result.reason);
  const survived = survivalNote(result.winner, game.totals);

  const onContinue = () => {
    if (gameOver) {
      router.replace('/gameover');
      return;
    }
    router.back();
    useGameStore.getState().nextRound();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Round {game.roundNumber}</Text>
        <Text style={styles.winner}>{roundWinnerText(result.winner, result.reason)}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}

        <View style={styles.panel}>
          <RevealedHand name="Your hand" cards={game.hands.human} points={result.points.human} />
          <RevealedHand name="Bot hand" cards={game.hands.bot} points={result.points.bot} />
        </View>

        <TotalsTable totals={game.totals} roundPoints={result.points} eliminated={game.eliminated} />

        {survived ? <Text style={styles.note}>{survived}</Text> : null}
        {gameOver ? <HistorySaveNote /> : null}
        {result.eliminated.map((player) => (
          <Text key={player} style={styles.eliminated}>
            {player === 'human' ? 'You reached 502 and are eliminated.' : 'The bot reached 502 and is eliminated.'}
          </Text>
        ))}

        <Button label={gameOver ? 'See final result' : 'Next round'} onPress={onContinue} />
      </ScrollView>
      <ConfirmDialog
        visible={leaving}
        title="Leave game?"
        message="You can resume this game from Home."
        confirmLabel="Leave"
        onConfirm={() => {
          setLeaving(false);
          goHome();
        }}
        onCancel={() => setLeaving(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: fontSizes.heading,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  winner: {
    fontSize: fontSizes.large,
    fontWeight: '600',
    color: colors.accent,
    textAlign: 'center',
  },
  note: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  panel: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  eliminated: {
    fontSize: fontSizes.body,
    fontWeight: '600',
    color: colors.error,
    textAlign: 'center',
  },
});
