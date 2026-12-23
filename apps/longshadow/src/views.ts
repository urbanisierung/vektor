import type { Pose } from "@vektor/shell";

/** Cameras for stills. Any other name keeps the game's own view. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  /** The picture on the title: home, the Needle, the shadow. */
  valley: { eye: [-520, 92, 560], at: [0, 120, 0] },
  haverley: { eye: [-372, 52, 470], at: [-425, 46, 415] },
  lake: { eye: [-395, 38, 165], at: [-600, 28, 60] },
  quarter: { eye: [120, 128, 60], at: [430, 80, -115] },
  stair: { eye: [40, 150, -420], at: [60, 250, -800] },
  burn: { eye: [470, 110, 300], at: [660, 70, 400] },
  coast: { eye: [60, 52, 800], at: [300, 20, 880] },
  above: { eye: [-700, 520, 900], at: [0, 40, 0] },
};
