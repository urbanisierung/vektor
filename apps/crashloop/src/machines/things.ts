/** What the player looks at: a box around every machine, and what there is to say about it. */
import type { Ref } from "@vektor/cluster";
import type { Pose } from "./stage";

/** Never the solution, only what a label on the machine would say. */
export interface Info {
  /** "console-backend" */
  title: string;
  /** "Deployment" */
  kind: string;
  /** "" for objects without one. */
  namespace: string;
  /** "2 of 3 ready", "CrashLoopBackOff, 4 restarts" */
  state: string;
  /** Entry of the handbook, see `SKILLS`. */
  skill: string;
  ref: Ref;
  /** Something is wrong with it. */
  bad: boolean;
}

export interface Thing {
  readonly pose: Pose;
  /** As seen from the pose. */
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
  /** Null while there is nothing to see. */
  describe(): Info | null;
}

/** Metres from which a label can be read. */
export const REACH = 5;

/** Distance along a ray to a thing; Infinity past it. Inside a thing it does not count. */
export function hit(
  { pose, min, max }: Thing,
  from: ArrayLike<number>,
  direction: ArrayLike<number>,
): number {
  const dx = from[0]! - pose.x;
  const dz = from[2]! - pose.z;
  const { cos, sin } = pose;
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const o =
      axis === 0 ? cos * dx - sin * dz : axis === 1 ? from[1]! - pose.y : sin * dx + cos * dz;
    const d =
      axis === 0
        ? cos * direction[0]! - sin * direction[2]!
        : axis === 1
          ? direction[1]!
          : sin * direction[0]! + cos * direction[2]!;
    if (Math.abs(d) < 1e-9) {
      if (o < min[axis]! || o > max[axis]!) return Infinity;
      continue;
    }
    const a = (min[axis]! - o) / d;
    const b = (max[axis]! - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near > 0 ? near : Infinity;
}

export class Things {
  private readonly all = new Map<string, Thing>();
  set(key: string, thing: Thing): void {
    this.all.set(key, thing);
  }
  delete(key: string): void {
    this.all.delete(key);
  }
  /** The nearest in reach. `direction` has unit length. */
  inspect(from: ArrayLike<number>, direction: ArrayLike<number>): Info | null {
    let best = REACH;
    let found: Info | null = null;
    for (const thing of this.all.values()) {
      const at = hit(thing, from, direction);
      if (at >= best) continue;
      const info = thing.describe();
      if (!info) continue;
      best = at;
      found = info;
    }
    return found;
  }
}
