/** The country that she walks through: one round of some four kilometres for each road, shaped by its place. */
import type { Place } from "../core/goods";
import { dice, hills, smooth } from "./noise";

/** Metres between samples. A lean device takes every second one. */
export const SIZE = 2560;
const HALF = SIZE / 2;
/** Points on her way. */
const POINTS = 1024;
/** Villages and what else stands beside the way, as shares of a road. */
export const COVER = { grass: 0, wood: 1, rock: 2, sand: 3, road: 4, snow: 5, red: 6, dry: 7 } as const; // prettier-ignore

export interface Spotted {
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
}
export const TREES = ["birch", "oak", "pine", "bare", "blossom", "apple", "spruce", "larch", "umbrella"] as const; // prettier-ignore
export type TreeName = (typeof TREES)[number];
export interface Land {
  place: Place;
  side: number;
  spacing: number;
  heights: Float32Array<ArrayBuffer>;
  cover: Uint8Array<ArrayBuffer>;
  grass: Uint8Array<ArrayBuffer>;
  /** Height of the water, null where there is none. */
  water: number | null;
  length: number;
  at(metres: number, out: { x: number; z: number; yaw: number }): void;
  ground(x: number, z: number): number;
  trees: Record<TreeName, Spotted[]>;
  rocks: Spotted[];
  bushes: Spotted[];
  /** Two of them, then what is special here. */
  villages: { x: number; z: number; yaw: number }[];
  houses: (Spotted & { kind: number; village: number })[];
  lanterns: Spotted[];
  /** Hob, at the end of the last road. */
  hob: { x: number; z: number; yaw: number } | null;
}

interface Shape {
  /** Metres above the water of the land, `d` metres off her way (outwards above 0). */
  high(x: number, z: number, d: number, r: number): number;
  /** Of her way itself. */
  way(a: number): number;
  water: number | null;
}
const ridge = (x: number, z: number, seed: number): number => 1 - Math.abs(hills(x, z, seed));
const terrace = (h: number, step: number): number => {
  const t = h / step;
  const i = Math.floor(t);
  return (i + smooth(0.62, 1, t - i)) * step;
};
const shapes: Readonly<Record<Place, (seed: number) => Shape>> = {
  marsh: (s) => ({
    water: 0,
    way: (a) => 0.75 + 0.25 * Math.sin(a * 5 + s),
    high(x, z, d) {
      const pools = hills(x / 78, z / 78, s) + 0.75 * hills(x / 31, z / 31, s + 1);
      const creek = smooth(0.1, 0.0, Math.abs(hills(x / 260, z / 260, s + 2)));
      const far = smooth(260, 900, Math.abs(d)) * 16 * ridge(x / 420, z / 420, s + 3) ** 2;
      return 0.48 + 1.3 * pools - 2.6 * creek + far + 0.25 * hills(x / 11, z / 11, s + 4);
    },
  }),
  birch: (s) => ({
    water: null,
    way: (a) => 22 + 9 * Math.sin(a * 3 + s) + 4 * Math.sin(a * 7 + s * 2),
    high(x, z, d) {
      const far = smooth(120, 700, Math.abs(d));
      return (
        24 +
        (16 + 34 * far) * hills(x / 330, z / 330, s) +
        9 * hills(x / 120, z / 120, s + 1) +
        2 * hills(x / 38, z / 38, s + 2)
      );
    },
  }),
  canyon: (s) => ({
    water: null,
    way: (a) => 20 + 6 * Math.sin(a * 3 + s),
    high(x, z, d) {
      // Walls that come near and step back, and tables that stand alone.
      const off = Math.abs(d) - 85 - 55 * hills(x / 240, z / 240, s) - 14 * hills(x / 45, z / 45, s + 5); // prettier-ignore
      const gap = smooth(-0.25, 0.25, hills(x / 420, z / 420, s + 1) + (d > 0 ? 0.35 : -0.12));
      const wall = smooth(0, 190, off) * gap * (120 + 50 * hills(x / 300, z / 300, s + 2));
      const dunes = 3.5 * hills(x / 70, z / 70, s + 3) + 1.2 * hills(x / 22, z / 22, s + 4);
      return 20 + dunes * smooth(0, 60, Math.abs(d)) + terrace(wall, 27) + 0.04 * wall;
    },
  }),
  snow: (s) => ({
    water: null,
    way: (a) => 60 + 26 * Math.sin(a * 2 + s) + 7 * Math.sin(a * 5 + s),
    high(x, z, d, r) {
      const far = smooth(70, 620, Math.abs(d));
      const peaks = ridge(x / 370, z / 370, s) ** 2.2 + 0.45 * ridge(x / 140, z / 140, s + 1) ** 2;
      const middle = 330 * smooth(620, 0, r) ** 1.5;
      return (
        56 +
        26 * hills(x / 260, z / 260, s + 2) +
        far * (210 * peaks + middle) +
        3 * hills(x / 40, z / 40, s + 3)
      );
    },
  }),
  lake: (s) => ({
    water: 0,
    way: (a) => -1.9 + 0.5 * Math.sin(a * 4 + s),
    high(x, z, d) {
      const isle = smooth(0.42, 0.8, hills(x / 150, z / 150, s)) * smooth(45, 110, Math.abs(d));
      const shore = smooth(230, 520, Math.abs(d));
      const land = 34 * ridge(x / 420, z / 420, s + 1) + 14 * hills(x / 160, z / 160, s + 2);
      return (
        -3.4 +
        0.7 * hills(x / 60, z / 60, s + 3) +
        isle * (9 + 3 * hills(x / 30, z / 30, s + 4)) +
        shore * (land + 4)
      );
    },
  }),
  coast: (s) => ({
    water: 0,
    way: (a) => 13 + 4 * Math.sin(a * 3 + s),
    high(x, z, d) {
      // The sea is on the outer side.
      const cliff = smooth(78, 128, d + 26 * hills(x / 170, z / 170, s));
      const inland = smooth(40, 520, -d);
      const up = 13 + 3 * hills(x / 130, z / 130, s + 1) + inland * (30 * hills(x / 360, z / 360, s + 2) + 32); // prettier-ignore
      const bed = -4 - 14 * smooth(100, 420, d) + 1.5 * hills(x / 40, z / 40, s + 3);
      return up * (1 - cliff) + bed * cliff;
    },
  }),
};

export interface Work {
  /** Lets the page breathe; between pieces of work. */
  pause(): Promise<unknown>;
}
const wood = (x: number, z: number, scale = 90): number => hills(x / scale, z / scale, 51);
export async function shapeLand(
  place: Place,
  seed: number,
  lean: boolean,
  last: boolean,
  { pause }: Work,
): Promise<Land> {
  // prettier-ignore
  const side = lean ? 513 : 1025;
  const spacing = SIZE / (side - 1);
  const shape = shapes[place](seed % 1000);
  const turn = dice(seed + 77);
  const [p1, p2, p3] = [turn(0, 6.28), turn(0, 6.28), turn(0, 6.28)];
  const reach = (a: number): number =>
    760 + 90 * Math.sin(2 * a + p1) + 52 * Math.sin(3 * a + p2) + 24 * Math.sin(5 * a + p3);
  // Her way, by even steps.
  const px = new Float64Array(POINTS + 1);
  const pz = new Float64Array(POINTS + 1);
  const run = new Float64Array(POINTS + 1);
  for (let i = 0; i <= POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    px[i] = Math.sin(a) * reach(a);
    pz[i] = Math.cos(a) * reach(a);
    if (i) run[i] = run[i - 1]! + Math.hypot(px[i]! - px[i - 1]!, pz[i]! - pz[i - 1]!);
  }
  const length = run[POINTS]!;
  let near = 0;
  const at: Land["at"] = (metres, out) => {
    const m = ((metres % length) + length) % length;
    if (run[near]! > m) near = 0;
    while (run[near + 1]! < m) near++;
    const t = (m - run[near]!) / (run[near + 1]! - run[near]!);
    out.x = px[near]! + (px[near + 1]! - px[near]!) * t;
    out.z = pz[near]! + (pz[near + 1]! - pz[near]!) * t;
    // Which way: turned evenly from one point to the next.
    const way = (i: number): number => {
      const [b, c] = [(i - 1 + POINTS) % POINTS, (i + 1) % POINTS];
      return Math.atan2(px[c]! - px[b]!, pz[c]! - pz[b]!);
    };
    const [a, b] = [way(near % POINTS), way((near + 1) % POINTS)];
    let by = b - a;
    if (by > Math.PI) by -= Math.PI * 2;
    if (by < -Math.PI) by += Math.PI * 2;
    out.yaw = a + by * t;
  };

  const heights = new Float32Array(side * side);
  const cover = new Uint8Array(side * side);
  const grass = new Uint8Array(side * side);
  const spot = { x: 0, z: 0, yaw: 0 };
  // Places of villages and of Hob, whose ground is level.
  const flats: { x: number; z: number; r: number; y: number }[] = [];
  const villages = [0.34, 0.76].map((share, i) => {
    at(share * length * RUN + START, spot);
    // On her right, which on this round is outside; the sea is there on the coast, so inside.
    const out = place === "coast" ? 78 : i ? -82 : 82;
    const [x, z] = [spot.x + Math.cos(spot.yaw) * out, spot.z - Math.sin(spot.yaw) * out];
    const y = Math.max(shape.way(Math.atan2(spot.x, spot.z)), shape.water === null ? -99 : 1.4) + 0.5; // prettier-ignore
    flats.push({ x, z, r: 44, y });
    return { x, z, yaw: spot.yaw + (out > 0 ? -Math.PI / 2 : Math.PI / 2) };
  });
  let hob: Land["hob"] = null;
  if (last) {
    at(RUN * length + START, spot);
    const [x, z] = [spot.x + Math.cos(spot.yaw) * 62, spot.z - Math.sin(spot.yaw) * 62];
    hob = { x, z, yaw: spot.yaw + 0.25 };
    flats.push({ x, z, r: 52, y: shape.way(Math.atan2(spot.x, spot.z)) });
  }
  for (let j = 0; j < side; j++) {
    if (j % (lean ? 12 : 6) === 0) await pause();
    for (let i = 0; i < side; i++) {
      const [x, z] = [i * spacing - HALF, j * spacing - HALF];
      const r = Math.hypot(x, z);
      const a = Math.atan2(x, z);
      const d = r - reach(a);
      const off = Math.abs(d);
      const wild = shape.high(x, z, d, r);
      const own = shape.way(a) + 0.35 * hills(x / 9, z / 9, 31);
      // Wide enough for her, with a soft bank.
      let h = own + (wild - own) * smooth(34, 92, off);
      for (const f of flats) h += (f.y + 0.3 * hills(x / 14, z / 14, 32) - h) * smooth(f.r + 34, f.r, Math.hypot(x - f.x, z - f.z)); // prettier-ignore
      heights[j * side + i] = h;
    }
  }
  const height = (i: number, j: number): number =>
    heights[Math.min(side - 1, Math.max(0, j)) * side + Math.min(side - 1, Math.max(0, i))]!;
  const ground = (x: number, z: number): number => {
    const [u, v] = [(x + HALF) / spacing, (z + HALF) / spacing];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [s, t] = [u - i, v - j];
    const [a, b, c, e] = [height(i, j), height(i + 1, j), height(i, j + 1), height(i + 1, j + 1)];
    // As the engine splits a cell.
    return s > t ? a + (b - a) * s + (e - b) * t : a + (e - c) * s + (c - a) * t;
  };
  const steep = (i: number, j: number): number =>
    Math.hypot(height(i + 1, j) - height(i - 1, j), height(i, j + 1) - height(i, j - 1)) / (2 * spacing); // prettier-ignore

  const trees = Object.fromEntries(TREES.map((t) => [t, []])) as unknown as Land["trees"];
  const [rocks, bushes, lanterns]: Spotted[][] = [[], [], []];
  for (let j = 0; j < side; j++) {
    if (j % (lean ? 16 : 8) === 0) await pause();
    for (let i = 0; i < side; i++) {
      const k = j * side + i;
      const h = heights[k]!;
      const [x, z] = [i * spacing - HALF, j * spacing - HALF];
      const off = Math.abs(Math.hypot(x, z) - reach(Math.atan2(x, z)));
      const slope = steep(i, j);
      const patch = hills(x / 60, z / 60, 41) + 0.5 * hills(x / 17, z / 17, 42);
      // She has gone here before: two tracks, as wide apart as her feet.
      const trod = Math.abs(off - 20) < 5 + 4 * hills(x / 15, z / 15, 43) + 4 * hills(x / 5, z / 5, 44); // prettier-ignore
      let c: number = COVER.grass;
      let g = 190 + 60 * patch;
      if (place === "marsh") {
        if (h < 0.12) [c, g] = [COVER.sand, h > -0.75 ? 190 : 0];
        else if (trod) [c, g] = [COVER.road, 60];
        else if (patch > 0.2) c = COVER.dry;
      } else if (place === "birch") {
        if (trod) [c, g] = [COVER.road, 40];
        else if (patch > -0.15) [c, g] = [COVER.wood, 60];
        if (slope > 0.75) [c, g] = [COVER.rock, 0];
      } else if (place === "canyon") {
        c = slope > 0.55 ? COVER.red : COVER.sand;
        g = 0;
        if (c === COVER.sand && patch > 0.45 && !trod) [c, g] = [COVER.dry, 90];
      } else if (place === "snow") {
        c = slope > 0.85 + 0.2 * patch ? COVER.rock : COVER.snow;
        g = 0;
        if (c === COVER.snow && patch > 0.5 && h < 120 && !trod) [c, g] = [COVER.wood, 50];
      } else if (place === "lake") {
        if (h < 0.35) [c, g] = [COVER.sand, h > -0.8 && h < 0.3 ? 170 : 0];
        else if (patch > 0.3) c = COVER.wood;
      } else {
        if (h < 1.5) [c, g] = [COVER.sand, 0];
        else if (slope > 0.7) [c, g] = [COVER.rock, 20];
        else if (trod) [c, g] = [COVER.road, 70];
        else if (patch > 0.6) c = COVER.dry;
      }
      cover[k] = c;
      grass[k] = Math.min(255, Math.max(0, g));
    }
  }
  await pause();

  // What grows and lies: thrown out at random, thickest beside her way, and kept where it may be.
  const throwAt = dice(seed + 5);
  const clear = (x: number, z: number, r: number): boolean =>
    flats.every((f) => Math.hypot(x - f.x, z - f.z) > f.r + r);
  /** From `close` to `far` off her way. */
  const strew = (
    count: number,
    close: number,
    far: number,
    put: (x: number, z: number, h: number, slope: number, off: number) => void,
  ): void => {
    // prettier-ignore
    for (let n = 0; n < count; n++) {
      const metres = throwAt(0, length);
      const off = (close + (far - close) * throwAt() ** 2.2) * (throwAt() < 0.5 ? 1 : -1);
      at(metres, spot);
      const [x, z] = [spot.x + Math.cos(spot.yaw) * off, spot.z - Math.sin(spot.yaw) * off];
      if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 30) continue;
      const slope = steep(Math.round((x + HALF) / spacing), Math.round((z + HALF) / spacing));
      put(x, z, ground(x, z), slope, Math.abs(off));
    }
  };
  const few = lean ? 0.5 : 1;
  const tree = (name: TreeName, x: number, z: number, y: number, low: number, high: number): void => void trees[name].push({ x, y: y - 0.15, z, yaw: throwAt(0, 6.28), size: throwAt(low, high) }); // prettier-ignore
  if (place === "marsh") {
    strew(1900 * few, 40, 700, (x, z, h) => {
      if (h > 0.5 && clear(x, z, 4) && wood(x, z) > 0.16) tree(throwAt() < 0.45 ? "bare" : "oak", x, z, h, 0.4, 0.75); // prettier-ignore
    });
    strew(1500 * few, 28, 420, (x, z, h) => h > 0.1 && wood(x, z, 40) > -0.1 && bushes!.push({ x, y: h - 0.05, z, yaw: throwAt(0, 6), size: throwAt(0.6, 1.3) })); // prettier-ignore
  } else if (place === "birch") {
    strew(11000 * few, 33, 560, (x, z, h, slope, off) => {
      if (!clear(x, z, 0) || slope > 0.8 || wood(x, z) < (off < 60 ? 0.1 : -0.35)) return;
      tree(throwAt() < 0.86 ? "birch" : throwAt() < 0.6 ? "spruce" : "larch", x, z, h, 0.75, 1.3);
    });
    strew(500 * few, 27, 200, (x, z, h) => clear(x, z, 0) && bushes!.push({ x, y: h - 0.05, z, yaw: throwAt(0, 6), size: throwAt(0.6, 1.2) })); // prettier-ignore
  } else if (place === "canyon") {
    strew(230 * few, 36, 420, (x, z, h, slope) => {
      if (clear(x, z, 0) && slope < 0.35) tree(throwAt() < 0.72 ? "umbrella" : "bare", x, z, h, 0.5, 0.95); // prettier-ignore
    });
    strew(420 * few, 28, 300, (x, z, h, slope) => clear(x, z, 0) && slope < 0.5 && rocks!.push({ x, y: h - 0.4, z, yaw: throwAt(0, 6), size: throwAt(0.7, 5.5) })); // prettier-ignore
    strew(420 * few, 26, 260, (x, z, h, slope) => slope < 0.35 && bushes!.push({ x, y: h - 0.05, z, yaw: throwAt(0, 6), size: throwAt(0.4, 0.95) })); // prettier-ignore
  } else if (place === "snow") {
    strew(6500 * few, 34, 580, (x, z, h, slope) => {
      if (clear(x, z, 0) && slope < 0.75 && h < 190 && wood(x, z) > -0.2) tree(throwAt() < 0.93 ? "spruce" : "bare", x, z, h, 0.65, 1.4); // prettier-ignore
    });
    strew(260 * few, 30, 380, (x, z, h) => clear(x, z, 0) && rocks!.push({ x, y: h - 0.5, z, yaw: throwAt(0, 6), size: throwAt(0.6, 4) })); // prettier-ignore
  } else if (place === "lake") {
    strew(2600 * few, 48, 640, (x, z, h) => {
      if (h > 0.6 && clear(x, z, 2)) tree(throwAt() < 0.5 ? "larch" : throwAt() < 0.6 ? "pine" : "oak", x, z, h, 0.5, 0.95); // prettier-ignore
    });
    strew(320, 25, 270, (x, z, h) => {
      if (h < -0.7) lanterns!.push({ x, y: 0, z, yaw: throwAt(0, 6), size: throwAt(0.8, 1.35) });
    });
    strew(200 * few, 40, 300, (x, z, h) => h > -1.4 && h < 3 && rocks!.push({ x, y: h - 0.4, z, yaw: throwAt(0, 6), size: throwAt(0.6, 2.2) })); // prettier-ignore
  } else {
    // Fruit trees in rows along her way: somebody walked here, and planted as they went.
    for (let m = 0; m < length; m += 15)
      for (const off of [-36, -51, -66, -81, -96, -111, 36, 51]) {
        if (throwAt() < 0.16) continue;
        at(m + throwAt(-1.5, 1.5), spot);
        const o = off + throwAt(-1.5, 1.5);
        const [x, z] = [spot.x + Math.cos(spot.yaw) * -o, spot.z - Math.sin(spot.yaw) * -o];
        const h = ground(x, z);
        if (h > 5 && clear(x, z, 0) && wood(x, z, 130) > -0.45) tree(throwAt() < 0.55 ? "blossom" : "apple", x, z, h, 0.95, 1.5); // prettier-ignore
      }
    strew(900 * few, 120, 640, (x, z, h) => {
      if (h > 4 && clear(x, z, 0) && wood(x, z) > 0) tree(throwAt() < 0.4 ? "umbrella" : throwAt() < 0.5 ? "blossom" : "oak", x, z, h, 0.6, 1); // prettier-ignore
    });
    strew(300 * few, 28, 200, (x, z, h) => h > 2 && clear(x, z, 0) && bushes!.push({ x, y: h - 0.05, z, yaw: throwAt(0, 6), size: throwAt(0.5, 1.1) })); // prettier-ignore
  }

  const houses: Land["houses"] = [];
  villages.forEach((v, n) => {
    // Around a green, the doors towards it, open towards her way.
    const count = 11 + Math.floor(throwAt(0, 4));
    for (let i = 0; i < count; i++) {
      const ring = i % 3 === 2 ? 37 : 23;
      const a = v.yaw + Math.PI + ((i + 0.5) / count - 0.5) * 5 + throwAt(-0.1, 0.1);
      const r = ring + throwAt(-2.5, 2.5);
      const [x, z] = [v.x + Math.sin(a) * r, v.z + Math.cos(a) * r];
      houses.push({ x, z, y: ground(x, z), yaw: a + Math.PI + throwAt(-0.25, 0.25), size: throwAt(0.9, 1.15), kind: i === 4 ? 2 : Math.floor(throwAt(0, 2)), village: n }); // prettier-ignore
    }
  });
  return { place, side, spacing, heights, cover, grass, water: shape.water, length, at, ground, trees, rocks: rocks!, bushes: bushes!, villages, houses, lanterns: lanterns!, hob }; // prettier-ignore
}

/** Where on the round a road begins, and how much of it she walks: she never sees the seam. */
export const START = 90;
export const RUN = 0.9;
/** Metres on the round after so many miles. */
export const metresOf = (land: Land, miles: number, all: number): number =>
  START + (miles / all) * RUN * land.length;
