// Bot vs bot simulation: runMatch plays one full game between two bots, runTournament plays many
// and reports win counts and average rounds per game. Bots only ever see a BotView.

import { startGame, applyAction } from '../engine/index.js';
import { buildBotView } from './botView.js';

const MAX_ACTIONS = 100000;
// Bot A always sits in the 'human' seat and bot B in the 'bot' seat; the coin toss picks the starter.
const SEATS = { human: 'A', bot: 'B' };

/** True if the action is one of the legal moves in the view. */
export function isLegalChoice(view, action) {
  return Boolean(action) && view.legalMoves.some(
    (m) => m.type === action.type && m.cardId === action.cardId && m.chosenSuit === action.chosenSuit,
  );
}

/**
 * Plays one full game. Round transitions (NEXT_ROUND) are handled here, not by the bots.
 * @param {import('./randomBot').Bot} botA
 * @param {import('./randomBot').Bot} botB
 * @param {number} seed
 * @returns {{winner:'A'|'B', rounds:number, actions:number, totals:{A:number, B:number}}}
 */
export function runMatch(botA, botB, seed) {
  const bots = { human: botA, bot: botB };
  let state = startGame(seed);
  let actions = 0;
  while (state.phase !== 'gameEnd') {
    if (state.phase === 'roundEnd') {
      state = applyAction(state, { type: 'NEXT_ROUND' }).state;
      continue;
    }
    const player = state.currentPlayer;
    const view = buildBotView(state, player);
    const action = bots[player](view);
    if (!isLegalChoice(view, action)) {
      throw new Error(`Bot ${SEATS[player]} chose an illegal action: ${JSON.stringify(action)}`);
    }
    state = applyAction(state, { ...action, player }).state;
    actions += 1;
    if (actions > MAX_ACTIONS) throw new Error(`runMatch: seed ${seed} did not finish`);
  }
  return {
    winner: SEATS[state.gameWinner],
    rounds: state.roundNumber,
    actions,
    totals: { A: state.totals.human, B: state.totals.bot },
  };
}

/**
 * Plays `games` matches with seeds 1..games.
 * @param {import('./randomBot').Bot} botA
 * @param {import('./randomBot').Bot} botB
 * @param {number} games
 * @returns {{games:number, winsA:number, winsB:number, averageRounds:number}}
 */
export function runTournament(botA, botB, games) {
  let winsA = 0;
  let totalRounds = 0;
  for (let seed = 1; seed <= games; seed += 1) {
    const result = runMatch(botA, botB, seed);
    if (result.winner === 'A') winsA += 1;
    totalRounds += result.rounds;
  }
  return { games, winsA, winsB: games - winsA, averageRounds: games ? totalRounds / games : 0 };
}
