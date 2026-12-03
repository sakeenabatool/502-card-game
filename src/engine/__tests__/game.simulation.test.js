// Plays 2000 seeded games between two random legal-move players and checks that every game
// finishes without errors and the state stays valid after every action.
import { startGame, applyAction, getLegalMoves } from '..';
import { mulberry32 } from '../cards';
import { checkInvariants } from './helpers';

const GAMES = 2000;
const MAX_ACTIONS = 50000;

function playRandomGame(seed) {
  const rng = mulberry32(seed * 7919 + 17);
  let state = startGame(seed);
  let actions = 0;
  while (state.phase !== 'gameEnd') {
    const moves = getLegalMoves(state, state.currentPlayer);
    if (moves.length === 0) throw new Error(`seed ${seed}: no legal moves in phase ${state.phase}`);
    const move = moves[Math.floor(rng() * moves.length)];
    state = applyAction(state, { ...move, player: state.currentPlayer }).state;
    checkInvariants(state);
    actions += 1;
    if (actions > MAX_ACTIONS) throw new Error(`seed ${seed}: game did not finish`);
  }
  return state;
}

describe('random play simulation', () => {
  it(`finishes ${GAMES} seeded games with a valid state throughout`, () => {
    for (let seed = 1; seed <= GAMES; seed += 1) {
      const end = playRandomGame(seed);
      const loser = end.gameWinner === 'human' ? 'bot' : 'human';
      expect(end.eliminated[end.gameWinner]).toBe(false);
      expect(end.eliminated[loser]).toBe(true);
      expect(end.totals[loser]).toBeGreaterThanOrEqual(502);
    }
  });
});
