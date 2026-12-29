/** The records that the crowd draws from: traffic, parked cars and trees of one tile. */
import type { Rgb } from "@vektor/engine";
import { Area, cornerOf, COVER_SIDE, HALF, LAND_SIDE, TILE, UNIT } from "@vektor/newyork";
import type { Land, Tile } from "@vektor/newyork";
import { Lane, LANES, Thing } from "./table";

export interface Records {
  data: Float32Array<ArrayBuffer>;
  min: Rgb;
  max: Rgb;
}

/** `CROWD_BLOCK` of the engine, whose index a test cannot load. */
const BLOCK = 90;
/** How far things stray from their records. */
const MARGIN = 30;

/** Collects records and the box around them. */
export function collector() {
  const values: number[] = [];
  const metas: number[] = [];
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  const cover = (x: number, y: number, z: number) => {
    low[0] = Math.min(low[0]!, x);
    low[1] = Math.min(low[1]!, y);
    low[2] = Math.min(low[2]!, z);
    high[0] = Math.max(high[0]!, x);
    high[1] = Math.max(high[1]!, y);
    high[2] = Math.max(high[2]!, z);
  };
  const push = (
    from: readonly [number, number, number],
    s: number,
    to: readonly [number, number, number],
    place: number,
    id: number,
    motion: number,
  ) => {
    values.push(from[0], from[1], from[2], s, to[0], to[1], to[2], 0);
    metas.push((place | (id << 16) | (motion << 24)) >>> 0);
  };
  return {
    /** A segment of a lane: one record per place. */
    lane(
      id: number,
      from: readonly [number, number, number],
      to: readonly [number, number, number],
      s: number,
    ) {
      const lane = LANES[id]!;
      const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const places = Math.max(1, Math.ceil((length + (lane.stop * BLOCK) / Math.PI) / lane.gap));
      cover(...from);
      cover(...to);
      for (let place = 0; place < places; place++) push(from, s, to, place, id, 0);
    },
    /** A thing that stands. */
    thing(
      id: number,
      at: readonly [number, number, number],
      seed: number,
      heading: number,
      size: number,
    ) {
      cover(...at);
      push(at, seed, [heading, size, 0], 0, id, 1);
    },
    /** A thing that circles. */
    orbit(
      id: number,
      at: readonly [number, number, number],
      phase: number,
      radius: number,
      speed: number,
      swoop: number,
    ) {
      cover(at[0] - radius, at[1] - swoop, at[2] - radius);
      cover(at[0] + radius, at[1] + swoop, at[2] + radius);
      push(at, phase, [radius, speed, swoop], 0, id, 2);
    },
    done(): Records {
      const data = new Float32Array(values);
      const bits = new Uint32Array(data.buffer);
      for (let i = 0; i < metas.length; i++) bits[i * 8 + 7] = metas[i]!;
      if (!metas.length) return { data, min: [0, 0, 0], max: [0, 0, 0] };
      return {
        data,
        min: [low[0]! - MARGIN, low[1]! - MARGIN, low[2]! - MARGIN],
        max: [high[0]! + MARGIN, high[1]! + MARGIN, high[2]! + MARGIN],
      };
    },
  };
}

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

function wet(land: Land, x: number, z: number): boolean {
  const i = clamp(Math.round((x + HALF) / 20), COVER_SIDE - 1);
  const j = clamp(Math.round((z + HALF) / 20), COVER_SIDE - 1);
  return land.cover[j * COVER_SIDE + i] === Area.water;
}

/** Height of the ground, as `city/ground.ts` draws it. */
export function groundAt(land: Land, x: number, z: number): number {
  const u = clamp((x + HALF) / 40, LAND_SIDE - 1);
  const v = clamp((z + HALF) / 40, LAND_SIDE - 1);
  const i = Math.min(Math.floor(u), LAND_SIDE - 2);
  const j = Math.min(Math.floor(v), LAND_SIDE - 2);
  const at = j * LAND_SIDE + i;
  const h = land.heights;
  const top = h[at]! + (h[at + 1]! - h[at]!) * (u - i);
  const bottom = h[at + LAND_SIDE]! + (h[at + LAND_SIDE + 1]! - h[at + LAND_SIDE]!) * (u - i);
  const y = top + (bottom - top) * (v - j);
  // Ponds and streams of the hills lie as high as their banks.
  if (y < 2 && wet(land, x, z)) return 0;
  return Math.max(y, 0.5);
}

/** 0..1 from a place, the same every time. */
function hash(x: number, z: number, salt: number): number {
  let h =
    Math.imul(Math.round(x * 8) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 8) | 0, 0x165667b1);
  h = Math.imul(h ^ salt ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 8) / 0x1000000;
}

/** What the land of a city is like. */
export interface Country {
  /** Where people crowd. */
  crowded(x: number, z: number): boolean;
  /** Where no tree may stand: around runways. */
  open?(x: number, z: number): boolean;
  /** A park that is a forest but for its meadows. */
  park?: true;
  /** Metres above the sea where forests thin out and end. */
  treeline?: number;
  growth: readonly Growth[];
}
interface Growth {
  /** See `Area`. */
  area: number;
  /** Metres between trees. */
  apart: number;
  /** Clearings are where noise of this size in metres falls below `bare`. */
  size: number;
  bare: number;
  /** Share of conifers, and that on the hills, above 120 m. */
  conifers: number;
  high?: number;
  /** How much larger they are than the trees of a street. */
  grown?: number;
}

/** Midtown and Times Square. */
const midtown = (x: number, z: number) => x >= -2000 && x <= -200 && z >= -3500 && z <= -1500;

/** x, z, and the map's height above the sea on bridges and ramps, 0 on the ground. */
type Point = [number, number, number];

interface Road {
  points: Point[];
  kind: number;
  level: number;
  width: number;
  way: number;
}

function* roadsOf(tile: Tile, column: number, row: number): Generator<Road> {
  const { sizes, points, kind, level, width, way, height } = tile.roads;
  const [ox, oz] = cornerOf(column, row);
  let at = 0;
  for (let r = 0; r < sizes.length; r++) {
    const line: Point[] = [];
    for (let k = 0; k < sizes[r]!; k++, at++) {
      line.push([ox + points[at * 2]! / UNIT, oz + points[at * 2 + 1]! / UNIT, height[at]! / 10]);
    }
    yield {
      points: line,
      kind: kind[r]!,
      level: level[r]!,
      width: width[r]! / 4,
      way: way[r]!,
    };
  }
}

function laneOf({ kind, level }: Road, major: boolean): number | undefined {
  if (kind === 1 || kind === 2) return Lane.motorway;
  if (kind === 3 || kind === 4) return Lane.avenue;
  if (kind === 5) return Lane.street;
  if (kind === 10) return level > 0 ? Lane.train : undefined;
  if (major) return undefined;
  if (kind === 6) return Lane.street;
  if (kind === 7) return Lane.small;
  return kind === 8 || kind === 9 ? Lane.walk : undefined;
}

/** `major`: only what shows from far away, the large roads and the trains. */
export function trafficOf(
  tile: Tile,
  column: number,
  row: number,
  land: Land,
  major: boolean,
  { crowded }: Country = NEW_YORK,
): Records {
  const out = collector();
  const height = ([x, z, mapped]: Point, level: number) => {
    if (mapped > 0) return mapped + 0.1;
    const ground = groundAt(land, x, z);
    if (level === 0) return ground + 0.1;
    const up = Math.max(ground, 0) + 7 * level;
    return ground < 2 && wet(land, x, z) ? Math.max(up, 12) : up;
  };
  for (const road of roadsOf(tile, column, row)) {
    const id = laneOf(road, major);
    if (id !== undefined) lanes(road, id);
    if (!major && road.level === 0 && (road.kind === 6 || road.kind === 7)) park(road);
  }
  return out.done();

  function lanes(road: Road, id: number) {
    const walk = id === Lane.walk;
    const oneWay = !walk && (road.way === 1 || road.way === 2);
    const count = walk || road.width <= 9 ? 1 : road.width <= 13 ? 2 : 3;
    for (const backward of [false, true]) {
      if (oneWay && backward !== (road.way === 2)) continue;
      const line = backward ? road.points.toReversed() : road.points;
      for (let index = 0; index < count; index++) {
        const offset = walk
          ? road.width / 4
          : oneWay
            ? (index - (count - 1) / 2) * 3.2
            : 1.6 + 3.2 * index;
        let s: number | undefined;
        for (let k = 1; k < line.length; k++) {
          const [ax, az] = line[k - 1]!;
          const [bx, bz] = line[k]!;
          const length = Math.hypot(bx - ax, bz - az);
          if (length === 0) continue;
          const dx = (bx - ax) / length;
          const dz = (bz - az) / length;
          s ??= ax * dx + az * dz + 37 * index;
          const busy = crowded((ax + bx) / 2, (az + bz) / 2);
          if (!walk || busy || road.kind === 8) {
            const fx = ax - dz * offset;
            const fz = az + dx * offset;
            const tx = bx - dz * offset;
            const tz = bz + dx * offset;
            out.lane(
              id,
              [fx, height(line[k - 1]!, road.level), fz],
              [tx, height(line[k]!, road.level), tz],
              s,
            );
          }
          s += length;
        }
      }
    }
  }

  /** Cars standing at both kerbs; a third as many on service roads. */
  function park(road: Road) {
    const share = road.kind === 6 ? 0.55 : 0.55 / 3;
    const offset = road.width / 2 - 1.1;
    const oneWay = road.way === 1 || road.way === 2;
    for (let k = 1; k < road.points.length; k++) {
      const [ax, az] = road.points[k - 1]!;
      const [bx, bz] = road.points[k]!;
      const length = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / length;
      const dz = (bz - az) / length;
      for (let t = 8; t <= length - 8; t += 6) {
        for (const side of [1, -1]) {
          const x = ax + dx * t - dz * offset * side;
          const z = az + dz * t + dx * offset * side;
          if (hash(x, z, 1) >= share) continue;
          // Facing along the traffic of its side.
          const ahead = oneWay ? (road.way === 1 ? 1 : -1) : side;
          out.thing(
            Thing.parked,
            [x, groundAt(land, x, z) + 0.1, z],
            hash(x, z, 2),
            Math.atan2(dz * ahead, dx * ahead),
            1,
          );
        }
      }
    }
  }
}

/** Metres a cell of the mask. */
const CELL = 2;
const SIDE = TILE / CELL;
const CARRIAGEWAY = 1;
const VERGE = 2;

/** What covers each cell of a tile, and where its roads run. Coordinates in metres from the corner. */
function masksOf(tile: Tile) {
  const cover = new Uint8Array(SIDE * SIDE);
  const road = new Uint8Array(SIDE * SIDE);

  const { rings, sizes, points, kind } = tile.areas;
  let ring = 0;
  let at = 0;
  const crossings: number[][] = Array.from({ length: SIDE }, () => []);
  for (let a = 0; a < kind.length; a++) {
    for (let r = 0; r < rings[a]!; r++, ring++) {
      const size = sizes[ring]!;
      for (let k = 0; k < size; k++) {
        const p = at + k;
        const q = at + ((k + 1) % size);
        const ax = points[p * 2]! / UNIT;
        const az = points[p * 2 + 1]! / UNIT;
        const bx = points[q * 2]! / UNIT;
        const bz = points[q * 2 + 1]! / UNIT;
        if (az === bz) continue;
        // Rows whose middle lies between the two ends.
        const first = Math.max(0, Math.ceil(Math.min(az, bz) / CELL - 0.5));
        const last = Math.min(SIDE, Math.ceil(Math.max(az, bz) / CELL - 0.5));
        for (let j = first; j < last; j++) {
          crossings[j]!.push(ax + ((bx - ax) * ((j + 0.5) * CELL - az)) / (bz - az));
        }
      }
      at += size;
    }
    for (let j = 0; j < SIDE; j++) {
      const row = crossings[j]!;
      if (!row.length) continue;
      row.sort((p, q) => p - q);
      for (let n = 0; n + 1 < row.length; n += 2) {
        const first = Math.max(0, Math.ceil(row[n]! / CELL - 0.5));
        const last = Math.min(SIDE, Math.ceil(row[n + 1]! / CELL - 0.5));
        cover.fill(kind[a]!, j * SIDE + first, j * SIDE + Math.max(first, last));
      }
      row.length = 0;
    }
  }

  for (const line of roadsOf(tile, 0, 0)) {
    const [ox, oz] = cornerOf(0, 0);
    const half = line.width / 2;
    for (let k = 1; k < line.points.length; k++) {
      const ax = line.points[k - 1]![0] - ox;
      const az = line.points[k - 1]![1] - oz;
      const dx = line.points[k]![0] - ox - ax;
      const dz = line.points[k]![1] - oz - az;
      const reach = half + 2;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach) / CELL));
      const i1 = Math.min(SIDE - 1, Math.floor((Math.max(ax, ax + dx) + reach) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, az + dz) - reach) / CELL));
      const j1 = Math.min(SIDE - 1, Math.floor((Math.max(az, az + dz) + reach) / CELL));
      const square = dx * dx + dz * dz || 1;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) * CELL - ax;
          const z = (j + 0.5) * CELL - az;
          const t = clamp((x * dx + z * dz) / square, 1);
          const d = Math.hypot(x - dx * t, z - dz * t);
          if (d > reach) continue;
          road[j * SIDE + i]! |= d <= half ? CARRIAGEWAY | VERGE : VERGE;
        }
      }
    }
  }
  return { cover, road };
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Smooth noise 0..1 with features about `size` metres across. */
function noise(x: number, z: number, size: number): number {
  const u = x / size;
  const v = z / size;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const a = ease(u - i);
  const b = ease(v - j);
  const top = hash(i, j, 3) * (1 - a) + hash(i + 1, j, 3) * a;
  const bottom = hash(i, j + 1, 3) * (1 - a) + hash(i + 1, j + 1, 3) * a;
  return top * (1 - b) + bottom * b;
}

/** Trees grown over an area. */
const GROWTH: readonly Growth[] = [
  { area: Area.wood, apart: 9, size: 35, bare: 0.25, conifers: 0.12 },
  { area: Area.grass, apart: 11, size: 70, bare: 0.45, conifers: 0.03 },
  { area: Area.cemetery, apart: 22, size: 1, bare: 0, conifers: 0 },
];
/** Central Park is a forest but for its meadows: x, z and radius of Sheep Meadow, Great Lawn, North and East Meadow. */
const MEADOWS = [
  [-413, -4653, 115],
  [295, -5708, 125],
  [970, -6974, 190],
  [1307, -6719, 70],
] as const;
const PARK_APART = 7.5;
/** Across a tile, to see whether it holds some of the park. */
const FIFTHS = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => share * TILE);
/** Its corner at Columbus Circle, and the sides from there to the east and to the north. */
export function inCentralPark(x: number, z: number): boolean {
  const dx = x + 1004;
  const dz = z + 4231;
  const [ex, ez, nx, nz] = [751, 411, 2016, -3598];
  const area = ex * nz - ez * nx;
  const east = (dx * nz - dz * nx) / area;
  const north = (ex * dz - ez * dx) / area;
  return east > 0 && east < 1 && north > 0 && north < 1;
}
const inMeadow = (x: number, z: number): boolean =>
  MEADOWS.some(([mx, mz, r]) => Math.hypot(x - mx, z - mz) < r * (0.85 + 0.3 * noise(x, z, 40)));

export const NEW_YORK: Country = { crowded: midtown, park: true, growth: GROWTH };

const TREELESS = new Set<number>([
  Area.water,
  Area.pitch,
  Area.pool,
  Area.sand,
  Area.paved,
  Area.runway,
  Area.rail,
]);

export function treesOf(
  tile: Tile,
  column: number,
  row: number,
  land: Land,
  country: Country = NEW_YORK,
): Records {
  const wooded = (x: number, z: number) => country.park === true && inCentralPark(x, z);
  const out = collector();
  const [ox, oz] = cornerOf(column, row);
  const { cover, road } = masksOf(tile);
  const cell = (x: number, z: number) =>
    clamp(Math.floor((z - oz) / CELL), SIDE - 1) * SIDE +
    clamp(Math.floor((x - ox) / CELL), SIDE - 1);
  const plant = (x: number, z: number, conifers = 0, high = conifers, grown = 1) => {
    if (country.open?.(x, z)) return;
    const y = groundAt(land, x, z);
    if (country.treeline !== undefined) {
      if (y > country.treeline - 260 * hash(x, z, 14) ** 2) return;
      // Nothing holds on to a wall of rock.
      const steep = Math.hypot(
        groundAt(land, x + 12, z) - groundAt(land, x - 12, z),
        groundAt(land, x, z + 12) - groundAt(land, x, z - 12),
      );
      if (steep > 24 * (0.95 + 0.35 * hash(x, z, 15))) return;
    }
    const share = conifers + (high - conifers) * clamp((y - 90) / 60, 1);
    out.thing(
      hash(x, z, 4) < share ? Thing.conifer : Thing.tree,
      [x, y, z],
      hash(x, z, 5),
      hash(x, z, 6) * Math.PI * 2,
      (0.7 + 0.65 * hash(x, z, 7)) * grown,
    );
  };

  // Mapped trees are where the map says.
  for (let i = 0; i < tile.trees.length; i += 2) {
    plant(ox + tile.trees[i]! / UNIT, oz + tile.trees[i + 1]! / UNIT);
  }

  const park = FIFTHS.some((x) => FIFTHS.some((z) => wooded(ox + x, oz + z)));
  const growth = park
    ? country.growth.map((g) => (g.area === Area.grass ? { ...g, apart: PARK_APART } : g))
    : country.growth;
  for (const { area, apart, size, bare, conifers, high, grown } of growth) {
    if (!cover.includes(area)) continue;
    // A grid of the world, so that it runs on across tiles.
    for (let j = Math.floor(oz / apart); j * apart < oz + TILE; j++) {
      for (let i = Math.floor(ox / apart); i * apart < ox + TILE; i++) {
        const x = (i + 0.1 + 0.8 * hash(i, j, 8)) * apart;
        const z = (j + 0.1 + 0.8 * hash(i, j, 9)) * apart;
        if (x < ox || x >= ox + TILE || z < oz || z >= oz + TILE) continue;
        const at = cell(x, z);
        if (cover[at] !== area || road[at]! & VERGE || wet(land, x, z)) continue;
        const forest = area === Area.grass && wooded(x, z);
        if (forest ? inMeadow(x, z) || noise(x, z, 45) < 0.27 : noise(x, z, size) < bare) {
          // Somebody out on the lawn.
          if (area === Area.grass && hash(i, j, 11) < 0.12) {
            const spot = [x, groundAt(land, x, z), z] as const;
            out.orbit(Thing.stroller, spot, hash(i, j, 12), 3 + 5 * hash(i, j, 13), 0.7, 0);
          }
          continue;
        }
        plant(x, z, conifers, high, grown);
      }
    }
  }

  // Residential streets have trees on both pavements.
  for (const line of roadsOf(tile, column, row)) {
    if (line.kind !== 6 || line.level > 0) continue;
    const offset = line.width / 2 + 1.6;
    for (let k = 1; k < line.points.length; k++) {
      const [ax, az] = line.points[k - 1]!;
      const [bx, bz] = line.points[k]!;
      const length = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / length;
      const dz = (bz - az) / length;
      for (let t = 7; t < length; t += 14) {
        for (const side of [1, -1]) {
          const x = ax + dx * t - dz * offset * side;
          const z = az + dz * t + dx * offset * side;
          if (country.crowded(x, z) || hash(x, z, 10) >= 0.45) continue;
          const at = cell(x, z);
          if (TREELESS.has(cover[at]!) || road[at]! & CARRIAGEWAY || wet(land, x, z)) continue;
          plant(x, z);
        }
      }
    }
  }
  return out.done();
}
