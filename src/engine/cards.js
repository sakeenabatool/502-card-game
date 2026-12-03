// Card basics: suit and rank constants, the Card shape, a 52-card deck, a seeded RNG and a seeded shuffle.
// Pure JavaScript, no React or Expo imports.

/**
 * A playing card. Plain object, never mutated.
 * @typedef {Object} Card
 * @property {string} id   Stable id, rank followed by suit letter, for example "AS", "10H", "7H".
 * @property {Suit} suit   One of SUITS.
 * @property {Rank} rank   One of RANKS.
 */

/** @typedef {'H'|'D'|'C'|'S'} Suit */
/** @typedef {'A'|'2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K'} Rank */

/** Suit letters used in card ids. */
export const SUITS = Object.freeze({
  HEARTS: 'H',
  DIAMONDS: 'D',
  CLUBS: 'C',
  SPADES: 'S',
});

/** Suits in a fixed order, used to build the deck. */
export const SUIT_LIST = Object.freeze([SUITS.HEARTS, SUITS.DIAMONDS, SUITS.CLUBS, SUITS.SPADES]);

/** Ranks in a fixed order, used to build the deck. */
export const RANKS = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);

/**
 * Builds one card with its stable id.
 * @param {Rank} rank
 * @param {Suit} suit
 * @returns {Card}
 */
export function makeCard(rank, suit) {
  return Object.freeze({ id: `${rank}${suit}`, suit, rank });
}

/**
 * Creates the full 52-card deck (no jokers) in a fixed, unshuffled order.
 * @returns {Card[]}
 */
export function createDeck() {
  const deck = [];
  for (const suit of SUIT_LIST) {
    for (const rank of RANKS) {
      deck.push(makeCard(rank, suit));
    }
  }
  return deck;
}

const CARDS_BY_ID = Object.freeze(
  Object.fromEntries(createDeck().map((card) => [card.id, card])),
);

/**
 * Looks up a card by its id. Returns undefined for an unknown id.
 * @param {string} id
 * @returns {Card|undefined}
 */
export function getCard(id) {
  return Object.prototype.hasOwnProperty.call(CARDS_BY_ID, id) ? CARDS_BY_ID[id] : undefined;
}

/**
 * Mixes a base seed with extra numbers (round number, reshuffle count) into a new 32-bit seed,
 * so every shuffle in a game is different but fully reproducible from the game seed.
 * @param {...number} parts
 * @returns {number}
 */
export function deriveSeed(...parts) {
  let h = 0x811c9dc5;
  for (const part of parts) {
    h = Math.imul(h ^ (part >>> 0), 0x01000193) >>> 0;
    h ^= h >>> 15;
  }
  return h >>> 0;
}

/**
 * Seeded pseudo random number generator (mulberry32).
 * The same seed always produces the same sequence.
 * @param {number} seed  Any integer.
 * @returns {() => number}  Function returning a float in [0, 1).
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle driven by a seeded RNG. Returns a new array, the input is left unchanged.
 * @template T
 * @param {T[]} items
 * @param {() => number} rng  For example mulberry32(seed).
 * @returns {T[]}
 */
export function shuffle(items, rng) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}
