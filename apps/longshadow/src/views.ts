import type { Pose } from "@vektor/shell";

/** Cameras for stills. Any other name keeps the game's own view. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  /** The picture on the title: home, the Needle, the shadow. */
  valley: { eye: [-520, 95, 560], at: [0, 120, 0] },
  /** Where the river comes down below the Stair. */
  falls: { eye: [100, 136, -370], at: [230, 170, -520] },
  slide: { eye: [340, 88, -60], at: [480, 120, -320] },
  canyon: { eye: [616, 97, 370], at: [430, 90, -115] },
  flats: { eye: [230, 4, 900], at: [230, 20, 780] },
  haverley: { eye: [-372, 52, 470], at: [-425, 46, 415] },
  lake: { eye: [-395, 38, 165], at: [-600, 28, 60] },
  quarter: { eye: [120, 128, 60], at: [430, 80, -115] },
  stair: { eye: [0, 140, -330], at: [60, 190, -640] },
  burn: { eye: [470, 110, 300], at: [660, 70, 400] },
  coast: { eye: [60, 52, 800], at: [300, 20, 880] },
  above: { eye: [-700, 520, 900], at: [0, 40, 0] },
  /** The street of Sallow in its one second, and the slope over it. */
  street: { eye: [383, 64, -102], at: [460, 72, -124] },
  sallow: { eye: [350, 100, -20], at: [450, 95, -160] },
  needle: { eye: [-60, 95, 90], at: [0, 125, 0] },
};
