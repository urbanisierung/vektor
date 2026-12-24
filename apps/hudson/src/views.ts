import type { Pose } from "@vektor/shell";

/** Cameras for stills. Any other name keeps the game's own view. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  /** Lower Manhattan from over the harbour, the picture everybody knows. */
  harbour: { eye: [-5200, 330, 4900], at: [-3400, 170, 1500] },
  midtown: { eye: [-2700, 560, -600], at: [-1000, 200, -2600] },
  /** Down between the towers. */
  street: { eye: [-1650, 60, -1500], at: [-1000, 80, -2700] },
  park: { eye: [-200, 700, -3000], at: [500, 0, -6500] },
  /** Row houses to the horizon. */
  brooklyn: { eye: [-1500, 260, 6400], at: [800, 20, 9000] },
  /** Fronts from close by: row houses, old walk-ups with shops, towers over an avenue. */
  stoops: { eye: [-880, 60, 6470], at: [-780, 8, 6570] },
  roofs: { eye: [-1390, 95, 900], at: [-1230, 15, 1090] },
  tanks: { eye: [-1330, 150, -900], at: [-1130, 70, -1120] },
  walkups: { eye: [-1330, 34, 960], at: [-1240, 10, 1040] },
  avenue: { eye: [-1130, 95, -2150], at: [-1010, 60, -2420] },
  bridges: { eye: [-2700, 220, 4300], at: [-1900, 60, 2300] },
  above: { eye: [-6500, 5200, 11000], at: [-1000, 0, -1500] },
  /** Over the clouds, and under a low layer. */
  clouds: { eye: [-7000, 2350, 5200], at: [-2500, 1500, -500] },
  /** Down an avenue, against the evening sun. */
  canyon: { eye: [-560, 230, -2900], at: [-1900, 120, -1500] },
  low: { eye: [-4300, 420, 2400], at: [-1500, 330, -1800] },
};
