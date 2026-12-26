/** Where a camera may be: between the walls and over the ground; and where the road goes. */
import type { Node, Road } from "@vektor/formula-wasm";

/** Metres kept from walls and ground. */
const SPACE = 0.4;

export interface Lane {
  /** Moves `p` between the walls and over the ground. `s`: where about it is, within 30 m. */
  keep(p: Float32Array | Float64Array, s: number): void;
  /** The road's bearing at `s`: radians from north, positive to the east. */
  bearing(s: number): number;
}

export function createLane(road: Pick<Road, "at" | "length"> & { nodes: readonly Node[] }): Lane {
  const { nodes, length } = road;
  const n = nodes.length;
  const step = length / n;
  // Flat copies: no objects are walked per frame.
  const x = Float64Array.from(nodes, (it) => it.pos[0]);
  const z = Float64Array.from(nodes, (it) => it.pos[2]);
  const left = Float32Array.from(nodes, (it) => it.left.wall);
  const right = Float32Array.from(nodes, (it) => it.right.wall);
  const place = new Float32Array(2);
  const wrap = (i: number): number => ((i % n) + n) % n;
  return {
    keep(p, s) {
      const about = Math.round(s / step);
      const reach = Math.ceil(30 / step);
      let best = Infinity;
      let [at, share] = [0, 0];
      for (let i = about - reach; i <= about + reach; i++) {
        const a = wrap(i);
        const b = wrap(i + 1);
        const [dx, dz] = [x[b]! - x[a]!, z[b]! - z[a]!];
        const t = ((p[0]! - x[a]!) * dx + (p[2]! - z[a]!) * dz) / (dx * dx + dz * dz);
        const along = Math.max(0, Math.min(1, t));
        const off = (p[0]! - x[a]! - dx * along) ** 2 + (p[2]! - z[a]! - dz * along) ** 2;
        if (off < best) [best, at, share] = [off, a, along];
      }
      const next = wrap(at + 1);
      const [dx, dz] = [x[next]! - x[at]!, z[next]! - z[at]!];
      const size = Math.hypot(dx, dz);
      // To the right of the way (dx, dz) lies (-dz, dx): x is east, z south.
      const [rx, rz] = [-dz / size, dx / size];
      const [cx, cz] = [x[at]! + dx * share, z[at]! + dz * share];
      const d = (p[0]! - cx) * rx + (p[2]! - cz) * rz;
      const mix = (of: Float32Array): number => of[at]! + (of[next]! - of[at]!) * share;
      const free = Math.max(SPACE - mix(left), Math.min(mix(right) - SPACE, d));
      p[0] = p[0]! + rx * (free - d);
      p[2] = p[2]! + rz * (free - d);
      place[0] = (at + share) * step;
      place[1] = free;
      const ground = road.at(place)[1]!;
      p[1] = Math.max(p[1]!, ground + SPACE);
    },
    bearing(s) {
      const i = Math.floor(s / step);
      const [a, b] = [wrap(i - 1), wrap(i + 2)];
      return Math.atan2(x[b]! - x[a]!, z[a]! - z[b]!);
    },
  };
}
