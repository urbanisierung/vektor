/** Where everything alive is: pure, from the land and the sim's tables. */
import { Area } from "@vektor/newyork";
import { Building, ITEMS, PLAY, PLOT, Road, WORLD, Zone } from "@vektor/wayleave-wasm";

/** Order of `Kind` and `Lane` of wildShapes.ts, which a test cannot load with its meshes. */
const KIND = { bird: 0, sail: 1, sheep: 3, cow: 4, balloon: 7, flag: 8 };
const LANE = { sail: 0, wake: 1, smoke: 2, billow: 3, steam: 4 };
const GAP = [290, 290, 1.7, 4.2, 3.5];

export interface Ground {
  /** `Area` of packages/newyork every 4 m, `side` a row, the world from the north west. */
  cover: Uint8Array;
  side: number;
  height(x: number, z: number): number;
}

export interface Records {
  data: Float32Array<ArrayBuffer>;
  min: [number, number, number];
  max: [number, number, number];
}

export function collector() {
  const values: number[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const metas: number[] = [];
  const cover = (x: number, y: number, z: number, by: number) => {
    min[0] = Math.min(min[0], x - by);
    min[1] = Math.min(min[1], y - by);
    min[2] = Math.min(min[2], z - by);
    max[0] = Math.max(max[0], x + by);
    max[1] = Math.max(max[1], y + by);
    max[2] = Math.max(max[2], z + by);
  };
  const push = (
    x: number,
    y: number,
    z: number,
    s: number,
    u: number,
    v: number,
    w: number,
    place: number,
    id: number,
    motion: number,
  ) => {
    values.push(x, y, z, s, u, v, w, 0);
    metas.push((place | (id << 16) | (motion << 24)) >>> 0);
  };
  return {
    stand(id: number, x: number, y: number, z: number, seed: number, heading: number, size = 1) {
      cover(x, y, z, 30);
      push(x, y, z, seed, heading, size, 0, 0, id, 1);
    },
    orbit(
      id: number,
      x: number,
      y: number,
      z: number,
      phase: number,
      radius: number,
      speed: number,
      swoop: number,
    ) {
      cover(x, y, z, radius + swoop + 30);
      push(x, y, z, phase, radius, speed, swoop, 0, id, 2);
    },
    /** A stretch of lane `id`, `s` metres along its way. */
    lane(id: number, from: readonly number[], to: readonly number[], s = 0) {
      const [x, y, z] = from as [number, number, number];
      const [u, v, w] = to as [number, number, number];
      cover(x, y, z, 50);
      cover(u, v, w, 50);
      const places = Math.max(1, Math.ceil(Math.hypot(u - x, w - z) / GAP[id]!));
      for (let place = 0; place < places; place++) push(x, y, z, s, u, v, w, place, id, 0);
    },
    done(): Records {
      const data = new Float32Array(values);
      const bits = new Uint32Array(data.buffer);
      for (let i = 0; i < metas.length; i++) bits[i * 8 + 7] = metas[i]!;
      return { data, min, max };
    },
  };
}

/** 0..1, the same for the same numbers. */
export function hash(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function coverAt({ cover, side }: Ground, x: number, z: number): number {
  const at = (v: number) =>
    Math.min(side - 1, Math.max(0, Math.round(((v + WORLD) / (2 * WORLD)) * (side - 1))));
  return cover[at(z) * side + at(x)]!;
}

export interface Reach {
  x: number;
  z: number;
  /** Metres to the bank from the middle. */
  half: number;
}

const ROW = 90;

/** The widest water of every row, in chains from north to south: a river, or a lake. */
export function waters(ground: Ground): Reach[][] {
  const chains: Reach[][] = [];
  let chain: Reach[] = [];
  for (let z = -PLAY + 40; z < PLAY; z += ROW) {
    let best: Reach | null = null;
    let from: number | null = null;
    for (let x = -PLAY; x <= PLAY + 8; x += 8) {
      const wet = x <= PLAY && coverAt(ground, x, z) === Area.water;
      if (wet) from ??= x;
      else if (from !== null) {
        const half = (x - 8 - from) / 2;
        if (half >= 24 && half > (best?.half ?? 0)) best = { x: from + half, z, half };
        from = null;
      }
    }
    const last = chain.at(-1);
    if (last && (!best || Math.abs(best.x - last.x) > 140 + Math.abs(best.half - last.half))) {
      chains.push(chain);
      chain = [];
    }
    if (best) chain.push(best);
  }
  if (chain.length) chains.push(chain);
  return chains.filter((c) => c.length > 1);
}

export interface House {
  x: number;
  y: number;
  z: number;
  bx: number;
  bz: number;
  wide: number;
  deep: number;
  zone: number;
  item: number;
  floors: number;
  seed: number;
  people: number;
  workers: number;
}

/** Adds the finished buildings of one answer of `City.buildings`. */
export function houses(out: House[], words: Uint32Array, floats: Float32Array): void {
  for (let at = 0; at < words.length; at += Building.words) {
    if (floats[at + Building.builtF]! < 1) continue;
    const size = words[at + Building.size]!;
    const look = words[at + Building.look]!;
    const living = words[at + Building.people]!;
    out.push({
      x: floats[at + Building.xF]!,
      y: floats[at + Building.yF]!,
      z: floats[at + Building.zF]!,
      bx: floats[at + Building.backF]!,
      bz: floats[at + Building.backF + 1]!,
      wide: (size & 0xff) * PLOT,
      deep: ((size >> 8) & 0xff) * PLOT,
      item: (size >> 16) & 0xff,
      zone: size >>> 24,
      floors: (look >> 8) & 0xff,
      seed: look >>> 16,
      people: living & 0xffff,
      workers: living >>> 16,
    });
  }
}

const CELL = 32;
const CELLS = (2 * WORLD) / CELL;

/** Cells where something is built, a road runs, or land is zoned. */
export function built(list: readonly House[], roads: Uint32Array): Uint8Array {
  const taken = new Uint8Array(CELLS * CELLS);
  const take = (x: number, z: number) => {
    const i = Math.floor((x + WORLD) / CELL);
    const j = Math.floor((z + WORLD) / CELL);
    if (i >= 0 && j >= 0 && i < CELLS && j < CELLS) taken[j * CELLS + i] = 1;
  };
  for (const { x, z, wide, deep } of list) {
    const r = Math.max(wide, deep) / 2;
    for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) take(x + a, z + b);
  }
  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  for (let at = 0; at < roads.length; at += Road.words) {
    const c = f.subarray(at + Road.curveF, at + Road.curveF + 6);
    const parts = Math.max(1, Math.ceil(f[at + Road.lengthF]! / 16));
    for (let i = 0; i <= parts; i++) {
      const t = i / parts;
      const s = 1 - t;
      take(
        s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]!,
        s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]!,
      );
    }
  }
  return taken;
}

/** Nothing within `cells` cells. */
export function free(taken: Uint8Array, x: number, z: number, cells: number): boolean {
  const i = Math.floor((x + WORLD) / CELL);
  const j = Math.floor((z + WORLD) / CELL);
  for (let b = Math.max(0, j - cells); b <= Math.min(CELLS - 1, j + cells); b++) {
    for (let a = Math.max(0, i - cells); a <= Math.min(CELLS - 1, i + cells); a++) {
      if (taken[b * CELLS + a]) return false;
    }
  }
  return true;
}

const PASTURE = 130;

/** Groups of sheep and cows on open grass. */
export function herds(ground: Ground, taken: Uint8Array, lean: boolean): Records {
  const out = collector();
  const n = Math.floor((2 * PLAY) / PASTURE);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (hash(i, j, 1) >= (lean ? 0.14 : 0.3)) continue;
      const cx = -PLAY + (i + 0.2 + 0.6 * hash(i, j, 2)) * PASTURE;
      const cz = -PLAY + (j + 0.2 + 0.6 * hash(i, j, 3)) * PASTURE;
      if (!free(taken, cx, cz, 2)) continue;
      const sheep = hash(i, j, 4) < 0.6;
      const many = Math.round((sheep ? 10 : 5) + hash(i, j, 5) * (sheep ? 14 : 6));
      for (let k = 0; k < many; k++) {
        const x = cx + (hash(i * 97 + k, j, 6) - 0.5) * 55;
        const z = cz + (hash(i * 97 + k, j, 7) - 0.5) * 55;
        if (coverAt(ground, x, z) !== Area.grass) continue;
        const id = sheep ? KIND.sheep : KIND.cow;
        const seed = hash(i * 97 + k, j, 8);
        const y = ground.height(x, z);
        // One in four ambles along as it grazes.
        if (k % 4 === 3) out.orbit(id, x, y, z, seed, 3 + 3 * seed, 0.18, 0);
        else out.stand(id, x, y, z, seed, hash(i * 97 + k, j, 9) * Math.PI * 2);
      }
    }
  }
  return out.done();
}

const WIND: readonly [number, number] = [0.93, 0.37];

/** A place of a building: `u` across its front, `v` away from the road. */
const spot = (h: House, u: number, v: number, y: number): [number, number, number] => [
  h.x - h.bz * u + h.bx * v,
  y,
  h.z + h.bx * u + h.bz * v,
];

const drift = (from: readonly number[], length: number, rise: number): [number, number, number] => [
  from[0]! + WIND[0] * length,
  from[1]! + rise,
  from[2]! + WIND[1] * length,
];

/** The smoke of industry, by its workers. Roofs as city/tile.ts has them. */
export function works(list: readonly House[]): Records {
  const out = collector();
  for (const h of list) {
    if (h.zone !== Zone.industry || h.item || !h.workers) continue;
    const from = spot(h, h.wide / 4, h.deep * 0.05, h.y + 5 * h.floors + 4);
    const strong = Math.min(1, h.workers / 30);
    const mid = drift(from, 9, 12);
    out.lane(LANE.smoke, from, mid);
    out.lane(LANE.billow, mid, drift(mid, 20 + 45 * strong, 14 + 14 * strong));
  }
  return out.done();
}

/** Chimneys of the houses that somebody lives in. */
export function chimneys(list: readonly House[], lean: boolean): Records {
  const out = collector();
  for (const h of list) {
    if (h.zone !== Zone.houses || h.item || !h.people) continue;
    if (hash(h.seed, 3) >= (lean ? 0.25 : 0.7)) continue;
    const d = 4.2 + (((h.seed * 3 * 40503) >>> 7) % 100) / 60;
    // Out of the middle of the ridge: which end has the chimney is the engine's secret.
    const from = spot(h, 0, -h.deep / 2 + 5 + d, h.y + 3.2 * h.floors + 3.8);
    out.lane(LANE.smoke, from, drift(from, 8, 7));
  }
  return out.done();
}

const SCHOOL = ITEMS.indexOf("primary-school") + 1;

export function flags(list: readonly House[]): Records {
  const out = collector();
  for (const h of list) {
    const school = h.item === SCHOOL;
    const inTown = !h.item && (h.zone === Zone.shops || h.zone === Zone.offices);
    if (!school && !(inTown && hash(h.seed, 5) < 0.3)) continue;
    for (const u of school ? [-4, 0, 4] : [h.wide / 2 - 1]) {
      const [x, y, z] = spot(h, u, -h.deep / 2 + 1.5, h.y);
      out.stand(KIND.flag, x, y, z, hash(h.seed, u | 0), Math.atan2(WIND[1], WIND[0]));
    }
  }
  return out.done();
}

/** Flocks over the town and over the water. */
export function flocks(
  ground: Ground,
  list: readonly House[],
  rivers: readonly Reach[][],
  lean: boolean,
): Records {
  const out = collector();
  const flock = (x: number, z: number, high: number, birds: number, radius: number, k: number) => {
    for (let i = 0; i < (lean ? birds / 2 : birds); i++) {
      const a = hash(k, i, 11);
      const b = hash(k, i, 12);
      // Together, in a loose cloud.
      out.orbit(
        KIND.bird,
        x + (a - 0.5) * 12,
        Math.max(0, ground.height(x, z)) + high + b * 8,
        z + (b - 0.5) * 12,
        k * 0.37 + a * 0.14,
        radius * (0.85 + 0.3 * b),
        10,
        3,
      );
    }
  };
  if (list.length) {
    for (let k = 0; k < 5; k++) {
      const h = list[Math.floor(hash(k, 1, 13) * list.length)]!;
      flock(h.x, h.z, 28 + 12 * k, 34, 45 + 18 * k, k);
    }
  }
  rivers.forEach((chain, c) => {
    for (let i = 2; i < chain.length; i += 5) {
      flock(chain[i]!.x, chain[i]!.z, 9, 22, Math.min(80, chain[i]!.half + 20), 20 + c * 50 + i);
    }
  });
  return out.done();
}

export interface Boats {
  sailing: Records;
  moored: Records;
  steam: Records;
}

/** Boats that go down one side of the water and up the other, those at the bank, and where steam rises. */
export function boats(rivers: readonly Reach[][], lean: boolean): Boats {
  const sailing = collector();
  const moored = collector();
  const steam = collector();
  for (const chain of rivers) {
    for (const way of [1, -1]) {
      const line = way === 1 ? chain : chain.toReversed();
      let s = way === 1 ? 0 : 145;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const off = (p: Reach) => [p.x - way * Math.min(p.half * 0.45, 60), 0, p.z] as const;
        const [from, to] = [off(a), off(b)];
        sailing.lane(LANE.sail, from, to, s);
        sailing.lane(LANE.wake, from, to, s);
        s += Math.hypot(to[0] - from[0], to[2] - from[2]);
      }
    }
    chain.forEach((p, i) => {
      if (i % 4 === 1) {
        for (let k = 0; k < 3; k++) {
          const side = i % 8 === 1 ? 1 : -1;
          const z = p.z + k * 14;
          moored.stand(KIND.sail, p.x + side * (p.half - 9), 0, z, hash(i, k, 15), Math.PI / 2);
        }
      }
      for (let k = 0; k < (lean ? 3 : 6); k++) {
        const x = p.x + (hash(i, k, 16) - 0.5) * 1.6 * p.half;
        const from = [x, 0.5, p.z + (hash(i, k, 17) - 0.5) * ROW];
        steam.lane(LANE.steam, from, drift(from, 7, 6));
      }
    });
  }
  return { sailing: sailing.done(), moored: moored.done(), steam: steam.done() };
}

/** Balloons that drift in wide rounds. */
export function balloons(cx: number, cz: number, lean: boolean): Records {
  const out = collector();
  for (let k = 0; k < (lean ? 3 : 7); k++) {
    out.orbit(
      KIND.balloon,
      cx + (hash(k, 1, 18) - 0.5) * 1400,
      90 + 190 * hash(k, 2, 18),
      cz + (hash(k, 3, 18) - 0.5) * 1100,
      hash(k, 4, 18),
      150 + 200 * hash(k, 5, 18),
      2.5,
      6,
    );
  }
  return out.done();
}
