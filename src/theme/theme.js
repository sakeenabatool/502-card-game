// App theme: flat solid color palette, spacing and font size constants. Light theme only.

export const colors = {
  background: '#EEF1EC', // calm pale sage, used behind every screen
  surface: '#F7F8F5', // panels and bars that sit on the background
  card: '#FFFFFF', // playing card face
  cardBorder: '#D3D9D1',
  accent: '#1F6F78', // single accent: buttons, highlights, selected state
  accentText: '#FFFFFF', // text drawn on top of the accent color
  textPrimary: '#1E2420',
  textSecondary: '#55605A',
  textMuted: '#8A948D',
  suitRed: '#C0392B', // hearts and diamonds
  suitBlack: '#1B1F1D', // spades and clubs
  divider: '#D9DED7',
  disabled: '#C9CFC7', // disabled button fill
  overlay: '#1E2420', // modal backdrop, drawn with reduced opacity
  error: '#A33A2E', // short plain-text messages such as an illegal tap
  flash: '#EBCBC4', // solid flash behind the status banner when a penalty lands
};

/** Playing card sizes in points (height is width * cardSize.ratio). */
export const cardSize = {
  hand: 62,
  pile: 72,
  opponent: 34,
  ratio: 1.42,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const fontSizes = {
  small: 12,
  body: 16,
  large: 20,
  heading: 28,
  title: 64,
};

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
};

const theme = { colors, spacing, fontSizes, radius, cardSize };

export default theme;
