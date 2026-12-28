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
  // Karlsruhe, `&city=karlsruhe`.
  /** The palace and its fan of streets from the north. */
  fan: { eye: [9130, 420, -11300], at: [9080, 0, -8900] },
  palace: { eye: [8930, 95, -8890], at: [9110, 25, -9330] },
  rhine: { eye: [-2300, 330, -5000], at: [1400, 0, -10500] },
  maxau: { eye: [1150, 90, -11150], at: [1720, 25, -11900] },
  turmberg: { eye: [16100, 360, -6300], at: [13600, 60, -8300] },
  durlach: { eye: [13850, 130, -7150], at: [14250, 15, -7650] },
  spa: { eye: [-4300, 420, 17100], at: [-2600, 60, 19000] },
  merkur: { eye: [-1300, 760, 17200], at: [300, 500, 18700] },
  vineyards: { eye: [-7600, 260, 17600], at: [-6200, 120, 19400] },
  fields: { eye: [-900, 260, 200], at: [900, 0, 2600] },
  plain: { eye: [-15000, 1500, 9500], at: [5000, 0, 9000] },
};
