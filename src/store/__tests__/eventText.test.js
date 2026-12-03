// Tests for the plain-text wording used by the summary and game screens.
import { coinTossText, roundWinnerText, roundEndNote, survivalNote } from '../eventText.js';

describe('eventText', () => {
  it('shows the coin toss result', () => {
    expect(coinTossText('human')).toBe('Coin toss: You start');
    expect(coinTossText('bot')).toBe('Coin toss: Bot starts');
  });

  it('explains every way a round can end', () => {
    expect(roundWinnerText('human', 'emptyHand')).toBe('You won the round by playing your last card.');
    expect(roundWinnerText('bot', 'sevenOfHearts')).toBe('Bot won the round with the 7 of Hearts.');
    expect(roundWinnerText('bot', 'stalemate')).toBe('Bot won the round with the lower hand.');
    expect(roundEndNote('stalemate')).toBe('Round ended: no cards left to draw');
    expect(roundEndNote('emptyHand')).toBeNull();
  });

  it('notes when the round winner survives at 502 or more', () => {
    expect(survivalNote('human', { human: 530, bot: 100 })).toMatch(/survive this round/);
    expect(survivalNote('human', { human: 501, bot: 100 })).toBeNull();
  });
});
