// Game store (zustand): wraps the engine for the UI. Holds the game state, an events queue for
// animations, short notices, and runs the bot's turns after a think delay. Human input is ignored
// when it is not the human's turn, while the bot thinks, during an animation or after the round.
// After every action the game is saved on the device so it can be resumed from Home. The bot runner
// cannot get stuck: invalid bot actions fall back to a random legal move, waits survive the app
// going to the background, and the bot is woken again when the app becomes active. When a game
// ends it is sent to the Firestore history in the background (historySave tracks the result).

import { AppState } from 'react-native';
import { create } from 'zustand';
import { startGame, applyAction, getLegalMoves, redealRound } from '../engine/index.js';
import { buildBotView } from '../bot/botView.js';
import { createBot } from '../bot/heuristicBot.js';
import { thinkDelayMs } from '../bot/thinkDelay.js';
import { isLegalChoice } from '../bot/simulate.js';
import { describeAutoEvents } from './eventText.js';
import { resumableWait } from './resumableWait.js';
import { buildSave, validateSave } from '../services/saveValidation.js';
import { writeSavedGame, clearSavedGame } from '../services/savedGame.js';
import { buildGameResult, createResultId } from '../services/gameResult.js';
import { saveGameResult } from '../services/historyService.js';

export const MESSAGES = {
  illegalCard: 'You cannot play that card',
  chooseSuit: 'Choose a suit for the Jack',
  cannotDraw: 'You cannot draw now',
  error: 'Something went wrong, please try again',
};
const MESSAGE_MS = 1800;
const BANNER_MS = 2600;
const MAX_QUEUED_EVENTS = 200;
const ROUND_START_PAUSE_MS = 1200; // extra wait before the bot's first move of a round, so the deal and coin toss can be read
const IDLE_WAIT_MAX_MS = 1500; // the bot never waits longer than this for an animation to finish

let bot = null; // the current bot function; kept outside the rendered state
let botSeed = 0; // seed the bot was created with, saved so a resumed game gets the same kind of bot
let nextEventId = 1;
let noticeId = 0;

const randomSeed = () => Math.floor(Math.random() * 2147483647);
const isBotTurn = (game) => Boolean(game) && game.phase === 'playing' && game.currentPlayer === 'bot';
const randomLegalMove = (view) => view.legalMoves[Math.floor(Math.random() * view.legalMoves.length)];

/** Asks the bot for a move. If it throws or returns an illegal move, a random legal move is used. */
function chooseBotAction(view) {
  let action = null;
  try {
    action = bot ? bot(view) : null;
  } catch (error) {
    console.warn('Bot failed to choose a move:', error?.message ?? error);
  }
  if (isLegalChoice(view, action)) return action;
  console.warn('Bot returned an invalid action, playing a random legal move instead:', JSON.stringify(action));
  return randomLegalMove(view);
}

/** True when Restart round is allowed: a round is in progress and nobody has moved in it yet. */
export function canRestartRound(store) {
  return Boolean(store.game) && store.game.phase === 'playing' && store.game === store.roundStart;
}

/** True when the human may act right now (taps are ignored otherwise). */
export function humanCanAct(store) {
  const { game } = store;
  return (
    Boolean(game) && game.phase === 'playing' && game.currentPlayer === 'human' &&
    !store.botThinking && !store.animating
  );
}

export const useGameStore = create((set, get, api) => {
  function showNotice(key, text, ms) {
    noticeId += 1;
    const id = noticeId;
    set({ [key]: { id, text } });
    setTimeout(() => {
      if (get()[key]?.id === id) set({ [key]: null });
    }, ms);
  }

  /** Saves the game after an action; a finished game removes the save instead. */
  function persist() {
    const { game, difficulty, roundStart } = get();
    if (!game) return;
    if (game.phase === 'gameEnd') {
      clearSavedGame();
      return;
    }
    writeSavedGame(buildSave({ game, difficulty, botSeed, atRoundStart: game === roundStart, rounds: get().rounds }));
  }

  /** Sends the finished game to the history in Firestore (in the background, never blocking play). */
  function saveHistory() {
    const { game, difficulty, rounds, token } = get();
    const record = buildGameResult({ game, difficulty, rounds, id: createResultId(), playedAt: Date.now() });
    if (!record) return;
    set({ historySave: 'saving' });
    saveGameResult(record)
      .catch(() => false)
      .then((saved) => {
        if (get().token === token) set({ historySave: saved ? 'saved' : 'failed' });
      });
  }

  /**
   * Applies an action to the engine, queues its events, saves the game and starts the bot if it is
   * its turn. With `quiet`, a rejected action shows no message (used for bot moves).
   */
  function apply(action, { quiet = false } = {}) {
    let result;
    try {
      result = applyAction(get().game, action);
    } catch {
      if (!quiet) showNotice('message', MESSAGES.error, MESSAGE_MS);
      return false;
    }
    const queued = result.events.map((event) => ({ ...event, id: nextEventId++ }));
    const started = result.events.some((event) => event.type === 'roundStarted');
    const finishedRounds = result.events
      .filter((event) => event.type === 'roundEnded')
      .map((event) => ({ round: result.state.roundNumber, human: event.points.human, bot: event.points.bot }));
    set({
      game: result.state,
      rounds: get().rounds.concat(finishedRounds),
      events: get().events.concat(queued).slice(-MAX_QUEUED_EVENTS),
      ...(started ? { roundStart: result.state } : {}),
    });
    const autoText = describeAutoEvents(result.events);
    if (autoText) showNotice('banner', autoText, BANNER_MS);
    persist();
    if (result.events.some((event) => event.type === 'gameEnded')) saveHistory();
    runBotTurns();
    return true;
  }

  /** Waits until no animation runs, but never longer than IDLE_WAIT_MAX_MS. */
  function waitUntilIdle() {
    if (!get().animating) return Promise.resolve();
    let unsubscribe = () => {};
    const idle = new Promise((resolve) => {
      unsubscribe = api.subscribe((state) => {
        if (!state.animating) resolve();
      });
    });
    return Promise.race([idle, resumableWait(IDLE_WAIT_MAX_MS)]).finally(() => unsubscribe());
  }

  /** Plays the bot's turns (it can have several in a row after a skip). Stops if the game changes. */
  async function runBotTurns() {
    const { token } = get();
    if (get().botThinking || !isBotTurn(get().game)) return;
    set({ botThinking: true });
    try {
      while (get().token === token && isBotTurn(get().game)) {
        if (get().game === get().roundStart) await resumableWait(ROUND_START_PAUSE_MS);
        await resumableWait(thinkDelayMs());
        await waitUntilIdle();
        if (get().token !== token || !isBotTurn(get().game)) return;
        const view = buildBotView(get().game, 'bot');
        if (apply({ ...chooseBotAction(view), player: 'bot' }, { quiet: true })) continue;
        console.warn('Bot move was rejected by the engine, playing a random legal move instead.');
        if (!apply({ ...randomLegalMove(view), player: 'bot' })) break;
      }
    } finally {
      if (get().token === token) set({ botThinking: false });
    }
  }

  function resetWith(game, extra) {
    set({
      game,
      roundStart: game,
      // The engine has no event for a freshly created game, so queue one here for the deal animation.
      events: [{ type: 'roundStarted', roundNumber: game.roundNumber, starter: game.roundStarter, id: nextEventId++ }],
      botThinking: false,
      animating: false,
      message: null,
      rounds: [],
      historySave: null,
      token: get().token + 1,
      ...extra,
    });
  }

  return {
    game: null,
    roundStart: null,
    difficulty: 'medium',
    events: [],
    botThinking: false,
    animating: false,
    message: null, // {id, text}: brief plain-text message, for example an illegal tap
    banner: null, // {id, text}: auto-applied penalty, skip or coin toss
    token: 0, // changes on new game, restart and quit so a running bot turn stops
    rounds: [], // points per finished round of this game, for the history record
    historySave: null, // null, 'saving', 'saved' or 'failed': saving the finished game to history

    /** Starts a new game; any saved game is discarded (the new one is saved after its first move). */
    startNewGame(difficulty = get().difficulty, seed = randomSeed()) {
      const game = startGame(seed);
      botSeed = (seed ^ 0x5bd1e995) >>> 0;
      bot = createBot(difficulty, botSeed);
      clearSavedGame();
      resetWith(game, { difficulty });
      runBotTurns();
    },

    /**
     * Continues a saved game. The save is validated again; returns false if it is not usable.
     * @param {import('../services/saveValidation').SavedGame} save
     */
    resumeGame(save) {
      const checked = validateSave(save);
      if (!checked) return false;
      botSeed = checked.botSeed;
      bot = createBot(checked.difficulty, botSeed);
      // No deal animation on resume: the cards are already on the table.
      resetWith(checked.game, {
        difficulty: checked.difficulty,
        rounds: checked.rounds,
        roundStart: checked.atRoundStart ? checked.game : null,
        events: [],
      });
      runBotTurns();
      return true;
    },

    /** Restarts the bot runner if it is the bot's turn and it is not running (used when the app returns). */
    wakeBot() {
      runBotTurns();
    },

    humanPlay(cardId, chosenSuit) {
      const store = get();
      if (!humanCanAct(store)) return false;
      const moves = getLegalMoves(store.game, 'human').filter((m) => m.type === 'PLAY' && m.cardId === cardId);
      if (moves.length === 0) {
        showNotice('message', MESSAGES.illegalCard, MESSAGE_MS);
        return false;
      }
      const needsSuit = moves.some((m) => m.chosenSuit);
      if (needsSuit && !moves.some((m) => m.chosenSuit === chosenSuit)) {
        showNotice('message', MESSAGES.chooseSuit, MESSAGE_MS);
        return false;
      }
      return apply({ type: 'PLAY', cardId, player: 'human', ...(needsSuit ? { chosenSuit } : {}) });
    },

    humanDraw() {
      const store = get();
      if (!humanCanAct(store)) return false;
      const canDraw = store.game.pending.type === 'none' &&
        getLegalMoves(store.game, 'human').some((m) => m.type === 'DRAW');
      if (!canDraw) {
        showNotice('message', MESSAGES.cannotDraw, MESSAGE_MS);
        return false;
      }
      return apply({ type: 'DRAW', player: 'human' });
    },

    /** Take the pending penalty, or pass on a pending skip. */
    acceptPending() {
      const store = get();
      if (!humanCanAct(store) || store.game.pending.type === 'none') return false;
      return apply({ type: 'DRAW', player: 'human' });
    },

    nextRound() {
      if (get().game?.phase !== 'roundEnd') return false;
      return apply({ type: 'NEXT_ROUND' });
    },

    /** Abandons the current game and starts a fresh one with the same difficulty. */
    restartGame() {
      get().startNewGame(get().difficulty);
    },

    restartRound() {
      const store = get();
      if (!canRestartRound(store)) return false;
      clearSavedGame();
      resetWith(redealRound(store.game, randomSeed()), { rounds: store.rounds });
      showNotice('banner', 'Round restarted with a new deal.', BANNER_MS);
      runBotTurns();
      return true;
    },

    /** Leaves the game. The save is kept, so the game can be resumed from Home. */
    quit() {
      bot = null;
      set({
        game: null, roundStart: null, events: [], rounds: [], historySave: null,
        botThinking: false, animating: false, token: get().token + 1,
      });
    },

    /** Returns all queued events and clears the queue (for the UI animation layer). */
    takeEvents() {
      const { events } = get();
      set({ events: [] });
      return events;
    },

    setAnimating(animating) {
      set({ animating: Boolean(animating) });
    },
  };
});

// When the app comes back from the background, make sure a bot turn that is due gets played.
try {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') useGameStore.getState().wakeBot();
  });
} catch {
  // AppState is not available here; the clock-based waits still finish the bot turn.
}
