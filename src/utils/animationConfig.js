// Animation timings in milliseconds, in one place so they are easy to explain and tune.
// Every single animation runs between 150 and 400 ms. Staggers are only the gaps between the
// start of one card and the next in a sequence (dealing, multi-card draws).

export const DURATIONS = {
  deal: 220, // one card flying from the draw pile to a hand at round start
  play: 300, // a played card flying from a hand to the discard pile
  draw: 260, // a drawn card flying from the draw pile to a hand
  flash: 320, // solid-color flash on the status banner when a penalty or skip lands
  bounce: 250, // discard pile bounce when the active suit changes
  lift: 150, // a card lifting when pressed or selected
  finish: 400, // finish badge for the 7 of Hearts or going out
};

export const STAGGERS = {
  deal: 28, // gap between dealt cards
  draw: 55, // gap between cards of one multi-card draw
};

/** Longest whole sequence; longer ones have their staggers compressed to fit. */
export const MAX_SEQUENCE_MS = 900;

/** Input lock always releases after this, even if an animation never reports that it finished. */
export const SAFETY_UNLOCK_MS = 1000;

/** How far cards lift (in points): playable, pressed, and selected (Jack waiting for a suit). */
export const LIFT = {
  playable: 8,
  pressed: 14,
  selected: 18,
};
