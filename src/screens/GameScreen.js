// Game screen: bot hand at the top, piles, active suit and status in the middle, action buttons and
// the human hand at the bottom, with a scoreboard and menu on top. When a round ends it opens the
// round summary. Android back asks before leaving the game. Animations are played by AnimationLayer
// from the store's events queue.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useGameStore, canRestartRound } from '../store/gameStore';
import { getLegalMoves } from '../engine/index.js';
import { pendingText, coinTossText } from '../store/eventText';
import { goHome, useHardwareBack } from '../utils/navigation';
import OpponentHand from '../components/OpponentHand';
import HumanHand from '../components/HumanHand';
import Piles from '../components/Piles';
import Scoreboard from '../components/Scoreboard';
import StatusText from '../components/StatusText';
import ActionBar from '../components/ActionBar';
import GameMenu from '../components/GameMenu';
import SuitPicker from '../components/SuitPicker';
import ConfirmDialog from '../components/ConfirmDialog';
import Button from '../components/Button';
import NoGame from '../components/NoGame';
import AnimationLayer from '../components/animation/AnimationLayer';
import { colors, spacing } from '../theme/theme';

const ROUND_END_PAUSE_MS = 1000; // time to see the final card before the summary opens

function turnText(game, botThinking) {
  if (game.phase !== 'playing') return 'Round over';
  if (game.currentPlayer === 'human') return 'Your turn';
  return botThinking ? 'Bot is thinking...' : "Bot's turn";
}

export default function GameScreen() {
  const game = useGameStore((s) => s.game);
  const roundStart = useGameStore((s) => s.roundStart);
  const botThinking = useGameStore((s) => s.botThinking);
  const animating = useGameStore((s) => s.animating);
  const message = useGameStore((s) => s.message);
  const banner = useGameStore((s) => s.banner);
  const difficulty = useGameStore((s) => s.difficulty);
  const canRestart = useGameStore(canRestartRound);
  const [suitCardId, setSuitCardId] = useState(null);
  const [leaving, setLeaving] = useState(false);

  const phase = game?.phase;
  const roundNumber = game?.roundNumber;
  useEffect(() => {
    if (phase !== 'roundEnd' && phase !== 'gameEnd') return undefined;
    const timer = setTimeout(() => router.push('/summary'), ROUND_END_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [phase, roundNumber]);

  useHardwareBack(useCallback(() => setLeaving(true), []));

  if (!game) return <NoGame />;

  const store = useGameStore.getState();
  const hand = game.hands.human;
  const myTurn = game.phase === 'playing' && game.currentPlayer === 'human' && !botThinking && !animating;
  const legal = myTurn ? getLegalMoves(game, 'human') : [];
  const legalIds = new Set(legal.filter((m) => m.type === 'PLAY').map((m) => m.cardId));
  const showCoinToss = game.roundNumber === 1 && game === roundStart;

  const onCardPress = (card) => {
    if (!myTurn) return;
    if (card.rank === 'J' && hand.length > 1 && legalIds.has(card.id)) {
      setSuitCardId(card.id);
      return;
    }
    store.humanPlay(card.id);
  };
  const onPickSuit = (suit) => {
    const cardId = suitCardId;
    setSuitCardId(null);
    store.humanPlay(cardId, suit);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AnimationLayer>
        <View style={styles.topBar}>
          <GameMenu
            canRestartRound={canRestart}
            onRestartRound={store.restartRound}
            onRestartGame={store.restartGame}
            onQuit={goHome}
          />
          <Scoreboard roundNumber={game.roundNumber} totals={game.totals} difficulty={difficulty} />
        </View>

        <OpponentHand count={game.hands.bot.length} />

        <View style={styles.table}>
          <Piles drawCount={game.drawPile.length} discardPile={game.discardPile} activeSuit={game.activeSuit} />
          <StatusText
            coinToss={showCoinToss ? coinTossText(game.roundStarter) : null}
            turnText={turnText(game, botThinking)}
            pendingHint={game.phase === 'playing' ? pendingText(game.pending, game.currentPlayer) : null}
            banner={banner?.text}
            message={message?.text}
          />
        </View>

        {game.phase === 'playing' ? (
          <ActionBar
            pendingType={game.pending.type}
            myTurn={myTurn}
            canDraw={legal.some((m) => m.type === 'DRAW')}
            holdsAnswer={legalIds.size > 0}
            onDraw={store.humanDraw}
            onAccept={store.acceptPending}
          />
        ) : (
          <View style={styles.summaryButton}>
            <Button label="View round summary" onPress={() => router.push('/summary')} />
          </View>
        )}
        <HumanHand cards={hand} legalIds={legalIds} myTurn={myTurn} selectedId={suitCardId} onCardPress={onCardPress} />
      </AnimationLayer>

      <SuitPicker visible={suitCardId !== null} onPick={onPickSuit} onCancel={() => setSuitCardId(null)} />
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  table: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
  },
  summaryButton: {
    alignItems: 'center',
    minHeight: 44,
  },
});
