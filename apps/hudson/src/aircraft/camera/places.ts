/** Where the cameras are on each machine. Aircraft's axes: x right, y up, z back, metres. */
import { Aircraft } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { EYE as HERON_EYE } from "../heron/shape";
import { EYE } from "../kite/shape";
import { EYE as WASP_EYE } from "../wasp/shape";

export interface Places {
  /** Behind and above. */
  back: number;
  up: number;
  /** The pilot's eye. */
  seat: V3;
  /** Radians that the pilot looks down at rest: horizon and dials in one picture. */
  nod: number;
  /** Camera at the wing tip, and what it looks at. */
  wing: V3;
  wingLook: V3;
}

const KITE: Places = {
  back: 12,
  up: 3,
  seat: EYE,
  nod: 0.09,
  wing: [6.5, 1.8, 2.3],
  wingLook: [0, 0.2, -3.5],
};
const HERON: Places = {
  back: 13,
  up: 3.2,
  seat: HERON_EYE,
  nod: 0.15,
  wing: [6.8, 2, 2.6],
  wingLook: [0, 0, -3.5],
};
const WASP: Places = {
  back: 13,
  up: 3.5,
  seat: WASP_EYE,
  nod: 0.13,
  wing: [3.4, 0.55, 1.7],
  wingLook: [0, 0.3, -2.6],
};

export const placesOf = (kind: number): Places =>
  kind === Aircraft.sea ? HERON : kind === Aircraft.heli ? WASP : KITE;
