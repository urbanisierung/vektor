/**
 * What stands where roads meet and along the highways. Pure: the sim's laid roads and nodes in, placed things out.
 * A sign faces +x of its mesh, so its `heading` is towards who reads it.
 */
import { Extra } from "@vektor/newyork";
import { Form, Junction, LaidNode, LaidRoad, ROAD_WIDTHS, RoadKind } from "@vektor/wayleave-wasm";
import { atNodes } from "../city/crossings";
import { carriageways, type Lamp, piecesOf, placeLamps } from "./lamps_place";

/** Of `signMeshes`. */
export const SHAPE = {
  post: 0,
  /** A post with an arm over the lanes: of an avenue, of a boulevard. */
  mast: 1,
  mastWide: 2,
  head: 3,
  walk: 4,
  giveWay: 5,
  stop: 6,
  round: 7,
  priority: 8,
  oneWay: 9,
  crossing: 10,
  chevrons: 11,
  rail: 12,
  marker: 13,
  gantry: 14,
} as const;

export interface Placed {
  shape: number;
  x: number;
  y: number;
  z: number;
  /** Radians from +x towards +z. */
  heading: number;
  /** Of lights: which arms are green together, 0 or 1. */
  group: number;
  /** Of rails: metres up per metre ahead. */
  rise: number;
}

/** How far the second head of a signal hangs from its mast: avenue, boulevard. */
export const REACH = [5, 7] as const;
/** Height of the middle of a head: at the post, under a mast. */
export const HEAD_AT = 3.1;
export const MAST_AT = 5.5;
export const RAIL = 4;
/** Metres behind the kerb of the crossing road; the painted line lies at 4.9, a zebra from 1 to 4. */
const AT_LINE = 4.9;
const AT_TEETH = 5.4;
const AT_ZEBRA = 3.2;
const AT_PRIORITY = 9;
const AT_ONE_WAY = 4.6;
/** Metres from the kerb to a post. */
const VERGE = 0.55;

const GREEN = 15;
const HALF_CYCLE = 18;
/** 0 red, 1 amber, 2 green: of the arms of `group` at `time` seconds. */
export function lightAt(time: number, group: number): number {
  const at = (((time - group * HALF_CYCLE) % 36) + 36) % 36;
  return at < GREEN ? 2 : at < HALF_CYCLE ? 1 : 0;
}

interface Spot {
  x: number;
  y: number;
  z: number;
  /** Along the road's points. */
  tx: number;
  tz: number;
}

const mix = (a: number, b: number, e: number, t: number): number =>
  (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * e;
const isHighway = (s: { kind: number }): boolean => s.kind === RoadKind.highway;

/** A road by the metre along its curve. */
function curveOf(words: Uint32Array, f: Float32Array, at: number) {
  const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
  const h = f.subarray(at + LaidRoad.heightsF, at + LaidRoad.heightsF + 3);
  const bridge = ((words[at + LaidRoad.look]! >> 8) & 0xff) === Form.bridge;
  const parts = Math.max(8, Math.ceil(f[at + LaidRoad.lengthF]! / 2));
  const far = new Float64Array(parts + 1);
  let [px, pz] = [c[0]!, c[1]!];
  for (let i = 1; i <= parts; i++) {
    const t = i / parts;
    const [x, z] = [mix(c[0]!, c[2]!, c[4]!, t), mix(c[1]!, c[3]!, c[5]!, t)];
    far[i] = far[i - 1]! + Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
  }
  const length = far[parts]!;
  return {
    length,
    /** `side` metres to the right of the way along the points. */
    at(d: number, side = 0): Spot {
      let [low, high] = [0, parts];
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (far[mid]! <= d) low = mid;
        else high = mid;
      }
      const t = (low + (d - far[low]!) / (far[high]! - far[low]! || 1)) / parts;
      let dx = (1 - t) * (c[2]! - c[0]!) + t * (c[4]! - c[2]!);
      let dz = (1 - t) * (c[3]! - c[1]!) + t * (c[5]! - c[3]!);
      // A control point on an end leaves no direction there.
      if (Math.hypot(dx, dz) < 1e-6) [dx, dz] = [c[4]! - c[0]!, c[5]! - c[1]!];
      const n = Math.hypot(dx, dz) || 1;
      const [tx, tz] = [dx / n, dz / n];
      return {
        x: mix(c[0]!, c[2]!, c[4]!, t) - tz * side,
        y: bridge ? mix(h[0]!, h[1]!, h[2]!, t) : 0,
        z: mix(c[1]!, c[3]!, c[5]!, t) + tx * side,
        tx,
        tz,
      };
    },
  };
}
type Curve = ReturnType<typeof curveOf>;

/** The middle and radius of the roundabout through each of its nodes. */
function rings(words: Uint32Array, curves: Map<number, Curve>) {
  const up = new Map<number, number>();
  const find = (n: number): number => {
    const p = up.get(n);
    if (p === undefined || p === n) return n;
    const root = find(p);
    up.set(n, root);
    return root;
  };
  const pieces: number[] = [];
  for (let at = 0; at < words.length; at += LaidRoad.words) {
    if (words[at + LaidRoad.look]! >>> 24 === 0) continue;
    pieces.push(at);
    const [a, b] = [find(words[at + LaidRoad.from]!), find(words[at + LaidRoad.to]!)];
    up.set(a, b);
  }
  const sums = new Map<number, { x: number; z: number; n: number; spots: Spot[] }>();
  for (const at of pieces) {
    const root = find(words[at + LaidRoad.from]!);
    let sum = sums.get(root);
    if (!sum) sums.set(root, (sum = { x: 0, z: 0, n: 0, spots: [] }));
    const curve = curves.get(at)!;
    for (let d = 1; d < curve.length; d += 2) {
      const p = curve.at(d);
      sum.x += p.x;
      sum.z += p.z;
      sum.n++;
      sum.spots.push(p);
    }
  }
  return (node: number): { x: number; z: number; radius: number } | null => {
    const sum = sums.get(find(node));
    if (!sum || !sum.n) return null;
    const [x, z] = [sum.x / sum.n, sum.z / sum.n];
    let radius = 0;
    for (const p of sum.spots) radius += Math.hypot(p.x - x, p.z - z);
    return { x, z, radius: radius / sum.n };
  };
}

/**
 * `words`, `nodes`: copies of `city.laid()`. `height`: of the ground. `lamps`: where lamps stand already, so that
 * no post stands in one.
 */
export function placeSigns(
  words: Uint32Array,
  nodes: Uint32Array,
  height: (x: number, z: number) => number,
  lamps: readonly Lamp[] = placeLamps(words, height),
): Placed[] {
  const f = new Float32Array(words.buffer, words.byteOffset, words.length);
  const onRoad = carriageways(piecesOf(words));
  const waits = atNodes(words, nodes);
  const spots = new Map<number, number>();
  for (let at = 0; at < nodes.length; at += LaidNode.words) spots.set(nodes[at + LaidNode.id]!, at);
  const curves = new Map<number, Curve>();
  const arms = new Map<number, number>();
  for (let at = 0; at < words.length; at += LaidRoad.words) {
    if (((words[at + LaidRoad.look]! >> 8) & 0xff) === Form.tunnel) continue;
    curves.set(at, curveOf(words, f, at));
    for (const end of [LaidRoad.from, LaidRoad.to]) {
      const node = words[at + end]!;
      arms.set(node, (arms.get(node) ?? 0) + 1);
    }
  }
  const ringAt = rings(words, curves);
  const posts = new Map<number, Lamp[]>();
  for (const l of lamps) {
    const key = Math.floor(l.x / 8) * 8192 + Math.floor(l.z / 8);
    const cell = posts.get(key);
    if (cell) cell.push(l);
    else posts.set(key, [l]);
  }
  const atLamp = (x: number, z: number): boolean => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const l of posts.get((Math.floor(x / 8) + i) * 8192 + Math.floor(z / 8) + j) ?? [])
          if (Math.hypot(l.x - x, l.z - z) < 2) return true;
    return false;
  };
  /** The first signalled arm of each node: the others are with it or across. */
  const axes = new Map<number, [number, number]>();

  const out: Placed[] = [];
  const put = (shape: number, p: Spot, y: number, fx: number, fz: number, group = 0): void => {
    out.push({ shape, x: p.x, y, z: p.z, heading: Math.atan2(fz, fx), group, rise: 0 });
  };
  const ground = (p: Spot, bridge: boolean): number =>
    bridge ? p.y : Math.max(height(p.x, p.z), 0.4);

  for (const [at, curve] of curves) {
    const id = words[at + LaidRoad.id]!;
    const look = words[at + LaidRoad.look]!;
    const kind = look & 0xff;
    const bridge = ((look >> 8) & 0xff) === Form.bridge;
    const half = ROAD_WIDTHS[kind]! / 2;
    if (kind === RoadKind.highway || kind === RoadKind.ramp) {
      highway(at, curve, kind, bridge, half);
      continue;
    }
    if (kind === RoadKind.path || kind === RoadKind.railway || look >>> 24) continue;
    const bits = waits.get(id);
    for (const end of [0, 1]) {
      const node = words[at + (end ? LaidRoad.to : LaidRoad.from)]!;
      const spot = spots.get(node);
      if (spot === undefined) continue;
      const junction = nodes[spot + LaidNode.look]! & 0xff;
      const word = bits?.[end] ?? 0;
      const code = (word >>> (end ? Extra.end : Extra.start)) & 3;
      const back = ((word >>> (end ? Extra.endBack : Extra.startBack)) & 127) / 2;
      /**
       * A place beside the road, `from` metres behind the crossing road's kerb, on the right of who comes; moved
       * away from the junction where something is. `facing`: out of the node.
       */
      const beside = (from: number, left = false) => {
        for (let more = 0; more <= 6; more += 2) {
          const d = back + from + more;
          if (d > curve.length - 1) break;
          const p = curve.at(end ? curve.length - d : d, (end !== +left ? 1 : -1) * (half + VERGE));
          if (!bridge && onRoad(p.x, p.z, at, 0.4)) continue;
          if (more < 4 && atLamp(p.x, p.z)) continue;
          const sign = end ? -1 : 1;
          return { p, y: ground(p, bridge), fx: p.tx * sign, fz: p.tz * sign };
        }
        return null;
      };
      const sign = (shape: number, from: number, left = false) => {
        const s = beside(from, left);
        if (s) put(shape, s.p, s.y, s.fx, s.fz);
      };

      if (end === 0 && kind === RoadKind.oneWay) {
        // Where one turns into it; not where it only goes on.
        if ((arms.get(node) ?? 0) > 2) {
          const d = back + AT_ONE_WAY;
          const p = curve.at(Math.min(d, curve.length - 1), half + VERGE);
          // It hangs along the road and is read from it.
          if (d < curve.length - 1 && (bridge || !onRoad(p.x, p.z, at, 0.4)))
            put(SHAPE.oneWay, p, ground(p, bridge), p.tz, -p.tx);
        }
        continue;
      }
      if (code === 2 && junction === Junction.lights) {
        const s = beside(AT_LINE);
        if (!s) continue;
        const { p, y, fx, fz } = s;
        let axis = axes.get(node);
        if (!axis) axes.set(node, (axis = [fx, fz]));
        const group = Math.abs(fx * axis[0] + fz * axis[1]) > 0.7 ? 0 : 1;
        const wide = kind === RoadKind.boulevard;
        const mast = wide || kind === RoadKind.avenue;
        put(mast ? (wide ? SHAPE.mastWide : SHAPE.mast) : SHAPE.post, p, y, fx, fz);
        put(SHAPE.head, p, y + HEAD_AT, fx, fz, group);
        // Towards who waits on the other side of the zebra.
        put(SHAPE.walk, p, y, -fz, fx, group);
        if (mast) {
          // To the left of who comes.
          const reach = REACH[wide ? 1 : 0];
          const over = { ...p, x: p.x - fz * reach, z: p.z + fx * reach };
          put(SHAPE.head, over, y + MAST_AT, fx, fz, group);
        }
        continue;
      }
      if (code === 2) sign(SHAPE.stop, AT_LINE);
      else if (code === 1) sign(SHAPE.giveWay, AT_TEETH);
      else if (code === 3) {
        sign(SHAPE.round, AT_TEETH);
        const ring = ringAt(node);
        if (ring) {
          const p = curve.at(end ? curve.length : 0);
          const [dx, dz] = [p.x - ring.x, p.z - ring.z];
          const n = Math.hypot(dx, dz) || 1;
          const r = ring.radius - ROAD_WIDTHS[RoadKind.oneWay] / 2 - 2.4;
          const board = { ...p, x: ring.x + (dx / n) * r, z: ring.z + (dz / n) * r };
          if (r > 2 && !onRoad(board.x, board.z))
            put(SHAPE.chevrons, board, ground(board, false), dx / n, dz / n);
        }
      }
      // On the other kerb: behind the sign at the line it would not be seen.
      if (code !== 0) sign(SHAPE.crossing, AT_ZEBRA, true);
      const first = nodes.subarray(spot + LaidNode.first, spot + LaidNode.first + 2);
      if (junction === Junction.major && word && first.includes(id))
        sign(SHAPE.priority, AT_PRIORITY);
    }
  }

  function highway(at: number, curve: Curve, kind: number, bridge: boolean, half: number): void {
    const main = kind === RoadKind.highway;
    const sides = [...(bridge ? [] : [half + 0.5, -half - 0.5]), ...(main ? [0] : [])];
    const count = Math.floor(curve.length / RAIL);
    for (const side of sides)
      for (let i = 0; i < count; i++) {
        const p = curve.at((i + 0.5) * RAIL, side);
        // The median runs on from one piece into the next.
        const free = (d: number) => {
          const q = curve.at(d, side);
          return !onRoad(q.x, q.z, at, 0.3, side === 0 ? isHighway : undefined);
        };
        if (!bridge && !(free(i * RAIL) && free((i + 1) * RAIL))) continue;
        const [low, high] = [i * RAIL, (i + 1) * RAIL].map((d) =>
          ground(curve.at(d, side), bridge),
        );
        put(SHAPE.rail, p, (low! + high!) / 2, p.tx, p.tz);
        out.at(-1)!.rise = (high! - low!) / RAIL;
      }
    if (bridge) return;
    for (let d = 25; d < curve.length; d += 50)
      for (const side of [1, -1]) {
        const p = curve.at(d, side * (half + 1.1));
        if (!onRoad(p.x, p.z, at, 0.3))
          put(SHAPE.marker, p, ground(p, false), -side * p.tx, -side * p.tz);
      }
    const c = f.subarray(at + LaidRoad.curveF, at + LaidRoad.curveF + 6);
    const bent = Math.hypot(c[2]! - (c[0]! + c[4]!) / 2, c[3]! - (c[1]! + c[5]!) / 2);
    if (!main || curve.length < 250 || bent > curve.length * 0.02) return;
    const gantries = Math.max(1, Math.round(curve.length / 600));
    for (let i = 0; i < gantries; i++) {
      const d = ((i + 0.5) / gantries) * curve.length;
      const p = curve.at(d);
      const feet = [1, -1].map((side) => curve.at(d, side * (half + 1.4)));
      if (feet.every((q) => !onRoad(q.x, q.z, at, 0.3)))
        put(SHAPE.gantry, p, ground(p, false), p.tx, p.tz);
    }
  }
  return out;
}
