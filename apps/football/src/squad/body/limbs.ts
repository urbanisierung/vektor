/** Bare body: neck, arms, hands and legs, and the shapes of arm and leg that cloth is laid over. Metres at 1.80 m. */
import {
  ARM,
  bone,
  bump,
  chain,
  clamp,
  curve,
  FINGERS,
  mix,
  type Mould,
  type P3,
  type Pull,
  ramp,
} from "@vektor/people";
import type { Level } from "./mould";
import type { Kind } from "./person";
import { Region, shiftOf } from "./regions";

export interface Ctx {
  m: Mould;
  kind: Kind;
  level: Level;
  /** Bones of the kind, as moulded. */
  rest: Float32Array;
  /** Breadth of shoulders and flesh. */
  wide: number;
  flesh: number;
}

/** Bones are those of somebody 1.70 m tall, scaled up. */
export const K = 1.8 / 1.7;
export const pick = <T>(c: Ctx, far: T, mid: T, near: T): T => [far, mid, near][c.level]!;
/** Smallest way from angle b to angle a. */
export const off = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/**
 * A sheet over a list of rows: `u` runs 0..1, `row` is the listed value, `j` its number. `uv` gives s and v in metres,
 * `flip` as in Mould.
 */
export function rows(
  c: Ctx,
  region: Region,
  nu: number,
  list: readonly number[],
  o: {
    closed?: boolean;
    flip?: boolean;
    at(u: number, row: number, out: P3): void;
    uv(u: number, row: number): readonly [number, number];
    pull(u: number, row: number, p: P3): Pull;
  },
): void {
  const nv = list.length - 1;
  const of = (v: number): number => list[Math.round(v * nv)]!;
  c.m.shift = shiftOf(region);
  c.m.sheet({
    nu,
    nv,
    closed: o.closed ?? false,
    flip: o.flip ?? false,
    at: (u, v, out) => o.at(u, of(v), out),
    uv: (u, v) => o.uv(u, of(v)),
    pull: (u, v, p) => o.pull(u, of(v), p),
  });
}
/** n + 1 values from a to b. */
export const span = (a: number, b: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

// ---- trunk ----

/** What moves a point of the trunk; shoulders follow the arms a little. */
export function trunkPull(y: number, x: number): Pull {
  const w = chain(
    y / K,
    [bone("hips"), bone("spine"), bone("chest"), bone("neck")],
    [0, 1.02, 1.15, 1.44],
    [0, 0.07, 0.07, 0.03],
  );
  const side = Math.abs(x) / K;
  const cap = ramp(0.06, 0.15, side) * ramp(1.24, 1.38, y / K);
  const s = x < 0 ? "L" : "R";
  for (const p of w) p[1] *= 1 - cap * 0.75;
  w.push([bone(`clav${s}`), cap * 0.5], [bone(`arm${s}`), cap * 0.25 * ramp(0.12, 0.17, side)]);
  return w;
}

// ---- neck ----

/** Height, half breadth, depth in front and behind, of neck and the shoulders next to it. */
const NECK = curve([
  [1.42, 0.13, 0.076, 0.082],
  [1.47, 0.118, 0.072, 0.082],
  [1.505, 0.092, 0.063, 0.075],
  [1.53, 0.073, 0.06, 0.069],
  [1.56, 0.065, 0.058, 0.064],
  [1.6, 0.061, 0.055, 0.06],
  [1.64, 0.057, 0.052, 0.056],
  [1.675, 0.046, 0.042, 0.048],
]);
export function neck(c: Ctx): void {
  const fat = 1.05 * Math.sqrt(c.flesh);
  const list = pick(
    c,
    [1.43, 1.51, 1.675],
    [1.43, 1.47, 1.505, 1.55, 1.6, 1.675],
    [
      1.43, 1.455, 1.475, 1.49, 1.502, 1.515, 1.53, 1.548, 1.558, 1.566, 1.575, 1.59, 1.61, 1.64,
      1.675,
    ],
  );
  rows(c, Region.skin, pick(c, 8, 12, 22), list, {
    closed: true,
    flip: true,
    at(u, y, out) {
      const a = (u - 0.5) * Math.PI * 2;
      const [s, co] = [Math.sin(a), Math.cos(a)];
      const q = Math.abs(a);
      // Sternomastoid: from behind the ears down to the notch of the breastbone.
      const way = mix(0.14, 1.75, ramp(1.495, 1.63, y));
      let d = 0.005 * bump(q - way, 0.3) * ramp(1.49, 1.515, y) * ramp(1.66, 1.61, y);
      d += 0.008 * bump(a, 0.17) * bump(y - 1.566, 0.011);
      d -= 0.005 * bump(a, 0.14) * bump(y - 1.502, 0.012);
      // Collar bones.
      d += 0.006 * bump(y - 1.488 - 0.012 * q, 0.007) * ramp(0.1, 0.3, q) * ramp(1.5, 1.1, q);
      // Trapezius.
      d += 0.013 * bump(q - 2.15, 0.45) * bump(y - 1.505, 0.035);
      d -= 0.004 * bump(q - Math.PI, 0.13) * bump(y - 1.55, 0.05);
      const r = (Math.abs(s) ** 2.2 + Math.abs(co) ** 2.2) ** (-1 / 2.2);
      out[0] = s * (r * NECK(y, 1) * fat + d);
      out[1] = y;
      out[2] = 0.016 - 0.009 * ramp(1.5, 1.66, y) - co * (r * NECK(y, co > 0 ? 2 : 3) * fat + d);
    },
    uv: (u, y) => [(u - 0.5) * 0.38, y],
    pull: (_u, y, p) =>
      y < 1.5
        ? trunkPull(y, p[0])
        : chain(y, [bone("chest"), bone("neck"), bone("head")], [0, 1.5, 1.635], [0, 0.03, 0.035]),
  });
}

// ---- arms ----

/** Along the arm from the shoulder, in bone metres (wrist 0.525): half breadth outwards and fore-aft. */
const ARMS = curve([
  [-0.06, 0.035, 0.042],
  [0, 0.052, 0.058],
  [0.05, 0.057, 0.059],
  [0.11, 0.049, 0.054],
  [0.17, 0.047, 0.053],
  [0.24, 0.04, 0.045],
  [0.285, 0.039, 0.04],
  [0.335, 0.043, 0.046],
  [0.41, 0.035, 0.04],
  [0.48, 0.023, 0.031],
  [0.525, 0.019, 0.028],
  [0.57, 0.019, 0.028],
]);
/** Point beside the axis of an arm, `across` metres outwards, `along` to the front. */
export function armFrame(
  c: Ctx,
  side: number,
  s: number,
  across: number,
  along: number,
  out: P3,
): void {
  // Straight down the arm, but over the shoulder the way turns in towards the neck.
  let x = 0.158 * c.wide;
  let y = 1.372;
  let dx: number = ARM[0];
  let dy: number = ARM[1];
  if (s >= 0.04) {
    x += dx * s;
    y += dy * s;
  } else {
    x += dx * 0.04;
    y += dy * 0.04;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const at = 0.04 + ((s - 0.04) * (i + 1)) / steps;
      const down = mix(0.42, Math.asin(-ARM[1]), ramp(-0.05, 0.04, at));
      dx = Math.cos(down);
      dy = -Math.sin(down);
      x += (dx * (s - 0.04)) / steps;
      y += (dy * (s - 0.04)) / steps;
    }
  }
  out[0] = side * (x * K - dy * across);
  out[1] = y * K + dx * across;
  out[2] = 0.01 * K - along;
}
/** The bare arm, `more` metres outside; `a` from the outside to the front. */
export function armPoint(c: Ctx, side: number, s: number, a: number, more: number, out: P3): void {
  const bulge = (at: number, long: number, where: number, broad: number): number =>
    bump(s - at, long) * bump(off(a, where), broad);
  const d =
    1.35 *
    (0.006 * bulge(0.075, 0.05, 0, 1.3) +
      0.008 * bulge(0.17, 0.055, 2.0, 0.75) +
      0.007 * bulge(0.14, 0.065, -1.9, 0.85) -
      0.003 * bulge(0.14, 0.04, 0.4, 0.35) +
      0.006 * bulge(0.325, 0.045, 0.9, 0.7) +
      0.005 * bulge(0.345, 0.05, 3.0, 0.9) +
      0.007 * bulge(0.283, 0.018, -1.6, 0.5) -
      0.004 * bulge(0.29, 0.022, 1.9, 0.6) +
      0.0022 * (bulge(0.49, 0.035, 2.55, 0.16) + bulge(0.49, 0.035, 3.05, 0.16)) +
      0.0035 * bulge(0.512, 0.012, -1.1, 0.35));
  const w = c.flesh ** 0.5;
  armFrame(
    c,
    side,
    s,
    (ARMS(s, 1) * w + d + more) * Math.cos(a),
    (ARMS(s, 2) * w + d + more) * Math.sin(a),
    out,
  );
}
export function armPull(side: number, s: number, twist: boolean): Pull {
  const e = side < 0 ? "L" : "R";
  const [clav, up, fore, tw, hand] = ["clav", "arm", "fore", "twist", "hand"].map((n) =>
    bone(n + e),
  );
  return twist
    ? chain(
        s,
        [clav!, up!, fore!, tw!, hand!],
        [0, 0.015, 0.28, 0.4, 0.53],
        [0, 0.055, 0.045, 0.06, 0.02],
      )
    : chain(s, [clav!, up!, fore!, tw!], [0, 0.015, 0.28, 0.4], [0, 0.055, 0.045, 0.06]);
}

export function arms(c: Ctx): void {
  // Sleeves reach 4 cm over the skin.
  const from = c.kind.sleeves - 0.045;
  const n = pick(c, 2, 4, 16);
  const list = span(from, 0.535, from > 0.4 ? pick(c, 1, 2, 5) : n);
  for (const side of [-1, 1])
    rows(c, Region.skin, pick(c, 6, 8, 16), list, {
      closed: true,
      flip: side > 0,
      at: (u, s, out) => armPoint(c, side, s, (u - 0.5) * Math.PI * 2, 0, out),
      uv: (u, s) => [(u - 0.5) * 0.26, s * K],
      pull: (_u, s) => armPull(side, s, true),
    });
}

// ---- hands ----

export function hands(c: Ctx): void {
  const glove = c.kind.gloves;
  const region = glove ? Region.glove : Region.skin;
  const more = glove ? 0.006 : 0;
  const mitten = c.level === 0;
  for (const side of [-1, 1]) {
    const e = side < 0 ? "L" : "R";
    const hand = bone(`hand${e}`);
    const wrist = 0.525;
    const place = (s: number, across: number, depth: number, out: P3): void => {
      out[0] = side * (0.158 * c.wide + ARM[0] * s - ARM[1] * depth) * K;
      out[1] = (1.372 + ARM[1] * s + ARM[0] * depth) * K;
      out[2] = (0.01 - across) * K;
    };
    const wristPull = (s: number): Pull => {
      const w = ramp(-0.02, 0.02, s);
      return [
        [bone(`twist${e}`), 1 - w],
        [hand, w],
      ];
    };
    const list = mitten
      ? [-0.012, 0.05, 0.11, 0.17]
      : pick(
          c,
          [],
          [-0.012, 0.02, 0.06, 0.092, 0.102],
          [-0.012, 0.004, 0.02, 0.036, 0.052, 0.068, 0.082, 0.09, 0.097, 0.104],
        );
    rows(c, region, pick(c, 6, 8, 16), list, {
      closed: true,
      flip: side > 0,
      at(u, s, out) {
        const a = u * Math.PI * 2;
        const t = s / (mitten ? 0.17 : 0.098);
        const wide = mix(0.027, 0.041, ramp(-0.05, 0.75, t)) + more;
        const deep = mix(0.0195, 0.012, ramp(0.1, 1, t)) + more;
        const end = Math.sqrt(Math.max(0.05, 1 - Math.max(0, (t - 0.84) / 0.24) ** 2));
        const co = Math.cos(a);
        const q = Math.sin(a);
        // Ball of the thumb and the heel of the hand, on the palm; knuckles on the back.
        const ball =
          0.01 * bump(t - 0.34, 0.26) * Math.max(0, -co) * (q > 0 ? 1 : 0.25) +
          0.004 * bump(t - 0.3, 0.25) * Math.max(0, -co) * Math.max(0, -q);
        const knuckle = co > 0 ? 0.0032 * bump(t - 0.93, 0.08) * (0.4 + 0.6 * Math.cos(q * 10)) : 0;
        place(
          wrist + s,
          q * (wide * end + (q > 0 ? 0.007 * bump(t - 0.3, 0.2) : 0)) + 0.004 * t,
          co * (deep * (0.35 + 0.65 * end) + ball) + knuckle,
          out,
        );
      },
      uv: (u, s) => [(u - 0.5) * 0.19, 0.55 + s],
      pull: (_u, s) => wristPull(s),
    });
    if (glove) {
      // The strap around the wrist.
      rows(c, Region.trim, pick(c, 6, 8, 16), [0.035, 0.028, -0.005, -0.012], {
        closed: true,
        flip: side < 0,
        at(u, s, out) {
          const a = u * Math.PI * 2;
          const thick = s === 0.035 || s === -0.012 ? 0 : 0.006;
          place(wrist - 0.01 + s, Math.sin(a) * (0.03 + thick), Math.cos(a) * (0.022 + thick), out);
        },
        uv: (u, s) => [(u - 0.5) * 0.18, clamp((s + 0.012) / 0.047)],
        pull: (_u, s) => wristPull(s - 0.01),
      });
    }
    if (mitten) continue;
    for (const f of FINGERS) finger(c, side, f, region, hand);
  }
}

function finger(c: Ctx, side: number, f: string, region: Region, hand: number): void {
  const e = side < 0 ? "L" : "R";
  const [b1, b2] = [bone(`${f}1${e}`), bone(`${f}2${e}`)];
  const base = c.rest.slice(b1 * 3, b1 * 3 + 3);
  const mid = c.rest.subarray(b2 * 3, b2 * 3 + 3);
  const d = [mid[0]! - base[0]!, mid[1]! - base[1]!, mid[2]! - base[2]!];
  const half = Math.hypot(...d);
  const [dx, dy, dz] = d.map((x) => x / half) as P3;
  const glove = c.kind.gloves;
  const fat =
    ((f === "thumb" ? 0.0112 : f === "little" ? 0.0078 : 0.0092) + (glove ? 0.0035 : 0)) * K;
  // Out of the back of the hand, and across.
  const nx = -ARM[1] * side;
  const ny = ARM[0];
  const [cx, cy, cz] = [ny * dz, -nx * dz, nx * dy - ny * dx];
  const point = (t: number, a: number, more: number, out: P3): void => {
    const s = t * half * 2;
    const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
    const joint = 1 + 0.12 * bump(t - 0.5, 0.06) + 0.08 * bump(t - 0.77, 0.05);
    const r = fat * mix(1.08, 0.8, clamp(t)) * joint * Math.max(tip, 0.04) + more;
    const [co, q] = [Math.cos(a), Math.sin(a)];
    out[0] = base[0]! + dx * s + (nx * co + cx * q) * r;
    out[1] = base[1]! + dy * s + (ny * co + cy * q) * r;
    out[2] = base[2]! + dz * s + cz * q * r;
  };
  const pull = (t: number): Pull => {
    const [h, w] = [ramp(-0.12, 0.1, t), ramp(0.4, 0.6, t)];
    return [
      [hand, 1 - h],
      [b1, h * (1 - w)],
      [b2, h * w],
    ];
  };
  const list = pick(c, [], [-0.15, 0.5, 0.88, 1], [-0.18, 0.1, 0.36, 0.5, 0.62, 0.77, 0.92, 1]);
  rows(c, region, pick(c, 4, 4, 7), list, {
    closed: true,
    flip: true,
    at: (u, t, out) => point(t, u * Math.PI * 2, 0, out),
    uv: (u, t) => [(u - 0.5) * 0.06, 0.65 + t * 0.08],
    pull: (_u, t) => pull(t),
  });
  if (c.level < 2 || glove) return;
  // The nail: a small raised plate.
  rows(c, Region.skin, 2, [0.76, 0.86, 0.945], {
    flip: true,
    at: (u, t, out) =>
      point(t, (u - 0.5) * 1.5, u === 0.5 ? 0.0016 : t === 0.86 ? 0.0004 : 0.0001, out),
    uv: (u, t) => [u * 0.012, t * 0.08],
    pull: (_u, t) => pull(t),
  });
}

// ---- legs ----

/** Height, half breadth, depth in front and behind of the bare leg. */
const LEGS = curve([
  [0.02, 0.034, 0.035, 0.04],
  [0.11, 0.033, 0.035, 0.04],
  [0.17, 0.035, 0.037, 0.044],
  [0.24, 0.043, 0.04, 0.055],
  [0.33, 0.053, 0.044, 0.066],
  [0.4, 0.054, 0.047, 0.06],
  [0.46, 0.047, 0.045, 0.048],
  [0.51, 0.052, 0.053, 0.048],
  [0.56, 0.053, 0.054, 0.051],
  [0.63, 0.063, 0.065, 0.062],
  [0.72, 0.075, 0.077, 0.074],
  [0.82, 0.083, 0.085, 0.09],
  [0.95, 0.087, 0.09, 0.104],
]);
/** Middle of the leg at a height. */
export const legX = (y: number): number => 0.0911 * (1 + 0.04 * ramp(0.93, 0.1, y));
export const legZ = (y: number): number =>
  0.005 - 0.014 * bump(y - 0.513, 0.2) + 0.008 * ramp(0.42, 0.1, y);
/** The bare leg, `more` metres outside; `a` from the outside to the front. */
export function legPoint(c: Ctx, side: number, y: number, a: number, more: number, out: P3): void {
  const bulge = (at: number, long: number, where: number, broad: number): number =>
    bump(y - at, long) * bump(off(a, where), broad);
  const front = Math.PI / 2;
  const d =
    // Calf: two heads, and the furrow between them.
    0.012 * bulge(0.335, 0.05, -2.2, 0.6) +
    0.01 * bulge(0.36, 0.045, -0.95, 0.55) -
    0.003 * bulge(0.33, 0.06, -front, 0.18) +
    // Kneecap, its tendon, the hollow behind with its two strings.
    0.011 * bulge(0.525, 0.022, front, 0.4) +
    0.004 * bulge(0.48, 0.022, front, 0.25) -
    0.006 * bulge(0.51, 0.03, -front, 0.32) +
    0.004 * (bulge(0.54, 0.05, -0.85, 0.18) + bulge(0.54, 0.05, -2.3, 0.18)) +
    // Thigh.
    0.01 * bulge(0.59, 0.038, 2.2, 0.5) +
    0.007 * bulge(0.69, 0.09, 0.45, 0.6) +
    0.005 * bulge(0.71, 0.09, 1.55, 0.35) -
    0.003 * bulge(0.67, 0.1, 1.0, 0.18) +
    0.005 * bulge(0.118, 0.016, 0, 0.35) +
    0.006 * bulge(0.128, 0.016, Math.PI, 0.35) +
    0.0025 * bulge(0.3, 0.12, 1.85, 0.22);
  const w = Math.sqrt(c.flesh);
  const s = Math.sin(a);
  const half = LEGS(y, 1) * w + d + more;
  // Thighs touch, but do not reach into each other.
  out[0] = side * Math.max(0.003, legX(y) + Math.cos(a) * half);
  out[1] = y;
  out[2] = legZ(y) - s * (LEGS(y, s > 0 ? 2 : 3) * w + d + more);
}
export function legPull(side: number, y: number): Pull {
  const e = side < 0 ? "L" : "R";
  return chain(
    -y,
    [bone("hips"), bone(`thigh${e}`), bone(`shin${e}`), bone(`foot${e}`)],
    [0, -0.925, -0.513, -0.105],
    [0, 0.07, 0.05, 0.025],
  );
}

export function legs(c: Ctx): void {
  const low = c.kind.socks - 0.045;
  const list = pick(
    c,
    [low, 0.53, 0.66],
    [low, 0.47, 0.515, 0.55, 0.6, 0.66],
    [low, 0.445, 0.47, 0.49, 0.505, 0.518, 0.53, 0.545, 0.565, 0.59, 0.62, 0.66],
  );
  for (const side of [-1, 1])
    rows(c, Region.skin, pick(c, 8, 10, 18), list, {
      closed: true,
      flip: side < 0,
      // Drawn in under sock and shorts, so that it does not show through.
      at: (u, y, out) =>
        legPoint(
          c,
          side,
          y,
          (u - 0.5) * Math.PI * 2,
          y < c.kind.socks - 0.01 ? -0.004 : -0.014 * ramp(0.565, 0.595, y),
          out,
        ),
      uv: (u, y) => [(u - 0.5) * 0.36, y],
      pull: (_u, y) => legPull(side, y),
    });
}
