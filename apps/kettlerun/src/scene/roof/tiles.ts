/** Clay pantiles that really lap over each other, and what caps them. */
import { add, cross, type Mesher, scale, type V3 } from "@vektor/shell";
import { type Model, random } from "../../look/kit";
import { moss, type Stock } from "./stock";

/** Width of a tile, the length of it that shows, how deep its wave is. */
const WIDE = 1.5;
const COURSE = 1.86;
const WAVE = 0.27;
const CREST = 0.76;
const THICK = 0.13;

/** Across a tile, 0..1: a shallow trough, then a roll. Its highest place is 0. */
const wave = (u: number): number =>
  (u < 0.55
    ? -0.3 * Math.sin((u / 0.55) * Math.PI)
    : Math.sin(((u - 0.55) / 0.45) * Math.PI) ** 0.8 * 0.95 + 0.05) *
    (WAVE / 1.3) -
  WAVE / 1.3;

export interface Slope {
  /** The upper corner, from which `across` and `down` go. Unit vectors, and across x down points out. */
  at: V3;
  across: V3;
  down: V3;
  wide: number;
  long: number;
  seed: number;
  /** 0 fine, 1 for what stands behind. */
  coarse?: boolean;
  /** Where along `across` a roll is to lie. */
  crest?: number;
  /** Cushions of moss per tile. */
  moss?: number;
  tiles?: Stock["tiles"];
}

/** Rows of tiles over a slope. What sticks out at the sides is cut to `wide`. */
export function pantiles(model: Model, s: Stock, slope: Slope): void {
  const { at, across, down, wide, long, coarse = false } = slope;
  const n = cross(across, down);
  const luck = random(slope.seed);
  const kinds = slope.tiles ?? s.tiles;
  const courses = Math.max(1, Math.round(long / COURSE));
  const step = long / courses;
  const steps = coarse ? 6 : 13;
  const shift =
    slope.crest === undefined ? 0 : (((slope.crest - CREST * WIDE) % WIDE) + WIDE) % WIDE;
  const first = shift > 0 ? -1 : 0;
  const count = Math.ceil((wide - shift) / WIDE);
  const point = (a: number, d: number, h: number): V3 =>
    add(at, add(add(scale(across, a), scale(down, d)), scale(n, h)));
  for (let j = 0; j < courses; j++)
    for (let i = first; i < count; i++) {
      const lift = coarse ? 0 : (luck() - 0.5) * 0.03;
      const skew = coarse ? 0 : (luck() - 0.5) * 0.05;
      const kind = kinds[Math.floor(luck() ** 1.4 * kinds.length)]!;
      const m: Mesher = model.round(kind);
      const low = (j + 1) * step + (coarse ? 0 : (luck() - 0.5) * 0.07);
      const rows: V3[][] = [];
      // Down the tile: from under the one above to its lip, over the lip, and to its lower edge.
      const lines = coarse
        ? ([
            [j * step - 0.05, -0.035],
            [low, 0.035],
            [low, -THICK],
          ] as const)
        : ([
            [j * step - 0.12, -0.04],
            [low - 0.05, 0.03],
            [low, 0.005],
            [low, -THICK],
          ] as const);
      for (const [d, h] of lines) {
        const row: V3[] = [];
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const a = Math.max(0, Math.min(wide, shift + (i + u) * WIDE));
          row.push(point(a, d + skew * (u - 0.5), h + wave(u) + lift));
        }
        rows.push(row);
      }
      m.grid(rows);
      if (slope.moss && luck() < slope.moss) {
        const a = shift + (i + 0.27) * WIDE;
        if (a > 0.4 && a < wide - 0.4)
          moss(
            model,
            s,
            point(a, low + 0.12, wave(0.27) + 0.02),
            0.16 + luck() * 0.24,
            Math.floor(luck() * 1e6),
          );
      }
    }
}

/** Half round tiles along a ridge from x0 to x1, their tops at `y`. */
export function ridge(
  model: Model,
  s: Stock,
  x0: number,
  x1: number,
  y: number,
  z: number,
  seed: number,
  coarse = false,
): void {
  const luck = random(seed);
  const count = Math.round((x1 - x0) / 2.5);
  const step = (x1 - x0) / count;
  const sides = coarse ? 6 : 16;
  for (let i = 0; i < count; i++) {
    const m = model.round(s.tiles[(Math.floor(luck() * 4) * 2) % 5]!);
    const from = x0 + i * step;
    const to = from + step;
    // The wide end lies over the narrow one of the next.
    const lines = [
      [from + (i ? 0.02 : 0), 0.62, -0.14],
      [from + (i ? 0.02 : 0), 0.78, 0.0],
      [from + 0.05, 0.8, 0.03],
      [from + 0.3, 0.8, 0.03],
      [from + 0.36, 0.76, -0.005],
      [to + (i < count - 1 ? 0.1 : 0), 0.7, -0.03],
      [to + (i < count - 1 ? 0.1 : 0), 0.55, -0.16],
    ] as const;
    const tilt = coarse ? 0 : (luck() - 0.5) * 0.03;
    m.grid(
      lines.map(([x, r, top]) =>
        Array.from({ length: sides + 1 }, (_, k): V3 => {
          const a = (k / sides - 0.5) * 2 * 1.75;
          return [x, y + top - r * (1 - Math.cos(a)) * 0.92, z + Math.sin(a) * r + tilt];
        }),
      ),
    );
  }
  if (coarse) return;
  // Lime under their edges, with moss on it.
  const lime: V3[][] = [];
  const n = Math.ceil((x1 - x0) * 3);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const w = 0.05 * Math.sin(i * 2.1) + 0.05 * Math.sin(i * 0.83 + 2);
    lime.push([
      [x, y - 0.55, z + 0.6],
      [x, y - 0.8 - w * 0.4, z + 0.92 + w],
      [x, y - 1.15 - w, z + 0.98 + w],
    ]);
  }
  model.round(s.mortar).grid(lime);
  for (let x = x0 + luck() * 3; x < x1 - 0.5; x += 1.6 + luck() * 4)
    moss(model, s, [x, y - 0.95, z + 1.02], 0.2 + luck() * 0.22, Math.floor(luck() * 1e6));
}

/** Broad caps over a ridge that runs away from the camera: flat on top from x0 to x1. */
export function caps(
  model: Model,
  s: Stock,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
): void {
  const luck = random(Math.floor(x0 * 7));
  const outline = (grow: number, drop: number): [number, number][] => {
    const out: [number, number][] = [];
    const [c, half] = [(x0 + x1) / 2, (x1 - x0) / 2 + 0.03];
    for (let k = 0; k <= 16; k++) {
      const t = (k / 16 - 0.5) * 2;
      const e = Math.sign(t) * Math.abs(t) ** 0.55;
      out.push([c + e * (half - drop * 0.4) + e * grow, y + 0.03 - drop - 0.62 * Math.abs(t) ** 5]);
    }
    return out;
  };
  const count = Math.round((z1 - z0) / 2);
  const step = (z1 - z0) / count;
  for (let i = 0; i < count; i++) {
    const front = z1 - i * step;
    const m = model.round(s.tiles[(Math.floor(luck() * 4) * 2) % 5]!);
    const lines = [
      [front, 0.16],
      [front, 0.02],
      [front - 0.05, 0],
      [front - 0.35, 0],
      [front - 0.42, 0.04],
      [front - step - 0.05, 0.05],
    ] as const;
    m.grid(lines.map(([z, drop]) => outline(0, drop).map(([x, h]): V3 => [x, h, z])));
  }
}
