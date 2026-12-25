/**
 * What carries the bridges and frames the tunnels: matrices for a few unit shapes (`shapes.ts`). Pure: the sim's laid roads in,
 * matrices out. The engine draws the deck itself (decks.wgsl); `deckHalf` and `UNDER` here are its numbers.
 */
import { Form, LaidNode, LaidRoad, ROAD_WIDTHS, RoadKind, Span } from "@vektor/wayleave-wasm";
import { carriageways, piecesOf } from "../../life/lamps_place";
import { landings } from "../streets";

export type V3 = readonly [x: number, y: number, z: number];

/** Every shape in every stuff it comes in. Sixteen numbers an instance, as `Transforms.write` wants them. */
export const PARTS = [
  "concrete",
  "column",
  "stone",
  "white",
  "green",
  "red",
  "cable",
  "rail",
  "farRail",
  "beacon",
  "mouth",
  "bank",
] as const;
export type PartName = (typeof PARTS)[number];
export type Placed = Record<PartName, number[]>;

/** Metres from the middle of a deck to its edge: kerb, pavement; without one a low kerb. */
export const deckHalf = (kind: number): number =>
  ROAD_WIDTHS[kind]! / 2 + (paved(kind) ? 2.4 : 0.6);
const paved = (kind: number): boolean =>
  kind !== RoadKind.highway &&
  kind !== RoadKind.ramp &&
  kind !== RoadKind.path &&
  kind !== RoadKind.railway;
/** The deck lies this much over the sim's height, is so thick, and its pavements are so high. */
const LIFT = 0.1;
const THICK = 0.5;
const KERB = 0.16;
/** Up to this height a road stands on walls, not on piers: nothing passes under it. */
const WALLED = 4.2;
const SPACING = 34;
/** Metres between the panels of a railing. */
export const PANEL = 2;

interface Corner {
  x: number;
  /** Of the road. */
  y: number;
  z: number;
  /** To the right, long enough for the mitre. */
  rx: number;
  rz: number;
  ground: number;
  /** Metres along the bridge. */
  s: number;
}
interface Chain {
  corners: Corner[];
  half: number;
  kind: number;
  style: number;
  id: number;
}

/** A box, or whatever else reaches from -0.5 to 0.5: from a to b, `wide` to the side, `high` upwards. */
function beam(out: number[], a: V3, b: V3, wide: number, high: number, square = false): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const flat = Math.hypot(dx, dz);
  // Upright ones: any side will do.
  const [sx, sz] = flat > 1e-6 ? [-dz / flat, dx / flat] : [0, 1];
  let up: V3 = [0, 1, 0];
  if (square) {
    const n = Math.hypot(flat, dy) || 1;
    up = [sz * -dy, dx * sz - dz * sx, sx * dy].map((v) => v / n) as unknown as V3;
  }
  // Right-handed: x along, y up, z = x cross y.
  out.push(dx, dy, dz, 0);
  out.push(up[0] * high, up[1] * high, up[2] * high, 0);
  out.push(sx * wide, 0, sz * wide, 0);
  out.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1);
}
/** Upright, from `low` to `high`; `wide` along (ux, uz) and `deep` across it. */
function post(
  out: number[],
  x: number,
  z: number,
  low: number,
  high: number,
  [ux, uz]: readonly [number, number],
  wide: number,
  deep = wide,
): void {
  out.push(ux * wide, 0, uz * wide, 0, 0, high - low, 0, 0, -uz * deep, 0, ux * deep, 0);
  out.push(x, (low + high) / 2, z, 1);
}

/** Bridges, each from end to end or to where roads meet on it. */
function chainsOf(roads: Uint32Array, height: (x: number, z: number) => number): Chain[] {
  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  /** By node: the roads that end there. */
  const arms = new Map<number, number[]>();
  const spans: number[] = [];
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    for (const end of [LaidRoad.from, LaidRoad.to]) {
      const node = roads[at + end]!;
      const list = arms.get(node);
      if (list) list.push(at);
      else arms.set(node, [at]);
    }
    if (((roads[at + LaidRoad.look]! >> 8) & 0xff) === Form.bridge) spans.push(at);
  }
  const isSpan = new Set(spans);
  const landed = landings(roads);
  const kindOf = (at: number) => roads[at + LaidRoad.look]! & 0xff;
  /** The road after `at` beyond `node`, or -1. */
  const next = (at: number, node: number): number => {
    const list = arms.get(node)!;
    if (list.length !== 2) return -1;
    const other = list[0] === at ? list[1]! : list[0]!;
    return other !== at && isSpan.has(other) && kindOf(other) === kindOf(at) ? other : -1;
  };
  const other = (at: number, node: number): number =>
    roads[at + LaidRoad.from] === node ? roads[at + LaidRoad.to]! : roads[at + LaidRoad.from]!;

  const seen = new Set<number>();
  const chains: Chain[] = [];
  for (const first of spans) {
    if (seen.has(first)) continue;
    // Back to where it begins.
    let at = first;
    let node = roads[first + LaidRoad.from]!;
    for (let n = next(at, node); n >= 0 && n !== first; n = next(at, node)) {
      node = other(n, node);
      at = n;
    }
    const corners: Corner[] = [];
    const lands = [landed.has(node), false];
    let style = 0;
    let id = Infinity;
    const kind = kindOf(at);
    for (let n = at; n >= 0 && !seen.has(n);) {
      seen.add(n);
      style = Math.max(style, (roads[n + LaidRoad.look]! >> 16) & 0xff);
      id = Math.min(id, roads[n + LaidRoad.id]!);
      const c = f.subarray(n + LaidRoad.curveF, n + LaidRoad.curveF + 6);
      const h = f.subarray(n + LaidRoad.heightsF, n + LaidRoad.heightsF + 3);
      // As `streetsOf` cuts them: the deck is straight between these.
      const parts = Math.max(1, Math.ceil(f[n + LaidRoad.lengthF]! / 12));
      const turned = roads[n + LaidRoad.from] !== node;
      for (let i = corners.length ? 1 : 0; i <= parts; i++) {
        const t = turned ? 1 - i / parts : i / parts;
        const u = 1 - t;
        const mix = (a: number, b: number, e: number) => u * u * a + 2 * u * t * b + t * t * e;
        const [x, z] = [mix(c[0]!, c[2]!, c[4]!), mix(c[1]!, c[3]!, c[5]!)];
        const y = mix(h[0]!, h[1]!, h[2]!);
        corners.push({ x, y, z, rx: 0, rz: 0, ground: 0, s: 0 });
      }
      node = other(n, node);
      n = next(n, node);
    }
    lands[1] = landed.has(node);
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i]!;
      const [a, b] = [corners[Math.max(i - 1, 0)]!, corners[Math.min(i + 1, corners.length - 1)]!];
      const [inX, inZ] = unit(p.x - a.x, p.z - a.z);
      const [outX, outZ] = unit(b.x - p.x, b.z - p.z);
      const [ax, az] = inX || inZ ? [inX, inZ] : [outX, outZ];
      const [bx, bz] = outX || outZ ? [outX, outZ] : [inX, inZ];
      const m = Math.max(1 + ax * bx + az * bz, 0.5);
      p.rx = -(az + bz) / m;
      p.rz = (ax + bx) / m;
      p.s = i ? a.s + Math.hypot(p.x - a.x, p.z - a.z) : 0;
      p.ground = height(p.x, p.z);
      const down = (i === 0 && lands[0]) || (i === corners.length - 1 && lands[1]);
      p.y = (down ? p.ground : Math.max(p.y, p.ground)) + LIFT;
    }
    chains.push({ corners, half: deckHalf(kind), kind, style, id });
  }
  return chains;
}
const unit = (x: number, z: number): [number, number] => {
  const n = Math.hypot(x, z);
  return n > 1e-6 ? [x / n, z / n] : [0, 0];
};

/** Words of `city.laid()`: copies. `height`: of the ground, below 0 the bed of the water. */
export function placeBridges(
  roads: Uint32Array,
  nodes: Uint32Array,
  height: (x: number, z: number) => number,
): Placed {
  const out = Object.fromEntries(PARTS.map((p) => [p, [] as number[]])) as Placed;
  const onRoad = carriageways(piecesOf(roads));
  for (const chain of chainsOf(roads, height)) bridge(out, chain, onRoad, height);
  tunnels(out, roads, nodes, height);
  return out;
}

function bridge(
  out: Placed,
  { corners, half, kind, style, id }: Chain,
  onRoad: ReturnType<typeof carriageways>,
  height: (x: number, z: number) => number,
): void {
  const long = corners.at(-1)!.s;
  if (long < 1) return;
  /** `s` along, `v` to the right, `up` over the road. */
  const spot = (s: number, v: number, up: number) => {
    let i = 1;
    while (i < corners.length - 1 && corners[i]!.s < s) i++;
    const [a, b] = [corners[i - 1]!, corners[i]!];
    const t = (s - a.s) / (b.s - a.s || 1);
    const m = (p: number, q: number) => p + (q - p) * t;
    return {
      at: [
        m(a.x, b.x) + m(a.rx, b.rx) * v,
        m(a.y, b.y) + up,
        m(a.z, b.z) + m(a.rz, b.rz) * v,
      ] as V3,
      ground: m(a.ground, b.ground),
      way: unit(b.x - a.x, b.z - a.z),
    };
  };
  const at = (s: number, v: number, up: number): V3 => spot(s, v, up).at;
  const clear = (s: number): number => {
    const p = spot(s, 0, 0);
    return p.at[1] - height(p.at[0], p.at[2]);
  };
  const fast = kind === RoadKind.highway || kind === RoadKind.ramp;
  // The engine draws a railway's bridge whole, on steel posts.
  const rail = kind === RoadKind.railway;

  // --- what one leans on ---
  if (!rail)
    for (let i = 1; i < corners.length; i++) {
      const [a, b] = [corners[i - 1]!, corners[i]!];
      if (Math.max(a.y - a.ground, b.y - b.ground) < 0.7) continue;
      for (const side of [-1, 1]) {
        const v = side * (half - (fast ? 0.2 : 0.1));
        const point = (p: Corner, up: number): V3 => [p.x + p.rx * v, p.y + up, p.z + p.rz * v];
        if (fast) beam(out.concrete, point(a, 0.5), point(b, 0.5), 0.3, 0.75);
        const base = fast ? 0.42 : KERB;
        const [from, to] = [point(a, base), point(b, base)];
        const n = Math.max(1, Math.round((b.s - a.s) / PANEL));
        const lerp = (t: number): V3 => [
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
          from[2] + (to[2] - from[2]) * t,
        ];
        if (!fast) for (let k = 0; k < n; k++) beam(out.rail, lerp(k / n), lerp((k + 1) / n), 1, 1);
        beam(out.farRail, from, to, 1, 1);
      }
    }

  // --- walls up to where piers begin ---
  const cells = Math.max(1, Math.round(long / 4));
  const step = long / cells;
  const walled = (k: number): boolean =>
    k >= 0 && k < cells && Math.max(clear(k * step), clear((k + 1) * step)) < WALLED;
  // Only from the ends inwards: a hill under the middle of a bridge is a hill.
  let head = 0;
  while (head < cells && walled(head)) head++;
  let tail = cells;
  while (tail > head && walled(tail - 1)) tail--;
  const inset = rail ? 2.4 : half - 0.25;
  for (let k = 0; k < cells; k++) {
    if (k >= head && k < tail) continue;
    const [s0, s1] = [k * step, (k + 1) * step];
    for (const side of [-1, 1]) {
      const [a, b] = [at(s0, side * inset, -THICK / 2), at(s1, side * inset, -THICK / 2)];
      const deep = Math.max(a[1] - height(a[0], a[2]), b[1] - height(b[0], b[2]));
      if (deep < 0.15) continue;
      const down = (deep + 0.5) / 2;
      beam(out.stone, [a[0], a[1] - down, a[2]], [b[0], b[1] - down, b[2]], 0.45, deep + 0.5);
    }
  }
  /** Across the whole width, where the walls end. */
  const abutment = (s: number): void => {
    const { at: p, way } = spot(s, 0, 0);
    const low = Math.min(
      ...[-1, 0, 1].map((k) => {
        const q = at(s, k * inset, 0);
        return height(q[0], q[2]);
      }),
    );
    if (p[1] - low > 0.8)
      post(out.stone, p[0], p[2], low - 0.6, p[1] - THICK / 2, way, 1.1, 2 * inset + 0.4);
  };
  if (head > 0 && head < cells) abutment(head * step);
  if (tail < cells && tail > head) abutment(tail * step);
  if (rail || head >= tail) return;

  // --- the open part ---
  const [open, shut] = [head * step, tail * step];
  let main: [number, number] | null = null;
  if (style !== Span.beam && shut - open > 50) main = mainSpan(open, shut);
  function mainSpan(from: number, to: number): [number, number] | null {
    // Over the widest water, else over the middle.
    let [wetFrom, wetTo] = [0, 0];
    let start = -1;
    for (let s = from; s <= to + 2; s += 2) {
      const wet = s <= to && spot(s, 0, 0).ground < -0.1;
      if (wet && start < 0) start = s;
      if (!wet && start >= 0) {
        if (s - start > wetTo - wetFrom) [wetFrom, wetTo] = [start, s];
        start = -1;
      }
    }
    const room = to - from;
    const middle = wetTo > wetFrom ? (wetFrom + wetTo) / 2 : (from + to) / 2;
    const share = style === Span.cable ? [0.42, 0.58] : [0.4, 0.8];
    const wide = Math.min(Math.max(wetTo - wetFrom + 10, room * share[0]!), room * share[1]!);
    const m = Math.min(Math.max(middle, from + wide / 2 + 4), to - wide / 2 - 4);
    const [a, b] = [spot(m - wide / 2, 0, 0).at, spot(m + wide / 2, 0, 0).at];
    // Only where the way is nearly straight.
    const n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    for (let s = m - wide / 2; s < m + wide / 2; s += 8) {
      const p = spot(s, 0, 0).at;
      const off = ((p[0] - a[0]) * (b[2] - a[2]) - (p[2] - a[2]) * (b[0] - a[0])) / n;
      if (Math.abs(off) > 3) return null;
    }
    return [m - wide / 2, m + wide / 2];
  }

  /** The deck rests on this. */
  const girder = 1.05;
  for (let i = 1; i < corners.length; i++) {
    const [s0, s1] = [Math.max(corners[i - 1]!.s, open), Math.min(corners[i]!.s, shut)];
    if (s1 - s0 < 0.1) continue;
    const up = -THICK - girder / 2 + 0.05;
    for (const v of half > 7 ? [-half * 0.5, half * 0.5] : [0])
      beam(out.concrete, at(s0, v, up), at(s1, v, up), half > 7 ? half * 0.55 : half * 1.1, girder);
  }

  const pier = (s: number, strong = false): void => {
    const { at: p, way } = spot(s, 0, 0);
    const top = p[1] - THICK - girder + 0.02;
    const bed = height(p[0], p[2]);
    const right: [number, number] = [-way[1], way[0]];
    const wet = bed < 0;
    if (wet) {
      // A wall with round ends, on a footing at the waterline.
      const wide = half * 1.15;
      const thick = strong ? 2.4 : 1.5;
      const low = bed - 1.5;
      post(out.concrete, p[0], p[2], low, top, right, wide, thick);
      for (const side of [-0.5, 0.5]) {
        const [x, z] = [p[0] + right[0] * side * wide, p[2] + right[1] * side * wide];
        post(out.column, x, z, low, top, right, thick);
        post(out.column, x, z, low, 0.7, right, thick + 1.6);
      }
      post(out.concrete, p[0], p[2], low, 0.7, right, wide, thick + 1.6);
    } else {
      post(out.concrete, p[0], p[2], top - 0.95, top, right, half * 1.5, strong ? 2.2 : 1.5);
      const n = half > 12 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const v = half * 0.55 * ((2 * k) / (n - 1) - 1);
        const [x, z] = [p[0] + right[0] * v, p[2] + right[1] * v];
        const foot = height(x, z);
        if (top - 0.9 > foot)
          post(out.column, x, z, foot - 1, top - 0.9, right, strong ? 1.8 : 1.2);
      }
    }
  };
  /** Nobody drives into it. */
  const free = (s: number): boolean =>
    [-0.55, 0, 0.55].every((v) => {
      const p = at(s, v * half, 0);
      return !onRoad(p[0], p[2], -1, 1.4);
    });
  const between = (from: number, to: number): void => {
    const n = Math.round((to - from) / SPACING);
    const gap = (to - from) / Math.max(n, 1);
    for (let k = 1; k < n; k++)
      for (let j = 0; j < 10; j++) {
        const s = from + gap * k + (j & 1 ? 1 : -1) * Math.ceil(j / 2) * 1.8;
        if (!free(s)) continue;
        pier(s);
        break;
      }
  };
  if (!main) {
    between(open, shut);
    return;
  }
  const [from, to] = main;
  between(open, from);
  between(to, shut);
  const wide = to - from;
  const steel = out[(["white", "green", "red", "white"] as const)[id % 4]!];

  if (style === Span.arch) {
    pier(from, true);
    pier(to, true);
    const rise = Math.max(7, wide * 0.17);
    const n = Math.max(12, 2 * Math.round(wide / 11));
    const high = (t: number) => 4 * rise * t * (1 - t);
    const edge = half + 0.55;
    for (const side of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        const [t0, t1] = [k / n, (k + 1) / n];
        const [a, b] = [
          at(from + wide * t0, side * edge, high(t0) - 0.4),
          at(from + wide * t1, side * edge, high(t1) - 0.4),
        ];
        beam(steel, longer(a, b, 0.12), longer(b, a, 0.12), 0.75, 1.15, true);
        // The tie along the deck.
        beam(
          steel,
          at(from + wide * t0, side * edge, -0.35),
          at(from + wide * t1, side * edge, -0.35),
          0.6,
          1.1,
        );
        if (k > 0) {
          const foot = at(from + wide * t0, side * edge, 0);
          if (high(t0) > 1.5) beam(out.cable, foot, [a[0], a[1] - 0.4, a[2]], 1, 1, true);
        }
      }
    }
    // Struts between the two, where lorries fit under them.
    for (let k = 1; k < n; k++) {
      if (high(k / n) < 6.2) continue;
      const s = from + (wide * k) / n;
      const up = high(k / n) - 0.4;
      beam(steel, at(s, -edge, up), at(s, edge, up), 0.45, 0.55);
      if (k + 1 < n && high((k + 1) / n) >= 6.2) {
        const [s1, up1] = [from + (wide * (k + 1)) / n, high((k + 1) / n) - 0.4];
        beam(steel, at(s, -edge, up), at(s1, edge, up1), 0.25, 0.3);
        beam(steel, at(s, edge, up), at(s1, -edge, up1), 0.25, 0.3);
      }
    }
    return;
  }

  // --- cables ---
  const tall = Math.max(16, wide * 0.24);
  const edge = half + 0.35;
  for (const [s, inward] of [
    [from, 1],
    [to, -1],
  ] as const) {
    const { at: p, way } = spot(s, 0, 0);
    const right: [number, number] = [-way[1], way[0]];
    const leg = edge + 1.1;
    const lean = Math.max(1.4, half * 0.3);
    for (const side of [-1, 1]) {
      const v = side * leg;
      const [x, z] = [p[0] + right[0] * v, p[2] + right[1] * v];
      const bed = height(x, z);
      post(out.concrete, x, z, bed - 1.5, p[1] + 0.4, right, 1.9, 2.6);
      if (bed < 0) post(out.column, x, z, bed - 1.5, 0.8, right, 5.2);
      const foot: V3 = [x, p[1] + 0.3, z];
      const head2: V3 = [p[0] + right[0] * side * lean, p[1] + tall, p[2] + right[1] * side * lean];
      beam(out.concrete, foot, head2, 2.3, 1.6, true);
      post(out.concrete, head2[0], head2[2], head2[1] - 0.6, head2[1] + 3, right, 1.5, 2.3);
      post(out.beacon, head2[0], head2[2], head2[1] + 3, head2[1] + 3.35, right, 0.35);
      // Fans: to the middle, and back over the side span.
      const reach = [wide / 2 - 3, inward > 0 ? s - open - 2 : shut - s - 2];
      for (const [k, far] of reach.entries()) {
        const n = Math.min(14, Math.floor((Math.min(far, wide / 2) - 6) / 8));
        for (let c = 0; c < n; c++) {
          const share = (c + 1) / n;
          const along = s + (k ? -inward : inward) * (6 + (Math.min(far, wide / 2) - 6) * share);
          const down = (1 - share) * tall * 0.42;
          const u = down / tall;
          const top: V3 = [
            head2[0] + (foot[0] - head2[0]) * u,
            head2[1] - down,
            head2[2] + (foot[2] - head2[2]) * u,
          ];
          beam(out.cable, at(along, side * edge, 0.1), top, 1, 1, true);
        }
      }
    }
    const across = (up: number, v: number, high: number) =>
      beam(
        out.concrete,
        [p[0] - right[0] * v, p[1] + up, p[2] - right[1] * v],
        [p[0] + right[0] * v, p[1] + up, p[2] + right[1] * v],
        2.2,
        high,
      );
    across(-THICK - girder - 0.7, leg, 1.5);
    across(tall * 0.62, leg + (lean - leg) * 0.62, 1.2);
    across(tall, lean, 1.4);
  }
  // Steel along the edges, where the cables hold on.
  for (let s = from - wide / 2; s < to + wide / 2; s += 8) {
    const [a, b] = [Math.max(s, open), Math.min(s + 8, shut)];
    if (b - a < 0.5) continue;
    for (const side of [-1, 1])
      beam(steel, at(a, side * edge, -0.4), at(b, side * edge, -0.4), 0.5, 1);
  }
}
/** `a` moved away from `b`. */
const longer = (a: V3, b: V3, by: number): V3 => {
  const n = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1;
  return [
    a[0] + ((a[0] - b[0]) / n) * by,
    a[1] + ((a[1] - b[1]) / n) * by,
    a[2] + ((a[2] - b[2]) / n) * by,
  ];
};

/** A frame of stone around a dark mouth, earth behind it. */
function tunnels(
  out: Placed,
  roads: Uint32Array,
  nodes: Uint32Array,
  height: (x: number, z: number) => number,
): void {
  const f = new Float32Array(roads.buffer, roads.byteOffset, roads.length);
  const formOf = (at: number) => (roads[at + LaidRoad.look]! >> 8) & 0xff;
  const above = new Set<number>();
  for (let at = 0; at < roads.length; at += LaidRoad.words)
    if (formOf(at) !== Form.tunnel) {
      above.add(roads[at + LaidRoad.from]!);
      above.add(roads[at + LaidRoad.to]!);
    }
  const known = new Set<number>();
  for (let at = 0; at < nodes.length; at += LaidNode.words) known.add(nodes[at + LaidNode.id]!);
  for (let at = 0; at < roads.length; at += LaidRoad.words) {
    if (formOf(at) !== Form.tunnel) continue;
    const c = at + LaidRoad.curveF;
    for (const [end, p] of [
      [LaidRoad.from, 0],
      [LaidRoad.to, 4],
    ] as const) {
      const node = roads[at + end]!;
      if (!above.has(node) || !known.has(node)) continue;
      const [x, z] = [f[c + p]!, f[c + p + 1]!];
      const way = unit(f[c + 2]! - x, f[c + 3]! - z);
      const right: [number, number] = [-way[1], way[0]];
      const half = deckHalf(roads[at + LaidRoad.look]! & 0xff) + 0.3;
      const y = height(x, z);
      const put = (
        list: number[],
        u: number,
        v: number,
        low: number,
        high: number,
        w: number,
        d: number,
      ) =>
        post(
          list,
          x + way[0] * u + right[0] * v,
          z + way[1] * u + right[1] * v,
          y + low,
          y + high,
          way,
          d,
          w,
        );
      for (const side of [-1, 1]) {
        put(out.stone, 0.4, side * (half + 0.8), -1, 7, 1.6, 1.4);
        // Wings that hold the bank back.
        put(out.stone, 0.9, side * (half + 3.4), -1, 4.6, 3.8, 0.7);
      }
      put(out.stone, 0.4, 0, 5, 6.6, 2 * half + 0.2, 1.1);
      put(out.concrete, 0.3, 0, 6.6, 6.9, 2 * half + 3.4, 1.7);
      put(out.mouth, 0.85, 0, -0.5, 5.2, 2 * half, 0.2);
      // The road above comes soon after.
      const deep = Math.min(26, Math.max(4, f[at + LaidRoad.lengthF]! / 2 - 13));
      put(out.bank, 1 + deep / 2, 0, -0.5, 6.2, 2 * half + 9, deep);
    }
  }
}
