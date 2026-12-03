// Bot tuning: every weight and threshold used by the heuristic bot, plus difficulty settings and
// the think delay range. Change numbers here, not in heuristicBot.js.

/** Score totals that switch the bot into a different mode. */
export const SAFE_MODE_TOTAL = 400; // own total at or above this: shed expensive cards, take 7 of Hearts finishes
export const AGGRESSIVE_OPPONENT_TOTAL = 400; // opponent total at or above this: attack to knock them out
export const ELIMINATION_LIMIT = 502;

/** 7 of Hearts decision. */
export const SEVEN = {
  opponentCardsTrigger: 2, // play it when the opponent holds this many cards or fewer
  cheapRemainder: 25, // play it when the rest of the bot's hand is worth this or less
  expectedMargin: 30, // play it when the opponent's expected hand beats the bot's remainder by this much
};

/** Move scoring weights (higher score = better move). */
export const WEIGHTS = {
  shed: 1, // per point of the card played
  safeShedMultiplier: 2, // shed weight is multiplied by this in safe mode
  aceSpadesEarly: 25, // bonus for getting the Ace of Spades out
  aceSpadesFewCards: 25, // extra bonus when the opponent holds few cards
  twoAttack: 5, // small bonus for starting a 2 penalty
  twoGuaranteedHit: 25, // bonus when 3 twos are already gone, so nobody can answer
  aggressiveAttack: 30, // bonus for any penalty card while the opponent is near elimination
  keepLastTwo: 15, // penalty for playing the only 2 held while another 2 is unseen (defence)
  keepLastAce: 15, // penalty for playing the only plain Ace held while the Ace of Spades is unseen
  eightBlock: 30, // bonus for an 8 when the opponent holds few cards
  saveEight: 10, // penalty for an 8 played early
  holdJack: 35, // penalty for spending a Jack while other plays exist (tuned: 35 beat 10, 22 and 50)
  followUp: 3, // per remaining card that will still match after this play
};

/** Voluntary draw: only when every play is a card worth keeping and the hand is cheap. */
export const DRAW = {
  score: -10, // score of a voluntary draw, compared against play scores
  cheapHandLimit: 60, // hand points at or below this count as cheap
  notAllowedScore: -1000, // score of a voluntary draw when the hand is not cheap
};

/** Opponent hand size that counts as "few cards" for 8s and the Ace of Spades. */
export const FEW_CARDS = 2;

/** Difficulty settings. */
export const DIFFICULTY = {
  easy: { randomMoveChance: 0.2, useDefence: false },
  medium: { randomMoveChance: 0, useDefence: true },
};

/** Think delay range for the UI, in milliseconds. */
export const THINK_MIN_MS = 600;
export const THINK_MAX_MS = 900;
