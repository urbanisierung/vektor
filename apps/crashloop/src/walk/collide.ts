/**
 * One upright body against boxes that stand level and may be turned about the vertical. Seen from above
 * the body is a circle; vertically it is the span from feet to head.
 */
import { SOLID_STRIDE, Solid } from "@vektor/shell";

export const RADIUS = 0.3;
export const STEP = 0.35;
/** Boxes that only touch do not count. */
const SKIN = 1e-4;
/** Seven floats per box: centre xz, half xz, cos and sin of the yaw, bounding radius. */
const FLAT = 7;

export interface Collider {
  /** Highest top under the body that it can stand on without lifting its feet above `feet + STEP`; -Infinity for none. */
  ground(x: number, z: number, feet: number, height: number): number;
  /** Nothing in the way of a body standing here. Steps count as in the way. */
  free(x: number, feet: number, z: number, height: number): boolean;
  /** Pushes `at` (x, feet, z) sideways out of everything that is too high to step on. */
  push(at: Float64Array, height: number): void;
}

/** `solids` as in `Sim.solids`. Those with a 1 in `passable` are not there. */
export function createCollider(solids: Float32Array, passable?: Uint8Array): Collider {
  const count = Math.floor(solids.length / SOLID_STRIDE);
  const flat = new Float64Array(count * FLAT);
  const bottom = new Float64Array(count);
  const top = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const s = i * SOLID_STRIDE;
    const y = solids[s + Solid.center + 1]!;
    const halfY = solids[s + Solid.half + 1]!;
    const yaw = 2 * Math.atan2(solids[s + Solid.rot + 1]!, solids[s + Solid.rot + 3]!);
    const halfX = solids[s + Solid.half]!;
    const halfZ = solids[s + Solid.half + 2]!;
    bottom[i] = y - halfY;
    top[i] = y + halfY;
    const f = i * FLAT;
    flat[f] = solids[s + Solid.center]!;
    flat[f + 1] = solids[s + Solid.center + 2]!;
    flat[f + 2] = halfX;
    flat[f + 3] = halfZ;
    flat[f + 4] = Math.cos(yaw);
    flat[f + 5] = Math.sin(yaw);
    flat[f + 6] = Math.hypot(halfX, halfZ);
  }

  /** The way out of box `i`, written by `overlaps`. */
  const out = { x: 0, z: 0 };
  const overlaps = (i: number, x: number, z: number): boolean => {
    if (passable?.[i]) return false;
    const f = i * FLAT;
    const dx = x - flat[f]!;
    const dz = z - flat[f + 1]!;
    const reach = flat[f + 6]! + RADIUS;
    if (dx > reach || dx < -reach || dz > reach || dz < -reach) return false;
    const c = flat[f + 4]!;
    const s = flat[f + 5]!;
    const u = c * dx - s * dz;
    const v = s * dx + c * dz;
    const hu = flat[f + 2]!;
    const hv = flat[f + 3]!;
    const gu = u - Math.max(-hu, Math.min(hu, u));
    const gv = v - Math.max(-hv, Math.min(hv, v));
    const gap = Math.sqrt(gu * gu + gv * gv);
    if (gap >= RADIUS - SKIN) return false;
    let pu = 0;
    let pv = 0;
    if (gap > 1e-9) {
      const k = (RADIUS - gap) / gap;
      pu = gu * k;
      pv = gv * k;
    } else if (hu - Math.abs(u) < hv - Math.abs(v)) {
      pu = Math.sign(u || 1) * (hu - Math.abs(u) + RADIUS);
    } else {
      pv = Math.sign(v || 1) * (hv - Math.abs(v) + RADIUS);
    }
    out.x = c * pu + s * pv;
    out.z = c * pv - s * pu;
    return true;
  };

  const free = (x: number, feet: number, z: number, height: number): boolean => {
    for (let i = 0; i < count; i++) {
      if (top[i]! <= feet + SKIN || bottom[i]! >= feet + height - SKIN) continue;
      if (overlaps(i, x, z)) return false;
    }
    return true;
  };

  return {
    free,
    ground(x, z, feet, height) {
      let best = -Infinity;
      for (let i = 0; i < count; i++) {
        const y = top[i]!;
        if (y <= best || y > feet + STEP + SKIN || !overlaps(i, x, z)) continue;
        if (y <= feet + SKIN || free(x, y, z, height)) best = y;
      }
      return best;
    },
    push(at, height) {
      // A corner needs one round per wall, a few more settle sharp angles.
      for (let round = 0; round < 6; round++) {
        let moved = false;
        for (let i = 0; i < count; i++) {
          const feet = at[1]!;
          const y = top[i]!;
          if (y <= feet + SKIN || bottom[i]! >= feet + height - SKIN) continue;
          if (!overlaps(i, at[0]!, at[2]!)) continue;
          const { x, z } = out;
          if (y <= feet + STEP + SKIN && free(at[0]!, y, at[2]!, height)) continue;
          at[0]! += x;
          at[2]! += z;
          moved = true;
        }
        if (!moved) return;
      }
    },
  };
}
