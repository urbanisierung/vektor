/** Where one can stand and where the camera can be: a grid over the whole city, made once from the map. */
import { BLOCKS, DOORS, floorOf, inside, LIFTS, REGIONS, type Region } from "./map";

/** Metres of a cell. */
export const CELL = 0.25;
/** A step up or down that feet take by themselves. */
const STEP = 0.45;
export const MIN_X = -130;
export const MIN_Z = -280;
export const WIDE = 960;
export const DEEP = 1200;
const NONE = 255;
/** Farther from a wall nobody asks. */
const FAR = 6;

/** Distance of every cell to the nearest one that is taken, metres (Felzenszwalb, first along x and then along z). */
function distances(taken: Uint8Array): Float32Array {
  const most = FAR / CELL + 2;
  const row = new Float32Array(WIDE * DEEP).fill(most * most);
  for (let z = 0; z < DEEP; z++) {
    const o = z * WIDE;
    let d = most;
    for (let x = 0; x < WIDE; x++) {
      d = taken[o + x] ? 0 : Math.min(most, d + 1);
      row[o + x] = d * d;
    }
    d = most;
    for (let x = WIDE - 1; x >= 0; x--) {
      d = taken[o + x] ? 0 : Math.min(most, d + 1);
      row[o + x] = Math.min(row[o + x]!, d * d);
    }
  }
  const out = new Float32Array(WIDE * DEEP);
  const reach = Math.ceil(most);
  for (let x = 0; x < WIDE; x++)
    for (let z = 0; z < DEEP; z++) {
      let best = row[z * WIDE + x]!;
      for (let k = 1; k < reach && k * k < best; k++) {
        if (z >= k) best = Math.min(best, k * k + row[(z - k) * WIDE + x]!);
        if (z + k < DEEP) best = Math.min(best, k * k + row[(z + k) * WIDE + x]!);
      }
      out[z * WIDE + x] = Math.min(FAR, Math.sqrt(best) * CELL);
    }
  return out;
}

const cellOf = (x: number, z: number): number => {
  const [i, k] = [Math.floor((x - MIN_X) / CELL), Math.floor((z - MIN_Z) / CELL)];
  return i < 0 || k < 0 || i >= WIDE || k >= DEEP ? -1 : k * WIDE + i;
};

export interface Ground {
  /** Index into REGIONS, 255 for none. */
  readonly regions: Uint8Array;
  regionAt(x: number, z: number): Region | null;
  /** Without what lifts do. */
  floor(x: number, z: number): number;
  /** Metres to the nearest wall, edge or column. */
  clear(x: number, z: number): number;
  /** The same for the camera: it may be over water and low things. */
  sees(x: number, z: number): number;
  /** Lowest ceiling there; high for the open. */
  ceiling(x: number, z: number): number;
}
let made: Ground | null = null;

export function createGround(): Ground {
  if (made) return made;
  const regions = new Uint8Array(WIDE * DEEP).fill(NONE);
  REGIONS.forEach((r, n) => {
    const [x0, z0, x1, z1] = r.box ?? [r.disc![0] - r.disc![2], r.disc![1] - r.disc![2], r.disc![0] + r.disc![2], r.disc![1] + r.disc![2]]; // prettier-ignore
    const a = [Math.floor((x0 - MIN_X) / CELL), Math.floor((z0 - MIN_Z) / CELL)] as const;
    const b = [Math.ceil((x1 - MIN_X) / CELL), Math.ceil((z1 - MIN_Z) / CELL)] as const;
    for (let k = a[1]; k < b[1]; k++)
      for (let i = a[0]; i < b[0]; i++)
        if (inside(r, MIN_X + (i + 0.5) * CELL, MIN_Z + (k + 0.5) * CELL))
          regions[k * WIDE + i] = n;
  });
  const lifts = new Set(LIFTS.map((l) => REGIONS.findIndex((r) => r.id === l.id)));
  const height = (o: number): number =>
    floorOf(REGIONS[regions[o]!]!, MIN_X + ((o % WIDE) + 0.5) * CELL, MIN_Z + (Math.floor(o / WIDE) + 0.5) * CELL); // prettier-ignore
  const walls = new Uint8Array(WIDE * DEEP);
  const blind = new Uint8Array(WIDE * DEEP);
  for (let o = 0; o < walls.length; o++) {
    const n = regions[o]!;
    if (n === NONE) {
      walls[o] = blind[o] = 1;
      continue;
    }
    if (REGIONS[n]!.pit) {
      walls[o] = 1;
      continue;
    }
    // An edge: the next region lies higher or lower than a step.
    for (const next of [o + 1, o + WIDE]) {
      const m = regions[next];
      if (m === undefined || m === n || m === NONE || REGIONS[m]!.pit) continue;
      if (lifts.has(m) || lifts.has(n)) continue;
      if (Math.abs(height(o) - height(next)) > STEP) walls[o] = walls[next] = 1;
    }
  }
  for (const b of BLOCKS) {
    const [w, d] = typeof b.r === "number" ? [b.r, b.r] : b.r;
    for (let k = Math.floor((b.z - d - MIN_Z) / CELL); k <= (b.z + d - MIN_Z) / CELL; k++)
      for (let i = Math.floor((b.x - w - MIN_X) / CELL); i <= (b.x + w - MIN_X) / CELL; i++) {
        const [x, z] = [MIN_X + (i + 0.5) * CELL - b.x, MIN_Z + (k + 0.5) * CELL - b.z];
        if (typeof b.r === "number" ? x * x + z * z > b.r * b.r : Math.abs(x) > w || Math.abs(z) > d) continue; // prettier-ignore
        walls[k * WIDE + i] = 1;
        if (b.high > 1.5) blind[k * WIDE + i] = 1;
      }
  }
  const [walk, look] = [distances(walls), distances(blind)];
  const smooth = (from: Float32Array, x: number, z: number): number => {
    const [u, v] = [(x - MIN_X) / CELL - 0.5, (z - MIN_Z) / CELL - 0.5];
    const [i, k] = [Math.floor(u), Math.floor(v)];
    if (i < 0 || k < 0 || i >= WIDE - 1 || k >= DEEP - 1) return 0;
    const [a, b, o] = [u - i, v - k, k * WIDE + i];
    return (
      (from[o]! * (1 - a) + from[o + 1]! * a) * (1 - b) +
      (from[o + WIDE]! * (1 - a) + from[o + WIDE + 1]! * a) * b
    );
  };
  return (made = {
    regions,
    regionAt(x, z) {
      const o = cellOf(x, z);
      return o < 0 || regions[o] === NONE ? null : REGIONS[regions[o]!]!;
    },
    floor(x, z) {
      const o = cellOf(x, z);
      return o < 0 || regions[o] === NONE ? 0 : floorOf(REGIONS[regions[o]!]!, x, z);
    },
    clear: (x, z) => smooth(walk, x, z),
    sees: (x, z) => smooth(look, x, z),
    ceiling(x, z) {
      const o = cellOf(x, z);
      return o < 0 || regions[o] === NONE ? 0 : (REGIONS[regions[o]!]!.ceil ?? 60);
    },
  });
}

/** Cells of the coarser net on which foes and the computer player find their way. */
export const NET = 0.75;
export const NET_WIDE = Math.floor((WIDE * CELL) / NET);
export const NET_DEEP = Math.floor((DEEP * CELL) / NET);
export const netOf = (x: number, z: number): number => {
  const [i, k] = [Math.floor((x - MIN_X) / NET), Math.floor((z - MIN_Z) / NET)];
  return i < 0 || k < 0 || i >= NET_WIDE || k >= NET_DEEP ? 0 : k * NET_WIDE + i;
};
export const netX = (n: number): number => MIN_X + ((n % NET_WIDE) + 0.5) * NET;
export const netZ = (n: number): number => MIN_Z + (Math.floor(n / NET_WIDE) + 0.5) * NET;

/** Steps to a goal from everywhere: whoever follows the smaller number gets there. */
export class Field {
  readonly steps = new Uint16Array(NET_WIDE * NET_DEEP);
  private readonly line = new Int32Array(NET_WIDE * NET_DEEP);
  private readonly open: Uint8Array;
  /** Which door stands in a cell, -1 for none. */
  private readonly doors: Int16Array;
  constructor(ground: Ground, wide: number) {
    this.open = new Uint8Array(NET_WIDE * NET_DEEP);
    this.doors = new Int16Array(NET_WIDE * NET_DEEP).fill(-1);
    for (let n = 0; n < this.open.length; n++) {
      const [x, z] = [netX(n), netZ(n)];
      this.open[n] = Number(ground.clear(x, z) > wide);
      DOORS.forEach((d, i) => {
        const m = NET / 2 + 0.1;
        if (x > d.box[0] - m && x < d.box[2] + m && z > d.box[1] - m && z < d.box[3] + m)
          this.doors[n] = i;
      });
    }
  }
  /** `shut` says which doors nobody gets through. */
  aim(x: number, z: number, shut: (door: number) => boolean, most = 65_000): void {
    const { steps, line, open, doors } = this;
    steps.fill(65_535);
    let [head, tail] = [0, 0];
    const begin = (n: number): void => {
      if (steps[n] !== 65_535) return;
      steps[n] = 0;
      line[tail++] = n;
    };
    // The goal itself may stand close to a wall.
    const o = netOf(x, z);
    begin(o);
    for (const d of [1, -1, NET_WIDE, -NET_WIDE]) begin(o + d);
    while (head < tail) {
      const n = line[head++]!;
      const s = steps[n]! + 1;
      if (s > most) return;
      for (const d of [1, -1, NET_WIDE, -NET_WIDE]) {
        const m = n + d;
        if (m < 0 || m >= steps.length || steps[m] !== 65_535 || !open[m]) continue;
        const door = doors[m]!;
        if (door >= 0 && shut(door)) continue;
        steps[m] = s;
        line[tail++] = m;
      }
    }
  }
  /** Writes the way from a place into `out`: x and z of a unit. False when there is none. */
  way(x: number, z: number, out: [number, number]): boolean {
    const o = netOf(x, z);
    let [best, at] = [this.steps[o]!, o];
    // Some cells ahead, so that the way is no staircase.
    for (let k = 0; k < 4; k++) {
      let next = at;
      for (const d of [
        1,
        -1,
        NET_WIDE,
        -NET_WIDE,
        NET_WIDE + 1,
        NET_WIDE - 1,
        1 - NET_WIDE,
        -1 - NET_WIDE,
      ]) {
        const s = this.steps[at + d] ?? 65_535;
        if (s < best) [best, next] = [s, at + d];
      }
      if (next === at) break;
      at = next;
    }
    if (at === o) return false;
    const [dx, dz] = [netX(at) - x, netZ(at) - z];
    const far = Math.hypot(dx, dz) || 1;
    out[0] = dx / far;
    out[1] = dz / far;
    return true;
  }
}
