/**
 * What is on the leaf cards: for each cell a list of shapes, back to front, that plants.wgsl paints.
 * The cells are those of leaves.ts, in the same order. A cell is 0..1, y up, the twig enters at the
 * middle of the lower edge. A card is about 1.2 m wide in the world.
 */
import { rng } from "./grow";

type V2 = [number, number];
type Rgb = [number, number, number];

/**
 * A `leaf` runs from its stalk `a` to its tip `b`: `w` is its greatest half width, `w2` the sideways
 * bend of the midrib. A `rod` (wood, needle) and a `berry` are round from `a` to `b`, `w` to `w2` thick.
 */
export interface Prim {
  kind: "leaf" | "rod" | "berry";
  a: V2;
  b: V2;
  w: number;
  w2: number;
  /** Leaf: 0 pointed .. 1 round. Others: roughness. */
  extra: number;
  col: Rgb;
  /** Height above the card, mm. */
  z: number;
}
export type Card = Prim[];

export const CARD_NAMES = [
  "beech",
  "pine",
  "orchard",
  "bush",
  "fern",
  "bramble",
  "dryTwig",
  "heather",
] as const;

const KINDS = { leaf: 0, rod: 1, berry: 2 };
const EDGE = 0.045;

/** Half width of a leaf at `u` of its length; the same as `plant_leaf`. */
export function halfWidth(p: Prim, u: number): number {
  const t = Math.min(Math.max((u - 0.82) / 0.18, 0), 1);
  const pointed = u ** 0.62 * (1 - u) ** 0.95 * 2.75;
  const round = Math.sqrt(Math.max(1 - (2 * u - 1) ** 2, 0)) * (1 - 0.45 * t * t * (3 - 2 * t));
  return p.w * (pointed + (round - pointed) * p.extra);
}

type Rand = () => number;
const between = (r: Rand, a: number, b: number): number => a + (b - a) * r();
const mix = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const go = (p: V2, a: number, d: number): V2 => [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d];
const clamp = (v: number): number => Math.min(Math.max(v, EDGE), 1 - EDGE);
const inCell = (p: V2): V2 => [clamp(p[0]), clamp(p[1])];
const times = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** A curve from `a` over `b` to `c`. */
interface Way {
  a: V2;
  b: V2;
  c: V2;
}
const along = (w: Way, t: number): V2 => mix(mix(w.a, w.b, t), mix(w.b, w.c, t), t);
const heading = (w: Way, t: number): number => {
  const [p, q] = [along(w, Math.max(t - 0.05, 0)), along(w, Math.min(t + 0.05, 1))];
  return Math.atan2(q[1] - p[1], q[0] - p[0]);
};

function rod(card: Card, a: V2, b: V2, w: number, w2: number, col: Rgb, z = 1, rough = 0.78): void {
  card.push({ kind: "rod", a: inCell(a), b: inCell(b), w, w2, extra: rough, col, z });
}

/** A woody curve in pieces. */
function wood(card: Card, way: Way, w: number, w2: number, col: Rgb, z = 1): void {
  const n = 5;
  for (let k = 0; k < n; k++) {
    const [p, q] = [along(way, k / n), along(way, (k + 1) / n)];
    rod(card, p, q, w + ((w2 - w) * k) / n, w + ((w2 - w) * (k + 1)) / n, col, z);
  }
}

/** A leaf from `base` towards `angle`, shortened to stay in the cell. */
function leaf(
  card: Card,
  r: Rand,
  base: V2,
  angle: number,
  len: number,
  wide: number,
  round: number,
  col: Rgb,
  z: number,
): void {
  const a = inCell(base);
  const b = inCell(go(a, angle, len));
  const real = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (real < len * 0.45) return;
  const w2 = between(r, -0.09, 0.09);
  card.push({ kind: "leaf", a, b, w: real * wide, w2, extra: round, col, z });
}

interface Broadleaf {
  seed: number;
  /** Side twigs, and leaves on each. */
  twigs: number;
  on: number;
  len: number;
  /** Half width, part of the length. */
  wide: number;
  round: number;
  col: Rgb;
  young: Rgb;
  bark: Rgb;
  /** Height of the middle of the crown, and its radii. */
  middle: number;
  rx: number;
  ry: number;
}

/**
 * A branchlet: a main shoot, side twigs out to a ragged rim, leaves alternating along each. Twigs at
 * the back come first and are darker.
 */
function branchlet(o: Broadleaf): Card {
  const r = rng(o.seed);
  const card: Card = [];
  const root: V2 = [0.5, EDGE];
  const main: Way = { a: root, b: [between(r, 0.42, 0.58), 0.45], c: [0.5, o.middle + o.ry * 0.7] };
  const spread = Array.from({ length: o.twigs }, (_, i) => {
    // Ends spread by the golden angle: no bare sector, but no even rim either.
    const turn = i * 2.39996 + between(r, -0.25, 0.25);
    const out = Math.sqrt((i + 0.6) / o.twigs) * between(r, 0.82, 1.1);
    const end = inCell([0.5 + Math.cos(turn) * o.rx * out, o.middle + Math.sin(turn) * o.ry * out]);
    const from = along(main, Math.min(Math.max((end[1] - 0.2) * 1.1, 0.05), 0.9));
    const bow: V2 = [(from[0] + end[0]) / 2, (from[1] + end[1]) / 2 + between(r, 0, 0.07)];
    return { way: { a: from, b: bow, c: end }, depth: r() };
  });
  const twigs = spread.toSorted((p, q) => p.depth - q.depth);
  for (const [i, { way }] of twigs.entries()) {
    const at = i / (twigs.length - 1);
    if (i === Math.floor(twigs.length / 2)) wood(card, main, 0.011, 0.003, o.bark, 3);
    wood(card, way, 0.0055, 0.0022, times(o.bark, 0.7 + 0.5 * at), 1 + 3 * at);
    const light = 0.42 + 0.78 * at;
    for (let k = 0; k < o.on; k++) {
      const end = k === o.on - 1;
      const t = end ? 1 : 0.18 + 0.8 * ((k + between(r, 0, 0.5)) / o.on);
      const side = k % 2 ? 1 : -1;
      const a = heading(way, t) + (end ? between(r, -0.3, 0.3) : side * between(r, 0.6, 1.25));
      const base = go(along(way, t), a, 0.012);
      const col = times(blend(o.col, o.young, r() ** 3), light * between(r, 0.82, 1.18));
      leaf(card, r, base, a, o.len * between(r, 0.75, 1.2), o.wide, o.round, col, 2 + 8 * at + r());
    }
  }
  return card;
}

const TWIG: Rgb = [0.085, 0.06, 0.042];

function beech(): Card {
  return branchlet({
    seed: 11,
    twigs: 23,
    on: 10,
    len: 0.116,
    wide: 0.35,
    round: 0.3,
    col: [0.066, 0.125, 0.022],
    young: [0.17, 0.2, 0.03],
    bark: TWIG,
    middle: 0.53,
    rx: 0.4,
    ry: 0.39,
  });
}

function orchard(): Card {
  return branchlet({
    seed: 23,
    twigs: 29,
    on: 10,
    len: 0.108,
    wide: 0.34,
    round: 0.6,
    col: [0.05, 0.105, 0.025],
    young: [0.14, 0.175, 0.035],
    bark: [0.075, 0.055, 0.045],
    middle: 0.53,
    rx: 0.4,
    ry: 0.39,
  });
}

function bush(): Card {
  const card = branchlet({
    seed: 37,
    twigs: 34,
    on: 10,
    len: 0.101,
    wide: 0.36,
    round: 0.45,
    col: [0.058, 0.11, 0.027],
    young: [0.15, 0.185, 0.032],
    bark: [0.07, 0.048, 0.035],
    middle: 0.5,
    rx: 0.41,
    ry: 0.4,
  });
  // Haws, in twos and threes.
  const r = rng(41);
  for (let k = 0; k < 9; k++) {
    const at: V2 = [between(r, 0.22, 0.78), between(r, 0.25, 0.72)];
    for (let j = 0; j < 3; j++) {
      const p: V2 = [at[0] + between(r, -0.025, 0.025), at[1] + between(r, -0.025, 0.025)];
      const col = times([0.24, 0.018, 0.01], between(r, 0.6, 1.3));
      card.push({ kind: "berry", a: p, b: p, w: 0.011, w2: 0.011, extra: 0.3, col, z: 12 });
    }
  }
  return card;
}

/** Many short shoots, each a bottle brush of needle pairs. */
function pine(): Card {
  const r = rng(53);
  const card: Card = [];
  const bark: Rgb = [0.15, 0.08, 0.04];
  const root: V2 = [0.5, EDGE];
  const main: Way = { a: root, b: [0.46, 0.45], c: [0.52, 0.82] };
  const n = 58;
  const spread = Array.from({ length: n }, (_, i) => {
    const turn = i * 2.39996 + between(r, -0.3, 0.3);
    const out = Math.sqrt((i + 0.6) / n) * between(r, 0.85, 1.1);
    const end = inCell([0.5 + Math.cos(turn) * 0.42 * out, 0.52 + Math.sin(turn) * 0.4 * out]);
    const from = along(main, Math.min(Math.max((end[1] - 0.22) * 1.1, 0.04), 0.92));
    const start = mix(
      from,
      end,
      Math.max(1 - 0.21 / Math.hypot(end[0] - from[0], end[1] - from[1]), 0),
    );
    return { from, start, end, depth: r() };
  });
  const shoots = spread.toSorted((p, q) => p.depth - q.depth);
  wood(card, main, 0.013, 0.004, bark, 1);
  for (const [i, { from, start, end }] of shoots.entries()) {
    const at = i / (n - 1);
    const light = 0.45 + 0.8 * at;
    rod(card, from, end, 0.0055, 0.003, times(bark, 0.6 + 0.5 * at), 1 + 3 * at);
    const dir = Math.atan2(end[1] - start[1], end[0] - start[0]);
    for (let k = 0; k < 84; k++) {
      const tuft = k >= 68;
      const t = tuft ? 1 : (k + r()) / 68;
      const side = k % 2 ? 1 : -1;
      const a = dir + (tuft ? (k - 75.5) * 0.15 : side * between(r, 0.55, 1.15));
      const foot = inCell(mix(start, end, t));
      const tip = go(foot, a, between(r, 0.048, 0.07));
      const col = times([0.04, 0.09, 0.046], light * between(r, 0.75, 1.35));
      rod(card, foot, tip, 0.0062, 0.0022, col, 2 + 8 * at + r(), 0.48);
    }
  }
  return card;
}

/** A frond, pinnate twice, with two younger ones beside it. */
function fern(): Card {
  const r = rng(67);
  const card: Card = [];
  const stem: Rgb = [0.13, 0.12, 0.028];
  const root: V2 = [0.5, EDGE];
  const fronds: [Way, number, number][] = [
    [{ a: root, b: [0.26, 0.4], c: [0.11, 0.66] }, 0.22, 0.6],
    [{ a: root, b: [0.3, 0.18], c: [0.1, 0.24] }, 0.15, 0.5],
    [{ a: root, b: [0.72, 0.2], c: [0.9, 0.3] }, 0.16, 0.55],
    [{ a: root, b: [0.74, 0.42], c: [0.89, 0.72] }, 0.22, 0.72],
    [{ a: root, b: [0.45, 0.58], c: [0.55, 0.95] }, 0.25, 1],
  ];
  for (const [way, reach, light] of fronds) {
    wood(card, way, 0.009, 0.0018, times(stem, light), 2);
    for (let k = 0; k < 22; k++) {
      const side = k % 2 ? 1 : -1;
      const t = 0.22 + 0.76 * (k / 22);
      const from = along(way, t);
      const len =
        reach * 1.15 * (1.08 - t) ** 0.55 * Math.min(0.45 + t * 1.8, 1) * between(r, 0.9, 1.1);
      const a = heading(way, t) + side * (1.3 - 0.45 * t + between(r, -0.08, 0.08));
      const end = inCell(go(from, a + side * -0.18, len));
      const col = times([0.064, 0.14, 0.026], light * between(r, 0.6, 1.3));
      const young = blend(col, [0.14, 0.17, 0.03], t * t * 0.7);
      rod(card, from, end, 0.0026, 0.001, times(stem, light), 3);
      const gap = 0.022;
      for (let x = gap * 0.6; x < len - gap * 0.6; x += gap) {
        const p = mix(from, end, x / len);
        const long = Math.max(len * 0.25 * (1 - 0.7 * (x / len) ** 2), 0.022);
        for (const s of [1, -1]) {
          leaf(
            card,
            r,
            p,
            a + s * (1.15 - 0.2 * (x / len)),
            long,
            0.34,
            0.45,
            young,
            3 + 3 * t + r(),
          );
        }
      }
      leaf(card, r, mix(from, end, 1 - gap / len), a - side * 0.18, gap * 2.2, 0.25, 0.3, young, 5);
    }
  }
  return card;
}

/** Canes with thorns and leaflets in threes and fives, and two clusters of fruit. */
function bramble(): Card {
  const r = rng(79);
  const card: Card = [];
  const stem: Rgb = [0.11, 0.045, 0.035];
  const root: V2 = [0.5, EDGE];
  const cane: Way = { a: root, b: [0.3, 0.6], c: [0.68, 0.8] };
  const shoot: Way = { a: along(cane, 0.2), b: [0.64, 0.26], c: [0.8, 0.36] };
  const low: Way = { a: along(cane, 0.3), b: [0.28, 0.34], c: [0.2, 0.3] };
  for (const [way, w] of [
    [shoot, 0.008],
    [low, 0.008],
    [cane, 0.012],
  ] as const) {
    wood(card, way, w, w * 0.45, stem, 2);
    for (let k = 0; k < 12; k++) {
      const t = 0.05 + 0.075 * k;
      const a = heading(way, t) + (k % 2 ? 1.6 : -1.6);
      rod(
        card,
        along(way, t),
        go(along(way, t), a, w + 0.015),
        0.005,
        0.0006,
        [0.2, 0.08, 0.045],
        3,
      );
    }
  }
  const hubs: V2[] = [
    [0.22, 0.2],
    [0.78, 0.2],
    [0.2, 0.42],
    [0.81, 0.45],
    [0.44, 0.33],
    [0.22, 0.68],
    [0.62, 0.45],
    [0.8, 0.69],
    [0.38, 0.55],
    [0.59, 0.64],
    [0.35, 0.82],
    [0.6, 0.83],
  ];
  for (const [i, spot] of hubs.entries()) {
    const hub = inCell([spot[0] + between(r, -0.035, 0.035), spot[1] + between(r, -0.035, 0.035)]);
    const at = i / (hubs.length - 1);
    const src = along(cane, Math.min(Math.max(hub[1] - 0.12, 0.05), 0.95));
    rod(card, src, hub, 0.005, 0.0035, stem, 3);
    const base = Math.atan2(hub[1] - src[1], hub[0] - src[0]);
    const red = i % 5 === 1;
    // Pinnate: the end leaflet, one pair just below it and, on most, a pair further back.
    const pairs = i % 3 === 2 ? 1 : 2;
    for (let k = pairs * 2; k >= 0; k--) {
      const rank = Math.ceil(k / 2);
      const a =
        base +
        (k === 0 ? 0 : (k % 2 ? 1 : -1) * (rank === 1 ? 1.05 : 1.45)) +
        between(r, -0.22, 0.22);
      const foot = go(hub, base + Math.PI, rank === 2 ? 0.055 : 0.005);
      const col = times(
        blend([0.042, 0.095, 0.024], red ? [0.17, 0.05, 0.02] : [0.11, 0.15, 0.03], r() ** 2),
        0.55 + 0.7 * at,
      );
      const len = (k === 0 ? 0.182 : rank === 1 ? 0.158 : 0.127) * between(r, 0.85, 1.15);
      leaf(card, r, go(foot, a, 0.012), a, len, 0.34, 0.25, col, 4 + 6 * at + (4 - k) * 0.3);
    }
  }
  for (const [at, n] of [
    [[0.55, 0.52], 8],
    [[0.34, 0.41], 6],
  ] as const) {
    rod(card, along(cane, at[1] - 0.1), [...at], 0.0035, 0.0025, stem, 9);
    for (let k = 0; k < n; k++) {
      const c: V2 = [at[0] + between(r, -0.045, 0.045), at[1] + between(r, -0.045, 0.045)];
      const col: Rgb = k % 4 === 0 ? [0.19, 0.015, 0.012] : [0.014, 0.007, 0.017];
      for (let j = 0; j < 7; j++) {
        const p = j === 6 ? c : go(c, (j * Math.PI) / 3, 0.012);
        card.push({ kind: "berry", a: p, b: p, w: 0.0085, w2: 0.0085, extra: 0.28, col, z: 14 });
      }
    }
  }
  return card;
}

/** A dead twig: forks of forks, pale with lichen, and the leaves that stayed. */
function dryTwig(): Card {
  const r = rng(83);
  const card: Card = [];
  const bark: Rgb = [0.135, 0.11, 0.088];
  const root: V2 = [0.5, EDGE];
  const main: Way = { a: root, b: [0.56, 0.45], c: [0.47, 0.93] };
  wood(card, main, 0.021, 0.006, bark);
  for (let k = 0; k < 11; k++) {
    const t = 0.1 + 0.076 * k;
    const side = k % 2 ? 1 : -1;
    const from = along(main, t);
    const a = Math.PI / 2 + side * between(r, 0.7, 1.15);
    const len = (0.46 - 0.22 * t) * between(r, 0.8, 1.15);
    const bow = go(from, a, len * 0.55);
    const way: Way = {
      a: from,
      b: inCell(bow),
      c: inCell(go(bow, a - side * between(r, 0.3, 0.65), len * 0.5)),
    };
    wood(card, way, 0.012 - 0.004 * t, 0.0042, times(bark, between(r, 0.8, 1.25)), 2);
    for (let j = 0; j < 6; j++) {
      const u = 0.18 + 0.15 * j;
      const flip = j % 2 ? 1 : -1;
      const p = along(way, u);
      const b = heading(way, u) + flip * between(r, 0.6, 1.2);
      const l = len * between(r, 0.18, 0.42) * (1 - 0.4 * u);
      const m = go(p, b, l * 0.6);
      rod(card, p, m, 0.0065, 0.0046, bark, 2);
      rod(card, m, go(m, b - flip * between(r, 0, 0.5), l * 0.5), 0.0046, 0.0028, bark, 2);
      rod(card, m, go(m, b + flip * 0.9, l * 0.35), 0.004, 0.0026, bark, 2);
    }
  }
  for (let k = 0; k < 60; k++) {
    const t = between(r, 0.2, 0.95);
    const p = along(main, t);
    const at: V2 = [p[0] + between(r, -0.3, 0.3) * (1.1 - t * 0.6), p[1] + between(r, -0.08, 0.1)];
    const col = blend([0.075, 0.036, 0.014], [0.19, 0.115, 0.045], r());
    leaf(
      card,
      r,
      at,
      -Math.PI / 2 + between(r, -1.3, 1.3),
      between(r, 0.055, 0.1),
      0.24,
      0.2,
      col,
      5,
    );
  }
  return card;
}

/** Upright stems thick with tiny leaves, bells along their upper part. */
function heather(): Card {
  const r = rng(97);
  const card: Card = [];
  const bark: Rgb = [0.11, 0.062, 0.04];
  const n = 31;
  for (let k = 0; k < n; k++) {
    // The outer stems first, the middle ones in front.
    const i = k % 2 ? n - 1 - (k >> 1) : k >> 1;
    const x = (i / (n - 1)) * 2 - 1;
    const root: V2 = [0.5 + 0.08 * x, 0.08 + 0.05 * r()];
    const tip = inCell([0.5 + 0.43 * x + between(r, -0.05, 0.05), 0.93 - 0.2 * x * x - 0.2 * r()]);
    const way: Way = { a: root, b: [0.5 + 0.44 * x + between(r, -0.06, 0.06), 0.36], c: tip };
    const light = 0.55 + 0.7 * (k / (n - 1));
    const dead: Rgb = r() < 0.14 ? [2.3, 1.25, 0.8] : [1, 1, 1];
    rod(card, [0.5, EDGE], root, 0.011, 0.006, bark);
    wood(card, way, 0.0055, 0.002, times(bark, light), 2);
    for (let j = 0; j < 150; j++) {
      const t = 0.18 + 0.8 * r();
      const foot = along(way, t);
      const a = heading(way, t) + (j % 2 ? 1 : -1) * between(r, 0.35, 1.2);
      const base: Rgb = [0.062 * dead[0], 0.095 * dead[1], 0.033 * dead[2]];
      const col = times(base, light * between(r, 0.7, 1.4));
      rod(card, foot, go(foot, a, between(r, 0.022, 0.046)), 0.0128, 0.0052, col, 3 + 6 * r(), 0.6);
    }
    if (dead[0] > 1) continue;
    for (let j = 0; j < 14; j++) {
      const p = along(way, 0.62 + 0.027 * j);
      const at = inCell([p[0] + between(r, -0.027, 0.027), p[1] + between(r, -0.01, 0.01)]);
      const down = inCell(go(at, -Math.PI / 2 + between(r, -0.8, 0.8), 0.011));
      const col = times(blend([0.17, 0.05, 0.11], [0.36, 0.18, 0.25], r()), light);
      card.push({ kind: "berry", a: at, b: down, w: 0.0045, w2: 0.008, extra: 0.55, col, z: 11 });
    }
  }
  return card;
}

/** The eight cells, in the order of leaves.ts. */
export function cards(): Card[] {
  return [beech(), pine(), orchard(), bush(), fern(), bramble(), dryTwig(), heather()];
}

/** Bins per side of a cell. */
export const BINS = 32;
/** How far from a shape its outline, edge and shadow still matter, part of a cell. */
const REACH = 0.028;

/**
 * The cards for the shader, one array of vec4: first (start, count) for each bin of each cell, then the
 * lists of shapes (four to a vec4; `start` counts floats), then three vec4 per shape.
 */
export function cardData(all: readonly Card[] = cards()): Float32Array<ArrayBuffer> {
  const bins: Prim[][] = Array.from({ length: all.length * BINS * BINS }, () => []);
  const order: Prim[] = all.flat();
  for (const [cell, card] of all.entries()) {
    for (const p of card) {
      const far =
        (p.kind === "leaf" ? p.w * 1.1 + Math.abs(p.w2) * 0.2 : Math.max(p.w, p.w2)) + REACH;
      const lo = (k: 0 | 1): number =>
        Math.max(Math.floor((Math.min(p.a[k], p.b[k]) - far) * BINS), 0);
      const hi = (k: 0 | 1): number =>
        Math.min(Math.floor((Math.max(p.a[k], p.b[k]) + far) * BINS), BINS - 1);
      const [ex, ey] = [p.b[0] - p.a[0], p.b[1] - p.a[1]];
      for (let y = lo(1); y <= hi(1); y++) {
        for (let x = lo(0); x <= hi(0); x++) {
          // A long thin shape crosses few of the bins around it.
          const [cx, cy] = [(x + 0.5) / BINS - p.a[0], (y + 0.5) / BINS - p.a[1]];
          const t = Math.min(Math.max((cx * ex + cy * ey) / (ex * ex + ey * ey || 1), 0), 1);
          if (Math.hypot(cx - ex * t, cy - ey * t) > far + Math.SQRT1_2 / BINS) continue;
          bins[cell * BINS * BINS + y * BINS + x]!.push(p);
        }
      }
    }
  }
  const lists = bins.reduce((n, b) => n + b.length, 0);
  const first = bins.length + Math.ceil(lists / 4);
  const data = new Float32Array((first + order.length * 3) * 4);
  const where = new Map(order.map((p, i) => [p, first + i * 3]));
  let at = bins.length * 4;
  for (const [i, bin] of bins.entries()) {
    data[i * 4] = at;
    data[i * 4 + 1] = bin.length;
    for (const p of bin) data[at++] = where.get(p)!;
  }
  for (const [i, p] of order.entries()) {
    data.set(
      [...p.a, ...p.b, p.w, p.w2, KINDS[p.kind], p.extra, ...p.col, p.z],
      (first + i * 3) * 4,
    );
  }
  return data;
}
