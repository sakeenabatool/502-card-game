// React context shared by the animation layer and the table components: anchor registration
// (where cards fly from and to), what is hidden until a card lands, and keys that trigger the
// bounce and flash effects. Outside the layer it falls back to "nothing animating".
import { createContext, useContext } from 'react';
import { NOTHING_HIDDEN } from '../../utils/animationTimeline';

export const AnimationContext = createContext({
  anchorProps: () => ({}),
  hidden: NOTHING_HIDDEN,
  bounceKey: 0,
  flashKey: 0,
});

export const useAnimation = () => useContext(AnimationContext);
