// History screen: the player's past games from Firestore, newest first, under a stats header (games
// played, wins, losses). Each row shows the date, winner, difficulty and final scores; tapping a row
// shows the points of every round. Has loading, empty and error (with Retry) states.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Button from '../components/Button';
import { fetchHistory, fetchStats } from '../services/historyService';
import { computeStats, formatPlayedAt } from '../services/gameResult';
import { colors, fontSizes, radius, spacing } from '../theme/theme';

/** Loads the games and the stats together. Neither call throws. */
const loadAll = () => Promise.all([fetchHistory(), fetchStats()]);

function StatsHeader({ stats }) {
  const items = [
    ['Games', stats.played],
    ['Wins', stats.wins],
    ['Losses', stats.losses],
  ];
  return (
    <View style={styles.stats}>
      {items.map(([label, value]) => (
        <View key={label} style={styles.stat}>
          <Text style={styles.statValue}>{value}</Text>
          <Text style={styles.statLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function GameRow({ game, expanded, onPress }) {
  const won = game.winner === 'human';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.rowTop}>
        <Text style={styles.date}>{formatPlayedAt(game.playedAt)}</Text>
        <Text style={styles.difficulty}>{game.difficulty === 'easy' ? 'Easy' : 'Medium'}</Text>
      </View>
      <View style={styles.rowTop}>
        <Text style={[styles.winner, !won && styles.lost]}>{won ? 'You won' : 'Bot won'}</Text>
        <Text style={styles.score}>
          You {game.humanTotal} - Bot {game.botTotal}
        </Text>
      </View>
      {expanded ? (
        <View style={styles.rounds}>
          {game.rounds.length === 0 ? <Text style={styles.roundText}>No round details</Text> : null}
          {game.rounds.map((r) => (
            <View key={r.round} style={styles.roundRow}>
              <Text style={styles.roundText}>Round {r.round}</Text>
              <Text style={styles.roundText}>
                You {r.human} - Bot {r.bot}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.hint}>
          {game.roundsPlayed} round{game.roundsPlayed === 1 ? '' : 's'}. Tap for round points.
        </Text>
      )}
    </Pressable>
  );
}

export default function HistoryScreen() {
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'ready'
  const [games, setGames] = useState([]);
  const [stats, setStats] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const show = useCallback(([history, counted]) => {
    if (!history.ok) {
      setStatus('error');
      return;
    }
    setGames(history.games);
    setStats(counted ?? computeStats(history.games)); // count the list if the Firestore count failed
    setStatus('ready');
  }, []);

  useEffect(() => {
    let active = true;
    loadAll().then((data) => {
      if (active) show(data);
    });
    return () => {
      active = false;
    };
  }, [show]);

  const retry = () => {
    setStatus('loading');
    loadAll().then(show);
  };

  let body;
  if (status === 'loading') {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.info}>Loading history...</Text>
      </View>
    );
  } else if (status === 'error') {
    body = (
      <View style={styles.center}>
        <Text style={styles.info}>Could not load history. Check your connection and try again.</Text>
        <Button label="Retry" onPress={retry} />
      </View>
    );
  } else {
    body = (
      <FlatList
        data={games}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={<StatsHeader stats={stats} />}
        ListEmptyComponent={<Text style={styles.info}>No games yet. Finished games will appear here.</Text>}
        renderItem={({ item }) => (
          <GameRow
            game={item}
            expanded={expandedId === item.id}
            onPress={() => setExpandedId(expandedId === item.id ? null : item.id)}
          />
        )}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Text style={styles.title}>History</Text>
        <Button label="Back" variant="secondary" onPress={() => router.back()} />
      </View>
      {body}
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  title: {
    fontSize: fontSizes.heading,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  info: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  list: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: fontSizes.large,
    fontWeight: '800',
    color: colors.accentText,
  },
  statLabel: {
    fontSize: fontSizes.small,
    color: colors.accentText,
  },
  row: {
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: {
    backgroundColor: colors.divider,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
  },
  difficulty: {
    fontSize: fontSizes.small,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  winner: {
    fontSize: fontSizes.body,
    fontWeight: '700',
    color: colors.accent,
  },
  lost: {
    color: colors.error,
  },
  score: {
    fontSize: fontSizes.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  hint: {
    fontSize: fontSizes.small,
    color: colors.textMuted,
  },
  rounds: {
    marginTop: spacing.xs,
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    paddingTop: spacing.xs,
    gap: 2,
  },
  roundRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  roundText: {
    fontSize: fontSizes.small,
    color: colors.textPrimary,
  },
});
