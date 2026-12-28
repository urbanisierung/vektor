/** Towers of rock as they stand in the Dolomites: upright walls in beds with ledges between them, cracked from top to bottom. */
import type { V3 } from "@vektor/shell";
import type { Kit, Level } from "../kit/model";
import { area, type P2 } from "../kit/shape";

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Smooth noise, -1..1. `round`: it repeats after so many units of x. */
export function noise(x: number, y: number, seed: number, round = 1e9): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [ease(x - i), ease(y - j)];
  const at = (a: number, b: number): number => hash((i + a) % round, j + b, seed);
  const low = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
  return (low + (at(0, 1) + (at(1, 1) - at(0, 1)) * u - low) * v) * 2 - 1;
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (t: number): number => Math.min(1, Math.max(0, t));

export interface Tower {
  /** Seen from above, any way round. */
  outline: readonly P2[];
  /** Metres: where the walls begin, deep below the ground. */
  foot: number;
  /** The top is a line from here to there. */
  ridge: readonly [V3, V3];
  /** 0..1: how upright the wall is that looks to (x, z). 0 is a broken slope, 1 a wall. Default 0.8 all around. */
  steep?: (x: number, z: number) => number;
  /** Above 1 a broken slope is round, below it hollow. Default 0.85. */
  bulge?: number;
  /** Metres that buttresses stand out, and that beds stand out over each other. */
  rough: number;
  step?: number;
  /** 0..1: up to where an upright wall goes before it leans back to the ridge. Default 0.7. */
  shoulder?: number;
  /** Metres that the ridge goes up and down. */
  jag?: number;
  /** Size of buttresses and chimneys: 1 for a wall some 300 m wide. */
  scale?: number;
  beds: number;
  columns: number;
  seed: number;
  /** Metres that the picture of the wall takes across and up, and the height of its lower edge. */
  picture?: readonly [number, number, number];
  /** Metres above which some snow lies on the ledges. */
  snow?: number;
}

/** Points along the outline, the same way apart, counter-clockwise seen from above; the first is also the last. */
function around(outline: readonly P2[], n: number): { p: P2; out: P2; s: number }[] {
  const ring = area(outline) > 0 ? outline.toReversed() : outline;
  const long = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const all = long.reduce((sum, l) => sum + l, 0);
  const at = (s: number): P2 => {
    let left = ((s % all) + all) % all;
    let i = 0;
    while (left > long[i]! && i < ring.length - 1) left -= long[i++]!;
    const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
    return [mix(a[0], b[0], left / long[i]!), mix(a[1], b[1], left / long[i]!)];
  };
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (i % n) * (all / n);
    // Over a stretch of the wall, so that corners are round.
    const reach = all / 24;
    const [a, b] = [at(s - reach), at(s + reach)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [m, p] = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], at(s)];
    return {
      p: [mix(p[0], m[0]!, 0.5), mix(p[1], m[1]!, 0.5)] as const,
      out: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
      s: (i / n) * all,
    };
  });
}

const fold = (v: number): number => 1 - 2 * Math.abs(v);

/** One tower into the shapes of `level`; `share` of the beds and columns. */
export function rock(kit: Kit, t: Tower, level: Level = "near", share = 1): void {
  const beds = Math.max(4, Math.round(t.beds * share));
  const n = Math.max(10, Math.round(t.columns * share));
  const { seed, rough, step = rough * 0.35, jag = 0, foot, scale = 1 } = t;
  const [from, to] = t.ridge;
  const ring = around(t.outline, n);
  const all = ring.at(-1)!.s;
  const [wide, high, low] = t.picture ?? [400, 500, foot];
  const turns = Math.max(1, Math.round(all / wide));
  const top = (from[1] + to[1]) / 2;
  const line: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const flat = line[0] ** 2 + line[2] ** 2 || 1;

  const columns = ring.map(({ p, out, s }) => {
    const along = clamp(((p[0] - from[0]) * line[0] + (p[1] - from[2]) * line[2]) / flat);
    const peak: V3 = [
      from[0] + line[0] * along,
      from[1] +
        line[1] * along +
        jag * (noise(along * 7.3, 0.5, seed + 9) - 0.6 * Math.abs(along - 0.5)),
      from[2] + line[2] * along,
    ];
    const steep = clamp(t.steep?.(out[0], out[1]) ?? 0.8);
    const turn = (s / all) % 1;
    // Lattices of noise that close around the tower.
    const wave = (metres: number, y: number, k: number): number => {
      const m = Math.max(3, Math.round(all / metres / scale));
      return noise(turn * m, y, seed + k, m);
    };
    const bend = t.shoulder ?? 0.7;
    const shoulder = bend + (1 - bend) * (0.67 * wave(75, 0.5, 1) + 0.3 * wave(26, 0.5, 2));
    const put = (f: number, bed: number): V3 => {
      const y = mix(foot, top, f) + f ** 4 * (peak[1] - top);
      const above = clamp((f - shoulder) / (1 - shoulder));
      // Walls and shelves by turns, up to the ridge.
      const shelf = above * 3 + 0.5 * wave(48, 0.5, 8);
      const shelves = clamp(
        (Math.floor(shelf) + clamp((shelf - Math.floor(shelf)) * 2.6 - 1.3)) / 3,
      );
      const wall =
        (0.07 * Math.min(f, shoulder)) / shoulder +
        0.93 * mix(above ** 1.2, shelves, above < 1 ? 0.65 : 0);
      const stairs =
        (Math.floor(f * 7 + 0.4 * wave(60, 0.5, 3)) + clamp(((f * 7 + 7) % 1) * 1.6 - 0.6)) / 7;
      const slope = clamp(mix(f, stairs, 0.45)) ** (t.bulge ?? 0.85);
      const g = f >= 1 ? 1 : clamp(mix(slope, wall, steep));
      const free = (1 - g) ** 0.6 * Math.min(1, (1 - f) * 8);
      const off =
        rough *
          (1.1 * wave(105, y / 420 / scale, 10) +
            0.6 * fold(wave(52, y / 260 / scale, 4)) -
            // Chimneys, narrow and deep.
            1.5 * clamp(1 - Math.abs(wave(44, y / 330 / scale, 11)) * 5) +
            0.4 * fold(wave(21, y / 110 / scale, 5)) +
            0.3 * wave(9, y / 35 / scale, 6)) +
        step * (0.5 * (hash(bed, 0, seed) - 0.5) + 1.3 * wave(33, bed * 0.8 + 0.5, 7));
      return [
        mix(p[0], peak[0], g) + out[0] * off * free,
        y,
        mix(p[1], peak[2], g) + out[1] * off * free,
      ];
    };
    return { put, s };
  });
  const shape = kit[level]("dolomite");
  const uv = (row: readonly V3[], i: number): P2 => [
    (columns[i]!.s / all) * turns + seed * 0.37,
    -(row[i]![1] - low) / high,
  ];
  /** Every bed is a strip of its own, and so is every ledge: the edges stay hard. */
  const strip = (a: V3[], b: V3[]): void => {
    const rows = [a, b];
    shape.grid(rows, (r, i) => uv(rows[r]!, i));
  };
  const edges = Array.from({ length: beds + 1 }, (_, i) =>
    i === 0 || i === beds ? i / beds : (i + 0.7 * (hash(i, 1, seed) - 0.5)) / beds,
  );
  const row = (f: number, bed: number): V3[] => columns.map(({ put }) => put(f, bed));
  let last: V3[] | undefined;
  for (let k = 0; k < beds; k++) {
    const [a, b] = [edges[k]!, edges[k + 1]!];
    const bottom = row(a, k);
    // The wall of a bed is steeper than the tower: the ledge above it takes back what is missing.
    const lid = row(b, k).map((p, i): V3 => {
      const q = bottom[i]!;
      const hold = k === beds - 1 ? 0 : 0.25;
      return [mix(p[0], q[0], hold), p[1], mix(p[2], q[2], hold)];
    });
    if (last) {
      strip(
        last,
        bottom.map((p, i): V3 => [p[0], last![i]![1] + 0.02 * (p[1] - last![i]![1]) + 0.6, p[2]]),
      );
      if (level === "near" && t.snow !== undefined) drifts(kit, last, bottom, t.snow, seed + k);
    }
    strip(bottom, lid);
    last = lid;
  }
}

/** Old snow on the wider ledges. */
function drifts(kit: Kit, a: readonly V3[], b: readonly V3[], above: number, seed: number): void {
  for (let i = 1; i < a.length; i++) {
    const [p, q, r, s] = [a[i - 1]!, a[i]!, b[i]!, b[i - 1]!];
    const deep = Math.hypot(s[0] - p[0], s[2] - p[2]) + Math.hypot(r[0] - q[0], r[2] - q[2]);
    const facesNorth = clamp(0.5 - (p[2] - s[2]) * -0.15);
    if (deep < 7 || p[1] < above || hash(i, 3, seed) > 0.35 + 0.5 * facesNorth) continue;
    const lift = (v: V3, w: V3, t: number, up: number): V3 => [
      mix(v[0], w[0], t),
      v[1] + up,
      mix(v[2], w[2], t),
    ];
    kit
      .near("white")
      .facing(
        [lift(p, s, 0.25, 0.7), lift(q, r, 0.3, 0.7), lift(q, r, 1, 1.6), lift(p, s, 1, 1.6)],
        [0, 1, 0],
      );
  }
}

/** Upright boxes in a tower, so that nothing flies through it. */
export function touchable(kit: Kit, { outline, foot, ridge, steep }: Tower): void {
  const [xs, zs] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
  const [a, b] = ridge;
  const [mx, mz, top] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.max(a[1], b[1])];
  const slices = [0, 0.3, 0.5, 0.65, 0.78, 0.88, 0.96];
  slices.slice(1).forEach((to, i) => {
    const from = slices[i]!;
    const keep = (x: number, z: number): number => {
      const s = clamp(steep?.(x, z) ?? 0.8);
      return 1 - mix(to, to < 0.7 ? 0.07 : 0.07 + 0.93 * ((to - 0.7) / 0.3) ** 1.25, s);
    };
    const west = mix(mx, Math.min(...xs), 0.92 * keep(-1, 0));
    const east = mix(mx, Math.max(...xs), 0.92 * keep(1, 0));
    const north = mix(mz, Math.min(...zs), 0.92 * keep(0, -1));
    const south = mix(mz, Math.max(...zs), 0.92 * keep(0, 1));
    const [x, z] = [(west + east) / 2, (north + south) / 2];
    kit.solid(
      [x, mix(foot, top, from), z],
      [x, mix(foot, top, to), z],
      Math.max(6, east - west),
      Math.max(6, south - north),
    );
  });
}
