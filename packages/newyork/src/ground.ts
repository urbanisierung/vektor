/** What lies on the ground of a tile, for the engine to paint: areas, roads, fields, walls, shores, bridges. */
import type { StreetTileDesc } from "@vektor/engine";
import earcut from "earcut";
import { Area, cornerOf, type Rings, TILE, type Tile, UNIT } from "./tile";

// STREET_CELLS and STREET_TOPS of the engine; importing them would pull it into the worker.
const CELLS = 8;
const TOPS = 64;
// StreetFlag and Field of the engine, for the same reason.
const ONE_WAY = 1;
const PAVEMENT = 2;
const MANHATTAN = 4;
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

const SIDE = TILE * UNIT;
const CELL = SIDE / CELLS;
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
const clampCell = (v: number) => Math.min(CELLS - 1, Math.max(0, Math.floor(v / CELL)));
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

function paintAreas(tile: Tile, at: Starts, whole: boolean) {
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
    if (!whole && kind !== Area.water && size < 1500) continue;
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
  level: number;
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

function readRoads(tile: Tile, whole: boolean): Road[] {
  const { sizes, kind, level } = tile.roads;
  const out: Road[] = [];
  for (let r = 0, first = 0; r < sizes.length; first += sizes[r]!, r++) {
    const k = kind[r]!;
    if (!whole && (k === SERVICE || k === 8 || k === 9)) continue;
    out.push({ index: r, kind: k, level: level[r]!, first, size: sizes[r]! });
  }
  return out;
}

function buildRoads(tile: Tile, column: number, row: number, roads: Road[]) {
  const { points, width } = tile.roads;
  const [ox, oz] = cornerOf(column, row);
  const manhattan = (x: number, z: number) => onManhattan(ox + x / UNIT, oz + z / UNIT);
  /** Quarter metres. */
  const widthAt = (road: Road, town: boolean) => {
    if (town && (road.kind === 3 || road.kind === 4)) return 72;
    if (town && (road.kind === 5 || road.kind === 6)) return 40;
    return width[road.index]!;
  };
  const flagsOf = (road: Road, town: boolean) => {
    const { kind } = road;
    const seed = hash(road.index);
    const oneWay =
      kind === 1 ||
      kind === 2 ||
      (town ? kind >= 3 && kind <= 6 && (seed & 7) !== 0 : kind === 6 && (seed & 8) !== 0);
    return (
      (oneWay ? ONE_WAY : 0) | (kind >= 3 && kind <= 6 ? PAVEMENT : 0) | (town ? MANHATTAN : 0)
    );
  };
  const key = (i: number) => pack(points[i * 2]!, points[i * 2 + 1]!);

  const arms = new Map<number, Arm[]>();
  for (const road of roads) {
    if (road.level > 0 || !isDrivable(road.kind)) continue;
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
    if (road.level > 0) continue;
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
    const { kind, first, size } = run.road;
    if (!isDrivable(kind) || (end !== first && end !== first + size - 1)) return undefined;
    if (meeting(end, kind).length !== 2) return undefined;
    return ending.get(key(end))!.find((o) => o.road !== run.road && o.road.kind === kind);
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
    const atStart = a.back
      ? setback(a.run.road, a.run.to, a.run.to - 1)
      : setback(a.run.road, a.run.from, a.run.from + 1);
    const atEnd = z.back
      ? setback(z.run.road, z.run.from, z.run.from + 1)
      : setback(z.run.road, z.run.to, z.run.to - 1);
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
            const town = manhattan((ax + bx) / 2, (az + bz) / 2);
            out.push(
              pack(ax, az),
              pack(bx, bz),
              (Math.min(65535, Math.round(along + from)) | (total << 16)) >>> 0,
              (widthAt(road, town) | (road.kind << 8) | (atStart << 16) | (atEnd << 24)) >>> 0,
              (hash(road.index) | (flagsOf(road, town) << 16)) >>> 0,
              0,
            );
            cells.push(cellAt(ax, az, bx, bz));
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
  return { roads: words, paths: count, roadCells, widthAt, flagsOf, manhattan };
}

// --- the raster of areas, 2 m a sample ---

const WET = 512;
const STEP = SIDE / WET;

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
  const i = Math.min(WET - 1, Math.max(0, Math.floor(x / STEP)));
  const j = Math.min(WET - 1, Math.max(0, Math.floor(z / STEP)));
  return raster[j * WET + i]!;
};

const onBorder = (a: number, b: number) => a === b && (a === 0 || a === SIDE);

function buildShores(tile: Tile, at: Starts, raster: Uint8Array): Uint32Array<ArrayBuffer> {
  const words: number[] = [];
  const seen = new Set<string>();
  /** 2.5 m. */
  const beside = 2.5 * UNIT;
  for (let p = 0; p < tile.areas.rings.length; p++) {
    const kind = tile.areas.kind[p]!;
    if (kind !== Area.water && kind !== Area.pier) continue;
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

/** Puts a node into a heap ordered by distance. */
function push(heap: [number, number][], item: [number, number]): void {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up]![0] <= item[0]) break;
    heap[i] = heap[up]!;
    i = up;
  }
  heap[i] = item;
}
function pop(heap: [number, number][]): [number, number] {
  const top = heap[0]!;
  const last = heap.pop()!;
  if (heap.length > 0) {
    let i = 0;
    for (;;) {
      let down = 2 * i + 1;
      if (down >= heap.length) break;
      if (down + 1 < heap.length && heap[down + 1]![0] < heap[down]![0]) down++;
      if (heap[down]![0] >= last[0]) break;
      heap[i] = heap[down]!;
      i = down;
    }
    heap[i] = last;
  }
  return top;
}

function buildDecks(
  tile: Tile,
  roads: Road[],
  raster: Uint8Array,
  { widthAt, flagsOf, manhattan }: ReturnType<typeof buildRoads>,
): Uint32Array<ArrayBuffer> {
  const { points } = tile.roads;
  const key = (i: number) => pack(points[i * 2]!, points[i * 2 + 1]!);
  const length = (i: number) =>
    Math.hypot(points[i * 2 + 2]! - points[i * 2]!, points[i * 2 + 3]! - points[i * 2 + 1]!);
  const high = roads.filter((r) => r.level > 0 && r.kind >= 1 && r.kind <= 12);
  if (high.length === 0) return new Uint32Array(0);

  const next = new Map<number, [number, number][]>();
  const link = (a: number, b: number, d: number) => {
    let list = next.get(a);
    if (!list) next.set(a, (list = []));
    list.push([d, b]);
  };
  for (const road of high)
    for (let i = road.first; i < road.first + road.size - 1; i++) {
      link(key(i), key(i + 1), length(i));
      link(key(i + 1), key(i), length(i));
    }
  // Distance along the decks to the nearest node on the ground.
  const far = new Map<number, number>();
  const heap: [number, number][] = [];
  for (const road of roads) {
    if (road.level > 0) continue;
    for (let i = road.first; i < road.first + road.size; i++)
      if (next.has(key(i))) push(heap, [0, key(i)]);
  }
  while (heap.length > 0) {
    const [d, node] = pop(heap);
    if (far.has(node)) continue;
    far.set(node, d);
    for (const [step, to] of next.get(node)!) if (!far.has(to)) push(heap, [d + step, to]);
  }

  const words: number[] = [];
  for (const road of high) {
    let total = 0;
    let wet = 0; // steps over water
    for (let i = road.first; i < road.first + road.size - 1; i++) {
      total += length(i);
      cut(
        points[i * 2]!,
        points[i * 2 + 1]!,
        points[i * 2 + 2]!,
        points[i * 2 + 3]!,
        16 * UNIT,
        (ax, az, bx, bz, from, to) => {
          if (under(raster, (ax + bx) / 2, (az + bz) / 2) === Area.water) wet += to - from;
        },
      );
    }
    if (wet > 100 * UNIT) continue;
    let along = 0;
    for (let i = road.first; i < road.first + road.size - 1; i++) {
      const whole = length(i);
      const a = far.get(key(i)) ?? Infinity;
      const b = far.get(key(i + 1)) ?? Infinity;
      /** Decimetres over the ground, `s` steps along this segment. */
      const height = (s: number) =>
        Math.round(Math.min(60 * road.level, (0.7 / UNIT) * Math.min(a + s, b + whole - s)));
      cut(
        points[i * 2]!,
        points[i * 2 + 1]!,
        points[i * 2 + 2]!,
        points[i * 2 + 3]!,
        32 * UNIT,
        (ax, az, bx, bz, from, to) => {
          const town = manhattan((ax + bx) / 2, (az + bz) / 2);
          words.push(
            pack(ax, az),
            pack(bx, bz),
            (Math.min(65535, Math.round(along + from)) |
              (Math.min(65535, Math.round(total)) << 16)) >>>
              0,
            widthAt(road, town) | (road.kind << 8),
            (hash(road.index) | (flagsOf(road, town) << 16)) >>> 0,
            (height(from) | (height(to) << 16)) >>> 0,
          );
        },
      );
      along += whole;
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

function buildFields(
  tile: Tile,
  column: number,
  row: number,
  at: Starts,
): Uint32Array<ArrayBuffer> {
  const { areas } = tile;
  const [ox, oz] = cornerOf(column, row);
  const words: number[] = [];
  for (let p = 0; p < areas.rings.length; p++) {
    const kind = areas.kind[p]!;
    if (kind !== Area.pitch && kind !== Area.paved) continue;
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
    if (l >= 30 && l <= 42 && w >= 14 && w <= 22) whole(TENNIS);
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
        const home = homePlate(ring);
        const half = 27.4 * UNIT;
        if (home) emit(BASEBALL, home.x, home.z, half, half, home.ux, home.uz);
      }
    } else if (
      area >= 400 &&
      area <= 60000 &&
      fill > 0.55 &&
      !onManhattan(ox + x / UNIT, oz + z / UNIT)
    )
      whole(PARKING);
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

/** As `fill` in crates/hudson/src/city.rs: roofs at 4 m, then the mean of 4 x 4 samples. */
function buildTops(tile: Tile, at: Starts): Uint8Array<ArrayBuffer> {
  const fine = TOPS * 4;
  const { buildings } = tile;
  const high = new Int16Array(fine * fine).fill(-32768);
  for (let b = 0; b < buildings.rings.length; b++) {
    const roof = Math.min(buildings.ground[b]! + buildings.top[b]!, 32767);
    scan(buildings, at, b, fine, (from, to) => {
      for (let i = from; i < to; i++) if (roof > high[i]!) high[i] = roof;
    });
  }
  const sums = new Int32Array(TOPS * TOPS);
  for (let i = 0; i < high.length; i++) {
    if (high[i] === -32768) continue;
    sums[Math.floor(i / fine / 4) * TOPS + ((i % fine) >> 2)]! += high[i]!;
  }
  // Decimetres, 16 samples; a step is 2 m.
  return Uint8Array.from(sums, (s) => Math.min(255, Math.max(0, Math.round(s / 16 / 20))));
}

/** `whole` false leaves out what cannot be seen from afar. Places are as in the tile: eighths of a metre. */
export function buildGround(
  tile: Tile,
  column: number,
  row: number,
  whole: boolean,
): StreetTileDesc {
  const areas = offsets(tile.areas);
  const buildings = offsets(tile.buildings);
  const roads = readRoads(tile, whole);
  const built = buildRoads(tile, column, row, roads);
  const raster = rasterise(tile, areas);
  return {
    origin: cornerOf(column, row),
    size: TILE,
    ...paintAreas(tile, areas, whole),
    roads: built.roads,
    paths: built.paths,
    roadCells: built.roadCells,
    fields: whole ? buildFields(tile, column, row, areas) : new Uint32Array(0),
    ...(whole
      ? buildWalls(tile, buildings)
      : { walls: new Uint32Array(0), wallCells: new Uint32Array(CELLS * CELLS + 1) }),
    shores: buildShores(tile, areas, raster),
    decks: buildDecks(tile, roads, raster, built),
    tops: buildTops(tile, buildings),
  };
}
