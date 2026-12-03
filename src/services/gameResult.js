// Game history data, as pure functions (no Firebase): builds the history record from a finished
// game, checks records read back from storage or Firestore, works out the stats (games, wins,
// losses) and formats the date shown on the History screen.

/**
 * Points both players scored in one round.
 * @typedef {{round:number, human:number, bot:number}} RoundPoints
 */

/**
 * A finished game as written to the 'games' collection. Firestore adds uid and finishedAt; `id` is
 * the document id (set on the client, so a retried write never creates a second copy).
 * @typedef {Object} GameResult
 * @property {string} id
 * @property {'human'|'bot'} winner
 * @property {'easy'|'medium'} difficulty
 * @property {number} humanTotal
 * @property {number} botTotal
 * @property {number} roundsPlayed
 * @property {RoundPoints[]} rounds
 * @property {number} playedAt        Time the game ended on the device (ms since 1970).
 */

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value) => Number.isInteger(value) && value >= 0;
const isRound = (r) => isObject(r) && Number.isInteger(r.round) && r.round >= 1 && isCount(r.human) && isCount(r.bot);

/** Returns a list of round points, or null if any entry is malformed. */
export function readRounds(rounds) {
  if (!Array.isArray(rounds) || !rounds.every(isRound)) return null;
  return rounds.map(({ round, human, bot }) => ({ round, human, bot }));
}

/** A new random document id for a game result. */
export function createResultId(now = Date.now(), rng = Math.random) {
  return `${now.toString(36)}-${Math.floor(rng() * 2 ** 32).toString(36)}`;
}

/**
 * Converts the final game state into the history record.
 * @param {{game: import('../engine/types').GameState, difficulty: string, rounds: RoundPoints[],
 *   id: string, playedAt: number}} input
 * @returns {GameResult|null}  null if the game has not ended.
 */
export function buildGameResult({ game, difficulty, rounds, id, playedAt }) {
  if (!game || game.phase !== 'gameEnd' || !game.gameWinner) return null;
  return {
    id,
    winner: game.gameWinner,
    difficulty,
    humanTotal: game.totals.human,
    botTotal: game.totals.bot,
    roundsPlayed: game.roundNumber,
    rounds: readRounds(rounds) ?? [],
    playedAt,
  };
}

/** True if the value is a complete, well-formed GameResult (used for the retry queue). */
export function isValidGameResult(result) {
  return (
    isObject(result) &&
    typeof result.id === 'string' && result.id.length > 0 &&
    (result.winner === 'human' || result.winner === 'bot') &&
    (result.difficulty === 'easy' || result.difficulty === 'medium') &&
    isCount(result.humanTotal) &&
    isCount(result.botTotal) &&
    Number.isInteger(result.roundsPlayed) && result.roundsPlayed >= 1 &&
    readRounds(result.rounds) !== null &&
    typeof result.playedAt === 'number' && Number.isFinite(result.playedAt)
  );
}

/**
 * Turns a Firestore document into a history entry, or null if it is malformed.
 * @param {string} id
 * @param {Object} data  Document data; finishedAt is a Firestore Timestamp (or missing while pending).
 */
export function readHistoryEntry(id, data) {
  const entry = { ...data, id };
  if (!isValidGameResult(entry)) return null;
  const finishedAt = typeof data.finishedAt?.toMillis === 'function' ? data.finishedAt.toMillis() : null;
  return {
    id,
    winner: entry.winner,
    difficulty: entry.difficulty,
    humanTotal: entry.humanTotal,
    botTotal: entry.botTotal,
    roundsPlayed: entry.roundsPlayed,
    rounds: readRounds(entry.rounds),
    playedAt: entry.playedAt,
    finishedAt,
  };
}

/** Games played, wins and losses (for the human) in a list of results. */
export function computeStats(games) {
  const wins = games.filter((g) => g.winner === 'human').length;
  return { played: games.length, wins, losses: games.length - wins };
}

const pad = (n) => String(n).padStart(2, '0');

/** Local date and time as "YYYY-MM-DD HH:MM". */
export function formatPlayedAt(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
