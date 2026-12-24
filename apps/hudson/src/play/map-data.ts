/** What the map is drawn from, without a canvas. Metres, x east, z south; canvas pixels, north up. */
import { COLUMNS, HALF, TILE } from "@vektor/newyork";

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

/** The tiles the view shows, nearest to its middle first. */
/** The column or row of a metre, kept on the map. */
const tileOf = (m: number): number =>
  Math.min(COLUMNS - 1, Math.max(0, Math.floor((m + HALF) / TILE)));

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

/** Metres of a latitude and longitude, see docs/plan/hudson/README.md. */
export const at = (lat: number, lon: number): { x: number; z: number } => ({
  x: Math.round((lon + 73.97) * 84_358),
  z: Math.round((40.73 - lat) * 111_050),
});

/** About the World Trade Center: no goal and no journey leads closer than this. */
export const TOWERS = { ...at(40.712, -74.0125), radius: 450 } as const;

/** The point itself, or the nearest one that keeps clear of the towers. */
export function clearOfTowers(x: number, z: number): [number, number] {
  const dx = x - TOWERS.x;
  const dz = z - TOWERS.z;
  const d = Math.hypot(dx, dz);
  if (d >= TOWERS.radius) return [x, z];
  if (d === 0) return [TOWERS.x, TOWERS.z + TOWERS.radius];
  return [TOWERS.x + (dx / d) * TOWERS.radius, TOWERS.z + (dz / d) * TOWERS.radius];
}

export interface Place {
  name: string;
  x: number;
  z: number;
  water: boolean;
}

const land = (name: string, lat: number, lon: number): Place => ({
  name,
  ...at(lat, lon),
  water: false,
});
const water = (name: string, lat: number, lon: number): Place => ({
  name,
  ...at(lat, lon),
  water: true,
});

/** Boroughs, quarters and waters, each about at its middle. */
export const PLACES: readonly Place[] = [
  land("Financial District", 40.7075, -74.009),
  land("Tribeca", 40.718, -74.0085),
  land("SoHo", 40.7233, -74.0019),
  land("Chinatown", 40.7158, -73.997),
  land("Lower East Side", 40.715, -73.984),
  land("East Village", 40.7265, -73.9815),
  land("Greenwich Village", 40.7335, -74.0005),
  land("Chelsea", 40.7465, -74.0014),
  land("Midtown", 40.7549, -73.984),
  land("Upper West Side", 40.787, -73.9754),
  land("Upper East Side", 40.7736, -73.956),
  land("Harlem", 40.8116, -73.9465),
  land("Washington Heights", 40.8417, -73.9394),
  land("South Bronx", 40.8176, -73.9182),
  land("Astoria", 40.7644, -73.9235),
  land("Long Island City", 40.7447, -73.9485),
  land("Flushing", 40.7654, -73.83),
  land("Greenpoint", 40.7305, -73.9515),
  land("Williamsburg", 40.714, -73.956),
  land("Brooklyn Heights", 40.696, -73.9937),
  land("Park Slope", 40.671, -73.98),
  land("Bedford-Stuyvesant", 40.6872, -73.9418),
  land("Red Hook", 40.675, -74.01),
  land("Bay Ridge", 40.626, -74.03),
  land("Flatbush", 40.6521, -73.9589),
  land("Staten Island", 40.63, -74.11),
  land("Jersey City", 40.7178, -74.06),
  land("Hoboken", 40.744, -74.0324),
  land("Newark", 40.7357, -74.1724),
  water("Hudson River", 40.76, -74.01),
  water("East River", 40.7375, -73.966),
  water("Harlem River", 40.835, -73.933),
  water("Upper Bay", 40.67, -74.045),
  water("Lower Bay", 40.565, -74.05),
  water("The Narrows", 40.607, -74.046),
  water("Newark Bay", 40.67, -74.145),
  water("Jamaica Bay", 40.618, -73.83),
  water("Flushing Bay", 40.77, -73.855),
];
