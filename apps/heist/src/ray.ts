import { DOORS, FIRST_PANE, Kind, Match, PANE_COUNT } from "@vektor/heist-wasm";
import { type Sim, SOLID_STRIDE, Solid } from "@vektor/shell";

/** Metres from a point along a unit direction to the first solid, at most `max`. */
export type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number;

const GLASS: readonly number[] = [Kind.glass, Kind.pane, Kind.case];

/** Rays through the building as the player sees it: open doors and broken panes let them through. */
export function createRay(
  sim: Pick<Sim, "solids" | "solidCount" | "words">,
  throughGlass = false,
): Ray {
  const { solids, solidCount, words } = sim;
  const skip = Uint8Array.from({ length: solidCount }, (_, i) =>
    throughGlass && GLASS.includes(solids[i * SOLID_STRIDE + Solid.kind]!) ? 1 : 0,
  );
  const open = (i: number): boolean => {
    if (i < FIRST_PANE) return i < DOORS && ((words[Match.doors]! >>> (2 * i)) & 3) === 0;
    const n = i - FIRST_PANE;
    return n < PANE_COUNT && ((words[Match.panes + (n >> 5)]! >>> (n & 31)) & 1) === 1;
  };
  return (x, y, z, dx, dy, dz, max) => {
    let best = max;
    for (let i = 0; i < solidCount; i++) {
      if (skip[i] || open(i)) continue;
      const s = i * SOLID_STRIDE;
      let px = x - solids[s]!;
      let py = y - solids[s + 1]!;
      let pz = z - solids[s + 2]!;
      let vx = dx;
      let vy = dy;
      let vz = dz;
      const w = solids[s + Solid.rot + 3]!;
      if (w < 0.99999) {
        // Into the solid's space: turn by the conjugate.
        const a = -solids[s + Solid.rot]!;
        const b = -solids[s + Solid.rot + 1]!;
        const c = -solids[s + Solid.rot + 2]!;
        let tx = 2 * (b * pz - c * py);
        let ty = 2 * (c * px - a * pz);
        let tz = 2 * (a * py - b * px);
        px += w * tx + b * tz - c * ty;
        py += w * ty + c * tx - a * tz;
        pz += w * tz + a * ty - b * tx;
        tx = 2 * (b * vz - c * vy);
        ty = 2 * (c * vx - a * vz);
        tz = 2 * (a * vy - b * vx);
        vx += w * tx + b * tz - c * ty;
        vy += w * ty + c * tx - a * tz;
        vz += w * tz + a * ty - b * tx;
      }
      let near = 0;
      let far = best;
      for (let k = 0; k < 3; k++) {
        const p = k === 0 ? px : k === 1 ? py : pz;
        const v = k === 0 ? vx : k === 1 ? vy : vz;
        const h = solids[s + Solid.half + k]!;
        if (Math.abs(v) < 1e-7) {
          if (Math.abs(p) > h) far = -1;
          continue;
        }
        const t0 = (-h - p) / v;
        const t1 = (h - p) / v;
        near = Math.max(near, Math.min(t0, t1));
        far = Math.min(far, Math.max(t0, t1));
      }
      if (near < far && near > 0) best = near;
    }
    return best;
  };
}
