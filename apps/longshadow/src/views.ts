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
  burn: { eye: [606, 101, 336], at: [650, 90, 410] },
  corrie: { eye: [-530, 90, -455], at: [-600, 97, -505] },
  /** The beach with the wreck. */
  wreck: { eye: [285, 5, 906], at: [315, 6, 888] },
  hall: { eye: [9.5, 217.4, 6], at: [-6, 217, -2] },
  coast: { eye: [60, 52, 800], at: [300, 20, 880] },
  fall: { eye: [233, 191.5, -507], at: [251, 196, -516] },
  river: { eye: [-101, 90.3, -264.5], at: [-108, 88.2, -268] },
  ice: { eye: [-104.5, 89.4, -270.5], at: [-105.6, 88.5, -271.6] },
  under: { eye: [-460, 26, 150], at: [-440, 24.5, 146] },
  beach: { eye: [-110, 5, 890], at: [-60, 0, 960] },
  /** The yards of Haverley from the north: walls without sun. */
  north: { eye: [-430, 50, 385], at: [-425, 47, 415] },
  above: { eye: [-700, 520, 900], at: [0, 40, 0] },
  /** The street of Sallow in its one second, and the slope over it. */
  street: { eye: [398, 71, -105], at: [428, 72, -119] },
  green: { eye: [429, 70, -110], at: [428, 78, -135] },
  sallow: { eye: [350, 100, -20], at: [450, 95, -160] },
  needle: { eye: [-75, 112, 120], at: [0, 158, 0] },
};
