/** Shared between the menu and the frame loop. */
export const ui = {
  /** A menu is up: the runner gets no input, and offline the world stands still. */
  menuOpen: false,
  /** Past the title screen. */
  playing: false,
  /** The courtyard belongs to the lesson. */
  lesson: false,
};

/** One colour per seat, linear. The runners wear them, the display names them (`seatCss`). */
export const SEAT_COLORS: readonly (readonly [number, number, number])[] = [
  [0.02, 0.32, 0.75],
  [0.75, 0.52, 0.03],
  [0.06, 0.5, 0.2],
  [0.6, 0.08, 0.4],
  [0.05, 0.5, 0.52],
  [0.32, 0.16, 0.7],
  [0.6, 0.6, 0.58],
  [0.4, 0.55, 0.04],
];

/** What It and the hunters burn in, linear. */
export const HUNTER_COLOR = [1, 0.2, 0.015] as const;

const encode = (v: number): number =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** For the display: lightened, so that it reads on a dark plate. */
export const seatCss = (seat: number): string =>
  `rgb(${(SEAT_COLORS[seat % 8] ?? SEAT_COLORS[0]!).map((v) => encode(0.25 + 0.75 * v)).join(" ")})`;
