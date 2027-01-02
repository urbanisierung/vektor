/** All numbers of the rules. Lengths in measures of 0.4 m, seconds, 60 steps a second. */
export const DT = 1 / 60;
export const GRAVITY = 55;
/** How things fall, slower than people: one wants to see it. */
export const FALL = 46;
export const FASTEST = 34;
/** Sizes a person can have. */
export const LEAST = 1;
export const MOST = 8;
export const USUAL = 4;
/** Eyes, as a share of one's size. */
export const EYES = 0.9;
/** Half width for each measure of size. */
export const GIRTH = 0.175;
/** Without `max`, a thing grows to this. */
export const GROWS = 8;
/** A thing that owes goes down to this. */
export const OWES = -4;

/** Everything a person can do follows their size. */
export const pace = (s: number): number => 4.6 + 1.1 * s;
/** Half of one's size, and a little to be sure. */
export const leap = (s: number): number => s / 2 + 0.36;
export const step = (s: number): number => Math.max(0.3, 0.1 * s);
export const reach = (s: number): number => 2.6 + 1.1 * s;
/** Largest that one can carry. */
export const grip = (s: number): number => Math.floor(s / 2);
/** Measures of light for each measure of a lamp. */
export const SHINE = 3;
/** Measures of a ruler for each of its size. */
export const LENGTH = 2;
/** Seconds of one round of a clock for each measure of its size. */
export const ROUND = 1.1;
/** How high a spring throws somebody of size `s`. */
export const throws = (spring: number, s: number): number => (spring * 8) / s + 0.4;
/** Seconds between two transfers while the button is held. */
export const AGAIN = 0.24;
export const DECKS = { up: 3.2, down: 4.2 } as const;
export const TROLLEY = { speed: 4.5, rest: 1.4 } as const;
/** A step into a drop ends this far down. */
export const LOST = -14;
