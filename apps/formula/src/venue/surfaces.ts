import type { SurfaceSet } from "@vektor/shell/surfaces";
import { drawBoards } from "./brands";
import wgsl from "./surfaces.wgsl?raw";

/** Metres of one repeat; `kit.ts` says what each is for. */
export const VENUE = {
  layers: { cast: 4, sheet: 2, seat: 4, glass: 16.4, boards: 1 },
  wgsl,
  drawn: { boards: drawBoards },
} as const satisfies SurfaceSet;
