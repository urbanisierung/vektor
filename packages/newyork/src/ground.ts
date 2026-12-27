/** What lies on the ground of a tile, for the engine to paint: areas, roads, fields, walls, shores, bridges. */
import type { StreetTileDesc } from "@vektor/engine";
import earcut from "earcut";
import { withBeach } from "./beach";
import { MODELLED } from "./modelled";
import {
  Area,
  cornerOf,
  Extra,
  MARKED,
  type Place,
  type Rings,
  TILE,
  type Tile,
  type Town,
  UNIT,
} from "./tile";

// STREET_CELLS and STREET_TOPS of the engine; importing them would pull it into the worker.
const CELLS = 8;
const TOPS = 64;
const ROOFS = 128;
// StreetFlag and Field of the engine, for the same reason.
const ONE_WAY = 1;
const PAVEMENT = 2;
const MANHATTAN = 4;
const EUROPE = 8;
const WHITE = 32;
const LEFT = 64;
const RAISED = 16;
const HANGS = 128;
const KERB_STARTS = 256;
const KERB_ENDS = 512;
/** Beyond the crossing road's kerb: the round corner, 4 m, and a little more. */
const CORNER = 4.5 * UNIT;
const TENNIS = 1;
const BASKETBALL = 2;
const FOOTBALL = 3;
const BASEBALL = 4;
const PARKING = 5;

/** Road kinds: 1 motorway, 2 trunk, 3 to 5 the larger streets, 6 residential, 7 service, */
const SERVICE = 7;
/** 8 pedestrian, 9 footway, 10 railway, then runway and taxiway. */
const isPath = (kind: number) => kind >= 8 && kind <= 10;
const isDrivable = (kind: number) => kind >= 1 && kind <= SERVICE;

/** Steps a side of the tile that is being built. */
let SIDE = TILE * UNIT;
/** Longest piece, in steps. */
const LONG = 64 * UNIT;

/** Manhattan's shoreline, roughly: latitude and longitude from the Battery up the Hudson and back down. */
const SHORE = [
  [40.699, -74.017],
  [40.718, -74.018],
  [40.748, -74.011],
  [40.772, -73.996],
  [40.8, -73.977],
  [40.83, -73.956],
  [40.852, -73.948],
  [40.879, -73.927],
  [40.873, -73.909],
  [40.835, -73.933],
  [40.802, -73.928],
  [40.776, -73.941],
  [40.757, -73.958],
  [40.743, -73.97],
  [40.728, -73.971],
  [40.71, -73.976],
  [40.707, -73.999],
  [40.7, -74.011],
].map(([lat, lon]) => [(lon! + 73.97) * 84358, (40.73 - lat!) * 111050] as const);

/** x and z in metres of the world. */
export function onManhattan(x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
    const [ax, az] = SHORE[i]!;
    const [bx, bz] = SHORE[j]!;
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside;
  }
  return inside;
}

const hash = (i: number) => Math.imul(i + 1, 0x9e3779b1) >>> 16;
const pack = (x: number, z: number) => ((x & 0xffff) | (z << 16)) >>> 0;
const clampCell = (v: number) => Math.min(CELLS - 1, Math.max(0, Math.floor((v * CELLS) / SIDE)));
/** Roads of towns come whole: each piece belongs to the tile that holds its middle. */
const holds = (x: number, z: number) => x >= 0 && z >= 0 && x < SIDE && z < SIDE;
const cellAt = (ax: number, az: number, bx: number, bz: number) =>
  clampCell((az + bz) / 2) * CELLS + clampCell((ax + bx) / 2);

/** Calls `put` with the ends of `parts` equal parts, none longer than `most`. */
function cut(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  most: number,
  put: (ax: number, az: number, bx: number, bz: number, from: number, to: number) => void,
): void {
  const length = Math.hypot(bx - ax, bz - az);
  const parts = Math.max(1, Math.ceil(length / most));
  let x = ax;
  let z = az;
  for (let p = 1; p <= parts; p++) {
    const nx = Math.round(ax + ((bx - ax) * p) / parts);
    const nz = Math.round(az + ((bz - az) * p) / parts);
    put(x, z, nx, nz, (length * (p - 1)) / parts, (length * p) / parts);
    x = nx;
    z = nz;
  }
}

/** Records of `stride` words sorted into cells; `starts` gets CELLS squared + 1 numbers from `base`. */
function sort(
  words: number[],
  cells: number[],
  stride: number,
  out: Uint32Array,
  starts: Uint32Array,
  base: number,
): void {
  const next = new Uint32Array(CELLS * CELLS);
  for (const c of cells) next[c]!++;
  let at = base;
  for (let c = 0; c < next.length; c++) {
    starts[c] = at;
    at += next[c]!;
    next[c] = starts[c]!;
  }
  starts[next.length] = at;
  for (let i = 0; i < cells.length; i++) {
    const to = next[cells[i]!]!++ * stride;
    for (let k = 0; k < stride; k++) out[to + k] = words[i * stride + k]!;
  }
}

/** Where each polygon's rings and points start. */
function offsets({ rings, sizes }: Rings): { ring: Int32Array; point: Int32Array } {
  const ring = new Int32Array(rings.length + 1);
  const point = new Int32Array(rings.length + 1);
  for (let p = 0, r = 0, at = 0; p < rings.length; p++) {
    for (let k = 0; k < rings[p]!; k++) at += sizes[r++]!;
    ring[p + 1] = r;
    point[p + 1] = at;
  }
  return { ring, point };
}
type Starts = ReturnType<typeof offsets>;

/** Every edge of one polygon's rings, in file order. */
function edges(
  of: Rings,
  at: Starts,
  p: number,
  put: (ax: number, az: number, bx: number, bz: number) => void,
): void {
  const { points, sizes } = of;
  let first = at.point[p]!;
  for (let r = at.ring[p]!; r < at.ring[p + 1]!; r++) {
    const size = sizes[r]!;
    for (let k = 0; k < size; k++) {
      const i = (first + k) * 2;
      const j = (first + ((k + 1) % size)) * 2;
      put(points[i]!, points[i + 1]!, points[j]!, points[j + 1]!);
    }
    first += size;
  }
}

/** The samples of a square raster inside one polygon (even-odd), as spans of rows. */
function scan(
  of: Rings,
  at: Starts,
  p: number,
  side: number,
  span: (from: number, to: number) => void,
): void {
  const cell = SIDE / side;
  const lines: number[] = [];
  let low = Infinity;
  let high = -Infinity;
  edges(of, at, p, (ax, az, bx, bz) => {
    lines.push(ax / cell, az / cell, bx / cell, bz / cell);
    low = Math.min(low, az / cell);
    high = Math.max(high, az / cell);
  });
  const crossings: number[] = [];
  const last = Math.min(side, Math.floor(high + 0.5));
  for (let row = Math.max(0, Math.floor(low + 0.5)); row < last; row++) {
    const line = row + 0.5;
    crossings.length = 0;
    for (let e = 0; e < lines.length; e += 4) {
      const az = lines[e + 1]!;
      const bz = lines[e + 3]!;
      if (az <= line !== bz <= line)
        crossings.push(lines[e]! + ((line - az) / (bz - az)) * (lines[e + 2]! - lines[e]!));
    }
    crossings.sort((a, b) => a - b);
    for (let c = 0; c + 1 < crossings.length; c += 2) {
      const from = Math.max(0, Math.floor(crossings[c]! + 0.5));
      const to = Math.min(side, Math.floor(crossings[c + 1]! + 0.5));
      if (to > from) span(row * side + from, row * side + to);
    }
  }
}

/** Area of a ring of points `first` to `first + size`, in steps squared. */
function ringArea(points: Int16Array, first: number, size: number): number {
  let sum = 0;
  for (let k = 0; k < size; k++) {
    const i = (first + k) * 2;
    const j = (first + ((k + 1) % size)) * 2;
    sum += points[i]! * points[j + 1]! - points[j]! * points[i + 1]!;
  }
  return Math.abs(sum) / 2;
}

/** Those from `own` on are not the map's but laid by `dried`: never left out. */
function paintAreas(tile: Tile, at: Starts, whole: boolean, own: number) {
  const { areas } = tile;
  const words: number[] = [];
  let first = 0;
  let after = 0;
  for (let p = 0; p < areas.rings.length; p++) {
    const kind = areas.kind[p]!;
    const from = at.point[p]!;
    const holes: number[] = [];
    let point = from;
    let size = 0; // square metres
    for (let r = at.ring[p]!; r < at.ring[p + 1]!; r++) {
      const n = areas.sizes[r]!;
      const a = ringArea(areas.points, point, n) / (UNIT * UNIT);
      if (r > at.ring[p]!) holes.push(point - from);
      size += r > at.ring[p]! ? -a : a;
      point += n;
    }
    if (!whole && kind !== Area.water && size < 1500 && p < own) continue;
    const made = earcut(areas.points.subarray(from * 2, point * 2), holes);
    if (kind === Area.water) {
      if (after === 0) first = words.length / 4;
      after = words.length / 4 + made.length / 3;
    }
    const word = (kind | (hash(p) << 8)) >>> 0;
    for (let t = 0; t < made.length; t += 3) {
      for (let c = 0; c < 3; c++) {
        const i = (from + made[t + c]!) * 2;
        words.push(pack(areas.points[i]!, areas.points[i + 1]!));
      }
      words.push(word);
    }
  }
  return { areas: new Uint32Array(words), water: [first, after] as const };
}

// --- roads ---

interface Road {
  index: number;
  kind: number;
  /** Into `points`: its first point and the number. */
  first: number;
  size: number;
}
/** A part of a road between two places where its stretch may end. */
interface Run {
  road: Road;
  from: number;
  to: number;
  used: boolean;
}
/** One direction out of a point. */
interface Arm {
  road: Road;
  at: number;
  next: number;
}

/** The tile with the points and heights of the roads driven against them turned round. */
function inDrivingOrder(tile: Tile): Tile {
  const { sizes, way } = tile.roads;
  const points = tile.roads.points.slice();
  const height = tile.roads.height.slice();
  for (let r = 0, first = 0; r < sizes.length; first += sizes[r]!, r++) {
    if (way[r] !== 2) continue;
    height.subarray(first, first + sizes[r]!).reverse();
    for (let k = 0; k < sizes[r]!; k++) {
      const from = (first + sizes[r]! - 1 - k) * 2;
      points[(first + k) * 2] = tile.roads.points[from]!;
      points[(first + k) * 2 + 1] = tile.roads.points[from + 1]!;
    }
  }
  return { ...tile, roads: { ...tile.roads, points, height } };
}

function readRoads(tile: Tile, whole: boolean): Road[] {
  const { sizes, kind } = tile.roads;
  const out: Road[] = [];
  for (let r = 0, first = 0; r < sizes.length; first += sizes[r]!, r++) {
    const k = kind[r]!;
    if (!whole && (k === SERVICE || k === 8 || k === 9)) continue;
    out.push({ index: r, kind: k, first, size: sizes[r]! });
  }
  return out;
}

/** The stretches of the roads that lie on the ground: both heights of every segment are 0. */
function onGround(tile: Tile, roads: Road[]): Road[] {
  const { height } = tile.roads;
  const out: Road[] = [];
  for (const road of roads) {
    const last = road.first + road.size - 1;
    let from = -1;
    for (let i = road.first; i <= last; i++) {
      const flat = i < last && height[i] === 0 && height[i + 1] === 0;
      if (flat && from < 0) from = i;
      if (flat || from < 0) continue;
      out.push({ index: road.index, kind: road.kind, first: from, size: i - from + 1 });
      from = -1;
    }
  }
  return out;
}

function buildRoads(
  tile: Tile,
  [ox, oz]: Place["origin"],
  made: boolean,
  roads: Road[],
  city?: Town,
) {
  const { points, width, way, seed, sizes, extra } = tile.roads;
  const manhattan = (x: number, z: number) =>
    !made && !city && onManhattan(ox + x / UNIT, oz + z / UNIT);
  const firsts = new Int32Array(sizes.length + 1);
  for (let r = 0; r < sizes.length; r++) firsts[r + 1] = firsts[r]! + sizes[r]!;
  const kindIn = (road: Road) => (extra ? extra[road.index]! & Extra.kind : 0);
  /**
   * What waits where a stretch leaves a road at `point`, as seen along the stretch: code, left, right and metres to
   * keep clear (halves). `leads`: the stretch starts there, else it ends there. Nothing where the road goes on.
   */
  const waiting = (road: Road, point: number, leads: boolean) => {
    const e = extra![road.index]!;
    const atFirst = point === firsts[road.index];
    if (!atFirst && point !== firsts[road.index + 1]! - 1) return [0, false, false, 0] as const;
    // Turned: the road's start is the stretch's end, or its end the start.
    const turned = atFirst !== leads;
    const left = (e & (atFirst ? Extra.startLeft : Extra.endLeft)) !== 0;
    const right = (e & (atFirst ? Extra.startRight : Extra.endRight)) !== 0;
    return [
      (e >>> (atFirst ? Extra.start : Extra.end)) & 3,
      turned ? right : left,
      turned ? left : right,
      (e >>> (atFirst ? Extra.startBack : Extra.endBack)) & 127,
    ] as const;
  };
  /** Quarter metres. */
  const widthAt = (road: Road, town: boolean) => {
    if (town && (road.kind === 3 || road.kind === 4)) return 72;
    if (town && (road.kind === 5 || road.kind === 6)) return 40;
    return width[road.index]!;
  };
  /** Pavements that are higher than the street, see `StreetTileDesc.kerbs`: not where corners are, which stay flat. */
  const kerbs: number[] = [];
  const raise = (
    road: Road,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    along: number,
    total: number,
    atStart: number,
    atEnd: number,
  ): void => {
    const own = extra![road.index]!;
    if (!(flagsOf(road, false) & PAVEMENT) || own & Extra.ring) return;
    const whole = Math.hypot(bx - ax, bz - az);
    const first = atStart ? atStart * 2 + CORNER : 0;
    const last = atEnd ? total - atEnd * 2 - CORNER : total;
    const from = Math.max(first - along, 0);
    const to = Math.min(last - along, whole);
    if (to - from < UNIT) return;
    const parts = Math.ceil((to - from) / (6 * UNIT));
    const at = (i: number) => {
      const t = (from + ((to - from) * i) / parts) / whole;
      return pack(Math.round(ax + (bx - ax) * t), Math.round(az + (bz - az) * t));
    };
    for (let i = 0; i < parts; i++)
      kerbs.push(
        at(i),
        at(i + 1),
        Math.min(65535, Math.round(along + from + ((to - from) * i) / parts)),
        (width[road.index]! | (road.kind << 8)) >>> 0,
        (flagsOf(road, false) | RAISED) << 16,
        (own & Extra.kind) |
          (i === 0 && atStart && from > 0 ? KERB_STARTS : 0) |
          (i === parts - 1 && atEnd && to < whole ? KERB_ENDS : 0),
      );
  };
  const flagsOf = (road: Road, town: boolean) => {
    const { kind } = road;
    return (
      (way[road.index] ? ONE_WAY : 0) |
      (kind >= 3 && kind <= 6 ? PAVEMENT : 0) |
      (town ? MANHATTAN : 0) |
      (extra ? EUROPE : 0) |
      (city?.white ? WHITE : 0) |
      (city?.left ? LEFT : 0)
    );
  };
  const key = (i: number) => pack(points[i * 2]!, points[i * 2 + 1]!);

  const arms = new Map<number, Arm[]>();
  for (const road of roads) {
    if (!isDrivable(road.kind)) continue;
    for (let k = 0; k < road.size; k++) {
      const at = road.first + k;
      let list = arms.get(key(at));
      if (!list) arms.set(key(at), (list = []));
      if (k > 0) list.push({ road, at, next: at - 1 });
      if (k < road.size - 1) list.push({ road, at, next: at + 1 });
    }
  }
  /** The arms that count for a road of this kind: service roads are nothing to the others. */
  const meeting = (at: number, kind: number) => {
    const list = arms.get(key(at))!;
    return kind === SERVICE ? list : list.filter((a) => a.road.kind !== SERVICE);
  };
  const junction = (list: Arm[]) => list.length >= 3 && list.some((a) => a.road !== list[0]!.road);

  const runs: Run[] = [];
  const ending = new Map<number, Run[]>();
  for (const road of roads) {
    const drivable = isDrivable(road.kind);
    let from = road.first;
    const last = road.first + road.size - 1;
    for (let at = from + 1; at <= last; at++) {
      if (at < last && !(drivable && junction(meeting(at, road.kind)))) continue;
      const run = { road, from, to: at, used: false };
      runs.push(run);
      if (drivable)
        for (const end of [from, at]) {
          let list = ending.get(key(end));
          if (!list) ending.set(key(end), (list = []));
          list.push(run);
        }
      from = at;
    }
  }

  /** The run that goes on where `run` ends at point `end`, if the two are one stretch. */
  const partner = (run: Run, end: number): Run | undefined => {
    // Tiles of a town must agree, and none knows all roads: each of them is a stretch by itself.
    if (made) return undefined;
    const { kind, first, size } = run.road;
    if (!isDrivable(kind) || (end !== first && end !== first + size - 1)) return undefined;
    if (meeting(end, kind).length !== 2) return undefined;
    const one = Boolean(way[run.road.index]);
    return ending.get(key(end))!.find((o) => {
      if (o.road === run.road || o.road.kind !== kind) return false;
      if (kindIn(o.road) !== kindIn(run.road)) return false;
      if (Boolean(way[o.road.index]) !== one) return false;
      // One-way roads go on from the last point of one to the first of the next.
      if (!one) return true;
      const next = end === first ? o.road.first + o.road.size - 1 : o.road.first;
      return key(next) === key(end);
    });
  };

  /** Quarter metres: half the widest of what else is here. */
  const setback = (road: Road, end: number, inward: number) => {
    if (road.kind <= 2 || !isDrivable(road.kind)) return 0;
    const list = meeting(end, road.kind);
    if (!junction(list)) return 0;
    const dx = points[inward * 2]! - points[end * 2]!;
    const dz = points[inward * 2 + 1]! - points[end * 2 + 1]!;
    const town = manhattan(points[end * 2]!, points[end * 2 + 1]!);
    let across = 0;
    let any = 0;
    for (const arm of list) {
      if (arm.road === road && arm.at === end && arm.next === inward) continue;
      const ex = points[arm.next * 2]! - points[arm.at * 2]!;
      const ez = points[arm.next * 2 + 1]! - points[arm.at * 2 + 1]!;
      const w = widthAt(arm.road, town);
      any = Math.max(any, w);
      // More than about 25 degrees off our line.
      if (Math.abs(dx * ez - dz * ex) > 0.42 * Math.hypot(dx, dz) * Math.hypot(ex, ez))
        across = Math.max(across, w);
    }
    return Math.min(255, Math.max(4, Math.round((across || any) / 2)));
  };

  const paths: number[] = [];
  const pathCells: number[] = [];
  const cars: number[] = [];
  const carCells: number[] = [];
  const chain: { run: Run; back: boolean }[] = [];
  for (const start of runs) {
    if (start.used) continue;
    // Back to the head of the stretch (or round a ring once), then forward.
    let head = start;
    let end = start.from;
    const seen = new Set<Run>([start]);
    for (;;) {
      const before = partner(head, end);
      if (!before || seen.has(before)) break;
      seen.add(before);
      end = key(before.from) === key(end) ? before.to : before.from;
      head = before;
    }
    chain.length = 0;
    let run: Run | undefined = head;
    let back = end !== head.from;
    while (run && !run.used) {
      run.used = true;
      chain.push({ run, back });
      const tail: number = back ? run.from : run.to;
      const next: Run | undefined = partner(run, tail);
      if (next) back = key(next.from) !== key(tail);
      run = next;
    }

    let length = 0;
    for (const { run: part } of chain)
      for (let i = part.from; i < part.to; i++)
        length += Math.hypot(
          points[i * 2 + 2]! - points[i * 2]!,
          points[i * 2 + 3]! - points[i * 2 + 1]!,
        );
    const a = chain[0]!;
    const z = chain[chain.length - 1]!;
    let atStart: number;
    let atEnd: number;
    /** The sixth word, without the kind. */
    let ends = 0;
    if (extra) {
      const first = waiting(a.run.road, a.back ? a.run.to : a.run.from, true);
      const last = waiting(z.run.road, z.back ? z.run.from : z.run.to, false);
      // Half metres are two quarters.
      atStart = Math.min(255, first[3] * 2);
      atEnd = Math.min(255, last[3] * 2);
      ends =
        (first[0] << Extra.start) |
        (last[0] << Extra.end) |
        (first[1] ? Extra.startLeft : 0) |
        (first[2] ? Extra.startRight : 0) |
        (last[1] ? Extra.endLeft : 0) |
        (last[2] ? Extra.endRight : 0);
    } else {
      atStart = a.back
        ? setback(a.run.road, a.run.to, a.run.to - 1)
        : setback(a.run.road, a.run.from, a.run.from + 1);
      atEnd = z.back
        ? setback(z.run.road, z.run.from, z.run.from + 1)
        : setback(z.run.road, z.run.to, z.run.to - 1);
    }
    const total = Math.min(65535, Math.round(length));

    let along = 0;
    for (const { run: part, back: turned } of chain) {
      const { road } = part;
      const path = isPath(road.kind);
      const out = path ? paths : cars;
      const cells = path ? pathCells : carCells;
      for (let s = 0; s < part.to - part.from; s++) {
        const i = turned ? part.to - s : part.from + s;
        const j = turned ? i - 1 : i + 1;
        cut(
          points[i * 2]!,
          points[i * 2 + 1]!,
          points[j * 2]!,
          points[j * 2 + 1]!,
          LONG,
          (ax, az, bx, bz, from) => {
            if (made && !holds((ax + bx) / 2, (az + bz) / 2)) return;
            const town = manhattan((ax + bx) / 2, (az + bz) / 2);
            out.push(
              pack(ax, az),
              pack(bx, bz),
              (Math.min(65535, Math.round(along + from)) | (total << 16)) >>> 0,
              (widthAt(road, town) | (road.kind << 8) | (atStart << 16) | (atEnd << 24)) >>> 0,
              ((seed?.[road.index] ?? hash(road.index)) | (flagsOf(road, town) << 16)) >>> 0,
              extra ? (ends | (extra[road.index]! & (Extra.kind | Extra.ring))) >>> 0 : 0,
            );
            cells.push(cellAt(ax, az, bx, bz));
            if (extra && !path) raise(road, ax, az, bx, bz, along + from, total, atStart, atEnd);
          },
        );
        along += Math.hypot(
          points[j * 2]! - points[i * 2]!,
          points[j * 2 + 1]! - points[i * 2 + 1]!,
        );
      }
    }
  }

  const count = pathCells.length;
  const words = new Uint32Array((count + carCells.length) * 6);
  const roadCells = new Uint32Array((CELLS * CELLS + 1) * 2);
  sort(paths, pathCells, 6, words, roadCells.subarray(0, CELLS * CELLS + 1), 0);
  sort(cars, carCells, 6, words, roadCells.subarray(CELLS * CELLS + 1), count);
  return { roads: words, paths: count, roadCells, kerbs, widthAt, flagsOf, manhattan };
}

// --- the raster of areas, 2 m a sample ---

const WET = 512;

/** The kind of what is on top at each sample. */
function rasterise(tile: Tile, at: Starts): Uint8Array {
  const out = new Uint8Array(WET * WET);
  for (let p = 0; p < tile.areas.rings.length; p++) {
    const kind = tile.areas.kind[p]!;
    scan(tile.areas, at, p, WET, (from, to) => out.fill(kind, from, to));
  }
  return out;
}
const under = (raster: Uint8Array, x: number, z: number) => {
  const i = Math.min(WET - 1, Math.max(0, Math.floor((x * WET) / SIDE)));
  const j = Math.min(WET - 1, Math.max(0, Math.floor((z * WET) / SIDE)));
  return raster[j * WET + i]!;
};

const onBorder = (a: number, b: number) => a === b && (a === 0 || a === SIDE);

function buildShores(
  tile: Tile,
  at: Starts,
  raster: Uint8Array,
  own: number,
): Uint32Array<ArrayBuffer> {
  const words: number[] = [];
  const seen = new Set<string>();
  /** 2.5 m. */
  const beside = 2.5 * UNIT;
  for (let p = 0; p < tile.areas.rings.length; p++) {
    const kind = tile.areas.kind[p]!;
    if (kind !== Area.water && kind !== Area.pier && p < own) continue;
    edges(tile.areas, at, p, (ax, az, bx, bz) => {
      if (onBorder(ax, bx) || onBorder(az, bz)) return;
      const length = Math.hypot(bx - ax, bz - az);
      if (length === 0) return;
      // To the right of the way from a to b.
      const rx = (-(bz - az) / length) * beside;
      const rz = ((bx - ax) / length) * beside;
      // Parts of 16 m that go on alike are joined, up to 64 m.
      let open: number[] | null = null;
      let joined = 0;
      const close = () => {
        if (!open) return;
        const [fx, fz, tx, tz, land, turned] = open as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
        const from = turned ? pack(tx, tz) : pack(fx, fz);
        const to = turned ? pack(fx, fz) : pack(tx, tz);
        const id = from < to ? `${from} ${to}` : `${to} ${from}`;
        if (!seen.has(id)) words.push(from, to, land);
        seen.add(id);
        open = null;
      };
      cut(ax, az, bx, bz, 16 * UNIT, (x, z, nx, nz) => {
        const mx = (x + nx) / 2;
        const mz = (z + nz) / 2;
        const right = under(raster, mx + rx, mz + rz);
        const left = under(raster, mx - rx, mz - rz);
        const turned = left === Area.water ? 1 : 0;
        if ((right === Area.water) === (left === Area.water)) return close();
        const dry = turned ? right : left;
        const land = dry === Area.pier || dry === Area.sand ? dry : 0;
        if (open && joined < 4 && open[4] === land && open[5] === turned) {
          open[2] = nx;
          open[3] = nz;
          joined++;
        } else {
          close();
          open = [x, z, nx, nz, land, turned];
          joined = 1;
        }
      });
      close();
    });
  }
  return new Uint32Array(words);
}

// --- bridges ---

/** Whether a place is near a tile's roads: a town's come whole and reach far over its edges. */
function reaching(
  points: ArrayLike<number>,
): (place: readonly [number, number, number]) => boolean {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    x0 = Math.min(x0, points[i]!);
    x1 = Math.max(x1, points[i]!);
    z0 = Math.min(z0, points[i + 1]!);
    z1 = Math.max(z1, points[i + 1]!);
  }
  // The widest road is not half as wide.
  return ([x, z, r]) => Math.max(x0 - x, z0 - z, x - x1, z - z1) < r + 64 * UNIT;
}

/** What does not lie on the ground, at the heights of the map. */
function buildDecks(
  tile: Tile,
  roads: Road[],
  { widthAt, flagsOf, manhattan }: ReturnType<typeof buildRoads>,
  modelled: ReadonlySet<number>,
  /** Of a town's `free` what is near the tile, in its steps. */
  free: readonly (readonly [number, number, number])[],
): Uint32Array<ArrayBuffer> {
  const { points, height, bridge } = tile.roads;
  const length = (i: number) =>
    Math.hypot(points[i * 2 + 2]! - points[i * 2]!, points[i * 2 + 3]! - points[i * 2 + 1]!);
  /** Whether one of its posts could stand in a free place. */
  const hangs = (ax: number, az: number, bx: number, bz: number, width: number) => {
    const long = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    return free.some(([x, z, r]) => {
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long));
      return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < r + width;
    });
  };
  const words: number[] = [];
  for (const road of roads) {
    if (modelled.has(bridge[road.index]!)) continue;
    const end = road.first + road.size - 1;
    let total = 0;
    for (let i = road.first; i < end; i++) total += length(i);
    let along = 0;
    for (let i = road.first; i < end; along += length(i), i++) {
      const low = height[i]!;
      const rise = height[i + 1]! - low;
      const top = low + rise;
      if (low === 0 && top === 0) continue;
      const whole = length(i);
      const at = (s: number) => Math.round(low + (rise * s) / whole) & 0xffff;
      cut(
        points[i * 2]!,
        points[i * 2 + 1]!,
        points[i * 2 + 2]!,
        points[i * 2 + 3]!,
        // With one end on the ground the land's height would be needed in between: not cut.
        low === 0 || top === 0 ? Infinity : 32 * UNIT,
        (ax, az, bx, bz, from, to) => {
          const town = manhattan((ax + bx) / 2, (az + bz) / 2);
          words.push(
            pack(ax, az),
            pack(bx, bz),
            (Math.min(65535, Math.round(along + from)) |
              (Math.min(65535, Math.round(total)) << 16)) >>>
              0,
            widthAt(road, town) | (road.kind << 8),
            (hash(road.index) |
              ((flagsOf(road, town) | (hangs(ax, az, bx, bz, widthAt(road, town)) ? HANGS : 0)) <<
                16)) >>>
              0,
            (at(from) | (at(to) << 16)) >>> 0,
          );
        },
      );
    }
  }
  return new Uint32Array(words);
}

// --- fields ---

type Point = [number, number];

/** The convex hull, one way round. */
function hull(points: Point[]): Point[] {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2]!, out[out.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/** The smallest turned box around a ring; `u` is the way of its longer side, lengths in steps. */
function box(ring: Point[]) {
  const around = hull(ring);
  let best = { long: 0, short: 0, x: 0, z: 0, ux: 1, uz: 0 };
  let least = Infinity;
  for (let i = 0; i < around.length; i++) {
    const [ax, az] = around[i]!;
    const [bx, bz] = around[(i + 1) % around.length]!;
    const n = Math.hypot(bx - ax, bz - az);
    if (n === 0) continue;
    const ux = (bx - ax) / n;
    const uz = (bz - az) / n;
    let [a, b, c, d] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of around) {
      const u = x * ux + z * uz;
      const v = z * ux - x * uz;
      a = Math.min(a, u);
      b = Math.max(b, u);
      c = Math.min(c, v);
      d = Math.max(d, v);
    }
    if ((b - a) * (d - c) >= least) continue;
    least = (b - a) * (d - c);
    const x = ((a + b) / 2) * ux - ((c + d) / 2) * uz;
    const z = ((a + b) / 2) * uz + ((c + d) / 2) * ux;
    best =
      b - a >= d - c
        ? { long: b - a, short: d - c, x, z, ux, uz }
        : { long: d - c, short: b - a, x, z, ux: -uz, uz: ux };
  }
  return best;
}

/** The home plate of a ball field and the way into it. */
function homePlate(ring: Point[]) {
  const corners = [...ring];
  // Edges that go on within 12 degrees are one.
  const straight = Math.cos((12 * Math.PI) / 180);
  for (let i = 0; i < corners.length && corners.length > 3;) {
    const n = corners.length;
    const [a, b, c] = [corners[(i + n - 1) % n]!, corners[i]!, corners[(i + 1) % n]!];
    const [px, pz, qx, qz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
    if (px * qx + pz * qz >= straight * Math.hypot(px, pz) * Math.hypot(qx, qz))
      corners.splice(i, 1);
    else i++;
  }
  let winding = 0;
  for (let i = 0; i < corners.length; i++) {
    const [a, b] = [corners[i]!, corners[(i + 1) % corners.length]!];
    winding += a[0] * b[1] - b[0] * a[1];
  }
  let found: { x: number; z: number; ux: number; uz: number } | null = null;
  let most = 0;
  for (let i = 0; i < corners.length; i++) {
    const n = corners.length;
    const [a, b, c] = [corners[(i + n - 1) % n]!, corners[i]!, corners[(i + 1) % n]!];
    const [px, pz, qx, qz] = [a[0] - b[0], a[1] - b[1], c[0] - b[0], c[1] - b[1]];
    const p = Math.hypot(px, pz);
    const q = Math.hypot(qx, qz);
    // Within 30 degrees of square, pointing out, both sides over 25 m.
    if (p <= 25 * UNIT || q <= 25 * UNIT || p + q <= most) continue;
    if (Math.abs(px * qx + pz * qz) > 0.5 * p * q || (qx * pz - qz * px) * winding < 0) continue;
    const [ux, uz] = [px / p + qx / q, pz / p + qz / q];
    const m = Math.hypot(ux, uz);
    most = p + q;
    found = { x: b[0], z: b[1], ux: ux / m, uz: uz / m };
  }
  return found;
}

/** How far `v` is from a whole number of `unit`s. */
const near = (v: number, unit: number) => Math.abs(v - Math.round(v / unit) * unit);

function buildFields(tile: Tile, at: Starts, town: boolean): Uint32Array<ArrayBuffer> {
  const { areas } = tile;
  const words: number[] = [];
  for (let p = 0; p < areas.rings.length; p++) {
    const kind = areas.kind[p]!;
    // The map does not say what is played where, a town does.
    const said = kind >= Area.parking && kind <= Area.basketball;
    if (!said && (town || (kind !== Area.pitch && kind !== Area.paved))) continue;
    const first = at.point[p]!;
    const size = areas.sizes[at.ring[p]!]!;
    const ring: Point[] = [];
    for (let k = first; k < first + size; k++)
      ring.push([areas.points[k * 2]!, areas.points[k * 2 + 1]!]);
    const { long, short, x, z, ux, uz } = box(ring);
    const steps = ringArea(areas.points, first, size);
    const fill = steps / (long * short);
    const [l, w, area] = [long / UNIT, short / UNIT, steps / (UNIT * UNIT)];
    const emit = (
      field: number,
      cx: number,
      cz: number,
      half: number,
      across: number,
      dx: number,
      dz: number,
    ) =>
      words.push(
        pack(Math.round(cx), Math.round(cz)),
        pack(Math.round(half), Math.round(across)),
        pack(Math.round(dx * 32767), Math.round(dz * 32767)),
        (field | (hash(p + words.length) << 16)) >>> 0,
        0,
      );
    const whole = (field: number) => emit(field, x, z, long / 2, short / 2, ux, uz);
    const diamond = () => {
      const home = homePlate(ring);
      const half = 27.4 * UNIT;
      if (home) emit(BASEBALL, home.x, home.z, half, half, home.ux, home.uz);
    };
    /** n x m courts of about `a` x `b` metres, the lengths along whichever side of the box suits better. */
    const courts = (field: number, a: number, b: number) => {
      const split = (length: number, width: number) => {
        const [n, m] = [Math.max(1, Math.round(length / a)), Math.max(1, Math.round(width / b))];
        return { n, m, off: Math.abs(length / n / a - 1) + Math.abs(width / m / b - 1) };
      };
      const [long1, short1] = [split(l, w), split(w, l)];
      // A single court always lies the long way.
      const alongLong = long1.off <= short1.off || long1.n * long1.m * short1.n * short1.m === 1;
      const { n, m } = alongLong ? long1 : short1;
      const [dx, dz] = alongLong ? [ux, uz] : [-uz, ux];
      const da = (alongLong ? long : short) / n;
      const db = (alongLong ? short : long) / m;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const s = (i - (n - 1) / 2) * da;
          const t = (j - (m - 1) / 2) * db;
          emit(field, x + s * dx - t * dz, z + s * dz + t * dx, da / 2, db / 2, dx, dz);
        }
    };
    if (kind === Area.parking) {
      if (area >= 400 && area <= 60000 && fill > 0.5) whole(PARKING);
    } else if (kind === Area.baseball) diamond();
    else if (kind === Area.tennis) courts(TENNIS, 36, 18);
    else if (kind === Area.basketball) courts(BASKETBALL, 28, 16);
    else if (l >= 30 && l <= 42 && w >= 14 && w <= 22) whole(TENNIS);
    else if (l >= 20 && l <= 32 && w >= 10 && w <= 19) whole(BASKETBALL);
    else if (l >= 75 && l <= 130 && w >= 40 && w <= 85 && fill > 0.85) whole(FOOTBALL);
    else if (kind === Area.pitch) {
      // A block of courts: n lengths of 36 m by m widths of 18 m, along either side of the box.
      const fits = (a: number, b: number) =>
        a >= 30 && b >= 15 && near(a, 36) <= 0.15 * a && near(b, 18) <= 0.15 * b;
      const alongLong = fits(l, w);
      const [a, b] = alongLong ? [l, w] : [w, l];
      const n = Math.round(a / 36);
      const m = Math.round(b / 18);
      if (fill > 0.9 && fits(a, b) && n * m >= 2) {
        const [dx, dz] = alongLong ? [ux, uz] : [-uz, ux];
        const [da, db] = [(a * UNIT) / n, (b * UNIT) / m];
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            const s = (i - (n - 1) / 2) * da;
            const t = (j - (m - 1) / 2) * db;
            emit(TENNIS, x + s * dx - t * dz, z + s * dz + t * dx, da / 2, db / 2, dx, dz);
          }
      } else if (
        area >= 1500 &&
        area <= 16000 &&
        ((fill >= 0.5 && fill <= 0.93) || (l / w < 1.35 && area > 2500))
      ) {
        diamond();
      }
    }
  }
  return new Uint32Array(words);
}

// --- buildings ---

function buildWalls(tile: Tile, at: Starts) {
  const { buildings } = tile;
  const words: number[] = [];
  const cells: number[] = [];
  for (let b = 0; b < buildings.rings.length; b++) {
    const top = buildings.top[b]!;
    if (buildings.base[b]! !== 0 || top < 25) continue;
    const word = (top | (buildings.kind[b]! << 16)) >>> 0;
    edges(buildings, at, b, (ax, az, bx, bz) =>
      cut(ax, az, bx, bz, LONG, (fx, fz, tx, tz) => {
        words.push(pack(fx, fz), pack(tx, tz), word);
        cells.push(cellAt(fx, fz, tx, tz));
      }),
    );
  }
  const walls = new Uint32Array(words.length);
  const wallCells = new Uint32Array(CELLS * CELLS + 1);
  sort(words, cells, 3, walls, wallCells, 0);
  return { walls, wallCells };
}

/**
 * `tops` as `fill` in crates/hudson/src/city.rs: roofs at 4 m, then the mean of 4 x 4 samples. `roofs`: how many of
 * 2 x 2 samples stand on the ground.
 */
function buildRoofs(tile: Tile, at: Starts) {
  const fine = TOPS * 4;
  const { buildings } = tile;
  const high = new Int16Array(fine * fine).fill(-32768);
  const covered = new Uint8Array(fine * fine);
  for (let b = 0; b < buildings.rings.length; b++) {
    const roof = Math.min(buildings.ground[b]! + buildings.top[b]!, 32767);
    const grounded = buildings.base[b] === 0;
    scan(buildings, at, b, fine, (from, to) => {
      for (let i = from; i < to; i++) {
        if (roof > high[i]!) high[i] = roof;
        if (grounded) covered[i] = 1;
      }
    });
  }
  const sums = new Int32Array(TOPS * TOPS);
  for (let i = 0; i < high.length; i++) {
    if (high[i] === -32768) continue;
    sums[Math.floor(i / fine / 4) * TOPS + ((i % fine) >> 2)]! += high[i]!;
  }
  const roofs = new Uint32Array((ROOFS * ROOFS) / 8);
  for (let i = 0; i < ROOFS * ROOFS; i++) {
    const s = Math.floor(i / ROOFS) * 2 * fine + (i % ROOFS) * 2;
    const count = covered[s]! + covered[s + 1]! + covered[s + fine]! + covered[s + fine + 1]!;
    roofs[i >> 3]! |= Math.round((count * 15) / 4) << ((i & 7) * 4);
  }
  // Decimetres, 16 samples; a step is 2 m.
  const tops = Uint8Array.from(sums, (s) => Math.min(255, Math.max(0, Math.round(s / 16 / 20))));
  return { tops, roofs };
}

/** Metres from one place of `Town.dry` to the next, at most; farther apart the way is interrupted, by a bridge. */
const STRIDE = 13;

/** The kind of road from which on they are not for cars. */
const FOOTWAY = 9;

/** With pavement where a town's `dry` way runs over water or beside the map's streets: rivers reach under the streets, and squares have none. */
function dried(
  tile: Tile,
  origin: readonly [number, number],
  size: number,
  dry: NonNullable<Town["dry"]>,
): Tile {
  const { areas, roads } = tile;
  const side = size * UNIT;
  const paved = (x: number, z: number): boolean => {
    for (let i = 0, k = 0; i < roads.sizes.length; k += roads.sizes[i]!, i++) {
      if (roads.kind[i]! >= FOOTWAY) continue;
      // The map has it in quarter metres.
      const half = (roads.width[i]! / 8) * UNIT;
      for (let q = k; q < k + roads.sizes[i]! - 1; q++) {
        if (roads.height[q] !== 0 || roads.height[q + 1] !== 0) continue;
        const [px, pz] = [roads.points[q * 2]!, roads.points[q * 2 + 1]!];
        const [dx, dz] = [roads.points[q * 2 + 2]! - px, roads.points[q * 2 + 3]! - pz];
        const long = dx * dx + dz * dz || 1;
        const t = Math.min(1, Math.max(0, ((x - px) * dx + (z - pz) * dz) / long));
        if (Math.hypot(px + dx * t - x, pz + dz * t - z) < half) return true;
      }
    }
    return false;
  };
  const at = dry.map(
    ([x, z, r]) => [(x - origin[0]) * UNIT, (z - origin[1]) * UNIT, r * UNIT] as const,
  );
  SIDE = side;
  const raster = rasterise(tile, offsets(areas));
  const strips: number[][] = [];
  for (let i = 0; i + 1 < at.length; i++) {
    const [ax, az, ar] = at[i]!;
    const [bx, bz, br] = at[i + 1]!;
    const n = Math.hypot(bx - ax, bz - az);
    if (n === 0 || n > STRIDE * UNIT) continue;
    // A metre into the next one, so that no water shows between them in a bend.
    const [ux, uz] = [(bx - ax) / n, (bz - az) / n];
    const [cx, cz] = [bx + ux * UNIT, bz + uz * UNIT];
    const corners = [
      [ax - uz * ar, az + ux * ar],
      [ax + uz * ar, az - ux * ar],
      [cx + uz * br, cz - ux * br],
      [cx - uz * br, cz + ux * br],
    ] as const;
    const outside = (x: number, z: number) => x < 0 || z < 0 || x > side || z > side;
    if (corners.every(([x, z]) => outside(x, z))) continue;
    const wet = [-1, -0.5, 0, 0.5, 1].some((e) => {
      const [x, z] = [(ax + bx) / 2 - uz * ar * e, (az + bz) / 2 + ux * ar * e];
      return !outside(x, z) && under(raster, x, z) === Area.water;
    });
    if (wet || !paved((ax + bx) / 2, (az + bz) / 2))
      strips.push(corners.flat().map((v) => Math.round(Math.min(side, Math.max(0, v)))));
  }
  if (strips.length === 0) return tile;
  return {
    ...tile,
    areas: {
      ...areas,
      rings: Uint16Array.from([...areas.rings, ...strips.map(() => 1)]),
      sizes: Uint16Array.from([...areas.sizes, ...strips.map(() => 4)]),
      points: Int16Array.from([...areas.points, ...strips.flat()]),
      kind: Uint8Array.from([...areas.kind, ...strips.map(() => Area.paved)]),
    },
  };
}

/** `whole` false leaves out what cannot be seen from afar. Places are as in the tile: eighths of a metre. */
export function buildGround(
  map: Tile,
  column: number,
  row: number,
  whole: boolean,
  /** Instead of `column` and `row`, for a town: its roads may reach over the tile's edges, and whole ones must. */
  place?: Place,
  /** Not New York: its own beaches and Manhattan's wide avenues stay out. */
  city?: Town,
): StreetTileDesc {
  const size = place?.size ?? TILE;
  const origin = place?.origin ?? cornerOf(column, row);
  SIDE = size * UNIT;
  const tile = inDrivingOrder(
    city?.dry
      ? dried(map, origin, size, city.dry)
      : place || city
        ? map
        : withBeach(map, column, row),
  );
  const areas = offsets(tile.areas);
  const buildings = offsets(tile.buildings);
  const roads = readRoads(tile, whole);
  const built = buildRoads(tile, origin, Boolean(place), onGround(tile, roads), city);
  // Only shores ask what lies beside them.
  const wet = tile.areas.kind.some((kind) => kind === Area.water || kind === Area.pier);
  return {
    origin,
    size,
    ...paintAreas(tile, areas, whole, map.areas.rings.length),
    roads: built.roads,
    paths: built.paths,
    roadCells: built.roadCells,
    fields: whole ? buildFields(tile, areas, Boolean(place)) : new Uint32Array(0),
    ...(whole
      ? buildWalls(tile, buildings)
      : { walls: new Uint32Array(0), wallCells: new Uint32Array(CELLS * CELLS + 1) }),
    shores: wet
      ? buildShores(tile, areas, rasterise(tile, areas), map.areas.rings.length)
      : new Uint32Array(0),
    decks: buildDecks(
      tile,
      roads,
      built,
      city ? MARKED : MODELLED,
      (city?.free ?? [])
        .map(([x, z, r]) => [(x - origin[0]) * UNIT, (z - origin[1]) * UNIT, r * UNIT] as const)
        .filter(reaching(tile.roads.points)),
    ),
    ...(built.kerbs.length && { kerbs: new Uint32Array(built.kerbs) }),
    ...buildRoofs(tile, buildings),
  };
}
