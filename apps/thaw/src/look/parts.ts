/** What halls are furnished with. Every piece goes into a model at a place; x to the right, z towards the camera. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Chance } from "../core/chance";
import type { Model } from "./kit";
import { lathe, lift, type P2, ribbon, TAU } from "./shapes";
import type { Stuff } from "./stuff";

const { sin, cos, PI, max, min, sqrt } = Math;
/** Height of a pointed arch over its spring, at `t` -1..1 across; `h` at the top. */
export const pointed = (t: number, h: number): number => {
  const a = min(1, Math.abs(t));
  return h * (sqrt(max(0, 4 - (1 + a) ** 2)) / sqrt(3));
};
const round = (t: number, h: number): number => h * sqrt(max(0, 1 - t * t));

export interface Bay {
  x: number;
  y: number;
  w: number;
  /** To the spring of the arch, and of the arch itself. */
  h: number;
  top: number;
  round?: boolean;
}
/** A wall from x0 to x1 with openings, its front at `z`, `thick` deep. */
export function wall(
  m: Model,
  mat: MaterialId,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  thick: number,
  bays: readonly Bay[],
): void {
  // prettier-ignore
  const f = m.flat(mat);
  const slab = (a: number, b: number, c: number, d: number): void => {
    if (b - a > 0.001 && d - c > 0.001) f.box([(a + b) / 2, (c + d) / 2, z - thick / 2], [(b - a) / 2, (d - c) / 2, thick / 2]); // prettier-ignore
  };
  let x = x0;
  for (const b of bays) {
    const [l, r] = [b.x - b.w / 2, b.x + b.w / 2];
    slab(x, l, y0, y1);
    slab(l, r, y0, b.y);
    // What is over the arch, in strips.
    const n = 12;
    const up = b.y + b.h;
    const at = (i: number): number => up + (b.round ? round : pointed)((i / n) * 2 - 1, b.top);
    const front: V3[][] = [[], []];
    const under: V3[][] = [[], []];
    for (let i = 0; i <= n; i++) {
      const px = l + ((r - l) * i) / n;
      front[0]!.push([px, at(i), z]);
      front[1]!.push([px, y1, z]);
      under[0]!.push([px, at(i), z - thick]);
      under[1]!.push([px, at(i), z]);
    }
    f.grid(front);
    f.grid(under);
    x = r;
  }
  slab(x, x1, y0, y1);
}
/** Frame, bars and panes of an opening. `pane` null leaves it empty. */
export function tracery(
  m: Model,
  frame: MaterialId,
  pane: MaterialId | null,
  b: Bay,
  z: number,
  bars = 2,
  thick = 0.09,
): void {
  // prettier-ignore
  const up = b.y + b.h;
  const high = (t: number): number => up + (b.round ? round : pointed)(t, b.top);
  const r = m.round(frame);
  const edge: V3[] = [[b.x - b.w / 2, b.y, z]];
  for (let i = 0; i <= 14; i++)
    edge.push([b.x + (b.w / 2) * ((i / 14) * 2 - 1), high((i / 14) * 2 - 1), z]);
  edge.push([b.x + b.w / 2, b.y, z]);
  r.pipe(edge, thick * 1.5, 6);
  m.flat(frame).box([b.x, b.y, z + 0.05], [b.w / 2 + 0.15, 0.09, 0.2], 0.03);
  for (let i = 1; i <= bars; i++) {
    const t = (i / (bars + 1)) * 2 - 1;
    r.pipe([[b.x + (t * b.w) / 2, b.y, z], [b.x + (t * b.w) / 2, high(t), z]], thick * 0.6, 5); // prettier-ignore
  }
  for (let y = b.y + 1.3; y < up; y += 1.3) r.pipe([[b.x - b.w / 2, y, z], [b.x + b.w / 2, y, z]], thick * 0.45, 5); // prettier-ignore
  if (pane === null) return;
  const rows: V3[][] = [[], []];
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * 2 - 1;
    rows[0]!.push([b.x + (t * b.w) / 2, b.y, z]);
    rows[1]!.push([b.x + (t * b.w) / 2, high(t), z]);
  }
  m.flat(pane).grid(rows);
}
export function column(
  m: Model,
  mat: MaterialId,
  trim: MaterialId,
  x: number,
  y0: number,
  y1: number,
  z: number,
  r: number,
  twist = false,
): void {
  // prettier-ignore
  const h = y1 - y0;
  const body: P2[] = [
    [0.42, r * 1.02],
    [h * 0.4, r],
    [h - 0.55, r * 0.86],
  ];
  if (twist) {
    const rows = Array.from({ length: 25 }, (_, i) => Array.from({ length: 14 }, (__, k): V3 => {
      const a = (k / 14) * TAU;
      const y = 0.4 + (h - 0.9) * (i / 24);
      const q = r * (0.88 + 0.14 * cos(a * 4 + y * 2.2));
      return [x + sin(a) * q, y0 + y, z + cos(a) * q];
    })); // prettier-ignore
    m.round(mat).grid(rows, true);
  } else lathe(m.round(mat), body, 14, lift(x, y0, z));
  lathe(m.round(trim), [[0, r * 1.5], [0.16, r * 1.5], [0.18, r * 1.3], [0.3, r * 1.36], [0.42, r * 1.05]], 14, lift(x, y0, z)); // prettier-ignore
  lathe(m.round(trim), [[h - 0.55, r * 0.9], [h - 0.48, r * 1.08], [h - 0.3, r * 1.02], [h - 0.12, r * 1.5], [h, r * 1.55]], 14, lift(x, y0, z)); // prettier-ignore
}
/** Icicles along a line, like fringe. */
export function fringe(
  m: Model,
  mat: MaterialId,
  chance: Chance,
  x0: number,
  x1: number,
  y: number,
  z: number,
  long: number,
  dense = 3,
): void {
  // prettier-ignore
  const r = m.round(mat);
  for (let x = x0 + 0.08; x < x1 - 0.05; x += (0.6 + chance.next() * 0.8) / dense) {
    const l = long * (0.2 + chance.next() ** 2 * 0.9);
    const w = 0.02 + 0.045 * l;
    const lean = (chance.next() - 0.5) * 0.06;
    const dz = (chance.next() - 0.5) * 0.12;
    lathe(r, [[-l, 0.002], [-l * 0.6, w * 0.45], [-l * 0.2, w * 0.85], [0.03, w * 1.25]], 6, ([a, b, c]) => [x + a + lean * b, y + b, z + dz + c]); // prettier-ignore
  }
}
/** Snow that has drifted on to an edge. */
export function drift(
  m: Model,
  mat: MaterialId,
  chance: Chance,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  high: number,
): void {
  // prettier-ignore
  const n = max(2, Math.round((x1 - x0) / 0.35));
  const k = 7;
  const seed = chance.next() * 9;
  const rows = Array.from({ length: k + 1 }, (_, j) => {
    const w = j / k;
    return Array.from({ length: n + 1 }, (__, i): V3 => {
      const x = x0 + ((x1 - x0) * i) / n;
      const end = min(1, min(i, n - i) / 1.6);
      const bump = 0.65 + 0.35 * sin(x * 1.7 + seed) * cos(x * 0.6 + seed * 2);
      const h = high * end * bump * sin(PI * min(1, 0.06 + w * 0.94)) ** 0.6;
      return [x, y + max(-0.02, h) - (j === 0 || j === k ? 0.03 : 0), z1 + (z0 - z1) * w];
    });
  });
  m.round(mat).grid(rows);
}
/** A cloth that hangs, with folds; `sag` hangs it between two points. */
export function cloth(
  m: Model,
  mat: MaterialId,
  trim: MaterialId | null,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  folds = 4,
  cut = 0.5,
): void {
  // prettier-ignore
  const n = 18;
  const depth = (t: number, k: number): number => z + 0.07 * sin(t * folds * TAU) * (0.3 + k * 0.7);
  const low = (t: number): number => h - cut * Math.abs(t * 2 - 1);
  const rows = Array.from({ length: 6 }, (_, j) => Array.from({ length: n + 1 }, (__, i): V3 => {
    const t = i / n;
    const k = j / 5;
    return [x + (t - 0.5) * w * (1 - 0.06 * k), y - low(t) * k, depth(t, k)];
  })); // prettier-ignore
  m.round(mat).grid(rows.toReversed());
  if (trim === null) return;
  const hem = Array.from({ length: n + 1 }, (_, i): V3 => {
    const t = i / n;
    return [x + (t - 0.5) * w * 0.94, y - low(t), depth(t, 1) + 0.01];
  });
  m.round(trim).pipe(hem, 0.035, 5);
  m.round(trim).pipe(
    [
      [x - w / 2 - 0.15, y + 0.03, z],
      [x + w / 2 + 0.15, y + 0.03, z],
    ],
    0.045,
    7,
  );
}
/** A ring of candles on chains, with icicles. Says where it glows. */
export function chandelier(
  m: Model,
  s: Stuff,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  r: number,
  up: number,
  metal: MaterialId = s.gold,
): V3 {
  // prettier-ignore
  const ring = (q: number, h: number, thick: number): void => {
    m.round(metal).pipe(Array.from({ length: 25 }, (_, i): V3 => [x + sin((i / 24) * TAU) * q, y + h, z + cos((i / 24) * TAU) * q]), thick, 6); // prettier-ignore
  };
  ring(r, 0, 0.05);
  ring(r * 0.55, 0.62, 0.04);
  m.round(metal).pipe(
    [
      [x, y + 1.2, z],
      [x, up, z],
    ],
    0.025,
    5,
  );
  lathe(
    m.round(metal),
    [
      [0.2, 0],
      [0.3, 0.12],
      [0.6, 0.05],
      [1, 0.09],
      [1.2, 0],
    ],
    10,
    lift(x, y, z),
  );
  const n = r > 1.1 ? 12 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    for (const [q, h] of i % 2
      ? ([[r, 0]] as const)
      : ([
          [r, 0],
          [r * 0.55, 0.62],
        ] as const)) {
      // prettier-ignore
      const [cx, cz] = [x + sin(a) * q, z + cos(a) * q];
      candle(m, s, cx, y + h + 0.05, cz, 0.16 + 0.08 * chance.next());
    }
    if (i % 3 === 0) m.round(metal).pipe([[x + sin(a) * r, y, z + cos(a) * r], [x + sin(a) * r * 0.5, y + 0.75, z + cos(a) * r * 0.5], [x, y + 1.2, z]], 0.018, 4); // prettier-ignore
    const l = 0.2 + 0.4 * chance.next();
    lathe(m.round(s.iceBright), [[-l, 0], [-l * 0.4, 0.02], [0, 0.04]], 6, lift(x + sin(a + 0.2) * r, y - 0.03, z + cos(a + 0.2) * r)); // prettier-ignore
  }
  return [x, y + 0.6, z];
}
export function candle(m: Model, s: Stuff, x: number, y: number, z: number, h: number): void {
  lathe(
    m.round(s.candle),
    [
      [0, 0.035],
      [h, 0.031],
      [h + 0.01, 0],
    ],
    7,
    lift(x, y, z),
  );
  lathe(
    m.round(s.flame),
    [
      [h + 0.02, 0],
      [h + 0.05, 0.017],
      [h + 0.12, 0],
    ],
    6,
    lift(x, y, z),
  );
}
/** An iron bowl of coals on three legs: where the ember is fed. */
export function brazier(m: Model, s: Stuff): void {
  lathe(m.round(s.iron), [[0.62, 0.05], [0.64, 0.2], [0.74, 0.31], [0.86, 0.36], [0.89, 0.35], [0.8, 0.28], [0.72, 0]], 16, lift(0, 0, 0)); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    m.round(s.iron).pipe([[sin(a) * 0.3, 0.8, cos(a) * 0.3], [sin(a) * 0.13, 0.42, cos(a) * 0.13], [sin(a) * 0.32, 0, cos(a) * 0.32]], 0.022, 6); // prettier-ignore
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const q = 0.06 + 0.02 * i;
    m.flat(i % 3 === 0 ? s.coal : s.ember).box([sin(a) * q, 0.83 + 0.03 * (i % 2), cos(a) * q], [0.06, 0.045, 0.05], 0.01, a); // prettier-ignore
  }
}
export function barrel(m: Model, s: Stuff, x: number, y: number, z: number, h = 1.1): void {
  lathe(m.round(s.wood), [[0, h * 0.32], [h * 0.25, h * 0.39], [h * 0.5, h * 0.41], [h * 0.75, h * 0.39], [h, h * 0.32], [h, 0]], 14, lift(x, y, z)); // prettier-ignore
  for (const t of [0.1, 0.32, 0.68, 0.9]) {
    const r = h * (0.32 + 0.09 * sin(PI * t)) + 0.012;
    lathe(m.round(s.iron), [[h * t - 0.03, r - 0.02], [h * t - 0.03, r], [h * t + 0.03, r], [h * t + 0.03, r - 0.02]], 14, lift(x, y, z)); // prettier-ignore
  }
}
export function pan(
  m: Model,
  s: Stuff,
  x: number,
  y: number,
  z: number,
  r: number,
  pot = false,
): void {
  // Hangs with its bottom to the room.
  if (pot)
    lathe(m.round(s.copper), [[-r * 1.3, r * 0.7], [-r * 1.2, r], [0, r * 0.95], [0.02, r * 1.05], [0.04, 0]], 14, lift(x, y - 0.25, z)); // prettier-ignore
  else {
    lathe(m.round(s.copper), [[-0.05, r * 0.98], [0, r], [0.06, r * 0.94], [0.07, 0]], 16, ([a, b, c]) => [x + a, y - r - 0.3 + c, z + b]); // prettier-ignore
    m.round(s.iron).pipe(
      [
        [x, y, z],
        [x, y - 0.32, z],
      ],
      0.02,
      5,
    );
  }
}
/** Teeth, spokes, hub; in the plane of the picture. */
export function gear(
  m: Model,
  mat: MaterialId,
  hub: MaterialId,
  r: number,
  teeth: number,
  spokes: number,
  thick = 0.12,
): void {
  // prettier-ignore
  const wide = r * 0.17;
  const rows: V3[][] = [[], [], [], [], []];
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const out = i % 4 === 1 || i % 4 === 2 ? r * 1 + 0.07 + r * 0.05 : r;
    const [s, c] = [sin(a), cos(a)];
    for (const [k, q, z] of [[0, r - wide, -thick], [1, r - wide, thick], [2, out, thick], [3, out, -thick], [4, r - wide, -thick]] as const) rows[k]!.push([s * q, c * q, z]); // prettier-ignore
  }
  m.flat(mat).grid(rows.toReversed());
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    const [s, c] = [sin(a), cos(a)];
    m.round(mat).pipe([[s * r * 0.1, c * r * 0.1, 0], [s * r * 0.45, c * r * 0.45, thick * 0.3], [s * (r - wide * 0.8), c * (r - wide * 0.8), 0]], r * 0.045 + 0.02, 6); // prettier-ignore
  }
  lathe(m.round(hub), [[-thick * 1.3, 0], [-thick * 1.3, r * 0.17], [thick * 1.3, r * 0.17], [thick * 1.8, r * 0.09], [thick * 1.8, 0]], 14, ([a, b, c]) => [a, c, b]); // prettier-ignore
}
/** Shards that grow from a point, away from the ground. */
export function crystals(
  m: Model,
  mat: MaterialId,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  size: number,
  count: number,
  spread = 1,
): void {
  // prettier-ignore
  for (let i = 0; i < count; i++) {
    const a = chance.next() * TAU;
    const lean = spread * (0.15 + 0.75 * chance.next());
    const h = size * (0.35 + 0.75 * chance.next()) * (1.1 - lean * 0.4);
    const r = h * (0.09 + 0.05 * chance.next());
    const dir: V3 = [sin(a) * sin(lean), cos(lean), cos(a) * sin(lean)];
    const rows: V3[][] = [];
    const u: V3 = [cos(a), 0, -sin(a)];
    const v: V3 = [dir[1] * u[2] - dir[2] * u[1], dir[2] * u[0] - dir[0] * u[2], dir[0] * u[1] - dir[1] * u[0]]; // prettier-ignore
    for (const [t, q] of [[-0.1, 0.8], [0.72, 1], [1, 0.02]] as const)
      rows.push(Array.from({ length: 6 }, (_, k): V3 => {
        const b = -(k / 6) * TAU;
        const [c, s] = [cos(b) * r * q, sin(b) * r * q];
        return [x + dir[0] * h * t + u[0] * c + v[0] * s, y + dir[1] * h * t + u[1] * c + v[1] * s, z + dir[2] * h * t + u[2] * c + v[2] * s];
      })); // prettier-ignore
    m.flat(mat).grid(rows, true);
  }
}
/** A fir under snow. */
export function fir(
  m: Model,
  s: Stuff,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  h: number,
): void {
  // prettier-ignore
  const layers = 6;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const r = h * 0.21 * (1 - t * 0.86);
    const y0 = y + h * (0.1 + t * 0.78);
    const turn = chance.next() * 6;
    const rows = [0, 1, 2].map((j) => Array.from({ length: 18 }, (_, k): V3 => {
      const a = (k / 18) * TAU + turn;
      const q = r * (1 - j * 0.48) * (j === 0 ? 0.82 + 0.26 * (k % 2) : 1);
      return [x + sin(a) * q, y0 + h * 0.1 * j - (j === 0 && k % 2 ? 0.06 * h * 0.3 : 0), z + cos(a) * q];
    })); // prettier-ignore
    m.round(i % 2 ? s.snow : s.needles).grid(rows, true);
    if (i % 2 === 0) m.round(s.snow).grid(rows.map((row, j) => row.map(([a, b, c]): V3 => [x + (a - x) * 0.86, b + 0.03 * h * 0.4 + j * 0.01, z + (c - z) * 0.86])), true); // prettier-ignore
  }
  lathe(
    m.round(s.woodDark),
    [
      [-0.2, h * 0.03],
      [h * 0.14, h * 0.026],
    ],
    7,
    lift(x, y, z),
  );
}
/** A tower with a pointed roof, seen from afar or near. */
export function tower(
  m: Model,
  body: MaterialId,
  roof: MaterialId,
  lit: MaterialId,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  peak: number,
): void {
  // prettier-ignore
  lathe(m.round(body), [[0, r * 1.08], [h * 0.9, r], [h * 0.92, r * 1.16], [h, r * 1.18]], 16, lift(x, y, z));
  lathe(m.round(roof), [[h, r * 1.32], [h + peak * 0.12, r * 1.02], [h + peak * 0.6, r * 0.36], [h + peak, 0.02], [h + peak * 1.18, 0]], 16, lift(x, y, z)); // prettier-ignore
  for (let i = 0; i < 3; i++)
    for (const a of [-0.5, 0.35]) {
      const q = r * 1.02;
      m.flat(lit).box([x + sin(a) * q, y + h * (0.3 + i * 0.22), z + cos(a) * q], [r * 0.07, r * 0.2, r * 0.05], 0, a); // prettier-ignore
    }
}
/** Mountains as one strip far behind. */
export function ridge(
  m: Model,
  mat: MaterialId,
  x0: number,
  x1: number,
  y: number,
  z: number,
  high: number,
  seed: number,
): void {
  // prettier-ignore
  const n = 60;
  const peak = (x: number): number => high * (0.45 + 0.3 * sin(x * 0.021 + seed) + 0.18 * sin(x * 0.057 + seed * 3) + 0.1 * sin(x * 0.13 + seed * 7) + 0.05 * sin(x * 0.31 + seed)); // prettier-ignore
  const rows = Array.from({ length: 6 }, (_, j) => Array.from({ length: n + 1 }, (__, i): V3 => {
    const x = x0 + ((x1 - x0) * i) / n;
    const k = j / 5;
    return [x + 3 * sin(i * 1.7 + j), y + peak(x + 5 * j) * k ** 1.2, z - k * high * 0.6 + 2.5 * sin(i * 2.3 + j * 1.9) * (1 - k)];
  })); // prettier-ignore
  m.flat(mat).grid(rows);
}
/** A bust or a portrait: a frame of gold with a face in the ice. */
export function portrait(
  m: Model,
  s: Stuff,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
): void {
  // prettier-ignore
  const f = m.flat(s.gold);
  for (const k of [-1, 1]) {
    f.box([x + (k * w) / 2, y, z], [0.09, h / 2 + 0.09, 0.08], 0.03);
    f.box([x, y + (k * h) / 2, z], [w / 2 + 0.09, 0.09, 0.08], 0.03);
  }
  m.flat(s.iceDark).box([x, y, z - 0.04], [w / 2, h / 2, 0.02]);
  const lean = (chance.next() - 0.5) * 0.3;
  const r = m.round(s.iceBright);
  const c = w * 0.2;
  const put = (oy: number): ((p: V3) => V3) => ([a, b, d]) => [x + a + lean * b * 0.4, y + oy + b, z + max(-0.02, d * 0.5)]; // prettier-ignore
  lathe(
    r,
    [
      [0, 0],
      [c * 0.3, c * 0.75],
      [c, c],
      [c * 1.8, c * 0.86],
      [c * 2.3, 0],
    ],
    12,
    put(-h * 0.05),
  );
  lathe(r, [[-h * 0.42, c * 2.1], [-h * 0.3, c * 1.9], [-h * 0.14, c * 0.7], [h * 0.02, c * 0.5]], 12, put(0)); // prettier-ignore
  if (chance.next() < 0.5) lathe(r, [[c * 1.9, c * 1.15], [c * 2.1, c * 1.2], [c * 2.9, c * 1.05], [c * 3, 0]], 12, put(-h * 0.05)); // prettier-ignore
}
/** Shelves with books that have frozen into bars of snow and colour. */
export function shelf(
  m: Model,
  s: Stuff,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
): void {
  // prettier-ignore
  const f = m.flat(s.woodDark);
  f.box([x, y + h / 2, z - 0.42], [w / 2, h / 2, 0.04]);
  for (const k of [-1, 1]) f.box([x + (k * w) / 2, y + h / 2, z - 0.2], [0.07, h / 2, 0.26], 0.02);
  f.box([x, y + h + 0.08, z - 0.18], [w / 2 + 0.16, 0.09, 0.32], 0.03);
  const covers = [s.velvet, s.velvetDark, s.snow, s.bookGreen, s.bookBlue, s.snow, s.bookBrown];
  for (let r = y + 0.12; r < y + h - 0.5; r += 0.74) {
    f.box([x, r - 0.05, z - 0.2], [w / 2, 0.035, 0.25]);
    for (let b = x - w / 2 + 0.12; b < x + w / 2 - 0.16;) {
      const wide = 0.05 + 0.075 * chance.next();
      const high = 0.36 + 0.24 * chance.next();
      if (chance.next() < 0.93) m.flat(covers[chance.below(covers.length)]!).box([b + wide / 2, r + high / 2, z - 0.2 + 0.05 * chance.next()], [wide / 2 - 0.004, high / 2, 0.16], 0); // prettier-ignore
      b += wide;
    }
  }
}
/** A tree of blown glass. */
export function glassTree(
  m: Model,
  s: Stuff,
  chance: Chance,
  x: number,
  y: number,
  z: number,
  h: number,
  fruit: MaterialId,
): void {
  // prettier-ignore
  const branch = (from: V3, dir: V3, long: number, thick: number, depth: number): void => {
    const path: V3[] = [from];
    let p = from;
    let d = dir;
    for (let i = 0; i < 4; i++) {
      p = [p[0] + (d[0] * long) / 4, p[1] + (d[1] * long) / 4, p[2] + (d[2] * long) / 4];
      d = [d[0] + (chance.next() - 0.5) * 0.35, d[1] + 0.05, d[2] + (chance.next() - 0.5) * 0.3];
      path.push(p);
    }
    m.round(s.iceBright).pipe(path, thick, depth > 1 ? 7 : 5);
    if (depth > 0) for (let i = 0; i < 3; i++) branch(path[2 + (i % 3)]!, [d[0] + (chance.next() - 0.5) * 1.9, d[1] * 0.75, d[2] + (chance.next() - 0.5) * 1.5], long * 0.62, thick * 0.55, depth - 1); // prettier-ignore
    else {
      // Leaves like small panes, and a fruit now and then.
      for (let i = 0; i < 4; i++) {
        const q = path[1 + (i % 4)]!;
        const [a, b] = [chance.next() * TAU, 0.1 + chance.next() * 0.09];
        const e: V3 = [q[0] + sin(a) * b * 2, q[1] + b * (0.4 + chance.next()), q[2] + cos(a) * b * 2];
        ribbon(m.flat(s.leaf), [q, [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2 + 0.03, (q[2] + e[2]) / 2], e], (k) => [cos(a) * b * (k === 1 ? 0.8 : 0.1), 0.02, -sin(a) * b * (k === 1 ? 0.8 : 0.1)]); // prettier-ignore
      }
      if (chance.next() < 0.3) lathe(m.round(fruit), [[-0.16, 0], [-0.13, 0.055], [-0.07, 0.07], [0, 0.03], [0.02, 0]], 8, lift(p[0], p[1], p[2])); // prettier-ignore
    }
  };
  branch([x, y, z], [0, 1, 0], h * 0.55, h * 0.035, 3);
}
