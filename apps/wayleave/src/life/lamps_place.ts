/** Where the street lamps stand, and their shapes. Pure: the sim's laid roads in, lamps out. */
import { Form, LaidRoad, ROAD_WIDTHS } from "@vektor/wayleave-wasm";

export interface Lamp {
  /** Foot of the post. */
  x: number;
  y: number;
  z: number;
  /** The head, out over the carriageway. */
  hx: number;
  hy: number;
  hz: number;
  /** Radians from +x towards +z, from the post to its head. */
  heading: number;
  /** Of `LAMP_STYLE`. */
  kind: number;
  /** 0..1, one for all lamps of a road: when it comes on. */
  turn: number;
  /** 0..1, its own. */
  seed: number;
}

/** By `RoadKind`: which of `LAMP_STYLE`; none along paths and rails. */
const STYLE_OF: readonly number[] = [0, 1, 2, 0, 0, 1, 0, -1, -1, 0, 2];
/** Streets, avenues, highways: metres between lamps, both sides or alternating, and how large the post is. */
export const LAMP_STYLE = [
  // 32 m, alternating: over the pools that the engine's street paint lays.
  { apart: 32, both: false, scale: 0.85 },
  { apart: 32, both: true, scale: 1.15 },
  { apart: 48, both: true, scale: 1.4 },
] as const;
/** Of the post at scale 1: height of the head, and how far it reaches. */
export const HEAD_HIGH = 7.75;
export const HEAD_OUT = 1.7;
/** Metres from the kerb to the post, on the ground and on a bridge, whose deck ends soon. */
const VERGE = 0.8;
const RIM = 0.25;
const CELL = 32;
const CLOSEST = 9;

const hash = (a: number, b: number): number => {
  let h = Math.imul(a ^ 0x27d4eb2d, 0x85ebca6b) ^ Math.imul(b + 0x165667b1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 16)) >>> 8) / 0x1000000;
};
const cellOf = (x: number, z: number): number =>
  (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;

export interface Segment {
  road: number;
  /** `RoadKind`. */
  kind: number;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  half: number;
  /** Over the water at both ends; on the ground 0. */
  ay: number;
  by: number;
}

/** The roads as straight pieces, about 12 m long as `city/tile.ts` cuts them; finer round a roundabout. */
export function piecesOf(words: Uint32Array): Segment[][] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const roads: Segment[][] = [];
  for (let at = 0; at < words.length; at += LaidRoad.words) {
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const look = words[at + LaidRoad.look]!;
    const parts = Math.max(1, Math.ceil(f[at + LaidRoad.lengthF]! / (look >>> 24 ? 3 : 12)));
    const half = ROAD_WIDTHS[look & 0xff]! / 2;
    const form = (look >> 8) & 0xff;
    const h = f.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
    const high = (t: number, s: number) =>
      form === Form.bridge ? s * s * h[0]! + 2 * s * t * h[1]! + t * t * h[2]! : 0;
    const list: Segment[] = [];
    // Tunnels are in nobody's way.
    roads.push(list);
    if (form === Form.tunnel) continue;
    let [px, pz, py] = [c[0]!, c[1]!, high(0, 1)];
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      const s = 1 - t;
      const x = s * s * c[0]! + 2 * s * t * c[2]! + t * t * c[4]!;
      const z = s * s * c[1]! + 2 * s * t * c[3]! + t * t * c[5]!;
      const y = high(t, s);
      list.push({ road: at, kind: look & 0xff, ax: px, az: pz, bx: x, bz: z, half, ay: py, by: y });
      [px, pz, py] = [x, z, y];
    }
  }
  return roads;
}

/**
 * The carriageways, to ask whether a place is on one or nearer to its kerb than `margin`. `road`: one that does not
 * count, by where it begins in `words`; `passes`: pieces that do not.
 */
export function carriageways(roads: readonly Segment[][]) {
  const near = new Map<number, Segment[]>();
  for (const list of roads) {
    for (const s of list) {
      const reach = s.half + 1;
      const [i0, i1] = [Math.min(s.ax, s.bx) - reach, Math.max(s.ax, s.bx) + reach];
      const [j0, j1] = [Math.min(s.az, s.bz) - reach, Math.max(s.az, s.bz) + reach];
      for (let i = Math.floor(i0 / CELL); i <= Math.floor(i1 / CELL); i++)
        for (let j = Math.floor(j0 / CELL); j <= Math.floor(j1 / CELL); j++) {
          const key = cellOf(i * CELL, j * CELL);
          const cell = near.get(key);
          if (cell) cell.push(s);
          else near.set(key, [s]);
        }
    }
  }
  return (
    x: number,
    z: number,
    road = -1,
    margin = 0.5,
    passes?: (s: Segment) => boolean,
  ): boolean => {
    for (const s of near.get(cellOf(x, z)) ?? []) {
      if (s.road === road || s.ay > 0 || passes?.(s)) continue;
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const t = Math.min(
        1,
        Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)),
      );
      if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < s.half + margin) return true;
    }
    return false;
  };
}

/** `words`: a copy of `city.laid().roads`. `height`: of the ground. */
export function placeLamps(words: Uint32Array, height: (x: number, z: number) => number): Lamp[] {
  const roads = piecesOf(words);
  const onRoad = carriageways(roads);

  const lamps: Lamp[] = [];
  const stood = new Map<number, Lamp[]>();
  const crowded = (x: number, z: number): boolean => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        for (const l of stood.get(cellOf(x + i * CELL, z + j * CELL)) ?? [])
          if (Math.hypot(l.x - x, l.z - z) < CLOSEST) return true;
      }
    return false;
  };

  for (let r = 0; r < roads.length; r++) {
    const at = r * LaidRoad.words;
    const look = words[at + LaidRoad.look]!;
    const kind = STYLE_OF[look & 0xff] ?? 0;
    if (kind < 0) continue;
    const id = words[at + LaidRoad.id]!;
    const bridge = ((look >> 8) & 0xff) === Form.bridge;
    const { apart, both, scale } = LAMP_STYLE[kind]!;
    const out = ROAD_WIDTHS[look & 0xff]! / 2 + (bridge ? RIM : VERGE);
    let from = 0;
    let n = 0;
    for (const s of roads[r]!) {
      const length = Math.hypot(s.bx - s.ax, s.bz - s.az);
      if (length === 0) continue;
      const dx = (s.bx - s.ax) / length;
      const dz = (s.bz - s.az) / length;
      for (; (n + 0.5) * apart < from + length; n++) {
        const t = (n + 0.5) * apart - from;
        for (const side of both ? [1, -1] : [n % 2 === 0 ? 1 : -1]) {
          // To the side `side`: (-dz, dx) is where the paint puts its even pools.
          const [ox, oz] = [-dz * side, dx * side];
          const x = s.ax + dx * t + ox * out;
          const z = s.az + dz * t + oz * out;
          // What passes under a bridge is not in its way.
          if (!bridge && onRoad(x, z, s.road)) continue;
          if (crowded(x, z)) continue;
          const y = bridge ? s.ay + ((s.by - s.ay) * t) / length : Math.max(height(x, z), 0.4);
          const lamp: Lamp = {
            x,
            y,
            z,
            hx: x - ox * HEAD_OUT * scale,
            hy: y + HEAD_HIGH * scale,
            hz: z - oz * HEAD_OUT * scale,
            heading: Math.atan2(-oz, -ox),
            kind,
            turn: hash(id, 1),
            seed: hash(id, n * 2 + (side > 0 ? 3 : 2)),
          };
          lamps.push(lamp);
          const key = cellOf(x, z);
          const cell = stood.get(key);
          if (cell) cell.push(lamp);
          else stood.set(key, [lamp]);
        }
      }
      from += length;
    }
  }
  return lamps;
}

export const srgb = (r: number, g: number, b: number) => (r | (g << 8) | (b << 16)) >>> 0;
export const finish = (rough: number, metal: number, glow: number) =>
  (rough | (metal << 8) | (glow << 16)) >>> 0;

/** Post, arm and head, at scale 1: the foot at the origin, the arm towards +x. */
export function postMesh() {
  const values: number[] = [];
  const words: [number, number][] = [];
  const indices: number[] = [];
  const box = (min: number[], max: number[], colour: number, shine: number) => {
    for (let axis = 0; axis < 3; axis++)
      for (const side of [0, 1]) {
        const u = (axis + 1) % 3;
        const v = (axis + 2) % 3;
        const first = words.length;
        // Counter-clockwise seen from outside.
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]) {
          const p = [0, 0, 0];
          p[axis] = side ? max[axis]! : min[axis]!;
          p[u] = (side ? a : b) ? max[u]! : min[u]!;
          p[v] = (side ? b : a) ? max[v]! : min[v]!;
          const n = [0, 0, 0];
          n[axis] = side ? 1 : -1;
          values.push(...p, ...n, 0, 0);
          words.push([colour, shine]);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
  };
  const iron = srgb(62, 68, 72);
  const paint = finish(140, 120, 0);
  box([-0.11, 0, -0.11], [0.11, 7.9, 0.11], iron, paint);
  box([0.11, 7.78, -0.06], [HEAD_OUT, 7.9, 0.06], iron, paint);
  box([HEAD_OUT - 0.4, 7.72, -0.2], [HEAD_OUT + 0.4, 7.92, 0.2], iron, paint);
  box(
    [HEAD_OUT - 0.32, 7.64, -0.15],
    [HEAD_OUT + 0.32, 7.72, 0.15],
    srgb(255, 214, 150),
    finish(90, 0, 255),
  );
  const vertices = new Float32Array(values);
  const bits = new Uint32Array(vertices.buffer);
  words.forEach((w, i) => bits.set(w, i * 8 + 6));
  return { vertices, indices: new Uint32Array(indices) };
}

/** Two triangles that face the eye: x and y are corners. */
export function glowMesh() {
  const vertices = new Float32Array(32);
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].forEach(([x, y], i) => vertices.set([x!, y!, 0, 0, 0, 1], i * 8));
  new Uint32Array(vertices.buffer).forEach((_, i, all) => {
    if (i % 8 === 6) all[i] = 0xffffff;
  });
  return { vertices, indices: new Uint32Array([0, 1, 2, 0, 2, 3]) };
}
