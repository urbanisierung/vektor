/** Where the cameras are on each machine. Aircraft's axes: x right, y up, z back, metres. */
import { Aircraft } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import type { Glance } from "./seeing";
import { EYE as HERON_EYE } from "../heron/shape";
import { EYE } from "../kite/shape";
import { EYE as WASP_EYE } from "../wasp/shape";

/** A way to sit: eye, radians down, and field of view, up and down and at least across. */
export interface Pose {
  eye: V3;
  /** Radians to the right. */
  turn: number;
  nod: number;
  fov: number;
  wide: number;
}

export interface Places {
  /** Behind and above. */
  back: number;
  up: number;
  /** From the pilot's seat: horizon and dials in one picture; every control; the dials alone. */
  glances: Readonly<Record<Glance, Pose>>;
  /** Camera at the wing tip, and what it looks at. */
  wing: V3;
  wingLook: V3;
}

const DEG = Math.PI / 180;
const KITE: Places = {
  back: 12,
  up: 3,
  glances: {
    ahead: { eye: EYE, turn: 0, nod: 0.09, fov: 62 * DEG, wide: 0 },
    all: { eye: [-0.24, 0.56, 0.2], turn: 0.05, nod: 0.38, fov: 78 * DEG, wide: 78 * DEG },
    dials: { eye: [-0.22, 0.33, -0.12], turn: 0, nod: 0.36, fov: 46 * DEG, wide: 60 * DEG },
  },
  wing: [6.5, 1.8, 2.3],
  wingLook: [0, 0.2, -3.5],
};
const HERON: Places = {
  back: 13,
  up: 3.2,
  glances: {
    ahead: { eye: HERON_EYE, turn: 0, nod: 0.15, fov: 62 * DEG, wide: 0 },
    all: { eye: [-0.28, 0.7, 0.08], turn: 0.1, nod: 0.42, fov: 82 * DEG, wide: 80 * DEG },
    dials: { eye: [-0.18, 0.46, -0.24], turn: 0, nod: 0.36, fov: 46 * DEG, wide: 62 * DEG },
  },
  wing: [6.8, 2, 2.6],
  wingLook: [0, 0, -3.5],
};
const WASP: Places = {
  back: 13,
  up: 3.5,
  glances: {
    ahead: { eye: WASP_EYE, turn: 0, nod: 0.13, fov: 62 * DEG, wide: 0 },
    all: { eye: [0.3, 0.47, -0.52], turn: -0.12, nod: 0.44, fov: 80 * DEG, wide: 60 * DEG },
    dials: { eye: [0.12, 0.2, -0.85], turn: -0.05, nod: 0.36, fov: 46 * DEG, wide: 50 * DEG },
  },
  wing: [3.4, 0.55, 1.7],
  wingLook: [0, 0.3, -2.6],
};

export const placesOf = (kind: number): Places =>
  kind === Aircraft.sea ? HERON : kind === Aircraft.heli ? WASP : KITE;
