import type { Engine } from "@vektor/engine";
import type { GameFrame, Sim } from "@vektor/shell";
import type { Ray } from "../ray";

export interface CameraRig {
  /** The seat whose body the camera sits in, -1 for none. */
  readonly inside: number;
  update(frame: GameFrame): void;
}
export function createCamera(_engine: Engine, _sim: Sim, _ray: Ray): CameraRig {
  return { inside: -1, update() {} };
}
