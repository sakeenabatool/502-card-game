# 502 - Project Files and Viva Notes

This document explains every file in the project, how a turn moves through the code, why each
package is installed, and short answers to likely viva questions. It is for the developer only;
the app itself has no rules screen or guide.

Contents:

1. How to play 502
2. Architecture in one picture
3. Turn flow
4. Every file in the project
5. Why each package is in package.json
6. Likely viva questions with short answers

---

## 1. How to play 502

502 is a card-shedding game. In this app it is always you against one bot.

**Goal.** Get rid of your cards before the bot does. Cards left in your hand at the end of a round
become points against you. Points add up over the rounds, and whoever reaches 502 points first is
out. The player still under 502 wins the game.

**Setting up a round.**
- A normal 52-card deck is shuffled and each player gets 7 cards.
- One card is turned up to start the discard pile, and the rest become the draw pile.
- If that start card is a 2, an 8, a Jack, any Ace or the 7 of Hearts, it goes to the bottom of
  the deck and another card is turned up. A round always starts on a plain card.
- In round 1 a coin toss decides who starts. After that, the winner of the last round starts.

**Your turn.** You do exactly one thing:
- **Play** one card that matches the top card by suit or by value, or
- **Draw** one card. Your turn ends at once, and you cannot play the drawn card until your next
  turn. You may draw even if you could play.

**Special cards.**

| Card | What it does | How to answer it |
|------|--------------|------------------|
| 2 | The other player must draw 2. | Play another 2: the total grows by 2 (2, 4, 6, 8) and passes back. Whoever cannot or will not add a 2 draws the whole total. |
| Ace of Spades | The other player must draw 5. | Play any other Ace: the 5 passes back and never grows. |
| 8 | The other player is skipped (no draw). | Play another 8: now the first player is skipped instead. |
| Jack | Wild: playable on any card. You name a suit and the other player must follow it. | Follow the suit, play another Jack, play the 7 of Hearts, or draw. |
| 7 of Hearts | Wild: ends the round at once and you win it, even with cards left. Those cards still count against you. | It cannot be answered. |

**Penalties come first.** When a 2, Ace of Spades or 8 effect is waiting for you, you may only
answer with the same type of card (a 2, an Ace, an 8) or accept it. A Jack or the 7 of Hearts
cannot be played while something is pending. If you hold no answer, the penalty happens
automatically.

**End of a round.** A round ends when someone plays their last card or plays the 7 of Hearts.
If the last card is a 2 or the Ace of Spades, the other player still draws the penalty before
scoring and cannot answer it. A Jack as the last card needs no suit.

**Scoring.**

| Card | Points |
|------|--------|
| 7 of Hearts, Ace of Spades | 100 |
| 2, 8, Jack | 30 |
| Ace of Hearts, Diamonds, Clubs | 20 |
| 10, Queen, King | 10 |
| 3, 4, 5, 6, 9 and the other 7s | 5 |

Example: holding the Ace of Spades, Jack of Diamonds and 4 of Clubs costs 100 + 30 + 5 = 135.

**Running out of cards.** If the draw pile is empty, all discards except the top card are
shuffled into a new draw pile. If there is still not enough, you draw what there is. If neither
player can draw or play on consecutive turns, the round ends: the lower hand wins it, and on a tie
the player who did not start the round wins.

**Elimination.** After each round, a player with 502 or more is out, except the round winner,
who is safe that round even past 502. The game ends when one player is left.

---

## 2. Architecture in one picture

```
 app/ (routes)  ->  src/screens  ->  src/components
                         |                 |
                         v                 v
                  src/store/gameStore  <-  AnimationLayer (reads events, sets "animating")
                    |        |       \
                    v        v        \-> src/services (AsyncStorage save, Firestore history)
              src/engine   src/bot (sees only a BotView)
```

- **Engine** (src/engine): the rules, as pure JavaScript. It knows nothing about React, Expo or
  the screen. Given a state and an action, it returns a new state and a list of events.
- **Bot** (src/bot): chooses moves from a BotView, which hides the opponent's hand and the draw
  pile order.
- **Store** (src/store): the bridge between the engine and the UI. It applies actions, keeps an
  events queue, runs the bot and saves the game.
- **UI** (app, src/screens, src/components): draws the state and sends taps to the store. The
  animation layer only plays events back; it never changes the game.
- **Services** (src/services): device storage and Firebase. All failures are caught.

---

## 3. Turn flow

What happens when you tap a card, step by step:

1. **Tap.** `HumanHand` calls `onCardPress(card)` in `GameScreen`. If it is a Jack and not your
   last card, the `SuitPicker` opens first and the play continues after you pick a suit.
2. **Store guard.** `gameStore.humanPlay(cardId, suit)` first checks `humanCanAct`: it must be your
   turn, in the playing phase, with the bot not thinking and no animation running. Otherwise the
   tap is ignored. It then compares the card with `getLegalMoves`. An illegal card shows the plain
   message "You cannot play that card" and nothing changes.
3. **Engine.** The store calls `applyAction(state, {type: 'PLAY', cardId, player: 'human'})`. The
   engine copies the state, removes the card, puts it on the discard pile and applies its effect
   (penalty, skip, active suit). It ends the round if needed (scoring and elimination) and passes
   the turn. It returns `{state, events}`, for example `cardPlayed`, `penaltyApplied`,
   `cardDrawn` and `roundEnded`. The old state is never changed.
4. **Store update.** The store saves the new state, adds the events (with ids) to its `events`
   queue and records round points if a round ended. It shows a banner for automatic penalties,
   saves the game to AsyncStorage and, if the game ended, sends it to the Firestore history in the
   background.
5. **Re-render.** React re-renders the screen from the new state straight away. The game state is
   already final at this point.
6. **Animation.** `AnimationLayer` notices the new events and takes them from the queue. It sets
   `animating = true` (input locked) and starts a 1 second safety timer. It then builds a timeline
   with `buildTimeline` (flying cards, flash, bounce, finish badge) and plays it. Cards still in
   flight are hidden in their real place until they land. When the timeline ends (at most 900 ms),
   or the safety timer fires, it sets `animating = false`.
7. **Bot.** If it is now the bot's turn, `runBotTurns` (started from `apply`) waits for the think
   delay (600 to 900 ms, clock based so it survives backgrounding) and for any animation to finish
   (at most 1.5 s). It then builds a `BotView` and asks the bot for a move. An invalid or crashing
   move is replaced by a random legal move, with a warning. The move goes through the same
   `apply` as yours, so it takes steps 3 to 6 again. After a skip the bot loops and plays again.
8. **Round end.** When the phase becomes `roundEnd`, `GameScreen` waits 1 second, then opens the
   round summary. "Next round" sends `NEXT_ROUND` to the engine, which deals the next round
   (event `roundStarted`, so the deal animation plays). At `gameEnd` the Game Over screen follows.

A `token` number in the store changes on new game, restart and quit. A bot turn that was waiting
checks the token and stops if the game it was thinking about no longer exists.

---

## 4. Every file in the project

Format: **purpose** / **main contents** / **depends on**.

### Root and configuration

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `package.json` | Project name, scripts and the package list. | Scripts: `start`, `android`, `ios`, `web`, `test` (Jest), `lint` (expo lint), `simulate`. The Jest config uses the jest-expo preset and maps AsyncStorage to its official test version. An `overrides` entry pins react-dom to the React version. | npm |
| `package-lock.json` | Exact installed versions, so `npm install` is repeatable. | Generated by npm. | package.json |
| `app.json` | Expo app settings. | Name "502", portrait only, `userInterfaceStyle: light`, icons, the expo-router plugin, URL scheme `game502`. | assets/ |
| `eslint.config.js` | Lint rules. | Expo's shared flat config, plus Jest globals for test files. | eslint-config-expo |
| `.gitignore` | Files git must not track. | node_modules, build output, and `.env` (Firebase keys). | git |
| `.env` | The Firebase keys for this project (not committed). | Six `EXPO_PUBLIC_FIREBASE_*` values, built into the app by Expo. | Firebase console |
| `.env.example` | Template of `.env` with empty values, safe to commit. | The six variable names. | - |
| `CLAUDE.md` | Project instructions and the 10 rule decisions. | Language, UI and code constraints. | - |
| `RULES.md` | The official game rules the engine follows. | Setup, turns, special cards, scoring, elimination. | - |
| `STRATEEGY.md` | Strategy tips the heuristic bot is based on. (The file name has a typo; CLAUDE.md calls it STRATEGY.md.) | Play tips. | - |
| `FILES.md` | This document. | Viva notes. | - |
| `assets/icon.png` | App icon: a flat white card with "502" on the accent colour. | Drawn by script, no gradients. | app.json |
| `assets/android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png` | Android adaptive icon layers: card, solid accent background, single-colour version for themed icons. | - | app.json |
| `assets/favicon.png` | Small icon for the web build. | - | app.json |

### app/ - routes (expo-router: each file is a screen URL)

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `app/_layout.js` | Root of the app: a stack navigator with no headers, wrapped in the ErrorBoundary. Swipe-back is off on game screens. On launch, history saves that failed earlier are retried. | `RootLayout` | expo-router, expo-status-bar, ErrorBoundary, historyService, theme |
| `app/index.js` | URL "/": shows Home. | Default route component | HomeScreen |
| `app/game.js` | URL "/game": the game table. | Default route component | GameScreen |
| `app/summary.js` | URL "/summary": the round summary. | Default route component | SummaryScreen |
| `app/gameover.js` | URL "/gameover": the final result. | Default route component | GameOverScreen |
| `app/history.js` | URL "/history": past games. | `HistoryRoute` | HistoryScreen |

### src/engine - the rules (pure JavaScript, no React or Expo)

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `cards.js` | Card basics and randomness. A card is `{id, suit, rank}`, for example `{id: '7H', suit: 'H', rank: '7'}`. | `SUITS`, `RANKS`, `createDeck` (52 cards), `getCard(id)`, `mulberry32(seed)` (seeded random numbers), `deriveSeed` (a new seed per round or reshuffle), `shuffle(items, rng)` | - |
| `scoring.js` | Card points and elimination. | `cardPoints`, `handPoints`, `getEliminated(totals, roundWinner)` (502 or more is out, the round winner is exempt), `ELIMINATION_LIMIT` | cards.js |
| `rules.js` | What may be played on what. `getLegalMoves` is the single source of truth for legality. | `getLegalMoves(state, player)`, `canPlayCard`, `matchesTop`, `answersPending`, card type checks (`isJack`, `isTwo`, `isEight`, `isAceOfSpades`, `isSevenOfHearts`), `isNeutralStartCard`, `opponentOf`, `PLAYERS` | cards.js |
| `draw.js` | Drawing cards. When the draw pile is empty, every discard except the top card is reshuffled into a new pile (decision 8). | `drawCards`, `reshuffleDiscards` | cards.js |
| `round.js` | Start and end of a round. | `dealRound` (7 each and a neutral start card), `pickStartCard` (redraw rule), `finishRound` (scores, elimination, game end), `HAND_SIZE` | cards.js, scoring.js, rules.js |
| `game.js` | The game flow. | `startGame(seed, starter?)` (coin toss if no starter), `applyAction(state, action)` returning `{state, events}`, `redealRound` (Restart round). Invalid actions throw an Error. | cards, rules, draw, round, scoring |
| `types.js` | Documentation only: JSDoc typedefs for Card, GameState, Action, GameEvent, Pending and RoundResult. | No runtime code | - |
| `index.js` | The engine's public entry point; everything outside the engine imports from here. | Re-exports | game, rules, scoring, cards |

### src/bot - the computer player

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `botView.js` | Builds the only information a bot may see: own hand, discard history, top card, opponent hand size, totals, pending effect, active suit, legal moves and round number. Never the opponent's cards or the draw pile order. The view is frozen. | `buildBotView(state, player)` | engine |
| `randomBot.js` | Baseline bot that picks any legal move (seeded). | `createRandomBot(seed)` | engine/cards |
| `config.js` | Every bot number in one place: weights, thresholds, safe and aggressive mode limits, difficulty settings (easy: 20% random moves and no defence; medium: no random moves, with defence), think delay 600 to 900 ms. | `WEIGHTS`, `SEVEN`, `DIFFICULTY`, `THINK_MIN_MS`, `THINK_MAX_MS` and others | - |
| `estimates.js` | Facts the bot works out from its BotView: cards it has not seen, expected points in the opponent's hand, 2s already played, best suit to name. | `unseenCards`, `expectedOpponentPoints`, `remainderPoints`, `twosPlayed`, `bestSuitToName` | engine/cards, engine/scoring |
| `heuristicBot.js` | The real bot, based on the strategy notes. Each turn: answer a pending effect, go out if possible (playing the other card before a 2 or Ace of Spades finisher), decide on the 7 of Hearts, then score every other move. Safe mode applies when it is near 502, aggressive mode when the opponent is. | `createBot(difficulty, seed)`, `shouldPlaySeven`, `getMode` | config, estimates, engine |
| `simulate.js` | Bot against bot, used by tests, the simulate script and the store's legality check. | `runMatch`, `runTournament`, `isLegalChoice(view, action)` | engine, botView |
| `thinkDelay.js` | Random think delay so bot moves feel natural. | `thinkDelayMs`, `thinkDelay` | config |

### src/store - connecting engine, bot and UI

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `gameStore.js` | The zustand store. Holds the game and the events queue, guards human input, runs the bot, saves after every action, and sends finished games to history. | State: `game`, `roundStart`, `events`, `animating`, `botThinking`, `message`, `banner`, `token`, `rounds`, `historySave`. Actions: `startNewGame`, `resumeGame`, `humanPlay`, `humanDraw`, `acceptPending`, `nextRound`, `restartGame`, `restartRound`, `quit`, `takeEvents`, `setAnimating`, `wakeBot`. Helpers: `humanCanAct`, `canRestartRound`. | zustand, engine, bot, eventText, resumableWait, services |
| `eventText.js` | All game wording in one place. | `describeAutoEvents` (e.g. "Bot had no 2 and drew 2 cards"), `coinTossText`, `pendingText`, `roundWinnerText`, `roundEndNote`, `survivalNote`, `SUIT_NAMES` | - |
| `resumableWait.js` | A wait measured against the clock and checked again when the app returns from the background, so the bot's turn always happens. | `resumableWait(ms)` | react-native AppState |

### src/services - storage and Firebase

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `saveValidation.js` | Format of the saved game and its strict check (pure, tested). A corrupt, outdated or impossible save is rejected. | `buildSave`, `validateSave`, `SAVE_KEY` (`game502.savedGame.v1`), `SAVE_VERSION` | engine, gameResult |
| `savedGame.js` | Reads and writes the save in AsyncStorage, one call at a time. Corrupt data is deleted. | `writeSavedGame`, `loadSavedGame`, `clearSavedGame` | AsyncStorage, saveValidation |
| `firebase.js` | Starts Firebase from `.env` (only when first used). Auth is stored in AsyncStorage, with anonymous sign-in. | `getFirebase()` (returns `{db, uid}`), `isFirebaseConfigured` | firebase, AsyncStorage |
| `gameResult.js` | Pure history functions (tested). | `buildGameResult` (final state to Firestore document), `isValidGameResult`, `readHistoryEntry`, `computeStats`, `formatPlayedAt`, `createResultId`, `readRounds` | - |
| `historyQueue.js` | Retry queue in AsyncStorage for games not yet saved online (at most 20). | `addPending`, `removePending`, `getPending` | AsyncStorage, gameResult |
| `historyService.js` | Firestore reads and writes. Every call has try/catch and an 8 s timeout and never throws. | `saveGameResult`, `fetchHistory`, `fetchStats` (server-side counts), `retryPendingResults` | firebase/firestore, firebase.js, timeout, gameResult, historyQueue |
| `timeout.js` | Makes a promise fail if it takes too long. | `withTimeout(promise, ms, label)`, `FIREBASE_TIMEOUT_MS` | - |

### src/screens - full screens

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `HomeScreen.js` | Title, difficulty choice, Start game, Resume game (only when a valid save exists) and History. Ends any stale game when shown. | `HomeScreen` | store, savedGame, Button, SegmentedControl |
| `GameScreen.js` | The table: bot hand, piles, status, buttons and your hand, inside the AnimationLayer. Opens the summary 1 s after a round ends. Android back asks before leaving. | `GameScreen`, `turnText` | store, engine (`getLegalMoves`), most components |
| `SummaryScreen.js` | Round result: winner and reason, both hands revealed, round points, totals, eliminations. Continues to the next round or to Game Over. | `SummaryScreen` | store, eventText, RevealedHand, TotalsTable, HistorySaveNote |
| `GameOverScreen.js` | Final winner, totals, rounds played, Play again and Back to Home. | `GameOverScreen` | store, navigation, TotalsTable, HistorySaveNote |
| `HistoryScreen.js` | Past games from Firestore with a stats header. Tap a row to see round points. Shows loading, empty and error (Retry) states. | `HistoryScreen`, `StatsHeader`, `GameRow` | historyService, gameResult |

### src/components - building blocks

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `PlayingCard.js` | A face-up card drawn with Views and Text, with an SVG suit symbol. Playable cards are raised, and pressing or selecting lifts them (reanimated). | `PlayingCard` | SuitIcon, reanimated, animationConfig |
| `CardBack.js` | A face-down card in the flat accent colour. | `CardBack` | theme |
| `SuitIcon.js` | Heart, diamond, club or spade drawn with SVG paths. | `SuitIcon`, `suitColor` | react-native-svg |
| `HumanHand.js` | Your hand row. Hides cards still flying in. | `HumanHand` | PlayingCard, animationContext |
| `OpponentHand.js` | The bot's face-down cards and count. | `OpponentHand` | CardBack, animationContext |
| `Piles.js` | Draw and discard piles and the "Suit to follow" label. The discard pile bounces when the suit changes. | `Piles` | PlayingCard, CardBack, reanimated |
| `StatusText.js` | Turn text, coin toss, pending hint, auto-penalty banner and messages. Flashes on a penalty. | `StatusText` | reanimated, animationContext |
| `ActionBar.js` | Draw, Take penalty or Pass buttons, depending on the situation. | `ActionBar` | Button |
| `Scoreboard.js` | Round number, difficulty and both totals. | `Scoreboard` | theme |
| `GameMenu.js` | Menu: Restart round (only before the first move), Restart game and Quit, each confirmed. | `GameMenu` | Dialog, ConfirmDialog |
| `SuitPicker.js` | Choose a suit after tapping a Jack. | `SuitPicker` | Dialog, SuitIcon |
| `Dialog.js` | Base modal panel with a dimmed backdrop. | `Dialog` | react-native, theme |
| `ConfirmDialog.js` | Yes/no dialog. | `ConfirmDialog` | Dialog, Button |
| `Button.js` | The app's flat button (primary or secondary). | `Button` | theme |
| `SegmentedControl.js` | Easy/Medium selector. | `SegmentedControl` | theme |
| `RevealedHand.js` | A hand shown face up on the summary. | `RevealedHand` | PlayingCard |
| `TotalsTable.js` | Totals table with an optional "this round" column. | `TotalsTable` | theme |
| `NoGame.js` | Fallback when a game screen opens with no game, so stale state is never shown. | `NoGame` | navigation |
| `ErrorBoundary.js` | Catches crashes and shows "Something went wrong" with Back to Home instead of a white screen. It is a class component because React requires that for error boundaries. | `ErrorBoundary` | store, expo-router |
| `HistorySaveNote.js` | Shows "Could not save this game to history" when the online save failed. | `HistorySaveNote` | store |
| `animation/AnimationLayer.js` | Plays the event queue as animations over the table, locks input while running, and always unlocks (1 s safety timer). | `AnimationLayer` | store, animationTimeline, FlyingCard, FinishBadge |
| `animation/animationContext.js` | Shared animation info for table components: anchors, hidden cards, bounce and flash keys. | `AnimationContext`, `useAnimation` | React context |
| `animation/FlyingCard.js` | One card moving from A to B. | `FlyingCard` | reanimated |
| `animation/FinishBadge.js` | The "7 of Hearts", "Out" or "No cards left" badge at round end. | `FinishBadge` | reanimated |

### src/utils and src/theme

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `utils/animationConfig.js` | All animation timings. Each animation is 150 to 400 ms; a sequence is at most 900 ms; the safety unlock is 1000 ms. | `DURATIONS`, `STAGGERS`, `MAX_SEQUENCE_MS`, `SAFETY_UNLOCK_MS`, `LIFT` | - |
| `utils/animationTimeline.js` | Pure function that turns events into a timeline of visuals (tested). | `buildTimeline`, `applyReveal`, `NOTHING_HIDDEN` | animationConfig |
| `utils/navigation.js` | Go Home (also ends the game), go back to the game, and intercept Android back. | `goHome`, `goToGame`, `useHardwareBack` | expo-router, store |
| `theme/theme.js` | Flat light colour palette, spacing, font sizes, corner radii and card sizes. | `colors`, `spacing`, `fontSizes`, `radius`, `cardSize` | - |

### scripts

| File | Purpose | Main contents | Depends on |
|------|---------|---------------|------------|
| `scripts/simulate.js` | `npm run simulate`: 1000-game tournaments (random, easy, medium) printing win rates. Proves the bots are legal and that medium is stronger. | Command line script | bot/simulate, randomBot, heuristicBot |

### Tests (Jest, files named `*.test.js` in `__tests__` folders)

| File | What it proves |
|------|----------------|
| `src/engine/__tests__/helpers.js` | Not a test: helpers to build exact game states (`buildState`, `c`, `play`, `draw`) and check invariants. |
| `engine/__tests__/cards.test.js` | 52 unique cards; the seeded shuffle is repeatable and does not change its input. |
| `engine/__tests__/scoring.test.js` | The points table, the 135 example, empty hand, a held 7 of Hearts, the elimination limit and the winner exemption. |
| `engine/__tests__/game.turns.test.js` | Matching by suit or value, 9 of Clubs, forced and voluntary draw, no playing the drawn card, Jack rules. |
| `engine/__tests__/game.effects.test.js` | 2 chains up to 8, Ace of Spades passing at 5, plain Aces, 8 skips, 7 of Hearts, Jack and 7 of Hearts blocked while pending, going out on a penalty card. |
| `engine/__tests__/game.round.test.js` | Dealing, coin toss, start card redraw, reshuffle, scoring, elimination, next round starter, redeal, stalemate and tie, immutability. |
| `engine/__tests__/game.errors.test.js` | Every invalid action throws a clear error. |
| `engine/__tests__/game.simulation.test.js` | 2000 random games finish with valid states throughout. |
| `bot/__tests__/bot.test.js` | Random bot legality, the BotView never leaks hidden cards, simulation is deterministic. |
| `bot/__tests__/heuristicBot.test.js` | 7 of Hearts decisions, finishing order, medium beats easy beats random, think delay range. |
| `store/__tests__/gameStore.test.js` | Input guards, illegal card message, Jack suit prompt, bot turns, quit, restart round and game, banners. |
| `store/__tests__/gameStore.robust.test.js` | A bot returning invalid moves still plays (random fallback); saving, clearing and resuming. |
| `store/__tests__/eventText.test.js` | Coin toss and round end wording. |
| `services/__tests__/saveValidation.test.js` | Save validation accepts real states and rejects corrupt ones; AsyncStorage load and clear. |
| `services/__tests__/gameResult.test.js` | Final game state to history document (round points add up to the totals), stats, date. |
| `services/__tests__/historyService.test.js` | Firebase failures never throw; failed saves stay in the retry queue. |
| `utils/__tests__/animation.test.js` | Durations in range, timeline cases, compression under 900 ms. |
| `theme/__tests__/theme.test.js` | Solid hex colours only; distinct suit colours. |
| `src/__tests__/projectRules.test.js` | No TypeScript, no gradients, no dark mode, no emojis; the engine imports nothing outside itself. |

---

## 5. Why each package is in package.json

**Dependencies (used by the app):**

| Package | Why |
|---------|-----|
| `expo` | The Expo SDK and command line tools: build, run and bundle the app. |
| `react`, `react-native` | The UI library and the native platform it runs on. |
| `expo-router` | File-based navigation: each file in `app/` is a screen. |
| `expo-constants`, `expo-linking` | Required by expo-router (peer dependencies) for app config and deep links. Not imported directly. |
| `react-native-screens`, `react-native-safe-area-context` | Required by expo-router's stack. Safe-area is also used directly so content avoids the notch and status bar. |
| `expo-status-bar` | Sets dark status bar icons for the light theme. |
| `react-native-reanimated` | All animations (flying cards, lift, bounce, flash, finish badge), as CLAUDE.md requires. |
| `react-native-worklets` | Required by Reanimated 4 (peer dependency); runs animation code on the UI thread. |
| `react-native-svg` | Draws the suit symbols, so cards need no image files. |
| `zustand` | The small state store that connects engine, bot and UI. |
| `@react-native-async-storage/async-storage` | Device storage for the saved game, the history retry queue and the Firebase login. |
| `firebase` | Firestore game history and anonymous Auth (the bonus feature). |

**Dev dependencies (only for development):**

| Package | Why |
|---------|-----|
| `jest` | Runs the tests (`npm test`). |
| `jest-expo` | Jest preset that understands React Native and Expo code. |
| `eslint` | Finds code problems (`npm run lint`). |
| `eslint-config-expo` | Expo's recommended lint rules, including React hooks rules. |

`overrides.react-dom` pins react-dom to the same version as React, to fix a version conflict
between packages during install. Nothing else is installed: there is no TypeScript, no gradient
library and no UI kit.

---

## 6. Likely viva questions with short answers

**Q: Why is the engine separate from React?**
A: So the rules can be tested and simulated without a phone or screen (2000-game simulation in
Jest, tournaments with `npm run simulate`). The UI cannot break the rules, because it only calls
`applyAction`.

**Q: How do you know a move is legal?**
A: `getLegalMoves` in rules.js is the single source of truth. The UI uses it to raise playable
cards, the store checks taps against it, the bot gets it inside the BotView, and `applyAction`
throws on anything not in it.

**Q: Why is the engine deterministic, and how?**
A: Every shuffle uses `mulberry32`, a seeded random number generator, and each round and reshuffle
gets its own seed from `deriveSeed`. The same seed always gives the same game, so a failing test
can be reproduced exactly.

**Q: Why does applyAction return a new state instead of changing the old one?**
A: Immutability. Old states stay valid, React detects changes by reference, and the store can
compare `game === roundStart` to know if anyone has moved yet. A test deep-freezes the input to
prove it is never changed.

**Q: How do you stop the bot from cheating?**
A: The bot only ever receives a BotView, built by `buildBotView`. It contains the bot's own hand,
the discard history, the opponent's hand size and the legal moves, but never the opponent's
cards or the draw pile order. A test checks the JSON of the views from many seeded games for any hidden card id.

**Q: How does the heuristic bot decide?**
A: In priority order: answer or accept a pending effect, go out if it can, decide whether to play
the 7 of Hearts (for example when the opponent has one card or its own hand is cheap), then score
every other move with weights from config.js. Near 502 it plays safe; when the opponent is near
502 it plays aggressively. Easy makes 20% random moves and skips the defence logic.

**Q: What is the difference between easy and medium?**
A: Medium uses the full strategy with defence and no random moves. In 1000-game tournaments medium
beats easy about 72% of the time, and easy beats the random bot about 96% of the time.

**Q: How do animations work without changing the game?**
A: The engine returns events. The store updates the state immediately and queues the events. The
AnimationLayer turns them into a timeline and plays it, hiding cards that are still in flight.
It only sets `animating`, which locks input. The game logic never waits for an animation.

**Q: What if an animation gets stuck?**
A: A 1 second safety timer always releases the lock. The longest sequence is compressed to 900 ms,
and the bot never waits more than 1.5 s for an animation. The game cannot freeze.

**Q: How is the 7 of Hearts handled while a penalty is pending?**
A: It is blocked, and so is the Jack (decision 3). While a 2, Ace of Spades or 8 effect is
pending, only the matching card type or accepting is legal. Tests cover all three cases for both
cards.

**Q: What happens if the draw pile runs out?**
A: All discards except the top card are reshuffled with a derived seed. If there are still not
enough cards, the player draws what is available. If nobody can draw or play on consecutive
turns, it is a stalemate: the lower hand wins, and on a tie the player who did not start wins.

**Q: Can both players be eliminated together?**
A: Not in 1v1: the round winner is exempt that round, so only the loser can reach 502 and be
eliminated. That is why the RULES.md tie-break for "everyone crosses 502" never applies here.

**Q: How does saving and resuming work?**
A: After every action the store saves the engine state, difficulty, bot seed and round points to
AsyncStorage under a versioned key. Home shows Resume game only if `validateSave` accepts the
data. It checks every field and that all 52 cards appear exactly once; anything corrupt is
deleted. The save is cleared on a new game, a restart or the end of the game.

**Q: What happens if the bot returns a bad move?**
A: `chooseBotAction` checks it with `isLegalChoice`. If it is invalid, or the bot throws, a
random legal move is played and a warning is logged, so the game always continues.

**Q: What if the app goes to the background while the bot is thinking?**
A: The think delay uses `resumableWait`, which measures real time and checks again when the app
becomes active. The store also listens to AppState and wakes the bot on return.

**Q: How is Firebase used, and how do you stop it crashing the app?**
A: Firebase starts only when history is first used. It signs in anonymously and stores a finished
game in the `games` collection with uid, server timestamp, winner, difficulty, totals and round
points. Every call has try/catch and an 8 second timeout. Failures return false or null instead of
throwing. Each result is put in an AsyncStorage retry queue before the write and removed after it
succeeds, so it is resent on the next launch.

**Q: Why a fixed document id for each game?**
A: If a write times out but reaches Firestore later, the retry writes the same document again
instead of creating a duplicate.

**Q: Which Firestore index is needed?**
A: A composite index on `games`: `uid` ascending and `finishedAt` descending, because the history
query filters by uid and sorts by finishedAt.

**Q: Why is there one class component?**
A: React error boundaries can only be class components (they need `componentDidCatch`). Everything
else is a function component with hooks.

**Q: Why zustand instead of Redux or Context?**
A: It is very small and needs no providers or boilerplate. The bot runner can read and update the
state from outside React (`getState`, `subscribe`), which the async bot turns need.

**Q: How do you make sure there is no TypeScript, gradient, emoji or dark mode?**
A: `projectRules.test.js` scans the source in every test run. `app.json` sets
`userInterfaceStyle: light`, and the theme test checks that every colour is a solid hex value.

**Q: What does the `token` in the store do?**
A: It changes on new game, restart and quit. A bot turn that started earlier checks the token after
each wait and stops if the game has changed, so an old bot turn can never play into a new game.

**Q: How are cards drawn without images?**
A: PlayingCard uses Views and Text for the rank, and SuitIcon draws the suit as an SVG path. The
card back is a flat accent-coloured View.
