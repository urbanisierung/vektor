/** Hair and beards: shells of the same cap over each other, and tubes for what is tied or braided. */
import { bone, clamp, Mould, noise, type P3, type Pull, ramp } from "@vektor/people";
import type { Reach } from "./anatomy";
import { type HeadPlace, MOUTH } from "./head";
import type { Level } from "./mould";
import { type HairStyle, type Person, roll } from "./person";
import { Region, shiftOf } from "./regions";

/** Also in paint.wgsl: the crown the hair is unrolled from, tilted back, and where hair begins. */
const CROWN = 0.35;
const RADIUS = 0.092;
/** Elevation of the lowest hair at angle |az| from the front. */
const LINE: readonly (readonly [number, number])[] = [
  [0, 0.8],
  [0.35, 0.83],
  [0.62, 0.9],
  [0.85, 0.74],
  [1.05, 0.34],
  [1.27, -0.16],
  [1.39, -0.14],
  [1.5, 0.3],
  [1.8, 0.34],
  [2.03, 0.02],
  [2.25, -0.36],
  [Math.PI, -0.44],
];
export function hairline(az: number): number {
  const a = Math.abs(az);
  let k = 1;
  while (k < LINE.length - 1 && a > LINE[k]![0]) k++;
  const [a0, e0] = LINE[k - 1]!;
  const [a1, e1] = LINE[k]!;
  return e0 + (e1 - e0) * clamp((a - a0) / (a1 - a0));
}

interface Cut {
  /** Millimetres the hair stands off: on top, at the sides, at the back. */
  top: number;
  side: number;
  back: number;
  /** Millimetres by which the tips are combed: to the wearer's right, up, to the back. */
  comb?: P3;
  /** Millimetres of clumps. */
  clump?: number;
}
export const CUTS: Partial<Record<HairStyle, Cut>> = {
  buzz: { top: 4, side: 3, back: 3 },
  crop: { top: 17, side: 7, back: 7, comb: [0, -2, -9] },
  fade: { top: 22, side: 9, back: 9, comb: [3, 0, -4], clump: 2 },
  quiff: { top: 24, side: 8, back: 9, comb: [0, 6, 12] },
  curls: { top: 30, side: 17, back: 22, clump: 8 },
  afro: { top: 62, side: 48, back: 52, clump: 5 },
  parted: { top: 19, side: 11, back: 12, comb: [14, -3, 4] },
  tail: { top: 8, side: 5, back: 6, comb: [0, 0, 8] },
  bun: { top: 9, side: 5, back: 6, comb: [0, 2, 8] },
  braids: { top: 5, side: 3, back: 4 },
};

/** s and t of regions.ts for a direction of unit length. */
function unroll(x: number, y: number, z: number): [number, number] {
  const [c, w] = [Math.cos(CROWN), Math.sin(CROWN)];
  const from = Math.acos(clamp(y * c + z * w, -1, 1));
  const back = z * c - y * w;
  const l = Math.hypot(x, back) || 1;
  return [(RADIUS * from * x) / l, (RADIUS * from * back) / l];
}

/**
 * Shells of a patch of the head between two elevations, `k` eighths of the way out each. `code` tells paint.wgsl the
 * hair (0) from the beard (2); `lift` moves a point out, in metres, at share `h` of the way.
 */
function shells(
  m: Mould,
  { at, size }: HeadPlace,
  surface: Reach,
  o: {
    nu: number;
    nv: number;
    ks: readonly number[];
    code: number;
    az: number;
    closed: boolean;
    from(az: number): number;
    to(az: number): number;
    lift(h: number, az: number, el: number, v: number, d: P3, out: P3): void;
    pull(x: number, y: number, z: number): Pull;
  },
): void {
  const { nu, nv, az: wide } = o;
  const cache: (readonly [number, number, number, number])[] = [];
  const spot = (i: number, j: number): readonly [number, number, number, number] => {
    const k = j * (nu + 1) + i;
    let s = cache[k];
    if (!s) {
      const az = ((2 * i) / nu - 1) * wide;
      const from = o.from(az);
      const el = from + (o.to(az) - from) * (j / nv) ** 0.9;
      const c = Math.cos(el);
      const [x, y, z] = [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
      s = cache[k] = [x, y, z, surface(x, y, z)];
    }
    return s;
  };
  const extra: P3 = [0, 0, 0];
  for (const k of o.ks) {
    m.sheet({
      nu,
      nv,
      closed: o.closed,
      flip: true,
      at(u, v, out) {
        const [x, y, z, r] = spot(Math.round(u * nu), Math.round(v * nv));
        const az = (2 * u - 1) * wide;
        o.lift(k / 8, az, Math.asin(y), v, [x, y, z], extra);
        out[0] = at[0] + (x * r + extra[0]) * size;
        out[1] = at[1] + (y * r + extra[1]) * size;
        out[2] = at[2] + (z * r + extra[2]) * size;
      },
      uv(u, v) {
        const [x, y, z] = spot(Math.round(u * nu), Math.round(v * nv));
        const [s, t] = unroll(x, y, z);
        return [o.code + s, 8 * k + 4 + t];
      },
      pull: (_u, _v, p) =>
        o.pull((p[0] - at[0]) / size, (p[1] - at[1]) / size, (p[2] - at[2]) / size),
    });
  }
}

const SHELLS = [[0], [3, 6, 8], [0, 2, 3, 4, 5, 6, 7, 8]] as const;

function mouldCap(
  m: Mould,
  p: Person,
  place: HeadPlace,
  surface: Reach,
  cut: Cut,
  level: Level,
): void {
  const head = bone("head");
  const style = p.hair.style;
  const { comb = [0, 0, 0], clump = 0 } = cut;
  const seed = p.seed & 1023;
  // The same cut is worn shorter or longer.
  const long = 0.7 + 0.65 * roll(p.seed, 60);
  // A tied or braided head needs few layers.
  const ks = level === 2 && style === "braids" ? [0, 4, 8] : SHELLS[level];
  m.shift = shiftOf(Region.hair);
  shells(m, place, surface, {
    nu: [12, 14, 24][level]!,
    nv: [5, 6, 10][level]!,
    ks,
    code: 0,
    az: Math.PI,
    closed: true,
    from: (az) => hairline(az) - 0.12,
    to: () => Math.PI / 2,
    lift(h, az, el, v, d, out) {
      const top = ramp(0.55, 1.05, el);
      const a = Math.abs(az);
      const below = cut.side + (cut.back - cut.side) * ramp(1.7, 2.4, a);
      let mm = (below + (cut.top - below) * top) * long;
      // A fade is skin at the bottom and full where the skull turns over.
      if (style === "fade") mm = 0.6 + (mm - 0.6) * ramp(0.05, 0.85, el);
      if (style === "quiff") mm += 17 * ramp(1.1, 0.3, a) * ramp(1.25, 0.85, el);
      const [s, t] = unroll(d[0], d[1], d[2]);
      const lumps =
        clump * (noise(s * 70, t * 70, seed) * 0.8 + noise(s * 160, t * 160, seed + 1) * 0.5);
      const edge = ramp(0.02, 0.3, v);
      const far = level === 0 ? 0.55 : h;
      const r = 0.0005 + (far * edge * Math.max(0.3, mm + lumps * (0.3 + far))) / 1000;
      const bend = (level === 0 ? 0 : h * h * edge) / 1000;
      // Combed hair follows the skull: only what is not along the ray counts.
      const aside = style === "parted" ? (d[0] < -0.35 ? -0.7 : 1) : 1;
      const [cx, cy, cz] = [comb[0] * aside * top, comb[1] * top, comb[2]];
      const along = cx * d[0] + cy * d[1] + cz * d[2];
      out[0] = d[0] * r + (cx - along * d[0]) * bend;
      out[1] = d[1] * r + (cy - along * d[1]) * bend;
      out[2] = d[2] * r + (cz - along * d[2]) * bend;
    },
    pull: () => [[head, 1]],
  });
}

/** A round strand along points, with bones for how far down it one is. */
function tube(
  m: Mould,
  { at, size }: HeadPlace,
  path: (v: number, out: P3) => void,
  radius: (v: number) => number,
  nu: number,
  nv: number,
  pull: (v: number) => Pull,
): void {
  const a: P3 = [0, 0, 0];
  const b: P3 = [0, 0, 0];
  const c: P3 = [0, 0, 0];
  m.sheet({
    nu,
    nv,
    closed: true,
    at(u, v, out) {
      path(v, c);
      path(Math.max(0, v - 0.02), a);
      path(Math.min(1, v + 0.02), b);
      let [tx, ty, tz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(tx, ty, tz) || 1;
      [tx, ty, tz] = [tx / l, ty / l, tz / l];
      // Across: x made square to the way, and the third.
      let [px, py, pz] = [1 - tx * tx, -tx * ty, -tx * tz];
      const n = Math.hypot(px, py, pz) || 1;
      [px, py, pz] = [px / n, py / n, pz / n];
      const [qx, qy, qz] = [ty * pz - tz * py, tz * px - tx * pz, tx * py - ty * px];
      const [co, si, r] = [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2), radius(v)];
      out[0] = at[0] + (c[0] + (px * co + qx * si) * r) * size;
      out[1] = at[1] + (c[1] + (py * co + qy * si) * r) * size;
      out[2] = at[2] + (c[2] + (pz * co + qz * si) * r) * size;
    },
    uv: (u, v) => [u * 0.05, v * 0.2],
    pull: (_u, v) => pull(v),
  });
}

function mouldTied(m: Mould, p: Person, place: HeadPlace, surface: Reach, level: Level): void {
  const style = p.hair.style;
  if (level === 0 || (style !== "tail" && style !== "bun" && style !== "braids")) return;
  const head = bone("head");
  const plait = [head, ...[0, 1, 2, 3].map((i) => bone(`plait${i}`))];
  const swing = (v: number): Pull => {
    const down = v * 3.6;
    return plait.map((b, i) => [b, Math.max(0, 1 - Math.abs(down - i))] as [number, number]);
  };
  m.shift = shiftOf(Region.lock);
  const full = level === 2;
  const on = (az: number, el: number, off: number, out: P3): void => {
    const c = Math.cos(el);
    const [x, y, z] = [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
    const r = surface(x, y, z) + off;
    out[0] = x * r;
    out[1] = y * r;
    out[2] = z * r;
  };
  if (style === "tail") {
    tube(
      m,
      place,
      (v, out) => {
        out[0] = 0.006 * Math.sin(v * 3);
        out[1] = 0.038 + 0.014 * Math.sin(Math.PI * Math.min(1, v * 2.4)) - 0.21 * v * v;
        out[2] = 0.088 + 0.052 * Math.sin(v * 2.2);
      },
      (v) => 0.006 + 0.017 * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.08)) * (1 - 0.5 * v),
      full ? 10 : 5,
      full ? 14 : 4,
      swing,
    );
  }
  if (style === "bun") {
    tube(
      m,
      place,
      (v, out) => on(Math.PI, 0.75, -0.004 + 0.046 * v, out),
      (v) => 0.03 * Math.sqrt(Math.max(0.01, Math.sin(Math.PI * (0.12 + 0.88 * v)))),
      full ? 14 : 6,
      full ? 8 : 3,
      () => [[head, 1]],
    );
  }
  if (style === "braids") {
    // Rows from the forehead back over the skull, their ends hanging.
    const rows = full ? 9 : 3;
    const a: P3 = [0, 0, 0];
    for (let n = 0; n < rows; n++) {
      const side = (n / (rows - 1)) * 2 - 1;
      const way = (v: number, out: P3): void => {
        // An arc over the head in a plane turned around the z axis.
        const t = 0.82 + (Math.PI + 0.25 - 0.82) * Math.min(1, v / 0.65);
        const lean = side * 1.15;
        const [x, y, z] = [
          Math.sin(lean) * Math.sin(t),
          Math.cos(lean) * Math.sin(t),
          -Math.cos(t),
        ];
        on(Math.atan2(x, -z), Math.asin(clamp(y, -1, 1)), 0.0055, out);
        if (v > 0.65) {
          const down = (v - 0.65) / 0.35;
          out[1] -= 0.11 * down;
          out[2] += 0.012 * down;
        }
      };
      tube(
        m,
        place,
        (v, out) => {
          way(v, a);
          out[0] = a[0];
          out[1] = a[1];
          out[2] = a[2];
        },
        (v) => (0.0062 - 0.0025 * v) * (1 + 0.14 * Math.sin(v * 95)),
        full ? 5 : 3,
        full ? 14 : 4,
        (v) => (v < 0.65 ? [[head, 1]] : swing((v - 0.65) / 0.35)),
      );
    }
  }
}

/** Metres the beard stands off, by BEARDS; 0: paint only. */
const BEARD: Partial<Record<Person["beard"], number>> = {
  short: 0.0042,
  full: 0.01,
  moustache: 0.0038,
  goatee: 0.006,
};

function mouldBeard(m: Mould, p: Person, place: HeadPlace, surface: Reach, level: Level): void {
  const long = BEARD[p.beard];
  if (!long || level === 0) return;
  const [head, jaw] = [bone("head"), bone("jaw")];
  const narrow = p.beard === "moustache" || p.beard === "goatee";
  const az = p.beard === "moustache" ? 0.42 : narrow ? 0.5 : 1.42;
  m.shift = shiftOf(Region.hair);
  shells(m, place, surface, {
    nu: level === 2 ? (narrow ? 14 : 24) : 10,
    nv: level === 2 ? (narrow ? 8 : 9) : 3,
    ks: level === 1 ? [4] : p.beard === "full" ? [2, 4, 6, 8] : [2, 5, 8],
    code: 2,
    az,
    closed: false,
    // From under the chin to the line under the cheek and over the lip.
    from: () => (p.beard === "moustache" ? -0.72 : -1.12),
    to: (a) =>
      p.beard === "moustache"
        ? -0.5
        : -0.5 -
          0.08 * Math.exp(-((Math.abs(a) - 0.55) ** 2) / 0.09) +
          0.55 * ramp(0.75, 1.4, Math.abs(a)),
    lift(h, a, el, v, d, out) {
      // The mouth stays free.
      const y = d[1] * 0.11;
      const lip = Math.abs(a) < 0.34 ? ramp(0.004, 0.011, Math.abs(y - MOUTH)) : 1;
      const edge = ramp(0, 0.2, 1 - v) * ramp(1, 0.8, Math.abs(a) / az) * lip;
      const r = 0.0004 + h * long * edge;
      out[0] = d[0] * r;
      out[1] =
        d[1] * r - (p.beard === "moustache" ? 0.0025 * h : h * h * long * 0.5 * ramp(-0.8, -1, el));
      out[2] = d[2] * r;
    },
    pull(_x, y, z) {
      const j = ramp(MOUTH + 0.002, MOUTH - 0.002, y) * ramp(0.012, -0.035, z);
      return [
        [jaw, j],
        [head, 1 - j],
      ];
    },
  });
}

export function mouldHairOf(
  m: Mould,
  p: Person,
  place: HeadPlace,
  surface: Reach,
  level: Level,
): void {
  const cut = CUTS[p.hair.style];
  if (cut) mouldCap(m, p, place, surface, cut, level);
  mouldTied(m, p, place, surface, level);
  mouldBeard(m, p, place, surface, level);
}
