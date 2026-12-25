/**
 * What people wear, shaped around the bones of the rest pose. Lengths are for a body of 1.70 m and scale with it.
 * Folds are part of the shape; the weave is in the texture.
 */
import {
  bump,
  chain,
  clamp,
  curve,
  folds,
  mix,
  type Mould,
  noise,
  type P3,
  type Pull,
  ramp,
} from "@vektor/people";
import { ARM, bone, type Build, COLUMNS, FINGERS, ROWS, TAIL } from "@vektor/people";

/** The body to dress. */
export interface Body {
  build: Build;
  rest: Float32Array;
  /** 1 for the close view, less for fewer triangles. */
  fine: number;
  /** Makes folds differ from one person to the next. */
  seed: number;
}

const cells = (b: Body, n: number, least = 4): number => Math.max(least, Math.round(n * b.fine));
const scaleOf = (b: Body): number => b.build.height / 1.7;
const B = Object.fromEntries(
  ["hips", "spine", "chest", "neck", "head"].map((n) => [n, bone(n)]),
) as Record<"hips" | "spine" | "chest" | "neck" | "head", number>;
const HEM = Array.from({ length: COLUMNS }, (_, c) =>
  Array.from({ length: ROWS }, (_row, r) => bone(`hem${c}_${r}`)),
);

/** Trunk: height, half breadth, depth in front, depth behind, all of the body itself. */
const TRUNK = curve([
  [0.78, 0.165, 0.098, 0.108],
  [0.88, 0.172, 0.104, 0.122],
  [0.96, 0.163, 0.1, 0.112],
  [1.06, 0.132, 0.09, 0.084],
  [1.16, 0.137, 0.097, 0.09],
  [1.26, 0.153, 0.112, 0.103],
  [1.34, 0.162, 0.1, 0.108],
  [1.39, 0.163, 0.078, 0.096],
  [1.425, 0.128, 0.062, 0.076],
  [1.455, 0.062, 0.054, 0.052],
  [1.5, 0.052, 0.05, 0.05],
]);

/** Point on the trunk at an angle from the front to the right, `off` metres outside it. */
export function trunk(b: Body, y: number, a: number, off: number, out: P3): void {
  const { build } = b;
  const k = scaleOf(b);
  const s = Math.sin(a);
  const c = Math.cos(a);
  const flesh = Math.sqrt(build.weight);
  const wide = mix(build.hips, build.shoulders, ramp(0.95, 1.25, y));
  const x = TRUNK(y, 1) * wide * (y > 1.4 ? 1 : flesh) + off;
  const belly = build.belly * bump(y - 1.02, 0.17) * Math.max(0, c);
  const bust = build.bust * bump(y - 1.255, 0.07) * Math.max(0, c) * bump(Math.abs(a) - 0.52, 0.5);
  const z = (c > 0 ? TRUNK(y, 2) : TRUNK(y, 3)) * flesh + off;
  // Rounder than a box, squarer than an egg.
  const n = 2.35;
  const r = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
  out[0] = s * r * x * k;
  out[1] = y * k;
  out[2] = (-c * (r * z + belly + bust) + spine(y)) * k;
}
/** The back is not straight: how far behind the hips the middle of the trunk lies. */
const spine = (y: number): number =>
  0.012 * ramp(0.95, 1.3, y) + 0.012 * ramp(1.3, 1.45, y) - 0.008 * bump(y - 1.05, 0.1);

/** What moves a point of the trunk; shoulders follow the arms a little. */
function trunkPull(b: Body, y: number, x: number): Pull {
  const k = scaleOf(b);
  const w = chain(
    y,
    [B.hips, B.spine, B.chest, B.neck],
    [0, 1.02, 1.15, 1.44],
    [0, 0.07, 0.07, 0.03],
  );
  const side = Math.abs(x) / k;
  const cap = ramp(0.06, 0.15, side) * ramp(1.24, 1.38, y);
  const s = x < 0 ? "L" : "R";
  for (const p of w) p[1] *= 1 - cap * 0.75;
  w.push([bone(`clav${s}`), cap * 0.5], [bone(`arm${s}`), cap * 0.25 * ramp(0.12, 0.17, side)]);
  return w;
}

/** Cloth below the belt follows the hem's columns. */
function hemPull(y: number, a: number, top = 0.95): Pull {
  // Columns run from the front to the left; `a` runs to the right.
  const c = ((((-a / (Math.PI * 2)) * COLUMNS - 0.5) % COLUMNS) + COLUMNS) % COLUMNS;
  const i = Math.floor(c);
  const f = c - i;
  const free = ramp(top + 0.02, top - 0.08, y);
  const row = clamp((0.93 - y) / 0.17, 0, ROWS - 0.001);
  const out: Pull = [[B.hips, 1 - free]];
  for (const [column, w] of [
    [i % COLUMNS, 1 - f],
    [(i + 1) % COLUMNS, f],
  ] as const) {
    const r = Math.floor(row);
    const t = row - r;
    // Bone r turns what hangs below its joint: soft over the joints.
    const s = ramp(0, 0.45, t);
    out.push([HEM[column]![r]!, w * free * s]);
    out.push([r > 0 ? HEM[column]![r - 1]! : B.hips, w * free * (1 - s)]);
  }
  return out;
}

export interface Coat {
  /** Height of the hem, metres above the ground. */
  hem: number;
  /** Room between body and cloth. */
  loose: number;
  /** How far the skirt swings out at the hem. */
  flare: number;
  /** Half the gap in front at the hem, radians; 0: closed, a dress. */
  open: number;
  belt: boolean;
  /** Height where it begins. Default at the neck. */
  top?: number;
  /** How deep the folds of the skirt are. */
  pleats: number;
  thick?: number;
}

/** Coat, dress, smock or skirt: one cloth around the trunk from the neck to the hem. */
/** A point of a coat or skirt at a height and an angle, `out` metres outside of it. */
function shell(b: Body, c: Coat, y: number, a: number, more: number, out: P3): void {
  const k = scaleOf(b);
  const { seed } = b;
  let off = more + c.loose * (0.55 + 0.45 * ramp(1.44, 1.3, y));
  if (c.belt) off -= (c.loose - 0.006) * bump(y - 1.045, 0.05);
  const low = ramp(0.97, c.hem, y);
  const yy = Math.max(y, 0.86);
  trunk(b, yy, a, off + c.flare * low, out);
  out[1] = y * k;
  // Hip and thigh carry the cloth; below it falls.
  const n = Math.hypot(out[0], out[2]) || 1;
  const [dx, dz] = [out[0] / n, out[2] / n];
  let d = 0;
  if (y < 1.0) {
    const p = c.pleats * ramp(1.0, 0.72, y);
    const w = noise((a / (Math.PI * 2)) * 11, y * 1.1, seed, 11);
    const fine = noise((a / (Math.PI * 2)) * 23, y * 1.6, seed + 1, 23);
    d += p * (0.042 * w + 0.017 * fine);
    // The deep fold behind that lets her walk.
    if (c.open) d -= 0.05 * bump(Math.abs(a - Math.PI), 0.1) * ramp(0.92, 0.7, y);
    // Gathers right under the belt.
    if (c.belt)
      d += 0.006 * c.pleats * bump(y - 0.96, 0.07) * noise((a / 6.2832) * 44, y * 3, seed + 2, 44);
  } else {
    if (c.belt) d += 0.0065 * bump(y - 1.1, 0.055) * noise((a / 6.2832) * 30, y * 5, seed + 3, 30);
    // Drag folds: from the shoulders to the waist, across the small of the back, under the arms.
    const side = Math.sin(a);
    const slant = noise(side * 5 + (y - 1.1) * 7 * Math.sign(side), y * 4, seed + 4);
    d += 0.013 * slant * ramp(1.4, 1.28, y);
    d +=
      0.011 * (folds(noise(a * 1.3 + 9, y * 11 + side * 1.4, seed + 5)) - 0.4) * ramp(1.3, 1.12, y);
  }
  out[0] += dx * d * k;
  out[2] += dz * d * k;
}
export function mouldCoat(m: Mould, b: Body, c: Coat): void {
  const k = scaleOf(b);
  const top = c.top ?? 1.465;
  const { seed } = b;
  const overlap = c.open > 0 ? 0.16 : 0;
  // Heights of the rows, closer together at waist and shoulders.
  const rowAt = (v: number): number => top + (c.hem - top) * v;
  const angle = (u: number, y: number): number => {
    // Buttoned down to the hips, open below.
    const gap = c.open * ramp(0.93, c.hem, y) ** 1.2;
    const from = -overlap * (1 - ramp(0.95, 0.8, y)) + gap;
    const to = Math.PI * 2 + overlap * 0.5 * (1 - ramp(0.95, 0.8, y)) - gap;
    return mix(from, to, u);
  };
  const at = (u: number, v: number, out: P3): void => {
    const y = rowAt(v);
    const a = c.open > 0 ? angle(u, y) : u * Math.PI * 2;
    let off = 0;
    // The side that lies on top.
    if (overlap)
      off += 0.007 * ramp(0.35, 0, u) + 0.004 * bump(u - 0.004, 0.006) * ramp(1.5, 1.4, y);
    shell(b, c, y, a, off, out);
    // An uneven hem.
    out[1] += 0.007 * noise(a * 2.2, 3, seed + 6) * ramp(0.97, c.hem, y) * k;
  };
  m.sheet({
    nu: cells(b, 132, 16),
    nv: cells(b, 78, 10),
    closed: c.open === 0,
    at,
    flip: false,
    pull(u, v, p) {
      const y = rowAt(v);
      const a = c.open > 0 ? angle(u, y) : u * Math.PI * 2;
      return y < 1.0 ? hemPull(y, a) : trunkPull(b, y, p[0]);
    },
    thick: (c.thick ?? 0.004) * k,
    rim: c.open > 0 ? ["u0", "u1", "v1"] : ["v1"],
  });
}

/** Flaps, plackets and pockets: a small sheet a little outside the coat. Angles from the front to the right. */
export function mouldPatch(
  m: Mould,
  b: Body,
  p: { y0: number; y1: number; a0: number; a1: number; off: number; thick?: number },
): void {
  m.sheet({
    nu: cells(b, 10, 2),
    nv: cells(b, 10, 2),
    at(u, v, out) {
      const y = mix(p.y1, p.y0, v);
      trunk(
        b,
        Math.max(y, 0.86),
        mix(p.a0, p.a1, u),
        p.off + 0.0016 * noise(u * 3, v * 3, b.seed + 9),
        out,
      );
      out[1] = (y - 0.004 * Math.sin(u * Math.PI) * v) * scaleOf(b);
    },
    pull: (u, v, at) => {
      const y = mix(p.y1, p.y0, v);
      return y < 1.0 ? hemPull(y, mix(p.a0, p.a1, u)) : trunkPull(b, y, at[0]);
    },
    thick: p.thick ?? 0.004,
    rim: ["u0", "u1", "v0", "v1"],
  });
}

/** A ring around the trunk: belt, apron string, sash. `drop` lowers one side. */
export function mouldBelt(
  m: Mould,
  b: Body,
  p: { y: number; high: number; off: number; drop?: number; thick?: number },
): void {
  const k = scaleOf(b);
  m.sheet({
    nu: cells(b, 64, 12),
    nv: 3,
    closed: true,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const y = p.y + (0.5 - v) * p.high - (p.drop ?? 0) * Math.sin(a);
      trunk(b, y, a, p.off + 0.0025 * Math.sin(v * Math.PI), out);
      out[1] = y * k;
    },
    pull: (_u, _v, at) => trunkPull(b, at[1] / k, 0),
    thick: p.thick ?? 0.004,
    rim: ["v0", "v1"],
  });
}

/** Half breadth and depths of the trunk with everything on it. */
const HALF = (b: Body, y: number): number =>
  TRUNK(y, 1) *
  mix(b.build.hips, b.build.shoulders, ramp(0.95, 1.25, y)) *
  Math.sqrt(b.build.weight);

/** A strap from one shoulder (-1 left, 1 right) to the other hip. */
export function mouldStrap(
  m: Mould,
  b: Body,
  p: { from: 1 | -1; wide: number; off: number; low?: number },
): void {
  const k = scaleOf(b);
  const low = p.low ?? 0.985;
  const line = (t: number, back: boolean, shift: number, out: P3): void => {
    // t: 0 on the shoulder, 1 at the hip.
    const y = mix(1.408, low, t);
    const wide = HALF(b, y) + p.off;
    const x = p.from * mix(0.092, -wide, t ** 0.92);
    const a = Math.asin(clamp(x / wide, -1, 1));
    trunk(b, y, back ? Math.PI - a : a, p.off, out);
    // The strip lies across its own direction.
    out[0] += p.from * shift * 0.8 * k;
    out[1] += shift * 0.6 * k * ramp(0.02, 0.15, t);
  };
  const other: P3 = [0, 0, 0];
  m.sheet({
    nu: cells(b, 84, 18),
    nv: 2,
    closed: true,
    flip: p.from < 0,
    at(u, v, out) {
      const shift = (v - 0.5) * p.wide;
      if (u < 0.46) line(Math.sin((u / 0.46) * Math.PI * 0.5) ** 1.1, false, shift, out);
      else if (u < 0.92)
        line(Math.sin(((0.92 - u) / 0.46) * Math.PI * 0.5) ** 1.1, true, shift, out);
      else {
        // Over the shoulder, from behind to the front.
        const t = (u - 0.92) / 0.08;
        line(0, true, shift, out);
        line(0, false, shift, other);
        for (let c = 0; c < 3; c++) out[c] = mix(out[c]!, other[c]!, t);
        out[1] += 0.03 * Math.sin(t * Math.PI) ** 0.7 * k;
      }
    },
    pull: (_u, _v, at) => trunkPull(b, at[1] / k, at[0] * 0.8),
    thick: 0.004,
    rim: ["v0", "v1"],
  });
}

export interface Sleeve {
  loose: number;
  /** Where it ends along the arm: 0.525 is the wrist. */
  to: number;
  /** 0 .. 1 */
  folds: number;
  cuff?: number;
}
/** Along the arm from the shoulder: half breadth and half depth of the arm itself. */
const LIMB = curve([
  [-0.05, 0.036, 0.042],
  [0.0, 0.047, 0.053],
  [0.06, 0.046, 0.052],
  [0.16, 0.041, 0.045],
  [0.27, 0.036, 0.039],
  [0.33, 0.037, 0.039],
  [0.43, 0.029, 0.031],
  [0.52, 0.023, 0.028],
  [0.56, 0.023, 0.028],
]);
/** Frame around the arm at `s` metres from the shoulder: `a` from the outside to the front. */
function arm(b: Body, side: number, s: number, a: number, out: P3, off: number, squash = 1): void {
  const k = scaleOf(b);
  const w = Math.sqrt(b.build.weight);
  const [ca, sa] = [Math.cos(a), Math.sin(a)];
  const across = (LIMB(s, 1) * w + off) * ca * squash;
  const along = (LIMB(s, 2) * w + off) * sa;
  // Straight down the arm, but over the shoulder the way turns in towards the neck.
  let x = 0.158 * b.build.shoulders;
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
      const down = mix(0.12, Math.asin(-ARM[1]), ramp(-0.05, 0.04, at));
      dx = Math.cos(down);
      dy = -Math.sin(down);
      x += (dx * (s - 0.04)) / steps;
      y += (dy * (s - 0.04)) / steps;
    }
  }
  out[0] = side * (x - dy * across) * k;
  out[1] = (y + dx * across) * k;
  out[2] = (0.01 - along) * k;
}
function armPull(side: number, s: number, twist = true): Pull {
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

export function mouldSleeves(m: Mould, b: Body, c: Sleeve): void {
  for (const side of [-1, 1]) {
    const seed = b.seed + (side < 0 ? 40 : 60);
    m.sheet({
      nu: cells(b, 30, 8),
      nv: cells(b, 74, 9),
      closed: true,
      flip: side > 0,
      at(u, v, out) {
        const s = mix(-0.06, c.to, v);
        const a = u * Math.PI * 2;
        const elbow = bump(s - 0.28, 0.075);
        const wrist = ramp(c.to - 0.13, c.to - 0.02, s);
        // Rings of cloth pushed together above the wrist and in the elbow, spirals along the upper arm.
        const ring = folds(noise(a * 0.6 + s * 6, s * 34 + 1.6 * Math.cos(a), seed));
        const spiral = noise(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3 + s * 13, seed + 1);
        let d =
          c.folds *
          (0.017 * (ring - 0.35) * (0.25 + elbow * (0.5 - 0.5 * Math.sin(a)) + wrist * 0.8));
        d += c.folds * 0.012 * spiral * ramp(0.03, 0.13, s);
        // Round over the shoulder, tucked in at the armpit.
        const cap = ramp(0.03, -0.06, s);
        let off = c.loose * (1 - 0.5 * cap) + d * (1 - cap) - 0.02 * cap * cap;
        if (c.cuff && s > c.to - c.cuff) off += 0.005;
        arm(b, side, s, a, out, off);
      },
      pull: (_u, v) => armPull(side, mix(-0.06, c.to, v), false),
      thick: 0.004,
      rim: ["v1"],
    });
  }
}

/** Bare forearms, when sleeves are rolled up. */
export function mouldArms(m: Mould, b: Body, from: number): void {
  for (const side of [-1, 1])
    m.sheet({
      nu: cells(b, 16, 6),
      nv: cells(b, 18, 4),
      closed: true,
      flip: side > 0,
      at: (u, v, out) => arm(b, side, mix(from, 0.535, v), u * Math.PI * 2, out, 0),
      pull: (_u, v) => armPull(side, mix(from, 0.535, v)),
    });
}

/** Hands: a palm and five fingers. `off` thickens them for a glove, `tips` leaves the fingertips bare. */
export function mouldHands(
  m: Mould,
  b: Body,
  off = 0,
  part: "all" | "glove" | "tips" = "all",
): void {
  const k = scaleOf(b);
  for (const side of [-1, 1]) {
    const e = side < 0 ? "L" : "R";
    const hand = bone(`hand${e}`);
    const wrist = 0.525;
    const place = (s: number, across: number, depth: number, out: P3): void => {
      const x = 0.158 * b.build.shoulders + ARM[0] * s - ARM[1] * depth;
      const y = 1.372 + ARM[1] * s + ARM[0] * depth;
      out[0] = side * x * k;
      out[1] = y * k;
      out[2] = (0.01 - across) * k;
    };
    if (part !== "tips")
      m.sheet({
        nu: cells(b, 24, 6),
        nv: cells(b, 16, 4),
        closed: true,
        flip: side > 0,
        at(u, v, out) {
          const a = u * Math.PI * 2;
          const s = mix(part === "glove" ? -0.05 : -0.012, 0.102, v);
          const t = s / 0.095;
          const wide = mix(0.026, 0.0405, ramp(-0.05, 0.75, t)) + off;
          const deep = mix(0.0195, 0.0125, ramp(0.1, 1, t)) + off;
          const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.22) ** 2));
          const c = Math.cos(a);
          const q = Math.sin(a);
          const ball = 0.009 * bump(t - 0.32, 0.28) * Math.max(0, q) * (c < 0 ? 1 : 0.3);
          // Knuckles on the back, cloth pushed together at the wrist of a glove.
          const knuckle =
            c > 0 ? 0.0026 * bump(t - 0.94, 0.08) * (0.5 + 0.5 * Math.cos(q * 11)) : 0;
          const cuff =
            part === "glove"
              ? 0.004 * ramp(-0.05, -0.4, t) + 0.0015 * Math.sin(t * 40) * ramp(0.1, -0.1, t)
              : 0;
          place(
            wrist + s,
            q * (wide * end + cuff) + 0.004 * t,
            c * (deep * (0.35 + 0.65 * end) + ball + cuff) + knuckle,
            out,
          );
        },
        pull(_u, v) {
          const s = mix(part === "glove" ? -0.05 : -0.012, 0.102, v);
          const w = ramp(-0.02, 0.02, s);
          return [
            [bone(`twist${e}`), 1 - w],
            [hand, w],
          ];
        },
        ...(part === "glove" && { thick: 0.002, rim: ["v0"] as const }),
      });
    for (const f of FINGERS) {
      const [b1, b2] = [bone(`${f}1${e}`), bone(`${f}2${e}`)];
      const thumb = f === "thumb";
      const base = b.rest.subarray(b1 * 3, b1 * 3 + 3);
      const mid = b.rest.subarray(b2 * 3, b2 * 3 + 3);
      const dir = [mid[0]! - base[0]!, mid[1]! - base[1]!, mid[2]! - base[2]!];
      const half = Math.hypot(...dir);
      const [dx, dy, dz] = dir.map((d) => d / half) as P3;
      const fat = (thumb ? 0.0102 : f === "little" ? 0.0072 : 0.0086) * k + off * k;
      // Out of the back of the hand, and across.
      const nx = -ARM[1] * side;
      const ny = ARM[0];
      const [cx, cy, cz] = [ny * dz, -nx * dz, nx * dy - ny * dx];
      const from = part === "tips" ? 0.42 : -0.18;
      const to = part === "glove" ? 0.5 : 1;
      m.sheet({
        nu: cells(b, 12, 5),
        nv: cells(b, 16, 4),
        closed: true,
        flip: true,
        at(u, v, out) {
          const a = u * Math.PI * 2;
          const t = mix(from, to, v);
          const s = t * half * 2;
          const tip =
            part !== "glove" ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.88) / 0.12) ** 2)) : 1;
          const joint = 1 + 0.09 * bump(t - 0.5, 0.07) + 0.07 * bump(t - 0.78, 0.05);
          const r = fat * mix(1.06, 0.8, clamp(t)) * joint * Math.max(tip, 0.02);
          const [c, q] = [Math.cos(a), Math.sin(a)];
          out[0] = base[0]! + dx * s + (nx * c + cx * q) * r;
          out[1] = base[1]! + dy * s + (ny * c + cy * q) * r;
          out[2] = base[2]! + dz * s + cz * q * r;
        },
        pull(_u, v) {
          const t = mix(from, to, v);
          const [h, w] = [ramp(-0.12, 0.1, t), ramp(0.4, 0.6, t)];
          return [
            [hand, 1 - h],
            [b1, h * (1 - w)],
            [b2, h * w],
          ];
        },
        ...(part === "glove" && { thick: 0.0015, rim: ["v1"] as const }),
      });
    }
  }
}

/** Down the leg from the hip joint: height, half breadth, front, back of the leg itself. */
const LEG = curve([
  [0.02, 0.036, 0.036, 0.04],
  [0.1, 0.036, 0.037, 0.043],
  [0.2, 0.043, 0.04, 0.054],
  [0.34, 0.053, 0.046, 0.067],
  [0.45, 0.052, 0.054, 0.052],
  [0.5, 0.055, 0.057, 0.054],
  [0.62, 0.066, 0.068, 0.066],
  [0.78, 0.08, 0.082, 0.084],
  [0.86, 0.085, 0.088, 0.1],
  [0.95, 0.086, 0.088, 0.1],
]);
function legPull(side: number, y: number): Pull {
  const e = side < 0 ? "L" : "R";
  return chain(
    -y,
    [B.hips, bone(`thigh${e}`), bone(`shin${e}`), bone(`foot${e}`)],
    [0, -0.875, -0.485, -0.1],
    [0, 0.07, 0.05, 0.025],
  );
}
/** `a` from the outside to the front. */
function leg(b: Body, side: number, y: number, a: number, off: number, out: P3): void {
  const k = scaleOf(b);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const w = Math.sqrt(b.build.weight);
  const x = 0.086 * b.build.hips * (1 + 0.04 * ramp(0.88, 0.1, y));
  const mid = 0.005 - 0.013 * bump(y - 0.485, 0.2) + 0.007 * ramp(0.4, 0.1, y);
  // Thighs touch, but do not reach into each other.
  const half = LEG(y, 1) * w + off;
  out[0] = side * Math.max(0.003, x + c * half) * k;
  out[1] = y * k;
  out[2] = (mid - s * ((s > 0 ? LEG(y, 2) : LEG(y, 3)) * w + off)) * k;
}

export function mouldTrousers(
  m: Mould,
  b: Body,
  /** `tuck`: height of the boots they are stuffed into. */
  c: { loose: number; to: number; folds: number; tuck?: number; from?: number },
): void {
  for (const side of [-1, 1]) {
    const seed = b.seed + (side < 0 ? 80 : 90);
    m.sheet({
      nu: cells(b, 30, 8),
      nv: cells(b, 60, 8),
      closed: true,
      flip: side > 0,
      at(u, v, out) {
        const y = mix(c.from ?? 0.98, c.to, v);
        const a = u * Math.PI * 2;
        const back = 0.5 - 0.5 * Math.sin(a);
        const knee = bump(y - 0.47, 0.08);
        const ring = folds(noise(a * 0.6, y * 26 + 1.8 * Math.cos(a), seed)) - 0.35;
        const pull = noise(Math.cos(a) * 1.4, y * 6 + Math.sin(a) * 1.4, seed + 1);
        const d =
          c.folds *
          (0.013 * ring * (0.15 + knee * back + ramp(c.to + 0.14, c.to, y)) + 0.008 * pull);
        const tight = c.tuck ? ramp(c.tuck + 0.07, c.tuck, y) : 0;
        leg(b, side, y, a, mix(c.loose * ramp(0.95, 0.75, y) + d, 0.001, tight), out);
      },
      pull: (_u, v) => legPull(side, mix(c.from ?? 0.98, c.to, v)),
      thick: 0.003,
      rim: ["v1"],
    });
  }
}

/** Along the foot from the heel (0) to the toes (1): half breadth, height of the upper, shift inwards. */
const FOOT = curve([
  [0, 0.012, 0.052, 0],
  [0.06, 0.028, 0.075, 0],
  [0.16, 0.0345, 0.1, 0],
  [0.3, 0.034, 0.105, 0.001],
  [0.45, 0.034, 0.083, 0.003],
  [0.6, 0.04, 0.063, 0.003],
  [0.74, 0.0445, 0.051, 0.001],
  [0.87, 0.039, 0.042, -0.002],
  [0.96, 0.025, 0.033, -0.004],
  [1, 0.008, 0.02, -0.005],
]);
export interface Boot {
  /** Top of the shaft, metres; under 0.12: a shoe. */
  high: number;
  loose: number;
  /** Thickness of the sole. */
  sole: number;
}
export function mouldBoots(m: Mould, soles: Mould, b: Body, c: Boot): void {
  const k = scaleOf(b);
  const HEEL = 0.066;
  const LENGTH = 0.262;
  for (const side of [-1, 1]) {
    const e = side < 0 ? "L" : "R";
    const [foot, toe] = [bone(`foot${e}`), bone(`toe${e}`)];
    const x0 = 0.086 * b.build.hips * 1.06;
    const seed = b.seed + side * 7;
    const footPull = (t: number): Pull => {
      const w = ramp(0.62, 0.8, t);
      return [
        [foot, 1 - w],
        [toe, w],
      ];
    };
    m.sheet({
      nu: cells(b, 28, 6),
      nv: cells(b, 40, 7),
      closed: true,
      flip: side > 0,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        const t = v;
        const half = FOOT(t, 1) + 0.003;
        const top = FOOT(t, 2) + c.sole * 0.6;
        // Flat below, round above, a crease where the toes bend.
        const up = sa > 0 ? sa ** 0.85 : 0;
        const crease =
          0.0032 * bump(t - 0.63, 0.018) +
          0.0024 * bump(t - 0.69, 0.016) +
          0.002 * bump(t - 0.57, 0.02);
        const seam = 0.0016 * ramp(0.79, 0.81, t) + 0.0014 * ramp(0.24, 0.22, t);
        const wide = half * (sa > 0 ? 1 - 0.28 * sa ** 3 : 1) + seam;
        out[0] = side * (x0 + FOOT(t, 3) + ca * wide) * k;
        out[1] = (c.sole * 0.7 + up * (top - c.sole * 0.7 - crease) + seam * up) * k;
        out[2] = (HEEL - t * LENGTH) * k;
      },
      pull: (_u, v) => footPull(v),
    });
    // The shaft, soft above the ankle.
    if (c.high > 0.12)
      m.sheet({
        nu: cells(b, 28, 7),
        nv: cells(b, 34, 5),
        closed: true,
        flip: side > 0,
        at(u, v, out) {
          const a = u * Math.PI * 2;
          const y = mix(c.high, 0.062, v);
          const slack = folds(noise(a * 0.7, y * 30 + 1.4 * Math.cos(a + 1), seed)) - 0.35;
          const soft = bump(y - 0.15, 0.06);
          let off = c.loose * ramp(0.08, 0.24, y) + 0.004 + 0.009 * slack * soft;
          off += 0.004 * bump(y - c.high + 0.012, 0.012);
          // The ankle widens into the foot.
          leg(b, side, y, a, off, out);
          if (y < 0.12) out[2] -= 0.02 * ramp(0.12, 0.06, y) * Math.max(0, Math.sin(a)) * k;
        },
        pull(_u, v) {
          const y = mix(c.high, 0.062, v);
          const w = ramp(0.13, 0.085, y);
          return [
            [bone(`shin${e}`), 1 - w],
            [foot, w],
          ];
        },
        thick: 0.004,
        rim: ["v0"],
      });
    // Sole and heel.
    soles.sheet({
      nu: cells(b, 40, 10),
      nv: 5,
      closed: true,
      flip: side > 0,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const t = 0.5 - 0.5 * Math.cos(a);
        const s = Math.sin(a) >= 0 ? 1 : -1;
        const half =
          (FOOT(clamp(t, 0.012, 0.988), 1) + 0.0065) * Math.min(1, Math.abs(Math.sin(a)) * 9);
        const lift = 0.012 * ramp(0.8, 1, t);
        // Rows: middle of the upper side, edge, edge, middle of the lower side.
        const middle = v < 0.1 || v > 0.9;
        const under = v > 0.5;
        const arch = under ? 0.011 * ramp(0.27, 0.3, t) * ramp(0.62, 0.45, t) : 0;
        const w = middle ? 0 : half * (under && v > 0.7 ? 0.93 : 1);
        out[0] = side * (x0 + FOOT(t, 3) + s * w) * k;
        out[1] = (lift + (under ? arch : c.sole)) * k;
        out[2] = (HEEL + 0.004 - t * (LENGTH + 0.008)) * k;
      },
      pull(u) {
        return footPull(0.5 - 0.5 * Math.cos(u * Math.PI * 2));
      },
    });
  }
}

export interface Hat {
  brim: number;
  crown: number;
  /** How far the brim hangs in front and behind, and turns up at the sides. */
  droop: number;
  curl: number;
  /** A pinch along the top. */
  dent: number;
}
/** Felt or straw. `m` gets the hat, `band` its ribbon. */
export function mouldHat(m: Mould, band: Mould, b: Body, c: Hat): void {
  const head = bone("head");
  const size = b.build.head * scaleOf(b);
  const at = [0, b.rest[head * 3 + 1]! + 0.07 * size, b.rest[head * 3 + 2]! + 0.001];
  const [RX, RZ] = [0.0865, 0.109];
  const sit = 0.03;
  const tilt = -0.07;
  const { seed } = b;
  const put = (x: number, y: number, z: number, out: P3): void => {
    // A little back on the head.
    const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
    out[0] = at[0]! + x * size;
    out[1] = at[1]! + (sit + y * ct - z * st) * size;
    out[2] = at[2]! + (0.004 + z * ct + y * st) * size;
  };
  const shape = (a: number, r: number, y: number, out: P3): void =>
    put(Math.sin(a) * RX * r, y, -Math.cos(a) * RZ * r, out);
  m.sheet({
    nu: cells(b, 72, 14),
    nv: cells(b, 26, 6),
    closed: true,
    flip: true,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      // Up the side, over the edge, in to the middle.
      const t = v < 0.55 ? v / 0.55 : 1;
      const r =
        v < 0.55 ? 1 - 0.1 * t ** 1.5 : 0.9 * Math.cos(((v - 0.55) / 0.45) * (Math.PI / 2)) ** 0.8;
      const top = v < 0.55 ? 0 : 0.016 * Math.sin(((v - 0.55) / 0.45) * (Math.PI / 2));
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r;
      let y = c.crown * t + top - 0.004 * (1 - t);
      const high = ramp(0.45, 1, t);
      y -= c.dent * high * (0.024 * bump(x, 0.3) * ramp(0.95, 0.3, z) + 0.012 * bump(z + 0.8, 0.5));
      const pinch = 1 - 0.17 * c.dent * bump(z + 0.72, 0.4) * high * Math.abs(x) ** 0.5;
      const worn = 0.005 * noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + v * 3, seed);
      put(x * RX * pinch + worn * Math.sin(a), y + worn, z * RZ, out);
    },
    pull: () => [[head, 1]],
  });
  m.sheet({
    nu: cells(b, 84, 14),
    nv: cells(b, 14, 3),
    closed: true,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const wide = c.brim * (1 + 0.1 * Math.cos(a) + 0.05 * Math.cos(2 * a));
      const r = v * wide;
      const side = Math.sin(a) ** 2;
      const wave =
        0.011 * noise(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6, seed + 1) +
        0.004 * noise(Math.cos(a) * 4, Math.sin(a) * 4, seed + 2);
      const y =
        0.004 * (1 - v) ** 2 +
        v * v * (c.curl * side - c.droop * (1 - side) * (Math.cos(a) > 0 ? 1 : 0.8)) +
        v * wave * 1.6;
      put(Math.sin(a) * (RX - 0.004 + r), y, -Math.cos(a) * (RZ - 0.004 + r), out);
    },
    pull: () => [[head, 1]],
    thick: 0.0035,
    rim: ["v1"],
  });
  band.sheet({
    nu: cells(b, 60, 12),
    nv: 3,
    closed: true,
    flip: true,
    at(u, v, out) {
      shape(
        u * Math.PI * 2,
        1.022 - 0.01 * v,
        0.004 + v * 0.026 + 0.0015 * noise(u * 14, 0, seed, 14),
        out,
      );
    },
    pull: () => [[head, 1]],
  });
}

/** Wound twice around the neck, with folds along it, and two ends. */
export function mouldScarf(m: Mould, b: Body, c: { fat: number; ends: boolean }): void {
  const k = scaleOf(b);
  const neck = B.neck;
  const { seed } = b;
  for (let turn = 0; turn < 2; turn++)
    m.sheet({
      nu: cells(b, 22, 6),
      nv: cells(b, 72, 12),
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const w = v * Math.PI * 2;
        const tilt = turn === 0 ? 0.013 : -0.016;
        const r =
          c.fat * (0.62 + 0.14 * Math.cos(w + turn * 2.4) + 0.05 * noise(w * 1.4, turn, seed));
        const along =
          0.0052 * noise(a * 1.75, w * 0.9 + turn * 9, seed + 1) +
          0.0036 * noise(a * 3.4, w * 1.7, seed + 2);
        const across = 0.0035 * noise(a * 0.8, w * 5, seed + 3);
        const q = r + along + across;
        const puff = Math.cos(a) * q * 0.86;
        const y =
          1.4431 + turn * 0.034 + Math.sin(a) * q * 1.08 + tilt * Math.cos(w) - 0.016 * Math.cos(w);
        const rx = 0.071 + 0.006 * turn * -1 + puff;
        const rz = 0.074 - 0.005 * turn + puff;
        out[0] = Math.sin(w) * rx * k;
        out[1] = y * k;
        out[2] = (0.012 - Math.cos(w) * rz) * k;
      },
      pull: (_u, _v, p) => {
        const w = ramp(1.42, 1.5, p[1] / k);
        return [
          [B.chest, 1 - w],
          [neck, w],
        ];
      },
    });
  if (!c.ends) return;
  for (const [name, sign, length] of [
    ["scarfA", -1, 0.34],
    ["scarfB", 1, 0.29],
  ] as const) {
    const bones = Array.from({ length: TAIL }, (_, r) => bone(`${name}${r}`));
    const [x0, y0, z0] = b.rest.subarray(bones[0]! * 3, bones[0]! * 3 + 3) as unknown as P3;
    m.sheet({
      nu: cells(b, 16, 4),
      nv: cells(b, 28, 5),
      flip: sign > 0,
      at(u, v, out) {
        const wide = mix(0.024, 0.046, ramp(0, 0.6, v));
        const x = (u - 0.5) * 2;
        const fold =
          0.013 * Math.cos(x * 4.4 + 2 * noise(v * 3, 0, seed + 5)) * (1 - 0.35 * v) +
          0.005 * noise(x * 2, v * 5, seed + 6);
        out[0] = x0 + x * wide * k;
        out[1] = y0 + (0.055 - v * length) * k;
        out[2] = z0 + sign * (0.004 + fold) * k - sign * 0.014 * ramp(0.12, 0, v);
      },
      pull(_u, v) {
        const s = (v * length - 0.055) / 0.08;
        const w = bones.map(
          (q, i) => [q, Math.max(0, 1 - Math.abs(s - i - 0.4))] as [number, number],
        );
        w.push([B.chest, ramp(0.1, -0.6, s)]);
        return w;
      },
      thick: 0.006,
      rim: ["u0", "u1", "v1"],
    });
  }
}

/** Turned-down collar. */
export function mouldCollar(m: Mould, b: Body, c: { high: number; off: number }): void {
  const k = scaleOf(b);
  m.sheet({
    nu: cells(b, 60, 10),
    nv: cells(b, 14, 4),
    at(u, v, out) {
      const a = mix(0.2, Math.PI * 2 - 0.2, u);
      const front = Math.cos(a) * 0.5 + 0.5;
      // Up along the neck, over, and down on the shoulders.
      const t = v * 2;
      const tip = ramp(0, 0.07, u) * ramp(1, 0.93, u);
      const up = Math.sin(Math.min(1, v * 1.7) * Math.PI * 0.78) * c.high;
      const away =
        0.008 + (0.022 * ramp(0.35, 0.8, v) + 0.014 * ramp(0.7, 1, v)) * (0.45 + 0.55 * tip);
      const y =
        1.445 -
        0.03 * front +
        up * (1 - 0.3 * front) * (0.5 + 0.5 * tip) -
        0.022 * ramp(0.75, 1, v) * (1 + 0.6 * front);
      const r = 0.062 + c.off + away + 0.006 * noise(a * 2, t, b.seed + 12);
      out[0] = Math.sin(a) * r * 1.05 * k;
      out[1] = y * k;
      out[2] = (0.014 - Math.cos(a) * r * 0.98) * k;
    },
    pull: (_u, _v, p) => trunkPull(b, Math.min(p[1] / k, 1.43), p[0] * 0.6),
    thick: 0.004,
    rim: ["u0", "u1", "v1"],
  });
}

/** Cloth over the shoulders, or over the head and the shoulders. */
export function mouldShawl(m: Mould, b: Body, c: { low: number; off: number }): void {
  const k = scaleOf(b);
  const { seed } = b;
  m.sheet({
    nu: cells(b, 84, 14),
    nv: cells(b, 26, 6),
    at(u, v, out) {
      const a = mix(0.12, Math.PI * 2 - 0.05, u);
      const front = Math.max(0, Math.cos(a));
      const back = Math.max(0, -Math.cos(a));
      const low = c.low - 0.1 * back ** 3 - 0.12 * front ** 4;
      const y = mix(1.47, low, v);
      const s = Math.sin(a);
      // Arms carry it: as wide as the shoulders and hanging from there.
      trunk(b, Math.max(y, 1.12), a, c.off, out);
      const drape = ramp(1.42, 1.32, y) * 0.062 * Math.abs(s) ** 1.6;
      const pleat =
        0.011 * noise(a * 3.2, v * 1.3, seed + 20) + 0.006 * noise(a * 7, v * 2, seed + 21);
      const n = Math.hypot(out[0], out[2]) || 1;
      const d = (drape + pleat * ramp(0.05, 0.5, v)) * k;
      out[0] += (out[0] / n) * d;
      out[2] += (out[2] / n) * d;
      out[1] = (y - 0.012 * Math.abs(s)) * k;
    },
    pull(_u, _v, p) {
      const w = trunkPull(b, clamp(p[1] / k, 1.16, 1.4), p[0]);
      const side = ramp(0.13, 0.22, Math.abs(p[0]) / k);
      for (const q of w) q[1] *= 1 - 0.45 * side;
      w.push([bone(p[0] < 0 ? "armL" : "armR"), 0.45 * side]);
      return w;
    },
    thick: 0.005,
    rim: ["u0", "u1", "v1"],
  });
}

/** An apron: a panel in front, from the chest or the belt. */
/**
 * A cloth over the head: a headscarf, a hood, or the curtain that hangs from a hat against the light. `low`: how far
 * it comes down, metres from the crown; `off` from the skull; `face` half the gap in front, radians.
 */
export function mouldVeil(
  m: Mould,
  b: Body,
  c: { low: number; off: number; face: number; top?: number },
): void {
  const size = b.build.head * scaleOf(b);
  const head = B.head;
  const y0 = b.rest[head * 3 + 1]! + 0.19 * size;
  const z0 = b.rest[head * 3 + 2]!;
  const top = c.top ?? 0;
  m.sheet({
    nu: cells(b, 60, 12),
    nv: cells(b, 40, 8),
    at(u, v, out) {
      const down = mix(top, c.low, v);
      // Closed over the brow, open for the face.
      const gap =
        c.face * ramp(0.035, 0.1, down) * ramp(0.36, 0.24, down * (c.low > 0.3 ? 1 : 0.6));
      const a = mix(gap, Math.PI * 2 - gap, u);
      const dome = Math.sqrt(1 - (1 - Math.min(1, down / 0.11)) ** 2);
      const wide = ramp(0.2, 0.36, down);
      const fold =
        0.011 * wide * noise(a * 4, down * 3, b.seed + 70) +
        0.004 * noise(a * 2, down * 16, b.seed);
      const x = Math.sin(a) * ((0.079 + c.off) * dome + wide * 0.045 + fold);
      const back = Math.cos(a);
      const z = -back * ((0.1 + c.off) * dome + (back > 0 ? 0 : wide * 0.02) + fold);
      out[0] = x * size;
      out[1] = y0 - down * size + c.off * (1 - dome) * size;
      out[2] = z0 + (z + 0.004) * size;
    },
    pull(_u, v) {
      const w = ramp(0.2, 0.4, mix(top, c.low, v));
      return [
        [B.head, 1 - w],
        [B.neck, w * 0.4],
        [B.chest, w * 0.6],
      ];
    },
    thick: 0.003,
    rim: ["u0", "u1", "v1"],
  });
}

export function mouldApron(
  m: Mould,
  b: Body,
  /** `over`: what it is tied over. */
  c: { top: number; hem: number; off: number; over?: Coat },
): void {
  const k = scaleOf(b);
  const wide = (y: number): number => (y > 1.04 ? 0.62 : mix(1.25, 0.95, ramp(1.0, c.hem, y)));
  m.sheet({
    nu: cells(b, 40, 6),
    nv: cells(b, 40, 6),
    at(u, v, out) {
      const y = mix(c.top, c.hem, v);
      const a = (u - 0.5) * 2 * wide(y);
      const low = ramp(0.97, c.hem, y);
      const pleat =
        low *
        (0.013 * noise(a * 3, y * 1.2, b.seed + 30) + 0.006 * noise(a * 8, y * 2, b.seed + 31));
      if (c.over && y < (c.over.top ?? 2)) return shell(b, c.over, y, a, 0.018, out);
      trunk(
        b,
        Math.max(y, 0.86),
        a,
        c.off + pleat + 0.03 * low - 0.006 * bump(y - 1.045, 0.03),
        out,
      );
      out[1] = y * k;
    },
    pull(u, v, p) {
      const y = mix(c.top, c.hem, v);
      return y < 1.0 ? hemPull(y, (u - 0.5) * 2 * wide(y)) : trunkPull(b, y, p[0]);
    },
    thick: 0.003,
    rim: ["u0", "u1", "v0", "v1"],
  });
}

/** The neck, down into whatever is worn. */
export function mouldNeck(m: Mould, b: Body): void {
  const k = scaleOf(b);
  m.sheet({
    nu: cells(b, 24, 8),
    nv: cells(b, 10, 3),
    closed: true,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const y = mix(1.545, 1.4, v);
      const r = 0.05 + 0.006 * (b.build.weight - 1) + 0.016 * ramp(1.46, 1.4, y);
      out[0] = Math.sin(a) * r * k;
      out[1] = y * k;
      out[2] = (0.014 + 0.012 * v - Math.cos(a) * r * 1.03) * k;
    },
    pull: (_u, v) => [
      [B.head, ramp(0.45, 0.05, v)],
      [B.neck, 1 - ramp(0.45, 0.05, v)],
    ],
  });
}
