// Tests for cards.js: deck contents, stable ids, and seeded shuffle determinism.
import { createDeck, mulberry32, shuffle, SUIT_LIST, RANKS } from '../cards';

describe('createDeck', () => {
  it('has 52 cards with unique ids', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
  });

  it('has every rank in every suit exactly once', () => {
    const deck = createDeck();
    for (const suit of SUIT_LIST) {
      for (const rank of RANKS) {
        expect(deck.filter((c) => c.suit === suit && c.rank === rank)).toHaveLength(1);
      }
    }
  });

  it('uses stable ids made of rank and suit', () => {
    const ids = createDeck().map((c) => c.id);
    expect(ids).toEqual(createDeck().map((c) => c.id));
    expect(ids).toEqual(expect.arrayContaining(['AS', '7H', '10D', 'JC']));
  });
});

describe('shuffle', () => {
  it('gives the same order for the same seed', () => {
    const a = shuffle(createDeck(), mulberry32(42)).map((c) => c.id);
    const b = shuffle(createDeck(), mulberry32(42)).map((c) => c.id);
    expect(a).toEqual(b);
  });

  it('gives a different order for a different seed', () => {
    const a = shuffle(createDeck(), mulberry32(1)).map((c) => c.id);
    const b = shuffle(createDeck(), mulberry32(2)).map((c) => c.id);
    expect(a).not.toEqual(b);
  });

  it('returns a new array with the same cards and leaves the input unchanged', () => {
    const deck = createDeck();
    const before = deck.map((c) => c.id);
    const shuffled = shuffle(deck, mulberry32(7));
    expect(shuffled).not.toBe(deck);
    expect(deck.map((c) => c.id)).toEqual(before);
    expect(shuffled.map((c) => c.id).sort()).toEqual([...before].sort());
  });
});
