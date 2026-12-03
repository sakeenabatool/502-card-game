// Command line simulation (npm run simulate): 1000-game tournaments between the random bot and the
// easy and medium heuristic bots, printing win rates and average rounds per game.
import { createRandomBot } from '../src/bot/randomBot.js';
import { createBot } from '../src/bot/heuristicBot.js';
import { runTournament } from '../src/bot/simulate.js';

const GAMES = 1000;
const makers = {
  random: (seed) => createRandomBot(seed),
  easy: (seed) => createBot('easy', seed),
  medium: (seed) => createBot('medium', seed),
};
const pairings = [
  ['random', 'random'],
  ['easy', 'random'],
  ['medium', 'easy'],
  ['medium', 'random'],
];

for (const [a, b] of pairings) {
  const started = Date.now();
  const r = runTournament(makers[a](101), makers[b](202), GAMES);
  const pct = ((r.winsA / r.games) * 100).toFixed(1);
  console.log(
    `${a.padEnd(6)} vs ${b.padEnd(6)}  ${a} wins ${r.winsA}/${r.games} (${pct}%)  ` +
      `avg rounds ${r.averageRounds.toFixed(2)}  ${Date.now() - started} ms`,
  );
}
