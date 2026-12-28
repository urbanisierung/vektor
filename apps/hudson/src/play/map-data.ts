/** What the map is drawn from, without a canvas. Metres, x east, z south; canvas pixels, north up. */
import { COLUMNS, HALF, TILE } from "@vektor/newyork";
import { HERE, type Place } from "../places";

export const MAP_HALF = HALF;
/** Pixels per metre, closest. */
const CLOSEST = 2;

/** The city point in the middle of the canvas, pixels per metre, and the canvas's size. */
export interface View {
  x: number;
  z: number;
  scale: number;
  width: number;
  height: number;
}

export const toCanvas = (v: View, x: number, z: number): [number, number] => [
  (x - v.x) * v.scale + v.width / 2,
  (z - v.z) * v.scale + v.height / 2,
];

export const toCity = (v: View, px: number, py: number): [number, number] => [
  (px - v.width / 2) / v.scale + v.x,
  (py - v.height / 2) / v.scale + v.z,
];

const within = (value: number): number =>
  Number.isFinite(value) ? Math.min(MAP_HALF, Math.max(-MAP_HALF, value)) : 0;

export function clampView(v: View): void {
  const whole = Math.min(v.width, v.height) / (2 * MAP_HALF);
  v.scale = Math.min(CLOSEST, Math.max(whole, v.scale || whole));
  v.x = within(v.x);
  v.z = within(v.z);
}

/** `factor` above 1 comes closer; the city point under the canvas pixel stays there. */
export function zoomAt(v: View, px: number, py: number, factor: number): void {
  const [x, z] = toCity(v, px, py);
  v.scale *= factor;
  clampView(v);
  v.x = x - (px - v.width / 2) / v.scale;
  v.z = z - (py - v.height / 2) / v.scale;
  clampView(v);
}

/** Moves the view by canvas pixels. */
export function panBy(v: View, dx: number, dy: number): void {
  v.x += dx / v.scale;
  v.z += dy / v.scale;
  clampView(v);
}

/** One of two fingers moved `from` → `to`: their distance zooms, their middle drags. Canvas pixels. */
export function pinch(
  v: View,
  from: readonly [number, number],
  to: readonly [number, number],
  other: readonly [number, number],
): void {
  const before = Math.hypot(from[0] - other[0], from[1] - other[1]);
  const after = Math.hypot(to[0] - other[0], to[1] - other[1]);
  panBy(v, (from[0] - to[0]) / 2, (from[1] - to[1]) / 2);
  if (before > 0) zoomAt(v, (to[0] + other[0]) / 2, (to[1] + other[1]) / 2, after / before);
}

/** The one nearest to the canvas pixel, if closer than `reach` pixels. */
export function nearest<T extends { x: number; z: number }>(
  v: View,
  things: readonly T[],
  px: number,
  py: number,
  reach: number,
): T | undefined {
  let best: T | undefined;
  let close = reach;
  for (const thing of things) {
    const [x, y] = toCanvas(v, thing.x, thing.z);
    const d = Math.hypot(x - px, y - py);
    if (d < close) [best, close] = [thing, d];
  }
  return best;
}

/** CSS pixels and milliseconds. */
export interface Tap {
  x: number;
  y: number;
  time: number;
}

export const doubleTap = (first: Tap | null, next: Tap): boolean =>
  first !== null &&
  next.time - first.time < 350 &&
  Math.hypot(next.x - first.x, next.y - first.y) < 32;

export interface TileAt {
  column: number;
  row: number;
}

/** The column or row of a metre, kept on the map. */
const tileOf = (m: number): number =>
  Math.min(COLUMNS - 1, Math.max(0, Math.floor((m + HALF) / TILE)));

/** The tiles the view shows, nearest to its middle first. */
export function visibleTiles(v: View): TileAt[] {
  const [west, north] = toCity(v, 0, 0);
  const [east, south] = toCity(v, v.width, v.height);
  const out: TileAt[] = [];
  for (let row = tileOf(north); row <= tileOf(south - 1); row++)
    for (let column = tileOf(west); column <= tileOf(east - 1); column++) out.push({ column, row });
  const far = (t: TileAt) =>
    Math.hypot((t.column + 0.5) * TILE - HALF - v.x, (t.row + 0.5) * TILE - HALF - v.z);
  return out.toSorted((a, b) => far(a) - far(b));
}

/** The point itself, or the nearest one that keeps clear of what no goal leads to. */
export function clearOfQuiet(
  x: number,
  z: number,
  avoid: Place["avoid"] = HERE.avoid,
): [number, number] {
  if (!avoid) return [x, z];
  const dx = x - avoid.x;
  const dz = z - avoid.z;
  const d = Math.hypot(dx, dz);
  if (d >= avoid.radius) return [x, z];
  if (d === 0) return [avoid.x, avoid.z + avoid.radius];
  return [avoid.x + (dx / d) * avoid.radius, avoid.z + (dz / d) * avoid.radius];
}
