/** What the map is drawn from, without a canvas. Metres, x east, z south, the origin in the middle. */
import { Hour } from "@vektor/longshadow-wasm";

/** `PLACES` of crates/longshadow/src/map.rs. */
export const PLACES = [
  { name: "Haverley", x: -420, z: 420 },
  { name: "The Needle", x: 0, z: 46 },
  { name: "The Glasswater", x: -400, z: 150 },
  { name: "Corrie Wood", x: -560, z: -480 },
  { name: "The Stair", x: 60, z: -690 },
  { name: "Sallow", x: 430, z: -115 },
  { name: "The Burn", x: 620, z: 380 },
  { name: "Saltreach", x: 150, z: 770 },
] as const;
export const LAKE = { x: -600, z: 110, halfX: 190, halfZ: 140 } as const;
export const COAST = 850;

/** `SUN` of crates/longshadow/src/light.rs: compass degrees and degrees above the horizon, by `Hour`. */
export const SUN: readonly (readonly [number, number])[] = [
  [255, 20],
  [97, 7],
  [135, 32],
  [180, 54],
  [277, 5],
  [360, -35],
];

/** Unit, towards the sun. */
export function sunOf(hour: number): [number, number, number] {
  const [compass, up] = SUN[hour]!;
  const a = (compass * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}

/**
 * Marching squares: segments x1, z1, x2, z2 every `step` metres of height, those every `heavy` metres apart.
 * `stride` skips grid points.
 */
export function contours(
  heights: Float32Array,
  side: number,
  spacing: number,
  step = 20,
  heavy = 100,
  stride = 1,
): { minor: number[]; major: number[] } {
  const minor: number[] = [];
  const major: number[] = [];
  const half = ((side - 1) * spacing) / 2;
  const cell = stride * spacing;
  const cut: number[] = [];
  for (let j = 0; j + stride < side; j += stride) {
    for (let i = 0; i + stride < side; i += stride) {
      // Corners clockwise from north-west.
      const a = heights[j * side + i]!;
      const b = heights[j * side + i + stride]!;
      const c = heights[(j + stride) * side + i + stride]!;
      const d = heights[(j + stride) * side + i]!;
      const x = i * spacing - half;
      const z = j * spacing - half;
      const high = Math.max(a, b, c, d);
      for (let l = Math.floor(Math.min(a, b, c, d) / step) + 1; l * step <= high; l++) {
        const h = l * step;
        cut.length = 0;
        if (a >= h !== b >= h) cut.push(x + ((h - a) / (b - a)) * cell, z);
        if (b >= h !== c >= h) cut.push(x + cell, z + ((h - b) / (c - b)) * cell);
        if (d >= h !== c >= h) cut.push(x + ((h - d) / (c - d)) * cell, z + cell);
        if (a >= h !== d >= h) cut.push(x, z + ((h - a) / (d - a)) * cell);
        (h % heavy === 0 ? major : minor).push(...cut);
      }
    }
  }
  return { minor, major };
}

/** Rise over run at which hatching starts, and over how much more it grows to full. */
const STEEP = 0.35;
const FULL = 0.9;

/** Per stroke: x, z, unit direction downhill, strength 0..1. */
export function hatching(
  heights: Float32Array,
  side: number,
  spacing: number,
  stride = 1,
): number[] {
  const out: number[] = [];
  const half = ((side - 1) * spacing) / 2;
  for (let j = 1; j < side - 1; j += stride) {
    for (let i = 1; i < side - 1; i += stride) {
      const k = j * side + i;
      const gx = (heights[k + 1]! - heights[k - 1]!) / (2 * spacing);
      const gz = (heights[k + side]! - heights[k - side]!) / (2 * spacing);
      const slope = Math.hypot(gx, gz);
      if (slope <= STEEP) continue;
      const strength = Math.min(1, (slope - STEEP) / FULL);
      out.push(i * spacing - half, j * spacing - half, -gx / slope, -gz / slope, strength);
    }
  }
  return out;
}

/** The ground Tam has been on, in coarse cells: `VISITED_SIDE` squared of them about the middle. 1 once seen. */
export const VISITED_SIDE = 32;
export const VISITED_CELL = 64;
export const createVisited = (): Uint8Array => new Uint8Array(VISITED_SIDE ** 2);
const column = (v: number): number => Math.floor(v / VISITED_CELL) + VISITED_SIDE / 2;

export function visitedAt(visited: Uint8Array, x: number, z: number): boolean {
  const i = column(x);
  const j = column(z);
  return i >= 0 && i < VISITED_SIDE && visited[j * VISITED_SIDE + i] === 1;
}

/** Marks her cell and those round it. True if any is new. Does not allocate. */
export function walk(visited: Uint8Array, x: number, z: number): boolean {
  const i = column(x);
  const j = column(z);
  let news = false;
  for (let v = j - 1; v <= j + 1; v++) {
    for (let u = i - 1; u <= i + 1; u++) {
      if (!(u >= 0 && u < VISITED_SIDE && v >= 0 && v < VISITED_SIDE)) continue;
      const at = v * VISITED_SIDE + u;
      if (visited[at] === 0) news = true;
      visited[at] = 1;
    }
  }
  return news;
}

export const serialiseVisited = (visited: Uint8Array): string => visited.join("");

/** From storage: anything may be in it. */
export function parseVisited(text: string | null): Uint8Array {
  const out = createVisited();
  if (text?.length === out.length && /^[01]*$/.test(text))
    for (let i = 0; i < out.length; i++) out[i] = Number(text[i]);
  return out;
}

/** `Valley.ray`. */
export type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number;

/** As `FAR` of light.rs; the ray starts this far above the ground. */
const FAR = 700;
const ABOVE = 1.5;

/** Which of `n` x `n` cells lie in shade at an hour: 1 for shade. */
export function createShade(
  ray: Ray,
  heights: Float32Array,
  side: number,
  spacing: number,
  n = 160,
): { n: number; data: Uint8Array; step(hour: number, count: number): boolean } {
  const data = new Uint8Array(n * n);
  const extent = (side - 1) * spacing;
  let of: number = -1;
  let next = 0;
  let sun = sunOf(Hour.held);
  return {
    n,
    data,
    /** Up to `count` cells further. True once all are done. */
    step(hour, count) {
      if (hour !== of) {
        of = hour;
        next = 0;
        sun = sunOf(hour);
      }
      if (sun[1] <= 0.02) {
        data.fill(1);
        next = data.length;
      }
      for (const end = Math.min(data.length, next + count); next < end; next++) {
        const x = (((next % n) + 0.5) / n - 0.5) * extent;
        const z = ((Math.floor(next / n) + 0.5) / n - 0.5) * extent;
        const i = Math.round((x + extent / 2) / spacing);
        const j = Math.round((z + extent / 2) / spacing);
        const y = heights[j * side + i]! + ABOVE;
        data[next] = ray(x, y, z, sun[0], sun[1], sun[2], FAR) < FAR ? 1 : 0;
      }
      return next === data.length;
    },
  };
}

export interface Pin {
  x: number;
  z: number;
}

export const MAX_PINS = 40;

/** The oldest goes when the sheet is full. */
export const addPin = (pins: readonly Pin[], x: number, z: number): Pin[] =>
  [...pins, { x, z }].slice(-MAX_PINS);

/** Without the nearest pin within `near` metres; undefined if there is none. */
export function removePin(
  pins: readonly Pin[],
  x: number,
  z: number,
  near: number,
): Pin[] | undefined {
  let found = -1;
  let best = near;
  pins.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d <= best) {
      best = d;
      found = i;
    }
  });
  return found < 0 ? undefined : pins.filter((_, i) => i !== found);
}

export const serialisePins = (pins: readonly Pin[]): string =>
  JSON.stringify(pins.map((p) => [Math.round(p.x), Math.round(p.z)]));

const inside = (v: unknown): v is number => typeof v === "number" && Math.abs(v) <= 1024;

/** From storage: anything may be in it. */
export function parsePins(text: string | null): Pin[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(list)) return [];
    const pins: Pin[] = [];
    for (const entry of list as unknown[]) {
      if (pins.length === MAX_PINS) break;
      if (!Array.isArray(entry)) continue;
      const [x, z] = entry as unknown[];
      if (inside(x) && inside(z)) pins.push({ x, z });
    }
    return pins;
  } catch {
    return [];
  }
}
