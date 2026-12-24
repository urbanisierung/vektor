import type { Pose } from "@vektor/shell";

/** Named cameras for stills. `eye=x,y,z&at=x,y,z` looks from anywhere. `towns.ts` adds those of its buildings. */
export const VIEWS: Record<string, Pose> = {
  town: { eye: [-1640, 260, 330], at: [-1210, 0, -190] },
  street: { eye: [-1500, 60, 60], at: [-1330, 10, -140] },
  valley: { eye: [-2300, 900, 1900], at: [300, 0, -300] },
  // The whole land from four sides, for `?map=`.
  north: { eye: [0, 1500, -4600], at: [0, 0, 300] },
  east: { eye: [4600, 1500, 0], at: [-300, 0, 0] },
  south: { eye: [0, 1500, 4600], at: [0, 0, -300] },
  west: { eye: [-4600, 1500, 0], at: [300, 0, 0] },
  // Traffic: along the main street, at its kerb, and a crossing from above.
  cars: { eye: [-1272, 27, -193], at: [-1180, 16, -201] },
  kerb: { eye: [-1286, 19.5, -188], at: [-1310, 17, -200] },
  crossing: { eye: [-1235, 52, -165], at: [-1262, 16, -200] },
  above: { eye: [-1390, 150, 20], at: [-1240, 16, -190] },
  bridge: { eye: [150, 48, -370], at: [300, 14, -432] },
  // Land from 60, 200 and 800 m, as a player sees it.
  meadow: { eye: [120, 72, 820], at: [620, 0, 330] },
  river: { eye: [-300, 212, 1300], at: [620, 0, 200] },
  land: { eye: [-1500, 812, 2300], at: [250, 0, 100] },
  plan: { eye: [-1200, 900, 300], at: [-1200, 0, -200] },
};
