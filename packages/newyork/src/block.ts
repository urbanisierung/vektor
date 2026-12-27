import {
  CITY_BUILDING,
  CITY_PIECE_PARAPETS,
  CITY_PIECE_ROOFS,
  CITY_PIECE_WALLS,
  CITY_ROOF,
  CITY_WALL,
  type CityBlockDesc,
  type CityPiece,
  CityThing,
  CityWall,
} from "@vektor/engine";
import earcut from "earcut";
import { MODELLED } from "./modelled";
import {
  areaOf,
  bearing,
  down,
  extent,
  isRectangle,
  longestSide,
  makeRoof,
  type Roof,
  roofFor,
  Shape,
} from "./pitch";
import { furnish, type Site, type Thing } from "./things";
import { cornerOf, type Place, OPEN, type Tile, UNIT } from "./tile";

/** Metres: up to here buildings are drawn as the map has them. */
export const WHOLE = 2200;
/** Metres: how far the simple shapes are seen, for buildings under 6 m, 13 m, 32 m and the rest. */
export const RANGES = [3600, 6200, 10500, 30000] as const;

const MOST = 65536;
/** Decimetres: the top a building needs to be in a block of each level. */
const LEAST = [0, 0, 130, 320] as const;
const COURTYARD = 400 * UNIT * UNIT;
const TOLERANCE = 2 * UNIT;
/** How far a wall's points step out to look for a neighbour. */
const OUT = 0.6 * UNIT;
const STREET = 25 * UNIT;
/** Metres: up to here walls of flat roofs have a parapet, and small and large things are seen. */
const PARAPETS = 900;
const SMALL = 700;
const LARGE = 1800;
/** Decimetres: under this a pitched roof is a flat lid far away. */
const LID = 40;
/** Grid cells are 16 m: a shift of points. */
const CELL = 7;
/** How far a piece may reach, whole and simple. */
const REACH = [160 * UNIT, 400 * UNIT] as const;
/** Road kinds of tool/build.py with shops: primary, secondary, tertiary. */
const isShopRoad = (kind: number) => kind >= 3 && kind <= 5;
/** Row, masonry, tower, glass, stone, civic. */
const HAS_SHOPS = [false, true, true, true, true, true, false, true, false];

/** Kinds from here on are those of made up towns: what stands on and around them comes with the tile. */
const TOWN = 64;
/** And from here on those whose fronts the game brings (`setCityFronts`): with shops where the street has them. */
const OWN = 78;
/** Share of such a house's height under which a neighbour is no more than a lean-to. */
const LEAN = 0.4;
/** Things with holes in them. */
const CUT: ReadonlySet<number> = new Set([CityThing.fence, CityThing.railing, CityThing.steel]);

/** Outlines: where each ring starts in `points` and how many it has, 0 when it is dropped. */
interface Outlines {
  points: Int16Array;
  start: Uint32Array;
  size: Uint16Array;
}

/** Twice the signed area. */
function area(points: Int16Array, start: number, size: number): number {
  let sum = 0;
  for (let k = 0, j = size - 1; k < size; j = k++) {
    const a = (start + j) * 2;
    const b = (start + k) * 2;
    sum += points[a]! * points[b + 1]! - points[b]! * points[a + 1]!;
  }
  return sum;
}

/** Douglas-Peucker on a closed ring: sets `keep` for the points that stay, at least 3. */
function reduce(points: Int16Array, start: number, size: number, keep: Uint8Array): void {
  const x = (k: number) => points[(start + (k % size)) * 2]!;
  const z = (k: number) => points[(start + (k % size)) * 2 + 1]!;
  keep.fill(0, 0, size);
  // The ring is cut at its first point and the one farthest from it.
  let far = 0;
  let most = -1;
  for (let k = 1; k < size; k++) {
    const d = (x(k) - x(0)) ** 2 + (z(k) - z(0)) ** 2;
    if (d > most) [most, far] = [d, k];
  }
  keep[0] = keep[far] = 1;
  const todo = [0, far, far, size];
  let kept = 2;
  let spare = -1; // the point farthest from its line, in case only the two ends stay
  let spareFar = -1;
  while (todo.length) {
    const to = todo.pop()!;
    const from = todo.pop()!;
    const [ax, az, dx, dz] = [x(from), z(from), x(to) - x(from), z(to) - z(from)];
    const length = dx * dx + dz * dz;
    let worst = -1;
    let at = -1;
    for (let k = from + 1; k < to; k++) {
      const [px, pz] = [x(k) - ax, z(k) - az];
      const t = length ? Math.max(0, Math.min(1, (px * dx + pz * dz) / length)) : 0;
      const d = (px - t * dx) ** 2 + (pz - t * dz) ** 2;
      if (d > worst) [worst, at] = [d, k];
    }
    if (worst > TOLERANCE * TOLERANCE) {
      keep[at] = 1;
      kept++;
      todo.push(from, at, at, to);
    } else if (worst > spareFar) [spareFar, spare] = [worst, at];
  }
  if (kept < 3 && spare >= 0) keep[spare] = 1;
}

// Scratch for `square`, grown when a ring is longer.
let sorted = new Float64Array(64);
let hull = new Float64Array(260);

const clamp = (v: number) => Math.max(-32768, Math.min(32767, Math.round(v)));

/**
 * The smallest rectangle around a ring, written over it when the ring covers most of it.
 * Returns the new size.
 */
function square(points: Int16Array, start: number, size: number): number {
  // Sorted along x, then z, as one number each: the hull is walked there and back.
  if (size > sorted.length) {
    sorted = new Float64Array(size);
    hull = new Float64Array(size * 4 + 4);
  }
  for (let k = 0; k < size; k++) {
    const i = (start + k) * 2;
    sorted[k] = (points[i]! + 32768) * 65536 + points[i + 1]! + 32768;
  }
  sorted.subarray(0, size).sort();
  let n = 0; // numbers in the hull, x and z in turn
  for (let half = 0; half < 2; half++) {
    const first = n;
    for (let k = 0; k < size; k++) {
      const key = sorted[half ? size - 1 - k : k]!;
      const x = Math.floor(key / 65536) - 32768;
      const z = (key % 65536) - 32768;
      while (
        n > first + 2 &&
        (hull[n - 2]! - hull[n - 4]!) * (z - hull[n - 3]!) -
          (hull[n - 1]! - hull[n - 3]!) * (x - hull[n - 4]!) <=
          0
      )
        n -= 2;
      hull[n++] = x;
      hull[n++] = z;
    }
    n -= 2; // the next half starts there
  }
  const own = area(points, start, size);
  let around = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2)
    around += hull[j]! * hull[i + 1]! - hull[i]! * hull[j + 1]!;
  // No rectangle is smaller than the hull.
  if (Math.abs(own) < 0.85 * Math.abs(around)) return size;
  let best = Infinity;
  let [ux, uz, u0, u1, v0, v1] = [1, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const dx = hull[j]! - hull[i]!;
    const dz = hull[j + 1]! - hull[i + 1]!;
    const length = Math.sqrt(dx * dx + dz * dz);
    if (!length) continue;
    const ex = dx / length;
    const ez = dz / length;
    let lowU = Infinity;
    let highU = -Infinity;
    let lowV = Infinity;
    let highV = -Infinity;
    for (let k = 0; k < n; k += 2) {
      const u = hull[k]! * ex + hull[k + 1]! * ez;
      const v = hull[k + 1]! * ex - hull[k]! * ez;
      if (u < lowU) lowU = u;
      if (u > highU) highU = u;
      if (v < lowV) lowV = v;
      if (v > highV) highV = v;
    }
    const covered = (highU - lowU) * (highV - lowV);
    if (covered < best) {
      best = covered;
      [ux, uz, u0, u1, v0, v1] = [ex, ez, lowU, highU, lowV, highV];
    }
  }
  const share = Math.abs(own) / 2 / best;
  // A ring that already is that rectangle stays as it is, so that both shapes can share it.
  if (share < 0.85 || (size === 4 && share > 0.995)) return size;
  const corners = [u0, v0, u1, v0, u1, v1, u0, v1];
  for (let k = 0; k < 4; k++) {
    // This order winds positive; the other way round for a ring that does not.
    const i = own > 0 ? k : 3 - k;
    const u = corners[i * 2]!;
    const v = corners[i * 2 + 1]!;
    points[(start + k) * 2] = clamp(u * ux - v * uz);
    points[(start + k) * 2 + 1] = clamp(u * uz + v * ux);
  }
  return 4;
}

/** The simple shape of every building up to `count`, in the same places as the whole one. */
function simplify(whole: Outlines, firstRing: Uint32Array, count: number): Outlines {
  const points = new Int16Array(whole.points.length);
  const size = new Uint16Array(whole.size.length);
  let keep = new Uint8Array(1024);
  for (let b = 0; b < count; b++) {
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      const start = whole.start[r]!;
      const n = whole.size[r]!;
      const outside = r === firstRing[b];
      if (!outside && Math.abs(area(whole.points, start, n)) < COURTYARD * 2) continue;
      if (n <= 3) {
        points.set(whole.points.subarray(start * 2, (start + n) * 2), start * 2);
        size[r] = n;
        continue;
      }
      if (n > keep.length) keep = new Uint8Array(n);
      reduce(whole.points, start, n, keep);
      let m = 0;
      for (let k = 0; k < n; k++) {
        if (!keep[k]) continue;
        points[(start + m) * 2] = whole.points[(start + k) * 2]!;
        points[(start + m) * 2 + 1] = whole.points[(start + k) * 2 + 1]!;
        m++;
      }
      size[r] = outside ? square(points, start, m) : m;
    }
  }
  return { points, start: whole.start, size };
}

/** Things by the cells of a box they touch. */
function grid(count: number, boxes: Int32Array) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count * 4; i += 4) {
    x0 = Math.min(x0, boxes[i]! >> CELL);
    z0 = Math.min(z0, boxes[i + 1]! >> CELL);
    x1 = Math.max(x1, boxes[i + 2]! >> CELL);
    z1 = Math.max(z1, boxes[i + 3]! >> CELL);
  }
  const wide = count ? x1 - x0 + 1 : 0;
  const deep = count ? z1 - z0 + 1 : 0;
  const first = new Int32Array(wide * deep + 1);
  const each = (i: number, take: (cell: number) => void) => {
    for (let z = boxes[i * 4 + 1]! >> CELL; z <= boxes[i * 4 + 3]! >> CELL; z++)
      for (let x = boxes[i * 4]! >> CELL; x <= boxes[i * 4 + 2]! >> CELL; x++)
        take((z - z0) * wide + x - x0);
  };
  for (let i = 0; i < count; i++) each(i, (c) => first[c]!++);
  for (let c = 1; c <= wide * deep; c++) first[c]! += first[c - 1]!;
  const items = new Int32Array(first[wide * deep]!);
  for (let i = count - 1; i >= 0; i--) each(i, (c) => (items[--first[c]!] = i));
  /** The cell at a place in points, -1 outside. */
  const at = (x: number, z: number) => {
    const i = Math.floor(x / (1 << CELL)) - x0;
    const j = Math.floor(z / (1 << CELL)) - z0;
    return i >= 0 && j >= 0 && i < wide && j < deep ? j * wide + i : -1;
  };
  return { first, items, at };
}

/** The shop streets, each segment in the cells within reach of it. */
function streets({ sizes, points, kind, level }: Tile["roads"]) {
  const segments: number[] = [];
  const boxes: number[] = [];
  let at = 0;
  for (let r = 0; r < sizes.length; r++) {
    const size = sizes[r]!;
    if (isShopRoad(kind[r]!) && level[r] === 0) {
      for (let k = at; k < at + size - 1; k++) {
        const [ax, az, bx, bz] = points.subarray(k * 2, k * 2 + 4) as unknown as number[];
        segments.push(ax!, az!, bx!, bz!);
        boxes.push(
          Math.min(ax!, bx!) - STREET,
          Math.min(az!, bz!) - STREET,
          Math.max(ax!, bx!) + STREET,
          Math.max(az!, bz!) + STREET,
        );
      }
    }
    at += size;
  }
  const { first, items, at: cell } = grid(boxes.length / 4, new Int32Array(boxes));
  return (x: number, z: number): boolean => {
    const c = cell(x, z);
    if (c < 0) return false;
    for (let i = first[c]!; i < first[c + 1]!; i++) {
      const s = items[i]! * 4;
      const [ax, az] = [segments[s]!, segments[s + 1]!];
      const [dx, dz] = [segments[s + 2]! - ax, segments[s + 3]! - az];
      const [px, pz] = [x - ax, z - az];
      const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1)));
      if ((px - t * dx) ** 2 + (pz - t * dz) ** 2 <= STREET * STREET) return true;
    }
    return false;
  };
}

/** Walls or roof triangles of one shape, building after building. */
interface Items {
  words: Uint32Array;
  /** Per building: its first item and how many. */
  first: Uint32Array;
  count: Uint32Array;
  used: number;
}
const items = (most: number, width: number, buildings: number): Items => ({
  words: new Uint32Array(most * width),
  first: new Uint32Array(buildings),
  count: new Uint32Array(buildings),
  used: 0,
});

/** Room for `more` items of `width` words. */
function room(out: Items, more: number, width: number): void {
  if ((out.used + more) * width <= out.words.length) return;
  const words = new Uint32Array(Math.max(out.words.length * 2, (out.used + more) * width));
  words.set(out.words);
  out.words = words;
}

/** Where the items of a list lie, per entry. */
interface Bounds {
  low: Int32Array;
  high: Int32Array;
  box: Int32Array;
  /** How far the roof reaches down from `high`. */
  drop: Int32Array;
}

function putWall(
  out: Items,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  owner: number,
  before: number,
  bits: number,
): void {
  const at = out.used++ * 3;
  out.words[at] = (ax & 0xffff) | (az << 16);
  out.words[at + 1] = (bx & 0xffff) | (bz << 16);
  out.words[at + 2] = owner | ((Math.round((before * 2) / UNIT) & 2047) << 16) | (bits << 27);
}

/** The triangles of a pitched roof. */
function addRoof(out: Items, at: number, made: Roof, owner: number): void {
  out.first[at] = out.used;
  for (const list of [made.top, made.gaps]) {
    room(out, list.length / 9, CITY_ROOF);
    for (let i = 0; i < list.length; i += 9) {
      const w = out.used++ * 4;
      let heights = 0;
      for (let c = 0; c < 3; c++) {
        out.words[w + c] = (list[i + c * 3]! & 0xffff) | (list[i + c * 3 + 1]! << 16);
        heights |= list[i + c * 3 + 2]! << (c * 5);
      }
      out.words[w + 3] = owner | (heights << 16);
    }
  }
  out.count[at] = out.used - out.first[at]!;
}

/** Takes over what the whole shape made, without the shops. */
function copy(from: Items, to: Items, b: number, width: number): void {
  room(to, from.count[b]!, width);
  to.first[b] = to.used;
  to.count[b] = from.count[b]!;
  for (let n = 0; n < from.count[b]!; n++, to.used++) {
    const a = (from.first[b]! + n) * width;
    const z = to.used * width;
    for (let w = 0; w < width; w++) to.words[z + w] = from.words[a + w]!;
    if (width === CITY_WALL) to.words[z + 2]! &= ~(CityWall.shops << 27);
  }
}

/** The bits of a 16-bit number, one gap after each. */
function spread(v: number): number {
  v = (v | (v << 8)) & 0x00ff00ff;
  v = (v | (v << 4)) & 0x0f0f0f0f;
  v = (v | (v << 2)) & 0x33333333;
  return (v | (v << 1)) & 0x55555555;
}

/** Interleaves the bits of two 16-bit numbers. */
function morton(x: number, z: number): number {
  return (spread(x) | (spread(z) << 1)) >>> 0;
}

/**
 * The buildings of a tile for the engine: level 0 is near, with both shapes; 1 to 3 are farther away,
 * simple shapes only, of ever taller buildings. Null when there is none to draw.
 */
export function buildBlock(
  tile: Tile,
  column: number,
  row: number,
  level: 0 | 1 | 2 | 3,
  /** Marks of buildings that something else draws. */
  skip: ReadonlySet<number> = MODELLED,
  /** Instead of `column` and `row`. */
  place?: Place,
): CityBlockDesc | null {
  const source = tile.buildings;
  const { rings, sizes, points, top, base, ground, kind, roof, roofHeight, mark } = source;
  const all = rings.length;
  let count = 0;
  while (count < all && count < MOST && top[count]! >= LEAST[level]) count++;
  if (count === 0) return null;

  // Every building of the tile hides walls, so these cover all of them.
  const firstRing = new Uint32Array(all + 1);
  const start = new Uint32Array(sizes.length);
  const low = new Int32Array(all);
  const high = new Int32Array(all);
  const box = new Int32Array(all * 4);
  for (let b = 0, r = 0, at = 0; b < all; b++) {
    // Down into the ground, which slopes; parts that hang in the air stay there.
    low[b] = ground[b]! + (base[b]! > 0 ? base[b]! : -40);
    high[b] = Math.min(ground[b]! + top[b]!, 32767);
    let [x0, z0, x1, z1] = [32767, 32767, -32768, -32768];
    for (let n = rings[b]!; n > 0; n--, r++) {
      start[r] = at;
      for (let k = sizes[r]!; k > 0; k--, at++) {
        const x = points[at * 2]!;
        const z = points[at * 2 + 1]!;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
    }
    firstRing[b + 1] = r;
    box[b * 4] = x0;
    box[b * 4 + 1] = z0;
    box[b * 4 + 2] = x1;
    box[b * 4 + 3] = z1;
  }
  const near = grid(all, box);

  function inside(b: number, x: number, z: number): boolean {
    if (x < box[b * 4]! || z < box[b * 4 + 1]! || x > box[b * 4 + 2]! || z > box[b * 4 + 3]!)
      return false;
    let odd = false;
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      const from = start[r]! * 2;
      const end = from + sizes[r]! * 2;
      for (let i = from, j = end - 2; i < end; j = i, i += 2) {
        const az = points[i + 1]!;
        const bz = points[j + 1]!;
        if (az > z !== bz > z) {
          const ax = points[i]!;
          if (x < ax + ((z - az) / (bz - az)) * (points[j]! - ax)) odd = !odd;
        }
      }
    }
    return odd;
  }
  const drop = new Int32Array(all);
  /** How far the walls of `b` reach up over the foot of `own`. */
  const wallOf = (b: number, own: number): number => high[b]! - drop[b]! - low[own]!;
  /** 0: no neighbour there. 1: a lower or floating one. 2: one that covers the whole height. */
  function neighbour(own: number, x: number, z: number): number {
    const c = near.at(x, z);
    if (c < 0) return 0;
    let found = 0;
    for (let i = near.first[c]!; i < near.first[c + 1]!; i++) {
      const b = near.items[i]!;
      if (b === own || source.hangs?.[b] || !inside(b, x, z)) continue;
      // In a town what a part stands on is no neighbour of it.
      if (kind[own]! >= TOWN && high[b]! <= low[own]! + 5) continue;
      if (high[b]! - drop[b]! >= high[own]! - drop[own]! - 3 && low[b]! <= low[own]! + 10) return 2;
      // A lean-to does not make a blank wall of a whole front.
      if (kind[own]! >= OWN && wallOf(b, own) < LEAN * wallOf(own, own)) continue;
      found = 1;
    }
    return found;
  }

  const whole: Outlines = { points, start, size: sizes };
  const simple = simplify(whole, firstRing, count);
  const shop = level === 0 ? streets(tile.roads) : null;
  const most = points.length / 2;
  const wallItems = [items(level === 0 ? most : 0, 3, count), items(most, 3, count)];
  const roofItems = [items(level === 0 ? most * 2 : 0, 4, count), items(most * 2, 4, count)];

  function ringsOf(shape: Outlines, b: number): number[][] {
    const out: number[][] = [];
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      const s = shape.start[r]! * 2;
      if (shape.size[r]) out.push(Array.from(shape.points.subarray(s, s + shape.size[r]! * 2)));
    }
    return out;
  }
  const seedOf = (b: number) => source.seed?.[b] ?? (b * 40503 + column * 7919 + row) & 0xffff;

  // The roofs' shapes come first: how high the walls are depends on them.
  const shapes = new Uint8Array(count);
  const turns = new Uint8Array(count);
  const pitched: (Roof | undefined)[] = [];
  for (let b = 0; b < count; b++) {
    if (skip.has(mark[b]!)) continue;
    if (roof[b] || (kind[b] === 0 && rings[b] === 1)) {
      const outlines = ringsOf(whole, b);
      const made = roofFor({
        shape: roof[b]!,
        roofHeight: roofHeight[b]!,
        kind: kind[b]!,
        seed: seedOf(b),
        rings: outlines,
        walls: top[b]! - base[b]!,
      });
      let shape = made.shape;
      if (shape === Shape.hipped && !isRectangle(ringsOf(simple, b)[0]!)) shape = Shape.gabled;
      const turn = source.roofTurn[b]!;
      const eaves = source.eaves?.[b] ?? undefined;
      const built = shape ? makeRoof(outlines, shape, turn ? down(turn) : null, eaves) : null;
      if (built) {
        pitched[b] = built;
        shapes[b] = shape;
        drop[b] = made.height;
        turns[b] = bearing(...built.down);
        continue;
      }
    }
    turns[b] = facing(b);
  }

  function addWalls(out: Items, shape: Outlines, b: number, shops: boolean, extra = 0): void {
    out.first[b] = out.used;
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      const size = shape.size[r]!;
      const s = shape.start[r]!;
      room(out, size, CITY_WALL);
      let along = 0;
      for (let k = 0; k < size; k++) {
        const i = (s + k) * 2;
        const j = (s + ((k + 1) % size)) * 2;
        const ax = shape.points[i]!;
        const az = shape.points[i + 1]!;
        const bx = shape.points[j]!;
        const bz = shape.points[j + 1]!;
        const dx = bx - ax;
        const dz = bz - az;
        const length = Math.sqrt(dx * dx + dz * dz);
        if (length === 0) continue;
        const before = along;
        along += length;
        const nx = (dz / length) * OUT;
        const nz = (-dx / length) * OUT;
        const one = neighbour(b, ax + dx * 0.15 + nx, az + dz * 0.15 + nz);
        const two = neighbour(b, ax + dx * 0.5 + nx, az + dz * 0.5 + nz);
        const three = one || two ? neighbour(b, ax + dx * 0.85 + nx, az + dz * 0.85 + nz) : 0;
        if (one === 2 && two === 2 && three === 2) continue;
        // Points of simple shapes are others, but those stand far away.
        const edge = shape === whole ? (source.edges?.[s + k] ?? 0) : 0;
        let bits = extra | (edge & ~OPEN);
        if (!(edge & OPEN) && +(one > 0) + +(two > 0) + +(three > 0) >= 2) bits |= CityWall.party;
        else if (shops && shop!(ax + dx * 0.5 + nx, az + dz * 0.5 + nz)) bits |= CityWall.shops;
        putWall(out, ax, az, bx, bz, b, before, bits);
      }
    }
    out.count[b] = out.used - out.first[b]!;
  }

  /** Without the gables that a neighbour as high hides: they would shine through the seam. */
  function open(b: number, made: Roof): Roof {
    if (kind[b]! < TOWN) return made;
    const gaps: number[] = [];
    for (let t = 0; t < made.gaps.length; t += 9) {
      const g = made.gaps.slice(t, t + 9);
      let [dx, dz] = [g[3]! - g[0]!, g[4]! - g[1]!];
      if (!dx && !dz) [dx, dz] = [g[6]! - g[0]!, g[7]! - g[1]!];
      const [x, z] = [(g[0]! + g[3]! + g[6]!) / 3, (g[1]! + g[4]! + g[7]!) / 3];
      const out = OUT / (Math.hypot(dx, dz) || 1);
      if (
        neighbour(b, x + dz * out, z - dx * out) !== 2 &&
        neighbour(b, x - dz * out, z + dx * out) !== 2
      )
        gaps.push(...g);
    }
    return { ...made, gaps };
  }

  /** A flat roof, straight from the outlines; `height` is that of its corners. */
  function addFlat(out: Items, shape: Outlines, b: number, height = 0): void {
    const flat: number[] = [];
    const holes: number[] = [];
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      const size = shape.size[r]!;
      if (!size) continue;
      if (flat.length) holes.push(flat.length / 2);
      const s = shape.start[r]! * 2;
      for (let i = s; i < s + size * 2; i++) flat.push(shape.points[i]!);
    }
    const made = earcut(flat, holes);
    room(out, made.length / 3, CITY_ROOF);
    out.first[b] = out.used;
    const heights = height | (height << 5) | (height << 10);
    for (let t = 0; t < made.length; t += 3) {
      const i = made[t]! * 2;
      let j = made[t + 1]! * 2;
      let k = made[t + 2]! * 2;
      const turn =
        (flat[j]! - flat[i]!) * (flat[k + 1]! - flat[i + 1]!) -
        (flat[j + 1]! - flat[i + 1]!) * (flat[k]! - flat[i]!);
      if (turn > 0) [j, k] = [k, j]; // up is where x and z turn left
      const at = out.used++ * 4;
      out.words[at] = (flat[i]! & 0xffff) | (flat[i + 1]! << 16);
      out.words[at + 1] = (flat[j]! & 0xffff) | (flat[j + 1]! << 16);
      out.words[at + 2] = (flat[k]! & 0xffff) | (flat[k + 1]! << 16);
      out.words[at + 3] = b | (heights << 16);
    }
    out.count[b] = out.used - out.first[b]!;
  }
  /** The way the longest side of the whole outline faces, as `longestSide` has it. */
  function facing(b: number): number {
    const r = firstRing[b]!;
    const s = start[r]!;
    let [longest, x, z] = [0, 0, -1];
    for (let k = 0, j = sizes[r]! - 1; k < sizes[r]!; j = k++) {
      const dx = points[(s + k) * 2]! - points[(s + j) * 2]!;
      const dz = points[(s + k) * 2 + 1]! - points[(s + j) * 2 + 1]!;
      const length = dx * dx + dz * dz;
      if (length > longest) [longest, x, z] = [length, dz, -dx];
    }
    return bearing(x, z);
  }

  /** Whether the simple shape of a building is the whole one. */
  function same(b: number): boolean {
    for (let r = firstRing[b]!; r < firstRing[b + 1]!; r++) {
      if (simple.size[r] !== sizes[r]) return false;
      for (let i = start[r]! * 2; i < (start[r]! + sizes[r]!) * 2; i++)
        if (simple.points[i] !== points[i]) return false;
    }
    return true;
  }
  const order = new Float64Array(count);
  let drawn = 0;
  for (let b = 0; b < count; b++) {
    if (skip.has(mark[b]!)) continue;
    const x = (box[b * 4]! + box[b * 4 + 2]!) >> 1;
    const z = (box[b * 4 + 1]! + box[b * 4 + 3]!) >> 1;
    order[drawn++] = morton(x + 32768, z + 32768) * MOST + b;
    const made = pitched[b];
    // Far away a small pitched roof is a lid half way up.
    const lid = made && drop[b]! < LID;
    if (level === 0) {
      addWalls(wallItems[0]!, whole, b, HAS_SHOPS[kind[b]!] ?? kind[b]! >= OWN);
      if (made) addRoof(roofItems[0]!, b, open(b, made), b);
      else addFlat(roofItems[0]!, whole, b);
    }
    const equal = level === 0 && same(b);
    if (equal) copy(wallItems[0]!, wallItems[1]!, b, CITY_WALL);
    else addWalls(wallItems[1]!, simple, b, false);
    let far: Roof | null = null;
    if (made && !lid) {
      if (equal) far = made;
      else far = makeRoof(ringsOf(simple, b), shapes[b]!, made.down);
    }
    if (made && !far) {
      const from = wallItems[1]!.first[b]!;
      for (let n = 0; n < wallItems[1]!.count[b]!; n++)
        wallItems[1]!.words[(from + n) * 3 + 2]! |= CityWall.half << 27;
      addFlat(roofItems[1]!, simple, b, 16);
    } else if (equal && !made) copy(roofItems[0]!, roofItems[1]!, b, CITY_ROOF);
    else if (far) addRoof(roofItems[1]!, b, far, b);
    else addFlat(roofItems[1]!, simple, b);
  }
  if (drawn === 0) return null;
  const along = order.subarray(0, drawn).toSorted();
  // Buildings by height class, each class still along the curve.
  const classes: number[][] = [[], [], [], []];
  const together: number[] = []; // the whole shapes all end at the same distance
  for (const key of along) {
    const b = key % MOST;
    together.push(b);
    const t = top[b]!;
    classes[t < 60 ? 0 : t < 130 ? 1 : t < 320 ? 2 : 3]!.push(b);
  }

  // What stands on the roofs: records after the buildings'.
  const things: { thing: Thing; owner: number }[] = [];
  const stamp = new Int32Array(level === 0 ? all : 0);
  const kept: (number[][] | undefined)[] = [];
  function higher(own: number): number[][][] {
    const found: number[][][] = [];
    const [x0, z0, x1, z1] = [
      box[own * 4]!,
      box[own * 4 + 1]!,
      box[own * 4 + 2]!,
      box[own * 4 + 3]!,
    ];
    for (let z = z0 >> CELL; z <= z1 >> CELL; z++)
      for (let x = x0 >> CELL; x <= x1 >> CELL; x++) {
        const c = near.at(x << CELL, z << CELL);
        if (c < 0) continue;
        for (let i = near.first[c]!; i < near.first[c + 1]!; i++) {
          const b = near.items[i]!;
          if (b === own || stamp[b] === own + 1) continue;
          stamp[b] = own + 1;
          if (high[b]! < high[own]! - 3) continue;
          if (box[b * 4]! >= x1 || box[b * 4 + 2]! <= x0) continue;
          if (box[b * 4 + 1]! >= z1 || box[b * 4 + 3]! <= z0) continue;
          found.push((kept[b] ??= ringsOf(whole, b)));
        }
      }
    return found;
  }
  function ridgeOf(b: number): Site["ridge"] {
    if (shapes[b] !== Shape.gabled && shapes[b] !== Shape.hipped) return null;
    const outline = ringsOf(whole, b)[0]!;
    const [dx, dz] = pitched[b]!.down;
    const [ux, uz] = [-dz, dx];
    const [a0, a1] = extent(outline, ux, uz);
    const [c0, c1] = extent(outline, dx, dz);
    const [middle, aside] = [(a0 + a1) / 2, (c0 + c1) / 2];
    const half = shapes[b] === Shape.hipped ? Math.max(0, a1 - a0 - (c1 - c0)) / 2 : (a1 - a0) / 2;
    return { x: ux * middle + dx * aside, z: uz * middle + dz * aside, ux, uz, half };
  }
  for (let b = 0; b < (level === 0 ? count : 0) && count + things.length < MOST; b++) {
    if (skip.has(mark[b]!) || kind[b]! >= TOWN) continue;
    const house = kind[b] === 0;
    if (house !== Boolean(pitched[b])) continue;
    const ridge = house ? ridgeOf(b) : null;
    if (house && !ridge) continue;
    const outlines = ringsOf(whole, b);
    // Nothing fits on less than 6 m2.
    if (areaOf(outlines[0]!) < 12 * UNIT * UNIT) continue;
    const party: number[][] = [];
    if (kind[b] === 1) {
      const walls = wallItems[0]!;
      for (let n = 0; n < walls.count[b]!; n++) {
        const at = (walls.first[b]! + n) * 3;
        if (!(walls.words[at + 2]! & (CityWall.party << 27))) continue;
        const [p, q] = [walls.words[at]!, walls.words[at + 1]!];
        party.push([(p << 16) >> 16, p >> 16, (q << 16) >> 16, q >> 16]);
      }
    }
    for (const thing of furnish({
      kind: kind[b]!,
      rings: outlines,
      top: high[b]!,
      above: top[b]! / 10,
      seed: seedOf(b),
      ridge,
      party,
      blockers: () => higher(b),
    })) {
      if (count + things.length < MOST) things.push({ thing, owner: b });
    }
  }

  if (level === 0)
    for (const thing of tile.things ?? [])
      if (count + things.length < MOST) things.push({ thing, owner: -1 });

  const added = things.length;
  const on: Bounds = {
    low: new Int32Array(added),
    high: new Int32Array(added),
    box: new Int32Array(added * 4),
    drop: new Int32Array(added),
  };
  const thingWalls = items(added * 5, 3, added);
  const thingRoofs = items(added * 3, 4, added);
  const thingTurns = new Uint8Array(added);
  const thingShapes = new Uint8Array(added);
  const spots = new Float64Array(added);
  for (let t = 0; t < added; t++) {
    const { thing } = things[t]!;
    const made = thing.shape === Shape.flat ? null : makeRoof(thing.rings, thing.shape, null);
    thingShapes[t] = made ? thing.shape : Shape.flat;
    on.low[t] = thing.low;
    on.high[t] = thing.high;
    on.drop[t] = made ? thing.roofHeight : 0;
    thingTurns[t] = bearing(...(made?.down ?? longestSide(thing.rings[0]!)));
    if (made) addRoof(thingRoofs, t, made, count + t);
    else if (!thing.open) {
      // Flat tops of things are convex: a fan, turned to face up.
      const ring = thing.rings[0]!;
      room(thingRoofs, ring.length / 2, CITY_ROOF);
      thingRoofs.first[t] = thingRoofs.used;
      const corner = (i: number) => (ring[i]! & 0xffff) | (ring[i + 1]! << 16);
      for (let i = 2; i < ring.length - 2; i += 2) {
        const at = thingRoofs.used++ * 4;
        thingRoofs.words.set([corner(0), corner(i + 2), corner(i), count + t], at);
      }
      thingRoofs.count[t] = thingRoofs.used - thingRoofs.first[t]!;
    }
    thingWalls.first[t] = thingWalls.used;
    let [x0, z0, x1, z1] = [32767, 32767, -32768, -32768];
    for (const ring of thing.rings) {
      room(thingWalls, ring.length / 2, CITY_WALL);
      let length = 0;
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
        x0 = Math.min(x0, ax);
        z0 = Math.min(z0, az);
        x1 = Math.max(x1, ax);
        z1 = Math.max(z1, az);
        putWall(thingWalls, ax, az, bx, bz, count + t, length, 0);
        length += Math.hypot(bx - ax, bz - az);
      }
    }
    thingWalls.count[t] = thingWalls.used - thingWalls.first[t]!;
    on.box.set([x0, z0, x1, z1], t * 4);
    spots[t] = morton(((x0 + x1) >> 1) + 32768, ((z0 + z1) >> 1) + 32768) * MOST + t;
  }
  spots.sort();
  const large: number[] = [];
  const small: number[] = [];
  const cutLarge: number[] = [];
  const cutSmall: number[] = [];
  for (const key of spots) {
    const t = key % MOST;
    const of = things[t]!.thing.kind;
    const big =
      of === CityThing.bulkhead ||
      of === CityThing.tank ||
      of === CityThing.helipad ||
      things[t]!.thing.far;
    (CUT.has(of) ? (big ? cutLarge : cutSmall) : big ? large : small).push(t);
  }
  const flats = level === 0 ? together.filter((b) => !drop[b]) : [];

  const records = (count + added) * CITY_BUILDING;
  const data = new Uint32Array(
    records +
      (wallItems[0]!.used + wallItems[1]!.used + thingWalls.used) * CITY_WALL +
      flats.reduce((sum, b) => sum + wallItems[0]!.count[b]!, 0) * CITY_WALL +
      (roofItems[0]!.used + roofItems[1]!.used + thingRoofs.used) * CITY_ROOF,
  );
  for (let b = 0; b < count; b++) {
    const at = b * CITY_BUILDING;
    data[at] = (low[b]! & 0xffff) | (high[b]! << 16);
    data[at + 1] = kind[b]! | (base[b]! > 0 ? 0 : 0x80) | (shapes[b]! << 8) | (seedOf(b) << 16);
    data[at + 2] = source.colour[b]! | (source.roofColour[b]! << 16);
    data[at + 3] =
      drop[b]! |
      (turns[b]! << 10) |
      ((source.material[b]! & (kind[b]! < TOWN ? 15 : 63)) << 18) |
      (source.floors[b]! << 24);
  }
  things.forEach(({ thing, owner }, t) => {
    const at = (count + t) * CITY_BUILDING;
    data[at] = (thing.low & 0xffff) | (thing.high << 16);
    data[at + 1] = thing.kind | (thingShapes[t]! << 8) | ((thing.colour ?? seedOf(owner)) << 16);
    data[at + 2] = (thing.mid[0] & 0xffff) | (thing.mid[1] << 16);
    data[at + 3] = on.drop[t]! | (thingTurns[t]! << 10);
  });

  const origin = place?.origin ?? cornerOf(column, row);
  const pieces: CityPiece[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let used = records;

  const buildings: Bounds = { low, high, box, drop };
  /** Cuts the buildings of one class, or things, into pieces. */
  function cut(
    list: readonly number[],
    from: Items,
    what: CityPiece["kind"],
    of: Bounds,
    reach: number,
    nearest: number,
    farthest: number,
    raised = false,
    holes = false,
  ): void {
    const walls = what !== "roofs";
    const width = walls ? CITY_WALL : CITY_ROOF;
    const corners = walls ? 2 : 3;
    const cap =
      what === "walls"
        ? CITY_PIECE_WALLS
        : what === "roofs"
          ? CITY_PIECE_ROOFS
          : CITY_PIECE_PARAPETS;
    // Metres a parapet stands over its roof, at most.
    const over = raised || what === "parapets" ? 1.5 : 0;
    let first = used;
    let held = 0;
    let owners = 0;
    // The buildings' outlines so far, to end a run that spreads too far.
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    // What is really in it.
    let [minX, minY, minZ] = [Infinity, Infinity, Infinity];
    let [maxX, maxY, maxZ] = [-Infinity, -Infinity, -Infinity];
    const flush = () => {
      if (!held) return;
      const piece: CityPiece = {
        kind: what,
        ...(raised && { raised }),
        ...(holes && { cut: true }),
        first,
        count: held,
        buildings: 0,
        box: [
          origin[0] + minX / UNIT,
          minY / 10,
          origin[1] + minZ / UNIT,
          origin[0] + maxX / UNIT,
          maxY / 10 + over,
          origin[1] + maxZ / UNIT,
        ],
        from: nearest,
        to: farthest,
      };
      pieces.push(piece);
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i]!, piece.box[i]!);
        max[i] = Math.max(max[i]!, piece.box[i + 3]!);
      }
      first = used;
      held = owners = 0;
      x0 = z0 = minX = minY = minZ = Infinity;
      x1 = z1 = maxX = maxY = maxZ = -Infinity;
    };
    for (const b of list) {
      const n = from.count[b]!;
      if (!n) continue;
      const wide = Math.max(x1, of.box[b * 4 + 2]!) - Math.min(x0, of.box[b * 4]!);
      const deep = Math.max(z1, of.box[b * 4 + 3]!) - Math.min(z0, of.box[b * 4 + 1]!);
      const lone = owners === 1 && held * 4 < cap;
      if ((n <= cap && held + n > cap) || (held && (wide > reach || deep > reach) && !lone))
        flush();
      // Roofs of a shape lie at its top, pitched ones reach down from there.
      const bottom = walls ? of.low[b]! : of.high[b]! - of.drop[b]!;
      for (let k = 0; k < n; k++) {
        if (held === cap) flush();
        if (!held || k === 0) {
          owners++;
          x0 = Math.min(x0, of.box[b * 4]!);
          z0 = Math.min(z0, of.box[b * 4 + 1]!);
          x1 = Math.max(x1, of.box[b * 4 + 2]!);
          z1 = Math.max(z1, of.box[b * 4 + 3]!);
          minY = Math.min(minY, bottom);
          maxY = Math.max(maxY, of.high[b]!);
        }
        const a = (from.first[b]! + k) * width;
        for (let w = 0; w < width; w++) data[used + w] = from.words[a + w]!;
        for (let c = 0; c < corners; c++) {
          const xz = from.words[a + c]!;
          const x = (xz << 16) >> 16;
          const z = xz >> 16;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        used += width;
        held++;
      }
    }
    flush();
  }

  const shapeOf = (
    shape: number,
    list: readonly number[],
    begin: number,
    end: number,
    raised?: boolean,
  ) => {
    cut(list, wallItems[shape]!, "walls", buildings, REACH[shape]!, begin, end, raised);
    cut(list, roofItems[shape]!, "roofs", buildings, REACH[shape]!, begin, end);
  };
  if (level === 0) {
    shapeOf(0, together, 0, WHOLE, true);
    cut(flats, wallItems[0]!, "parapets", buildings, REACH[0], 0, PARAPETS);
  }
  classes.forEach((list, c) => shapeOf(1, list, level === 0 ? WHOLE : 0, RANGES[c]!));
  for (const [list, end] of [
    [large, LARGE],
    [small, SMALL],
  ] as const) {
    cut(list, thingWalls, "walls", on, REACH[0], 0, end);
    cut(list, thingRoofs, "roofs", on, REACH[0], 0, end);
  }
  cut(cutLarge, thingWalls, "walls", on, REACH[0], 0, LARGE, false, true);
  cut(cutSmall, thingWalls, "walls", on, REACH[0], 0, SMALL, false, true);
  return pieces.length ? { origin, min, max, data, pieces } : null;
}
