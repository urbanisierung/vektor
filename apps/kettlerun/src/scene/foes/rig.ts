/** Puts the parts of a thing relative to the whole. */
import { type Kit, Model } from "../../look/kit";

export class Rig {
  /** A slot without a shape, for the sums of `Kit.put`. */
  private readonly spare: number;
  private readonly whole = new Float64Array(16);

  constructor(private readonly kit: Kit) {
    this.spare = kit.mover(new Model());
  }
  /** Where the whole stands; the values of `Kit.put`. */
  at(
    x: number,
    y: number,
    z: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
    sx = 1,
    sy = sx,
    sz = sx,
  ): void {
    this.kit.put(this.spare, x, y, z, yaw, pitch, roll, sx, sy, sz);
    this.on(this.spare);
  }
  /** From now on parts hang on the part in this slot. */
  on(slot: number): void {
    const { matrices } = this.kit;
    for (let i = 0; i < 16; i++) this.whole[i] = matrices[slot * 16 + i]!;
  }
  part(
    slot: number,
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    pitch = 0,
    roll = 0,
    sx = 1,
    sy = sx,
    sz = sx,
  ): void {
    this.kit.put(slot, x, y, z, yaw, pitch, roll, sx, sy, sz);
    const { matrices: m } = this.kit;
    const { whole: w } = this;
    for (let c = slot * 16; c < slot * 16 + 16; c += 4) {
      const [a, b, d, e] = [m[c]!, m[c + 1]!, m[c + 2]!, m[c + 3]!];
      for (let r = 0; r < 3; r++)
        m[c + r] = w[r]! * a + w[4 + r]! * b + w[8 + r]! * d + w[12 + r]! * e;
    }
  }
}
