/** Where the cameras are on each machine. Aircraft's axes: x right, y up, z back, metres. */
import { Aircraft } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { EYE as HERON_EYE } from "../heron/shape";
import { EYE } from "../kite/shape";

export interface Places {
  /** Behind and above. */
  back: number;
  up: number;
  /** The pilot's eye. */
  seat: V3;
  /** Camera at the wing tip, and what it looks at. */
  wing: V3;
  wingLook: V3;
}

const KITE: Places = {
  back: 12,
  up: 3,
  seat: EYE,
  wing: [6.5, 1.8, 2.3],
  wingLook: [0, 0.2, -3.5],
};
// Heron and Wasp: seats and wing places are placeholders until their models are in.
const HERON: Places = {
  back: 13,
  up: 3.2,
  seat: HERON_EYE,
  wing: [6.8, 2, 2.6],
  wingLook: [0, 0, -3.5],
};
const WASP: Places = {
  back: 13,
  up: 3.5,
  seat: [0.3, 0.35, -0.55],
  wing: [3.6, 0.5, 1.6],
  wingLook: [0, 0, -3],
};

export const placesOf = (kind: number): Places =>
  kind === Aircraft.sea ? HERON : kind === Aircraft.heli ? WASP : KITE;
