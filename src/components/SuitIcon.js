// Suit symbol drawn with react-native-svg (no fonts or images), in the red or black suit color.
import Svg, { Path, Circle } from 'react-native-svg';
import { colors } from '../theme/theme';

const PATHS = {
  H: 'M12 21C12 21 3 14.6 3 8.6C3 5.5 5.4 3 8.3 3C10 3 11.3 3.9 12 5.1C12.7 3.9 14 3 15.7 3C18.6 3 21 5.5 21 8.6C21 14.6 12 21 12 21Z',
  D: 'M12 2L20 12L12 22L4 12Z',
  S: 'M12 2C12 2 3.5 9 3.5 13.5C3.5 16.3 5.7 18 8 18C9.6 18 10.8 17.2 11.3 16.3L10 21.5H14L12.7 16.3C13.2 17.2 14.4 18 16 18C18.3 18 20.5 16.3 20.5 13.5C20.5 9 12 2 12 2Z',
  C: 'M10.8 13.5H13.2L14.6 21.5H9.4Z',
};

export const suitColor = (suit) => (suit === 'H' || suit === 'D' ? colors.suitRed : colors.suitBlack);

export default function SuitIcon({ suit, size = 20, color }) {
  const fill = color ?? suitColor(suit);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {suit === 'C' && (
        <>
          <Circle cx="12" cy="7" r="4.3" fill={fill} />
          <Circle cx="7" cy="13.2" r="4.3" fill={fill} />
          <Circle cx="17" cy="13.2" r="4.3" fill={fill} />
        </>
      )}
      <Path d={PATHS[suit]} fill={fill} />
    </Svg>
  );
}
