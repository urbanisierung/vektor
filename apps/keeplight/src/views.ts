/** Cameras for stills: `pnpm --filter @vektor/keeplight shot out.png "shot=isle"`. */
import type { Pose } from "@vektor/shell";
import { SITES } from "./world/sites";

const [a] = SITES as [{ x: number; z: number }];
export const VIEWS: Readonly<Record<string, Pose>> = {
  isle: { eye: [a.x - 120, 42, a.z + 95], at: [a.x, 6, a.z] },
  home: { eye: [58, 20, 104], at: [0, 24, 0] },
  high: { eye: [-60, 150, 470], at: [30, 0, -120] },
  low: { eye: [a.x - 14, 14, a.z + 52], at: [a.x + 6, 11, a.z] },
};
