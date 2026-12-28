import type { Kit } from "../../look/kit";
import type { Rig } from "./rig";

/** What an animal does now. */
export interface Act {
  x: number;
  /** Its soles, or the lowest of what flies and hangs. */
  y: number;
  z: number;
  /** Eased between left and right: never quite from the side, so that both eyes are seen. */
  yaw: number;
  /** Tumbling, when it is blown away. */
  spin: number;
  way: number;
  mood: number;
  /** Of `F.time`. */
  since: number;
  gone: boolean;
  /** How steeply it goes up, per unit ahead. */
  climb: number;
  /** `F.low`: how long the tongue of a chameleon is. */
  low: number;
  /** `F.way` as it is: the angle of a pendulum, 0 hanging down. */
  turn: number;
  /** Where the kettle is, seen from the animal. */
  kx: number;
  ky: number;
  /** Another one for each. */
  seed: number;
  dt: number;
  time: number;
}
/** All animals of one kind; `i` counts within the kind. */
export interface Herd {
  pose(i: number, act: Act): void;
  hide(i: number): void;
}
export type Breed = (kit: Kit, rig: Rig, count: number) => Herd;

/** Hides all parts of one animal: `slots` are the first ones of each part, `each` how many a part has per animal. */
export function hideAll(kit: Kit, slots: readonly (readonly [number, number])[], i: number): void {
  for (const [first, each] of slots) for (let k = 0; k < each; k++) kit.hide(first + i * each + k);
}
