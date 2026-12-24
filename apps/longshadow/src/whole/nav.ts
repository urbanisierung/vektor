/** Ways over the ground of the valley for the script that plays the game: a grid of one metre, round walls and trees. */
import { PLANT_STRIDE, PlantKind, STREAM_STRIDE, type Valley } from "@vektor/longshadow-wasm";
import { type Sim, SOLID_STRIDE } from "@vektor/shell";

const SIDE = 2048;
const MIN = -1024;
const cell = (v: number): number => Math.floor(v - MIN);
const middle = (i: number): number => i + MIN + 0.5;
/** What Tam steps up, and where she fits below. */
const STEP = 0.45;
const TALL = 1.75;
const WIDE = 0.25;
/** Radius of a trunk at scale 1, `plants::size`. */
const TRUNK = { 0: 0.45, 1: 0.35, 2: 0.3, 3: 0.2, 4: 1.1 } as Record<number, number>;

export type Way = [x: number, z: number][];

export function createNav(sim: Pick<Sim, "solids" | "solidCount">, valley: Valley) {
  const height = (x: number, z: number): number => {
    const i = (x - MIN) / valley.spacing;
    const j = (z - MIN) / valley.spacing;
    const [a, b] = [Math.floor(i), Math.floor(j)];
    const [s, t] = [i - a, j - b];
    const h = (di: number, dj: number) => valley.heights[(b + dj) * valley.side + a + di] ?? 0;
    return (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) + (h(0, 1) * (1 - s) + h(1, 1) * s) * t;
  };
  const shut = new Uint8Array(SIDE * SIDE);
  const block = (
    x: number,
    z: number,
    reach: number,
    inside: (x: number, z: number) => boolean,
  ) => {
    for (let j = cell(z - reach); j <= cell(z + reach); j++)
      for (let i = cell(x - reach); i <= cell(x + reach); i++)
        if (inside(middle(i), middle(j))) shut[j * SIDE + i] = 1;
  };
  for (let s = 0; s < sim.solidCount; s++) {
    const b = sim.solids.subarray(s * SOLID_STRIDE, (s + 1) * SOLID_STRIDE);
    const [cx, cy, cz, hx, hy, hz, qx, qy, qz, qw] = b as unknown as number[] as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    // Half size of the turned box along the world's height.
    const up =
      Math.abs(2 * (qx * qy + qw * qz)) * hx +
      Math.abs(1 - 2 * (qx * qx + qz * qz)) * hy +
      Math.abs(2 * (qy * qz - qw * qx)) * hz;
    const reach = Math.hypot(hx, hy, hz) + WIDE;
    block(cx, cz, reach, (x, z) => {
      const ground = height(x, z);
      if (cy + up < ground + STEP || cy - up > ground + TALL) return false;
      // Into the box: turned back by its quaternion, at the height of her middle.
      const d = [x - cx, Math.max(-up, Math.min(up, ground + 1 - cy)), z - cz] as const;
      const t = [
        2 * (d[1] * qz - d[2] * qy),
        2 * (d[2] * qx - d[0] * qz),
        2 * (d[0] * qy - d[1] * qx),
      ] as const;
      const lx = d[0] + qw * t[0] + (t[1] * qz - t[2] * qy);
      const lz = d[2] + qw * t[2] + (t[0] * qy - t[1] * qx);
      return Math.abs(lx) < hx + WIDE && Math.abs(lz) < hz + WIDE;
    });
  }
  for (let p = 0; p < valley.plants.length; p += PLANT_STRIDE) {
    const [kind, x, , z, , scale] = valley.plants.subarray(p, p + PLANT_STRIDE) as unknown as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const r = TRUNK[kind]! * scale * (kind === PlantKind.boulder ? 1.1 : 1) + WIDE;
    block(x, z, r, (a, b) => Math.hypot(a - x, b - z) < r);
  }
  /** Streams cost more than ground: she swims, or is carried off. */
  const wet = new Uint8Array(SIDE * SIDE);
  for (let p = 0; p < valley.streams.length; p += STREAM_STRIDE) {
    const [x, z, level, half] = valley.streams.subarray(p, p + 4) as unknown as [
      number,
      number,
      number,
      number,
    ];
    for (let j = cell(z - half); j <= cell(z + half); j++)
      for (let i = cell(x - half); i <= cell(x + half); i++)
        if (level > height(middle(i), middle(j)) + 0.5) wet[j * SIDE + i] = 1;
  }

  /** Where the ground itself is too steep to stand on, `land::WALKABLE`, whatever way she crosses it. Known once asked. */
  const faces = new Int8Array(SIDE * SIDE);
  const face = (k: number): boolean => {
    if (faces[k] === 0) {
      const [x, z] = [middle(k % SIDE), middle(Math.floor(k / SIDE))];
      const dx = height(x + 0.5, z) - height(x - 0.5, z);
      const dz = height(x, z + 0.5) - height(x, z - 0.5);
      faces[k] = Math.hypot(dx, dz) > 0.95 ? 1 : -1;
    }
    return faces[k] === 1;
  };

  const open = (k: number): boolean => shut[k] === 0;
  /** Cheapest way on foot, or null. The ends may lie in a wall by a little. */
  const find = (x: number, z: number, toX: number, toZ: number, most = 4_000_000): Way | null => {
    const goal = cell(toZ) * SIDE + cell(toX);
    const start = cell(z) * SIDE + cell(x);
    const cost = new Map<number, number>([[start, 0]]);
    const from = new Map<number, number>();
    const done = new Set<number>();
    // A heap of [estimate, cell].
    const heap: [number, number][] = [[0, start]];
    const push = (e: [number, number]): void => {
      let i = heap.push(e) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up]![0] <= e[0]) break;
        heap[i] = heap[up]!;
        i = up;
      }
      heap[i] = e;
    };
    const pop = (): [number, number] => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length > 0) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
          if (heap[c]![0] >= last[0]) break;
          heap[i] = heap[c]!;
          i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length > 0 && done.size < most) {
      const k = pop()[1];
      if (done.has(k)) continue;
      done.add(k);
      const [i, j] = [k % SIDE, Math.floor(k / SIDE)];
      if (Math.abs(i - (goal % SIDE)) <= 1 && Math.abs(j - Math.floor(goal / SIDE)) <= 1) {
        const way: Way = [[toX, toZ]];
        for (let c: number | undefined = k; c !== undefined; c = from.get(c))
          way.push([middle(c % SIDE), middle(Math.floor(c / SIDE))]);
        return way.toReversed();
      }
      const here = height(middle(i), middle(j));
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const n = (j + dj) * SIDE + i + di;
          if (i + di < 2 || j + dj < 2 || i + di > SIDE - 3 || j + dj > SIDE - 3) continue;
          if (!open(n) && Math.hypot(middle(i + di) - x, middle(j + dj) - z) > 1.5) continue;
          if (di !== 0 && dj !== 0 && (!open(j * SIDE + i + di) || !open((j + dj) * SIDE + i)))
            continue;
          const far = Math.hypot(di, dj);
          const rise = (height(middle(i + di), middle(j + dj)) - here) / far;
          if (rise > 0.85 || rise < -1.1) continue;
          const steep = Math.abs(rise);
          const g =
            cost.get(k)! + far * (1 + steep * steep * 6 + (face(n) ? 15 : 0)) * (wet[n] ? 5 : 1);
          if (g >= (cost.get(n) ?? Infinity)) continue;
          cost.set(n, g);
          from.set(n, k);
          push([g + Math.hypot(middle(i + di) - toX, middle(j + dj) - toZ), n]);
        }
    }
    return null;
  };
  const avoided: number[] = [];
  return {
    height,
    /** As in `Valley`. */
    held: valley.held,
    find,
    /** Rather a detour than through there: wardens. */
    shun(x: number, z: number, reach: number) {
      for (let j = cell(z - reach); j <= cell(z + reach); j++)
        for (let i = cell(x - reach); i <= cell(x + reach); i++)
          if (Math.hypot(middle(i) - x, middle(j) - z) < reach) wet[j * SIDE + i] = 1;
    },
    /** Somebody got stuck there: go another way. */
    avoid(x: number, z: number) {
      const k = cell(z) * SIDE + cell(x);
      if (shut[k] === 1) return;
      shut[k] = 1;
      avoided.push(k);
    },
    /** Forgets what was avoided. False when there was nothing. */
    forget(): boolean {
      for (const k of avoided) shut[k] = 0;
      return avoided.splice(0).length > 0;
    },
  };
}
export type Nav = ReturnType<typeof createNav>;
