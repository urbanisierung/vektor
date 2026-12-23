/** All wardens, by `machineOf`: the five kinds, then the Escapement and the bell wardens by the `Hour` of their bell. */
import { FoeKind } from "@vektor/longshadow-wasm";
import { mower } from "./mower";
import { picker } from "./picker";
import { roller } from "./roller";
import { scarer } from "./scarer";
import { lampbearer } from "./lampbearer";
import { escapement } from "./escapement";
import { topper } from "./topper";
import { dipper } from "./dipper";
import { leveller } from "./leveller";
import { rake } from "./rake";
import { sinker } from "./sinker";
import type { Machine } from "./rig";

export interface Entry {
  name: string;
  machine: Machine;
  /** How many can be drawn at once near by and from afar. */
  near: number;
  far: number;
  /** Metres from the camera at which the coarse model takes over. */
  reach: number;
  /** Of what shines, HDR. */
  glow?: readonly [number, number, number];
}
const SMALL = { near: 4, far: 6, reach: 36 };

const LARGE = { near: 1, far: 1, reach: 90 };

export const MACHINES: readonly Entry[] = [
  { name: "mower", machine: mower, ...SMALL },
  { name: "picker", machine: picker, ...SMALL },
  { name: "roller", machine: roller, ...SMALL, near: 2, far: 4 },
  { name: "scarer", machine: scarer, ...SMALL, near: 2, far: 4 },
  { name: "lampbearer", machine: lampbearer, ...SMALL, near: 3, far: 4 },
  { name: "escapement", machine: escapement, ...LARGE },
  { name: "topper", machine: topper, ...LARGE },
  { name: "dipper", machine: dipper, ...LARGE, glow: [5, 5.4, 5.6] },
  { name: "leveller", machine: leveller, ...LARGE },
  { name: "rake", machine: rake, ...LARGE },
  { name: "sinker", machine: sinker, ...LARGE },
];
/** Index in `MACHINES` of `Foe.kind` and `Foe.extra`. */
export const machineOf = (kind: number, extra: number): number =>
  kind === FoeKind.bell ? FoeKind.bell - 1 + Math.round(extra) : kind - 1;
