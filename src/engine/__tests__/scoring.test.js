// Tests for scoring.js: every row of the RULES.md points table, hand totals and elimination.
import { makeCard, createDeck } from '../cards';
import { cardPoints, handPoints, getEliminated, ELIMINATION_LIMIT } from '../scoring';

const card = (id) => makeCard(id.slice(0, -1), id.slice(-1));

describe('cardPoints', () => {
  it.each([
    ['7 of Hearts', ['7H'], 100],
    ['Ace of Spades', ['AS'], 100],
    ['2, 8 and Jack of any suit', ['2H', '2D', '2C', '2S', '8H', '8D', '8C', '8S', 'JH', 'JD', 'JC', 'JS'], 30],
    ['Ace of Hearts, Diamonds or Clubs', ['AH', 'AD', 'AC'], 20],
    ['10, Queen, King', ['10H', '10S', 'QD', 'QC', 'KH', 'KS'], 10],
    ['3, 4, 5, 6, 9 and the other 7s', ['3H', '4D', '5C', '6S', '9C', '9H', '7D', '7C', '7S'], 5],
  ])('%s', (_label, ids, points) => {
    ids.forEach((id) => expect(cardPoints(card(id))).toBe(points));
  });

  it('adds up to 855 over the full deck', () => {
    expect(handPoints(createDeck())).toBe(855);
  });
});

describe('handPoints', () => {
  it('matches the RULES.md example: Ace of Spades, Jack of Diamonds, 4 of Clubs = 135', () => {
    expect(handPoints([card('AS'), card('JD'), card('4C')])).toBe(135);
  });

  it('is 0 for an empty hand', () => {
    expect(handPoints([])).toBe(0);
  });

  it('counts a held 7 of Hearts as 100', () => {
    expect(handPoints([card('7H')])).toBe(100);
    expect(handPoints([card('7H'), card('3C'), card('5D')])).toBe(110);
  });
});

describe('getEliminated', () => {
  it('uses 502 as the limit', () => {
    expect(ELIMINATION_LIMIT).toBe(502);
  });

  it('eliminates nobody below 502', () => {
    expect(getEliminated({ human: 501, bot: 120 }, 'bot')).toEqual([]);
  });

  it('eliminates a player at exactly 502', () => {
    expect(getEliminated({ human: 502, bot: 120 }, 'bot')).toEqual(['human']);
  });

  it('never eliminates the round winner, even past 502', () => {
    expect(getEliminated({ human: 610, bot: 300 }, 'human')).toEqual([]);
  });

  it('eliminates a loser past 502 while the winner is exempt', () => {
    expect(getEliminated({ human: 530, bot: 560 }, 'human')).toEqual(['bot']);
  });
});
