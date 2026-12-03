// Heuristic bot following STRATEGY.md, adapted for 1v1. Each turn runs a priority pipeline:
// (1) answer or accept a pending effect, (2) go out, playing the other card before a penalty
// finisher, (3) decide on the 7 of Hearts, (4) score every other move, with (5) safe and
// aggressive modes changing the weights. Uses only the BotView.

import { mulberry32 } from '../engine/cards.js';
import { cardPoints, handPoints } from '../engine/scoring.js';
import { DIFFICULTY, SAFE_MODE_TOTAL, AGGRESSIVE_OPPONENT_TOTAL, ELIMINATION_LIMIT, SEVEN, WEIGHTS, DRAW, FEW_CARDS } from './config.js';
import { expectedOpponentPoints, remainderPoints, twosPlayed, bestSuitToName, unseenCards } from './estimates.js';

const isSeven = (card) => card.rank === '7' && card.suit === 'H';
const isAceOfSpades = (card) => card.rank === 'A' && card.suit === 'S';
const isPlainAce = (card) => card.rank === 'A' && card.suit !== 'S';
const isFinisher = (card) => card.rank === '2' || isAceOfSpades(card);

/** Score-aware mode: safe when the bot is near 502, aggressive when the opponent is. */
export function getMode(view) {
  if (view.totals.own >= SAFE_MODE_TOTAL) return 'safe';
  if (view.totals.opponent >= AGGRESSIVE_OPPONENT_TOTAL) return 'aggressive';
  return 'normal';
}

/** True if the bot should play the 7 of Hearts now (STRATEGY.md tips 2 and 10). */
export function shouldPlaySeven(view) {
  const seven = view.hand.find(isSeven);
  if (!seven) return false;
  const remainder = remainderPoints(view.hand, seven.id);
  const expected = expectedOpponentPoints(view);
  const mode = getMode(view);
  return (
    view.opponentHandSize <= SEVEN.opponentCardsTrigger ||
    remainder <= SEVEN.cheapRemainder ||
    mode === 'safe' ||
    (mode === 'aggressive' && view.totals.opponent + expected >= ELIMINATION_LIMIT) ||
    expected >= remainder + SEVEN.expectedMargin
  );
}

/** Picks the PLAY move for a card; for a Jack, the move naming the given suit. */
function moveFor(plays, card, suit) {
  const options = plays.filter((m) => m.cardId === card.id);
  return options.find((m) => m.chosenSuit === suit) ?? options[0];
}

/** Score of playing one card on a normal turn (pipeline step 4 and 5). */
function scorePlay(view, card, settings) {
  const mode = getMode(view);
  const rest = view.hand.filter((c) => c.id !== card.id);
  const shedWeight = WEIGHTS.shed * (mode === 'safe' ? WEIGHTS.safeShedMultiplier : 1);
  let score = cardPoints(card) * shedWeight;

  const sameSuitOrRank = rest.filter((c) => c.suit === card.suit || c.rank === card.rank).length;
  score += sameSuitOrRank * WEIGHTS.followUp;

  const fewCards = view.opponentHandSize <= FEW_CARDS;
  // Defence only matters while the threat is still out there (not yet seen by the bot).
  const unseen = unseenCards(view);
  const twoThreatLive = unseen.some((c) => c.rank === '2');
  const aceThreatLive = unseen.some(isAceOfSpades);
  const attackBonus = mode === 'aggressive' ? WEIGHTS.aggressiveAttack : 0;
  if (isAceOfSpades(card)) {
    score += WEIGHTS.aceSpadesEarly + (fewCards ? WEIGHTS.aceSpadesFewCards : 0) + attackBonus;
  } else if (card.rank === '2') {
    score += WEIGHTS.twoAttack + attackBonus;
    if (twosPlayed(view) >= 3) score += WEIGHTS.twoGuaranteedHit;
    if (settings.useDefence && twoThreatLive && !rest.some((c) => c.rank === '2')) score -= WEIGHTS.keepLastTwo;
  } else if (isPlainAce(card)) {
    if (settings.useDefence && aceThreatLive && !rest.some(isPlainAce)) score -= WEIGHTS.keepLastAce;
  } else if (card.rank === '8') {
    if (fewCards) score += WEIGHTS.eightBlock + attackBonus;
    else if (settings.useDefence) score -= WEIGHTS.saveEight;
  } else if (card.rank === 'J') {
    score -= WEIGHTS.holdJack;
  }
  return score;
}

/** Steps 1 to 4 of the pipeline. Returns one of view.legalMoves. */
function chooseMove(view, settings) {
  const moves = view.legalMoves;
  if (moves.length === 1) return moves[0];
  const drawMove = moves.find((m) => m.type === 'DRAW');
  const plays = moves.filter((m) => m.type === 'PLAY');
  const playable = view.hand.filter((card) => plays.some((m) => m.cardId === card.id));

  // (1) Pending effect: answering always beats accepting in 1v1 (sheds a card and returns the effect).
  if (view.pending.type !== 'none') return plays[0] ?? drawMove;

  // (2) Go out, or set up a finish on a 2 or the Ace of Spades.
  if (view.hand.length === 1 && plays.length > 0) return plays[0];
  if (view.hand.length === 2) {
    const finisher = view.hand.find(isFinisher);
    const other = view.hand.find((c) => c !== finisher);
    if (finisher && other && playable.includes(other) && !isSeven(other)) {
      return moveFor(plays, other, finisher.suit);
    }
  }

  // (3) 7 of Hearts.
  const seven = playable.find(isSeven);
  if (seven && shouldPlaySeven(view)) return moveFor(plays, seven);

  // (4) Score every other play against a voluntary draw.
  let best = drawMove;
  let bestScore = handPoints(view.hand) <= DRAW.cheapHandLimit ? DRAW.score : DRAW.notAllowedScore;
  for (const card of playable) {
    if (isSeven(card)) continue;
    const score = scorePlay(view, card, settings);
    if (!best || score > bestScore) {
      best = card.rank === 'J' ? moveFor(plays, card, bestSuitToName(view.hand.filter((c) => c.id !== card.id))) : moveFor(plays, card);
      bestScore = score;
    }
  }
  return best ?? moves[0];
}

/**
 * Creates a bot for a difficulty. easy: 20 percent random moves and no defence logic.
 * medium: the full pipeline.
 * @param {'easy'|'medium'} difficulty
 * @param {number} [seed]  Seed for the bot's own random choices.
 * @returns {import('./randomBot').Bot}
 */
export function createBot(difficulty, seed = 1) {
  const settings = DIFFICULTY[difficulty];
  if (!settings) throw new Error(`createBot: unknown difficulty "${difficulty}"`);
  const rng = mulberry32(seed);
  return function heuristicBot(view) {
    if (rng() < settings.randomMoveChance) {
      return view.legalMoves[Math.floor(rng() * view.legalMoves.length)];
    }
    return chooseMove(view, settings);
  };
}
