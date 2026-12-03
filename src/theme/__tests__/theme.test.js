// Checks that the theme only uses flat solid hex colors and has positive spacing and font sizes.
import { colors, spacing, fontSizes } from '../theme';

const HEX = /^#[0-9A-F]{6}$/i;

describe('theme', () => {
  it('uses solid six digit hex colors only', () => {
    Object.values(colors).forEach((value) => expect(value).toMatch(HEX));
  });

  it('keeps red and black suit colors distinct', () => {
    expect(colors.suitRed).not.toBe(colors.suitBlack);
  });

  it('has positive spacing and font sizes', () => {
    [...Object.values(spacing), ...Object.values(fontSizes)].forEach((n) =>
      expect(n).toBeGreaterThan(0),
    );
  });
});
