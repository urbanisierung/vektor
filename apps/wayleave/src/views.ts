import type { Pose } from "@vektor/shell";

/** Named cameras for stills. `eye=x,y,z&at=x,y,z` looks from anywhere. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  town: { eye: [-1640, 260, 330], at: [-1210, 0, -190] },
  street: { eye: [-1500, 60, 60], at: [-1330, 10, -140] },
  valley: { eye: [-2300, 900, 1900], at: [300, 0, -300] },
  // The whole land from four sides, for `?map=`.
  north: { eye: [0, 1500, -4600], at: [0, 0, 300] },
  east: { eye: [4600, 1500, 0], at: [-300, 0, 0] },
  south: { eye: [0, 1500, 4600], at: [0, 0, -300] },
  west: { eye: [-4600, 1500, 0], at: [300, 0, 0] },
  plan: { eye: [-1200, 900, 300], at: [-1200, 0, -200] },
};

/** `shot=p0,p1&poses=x,y,z,x,y,z;...`: several cameras of one's own in one load, each an eye and what it looks at. */
export function posesFrom(params: URLSearchParams): Record<string, Pose> {
  const poses: Record<string, Pose> = {};
  for (const [i, text] of (params.get("poses")?.split(";") ?? []).entries()) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = text.split(",").map(Number);
    poses[`p${i}`] = { eye: [a, b, c], at: [d, e, f] };
  }
  return poses;
}
