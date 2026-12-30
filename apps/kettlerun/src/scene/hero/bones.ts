/** A skeleton of stiff parts: each hangs on another, turns about its joint and carries a slot of the kit. */
import type { Kit } from "../../look/kit";

/** Floats of a bone: place on its parent, yaw, pitch and roll, size across, up and along. */
const FLOATS = 9;
const PLACE = 12;

export class Bones {
  private readonly parents: number[] = [];
  private readonly slots: number[] = [];
  private pose = new Float64Array(0);
  /** Three axes and a place, for each. */
  private world = new Float64Array(0);

  constructor(private readonly kit: Kit) {}

  /** Parents come before their children. `slot` -1: only a joint. */
  add(parent: number, x: number, y: number, z: number, slot = -1): number {
    const n = this.parents.push(parent) - 1;
    this.slots.push(slot);
    const [pose, world] = [new Float64Array((n + 1) * FLOATS), new Float64Array((n + 1) * PLACE)];
    pose.set(this.pose);
    pose.set([x, y, z, 0, 0, 0, 1, 1, 1], n * FLOATS);
    [this.pose, this.world] = [pose, world];
    return n;
  }
  /** Positive `pitch` nods forward; what hangs down swings back. */
  turn(bone: number, pitch: number, yaw = 0, roll = 0): void {
    const o = bone * FLOATS;
    this.pose[o + 3] = yaw;
    this.pose[o + 4] = pitch;
    this.pose[o + 5] = roll;
  }
  move(bone: number, x: number, y: number, z: number): void {
    const o = bone * FLOATS;
    this.pose[o] = x;
    this.pose[o + 1] = y;
    this.pose[o + 2] = z;
  }
  size(bone: number, across: number, up = across, along = across): void {
    const o = bone * FLOATS;
    this.pose[o + 6] = across;
    this.pose[o + 7] = up;
    this.pose[o + 8] = along;
  }
  /** Works all places out and hands them to the kit. */
  settle(): void {
    const { pose: p, world: w, parents, slots, kit } = this;
    for (let i = 0; i < parents.length; i++) {
      const [a, o, up] = [i * FLOATS, i * PLACE, parents[i]! * PLACE];
      const [cy, sy] = [Math.cos(p[a + 3]!), Math.sin(p[a + 3]!)];
      const [cp, sp] = [Math.cos(p[a + 4]!), Math.sin(p[a + 4]!)];
      const [cr, sr] = [Math.cos(p[a + 5]!), Math.sin(p[a + 5]!)];
      const [sx, sv, sz] = [p[a + 6]!, p[a + 7]!, p[a + 8]!];
      // As `Kit.put`: yaw, then pitch, then roll.
      w[o] = (cy * cr + sy * sp * sr) * sx;
      w[o + 1] = cp * sr * sx;
      w[o + 2] = (-sy * cr + cy * sp * sr) * sx;
      w[o + 3] = (-cy * sr + sy * sp * cr) * sv;
      w[o + 4] = cp * cr * sv;
      w[o + 5] = (sy * sr + cy * sp * cr) * sv;
      w[o + 6] = sy * cp * sz;
      w[o + 7] = -sp * sz;
      w[o + 8] = cy * cp * sz;
      w[o + 9] = p[a]!;
      w[o + 10] = p[a + 1]!;
      w[o + 11] = p[a + 2]!;
      if (up >= 0)
        for (let c = 0; c < PLACE; c += 3) {
          const [x, y, z] = [w[o + c]!, w[o + c + 1]!, w[o + c + 2]!];
          for (let k = 0; k < 3; k++)
            w[o + c + k] =
              w[up + k]! * x +
              w[up + 3 + k]! * y +
              w[up + 6 + k]! * z +
              (c === 9 ? w[up + 9 + k]! : 0);
        }
      if (slots[i]! < 0) continue;
      const m = slots[i]! * 16;
      for (let c = 0; c < 4; c++) {
        for (let k = 0; k < 3; k++) kit.matrices[m + c * 4 + k] = w[o + c * 3 + k]!;
        kit.matrices[m + c * 4 + 3] = c === 3 ? 1 : 0;
      }
    }
  }
  /** After `settle`: where a point of a bone is in the world. */
  at(bone: number, x: number, y: number, z: number, out: Float32Array): void {
    const [w, o] = [this.world, bone * PLACE];
    for (let k = 0; k < 3; k++)
      out[k] = w[o + k]! * x + w[o + 3 + k]! * y + w[o + 6 + k]! * z + w[o + 9 + k]!;
  }
}
