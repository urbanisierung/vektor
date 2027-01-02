/** Numbers that make days long, purses full and tortoises happy. The balance test plays with them. */
export const HZ = 60;
/** Seconds of play to an hour of hers: a day from six to ten takes six minutes and a half. */
export const HOUR = 24;
export const DAWN = 6;
export const DUSK = 22;
/** She walks between these. */
export const WALKS = [7, 19] as const;
/** Miles an hour for standing, ambling and walking. */
export const PACE = [0, 0.25, 0.36] as const;
export const LEGS = 7;
/** Where on a road its villages are, as a share of it. */
export const STOPS = [0.34, 0.76] as const;

export const SPEED = 5.4;
export const FASTER = 1.25;
export const BARREL = 40;
export const CISTERN = 80;
export const CANS = [8, 16, 30] as const;

export const TIRED = { mile: 4.1, steep: 1.45, stand: 1.7, night: 0.7, stops: 88, goes: 58 };
export const THIRST = { hour: 0.8, dry: 1.6, can: 2.6 };
/** Trust that opens one more plate after the first three. */
export const TRUST = [5, 14, 28, 46, 68, 94, 124, 158, 196, 238] as const;

/** How fast a crop grows where it thrives and where it sulks; without water; beside bees. */
export const GROW = { thrives: 1.34, sulks: 0.7, dry: 0.3, bees: 1.2 };
export const YIELD = { thrives: 3, fine: 2, sulks: 1 };
/** What the basket pays on a day without a village, and what seeds cost by post. */
export const ROADSIDE = 0.7;
export const POST = 1.5;
/** Days between two scenes with the same person. */
export const PAUSE = 2;
