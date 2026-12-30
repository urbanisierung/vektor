/** Shirt, sleeves, collar, shorts, socks and the captain's ring: cloth with its folds in the shape. */
import {
  bone,
  bump,
  clamp,
  COLUMNS,
  curve,
  folds,
  mix,
  noise,
  type P3,
  type Pull,
  ramp,
} from "@vektor/people";
import {
  armFrame,
  armPull,
  type Ctx,
  K,
  legPoint,
  legPull,
  legX,
  off,
  pick,
  rows,
  trunkPull,
} from "./limbs";
import { Region } from "./regions";

// ---- shirt ----

/** Height, half breadth, depth in front and behind of the cloth: it rests on chest and shoulders and hangs from there. */
const LOOSE = curve([
  [0.86, 0.196, 0.126, 0.152],
  [0.93, 0.186, 0.12, 0.148],
  [1.0, 0.166, 0.109, 0.128],
  [1.08, 0.158, 0.107, 0.106],
  [1.18, 0.164, 0.116, 0.11],
  [1.28, 0.176, 0.128, 0.124],
  [1.36, 0.186, 0.126, 0.13],
  [1.42, 0.192, 0.112, 0.124],
  [1.455, 0.194, 0.099, 0.113],
  [1.485, 0.172, 0.086, 0.102],
  [1.51, 0.128, 0.073, 0.088],
  [1.535, 0.069, 0.064, 0.069],
]);
/** Tucked in: narrow at the waistband, bloused above it. */
const TUCKED = curve([
  [0.99, 0.135, 0.084, 0.098],
  [1.035, 0.14, 0.09, 0.098],
  [1.065, 0.162, 0.11, 0.114],
  [1.12, 0.158, 0.108, 0.104],
  [1.18, 0.163, 0.115, 0.11],
  [1.3, 0.178, 0.128, 0.125],
]);
const TOP = 1.535;
/** Kinds with a V neck, by their seed; the others have a crew neck. */
const VEE = new Set([23, 41, 61]);
const middle = (y: number): number =>
  0.012 * ramp(1.0, 1.38, y) + 0.008 * ramp(1.36, 1.53, y) - 0.006 * bump(y - 1.1, 0.1);

/** Where row `y` lies at angle `a` from the front to the right: the neckline dips in front. */
function height(c: Ctx, y: number, a: number): number {
  const v = VEE.has(c.kind.seed);
  const q = Math.abs(off(a, 0));
  const drop = v ? 0.072 * Math.max(0, 1 - q / 0.75) : 0.034 * bump(q, 0.8);
  let at = y <= 1.34 ? y : 1.34 + ((y - 1.34) * (TOP - drop - 1.34)) / (TOP - 1.34);
  if (c.kind.tucked && at < 1.14) at = 0.99 + ((at - 0.86) * (1.14 - 0.99)) / (1.14 - 0.86);
  return at;
}

/** A point of the shirt without its folds. */
function section(c: Ctx, y: number, a: number, out: P3): void {
  const s = Math.sin(a);
  const co = Math.cos(a);
  const table = c.kind.tucked && y < 1.28 ? TUCKED : LOOSE;
  const fat = y > 1.46 ? mix(Math.sqrt(c.flesh), 1, ramp(1.46, 1.53, y)) : Math.sqrt(c.flesh);
  const broad = mix(1, c.wide / 1.04, ramp(0.98, 1.3, y) * ramp(1.53, 1.47, y));
  const n = 2.35;
  const r = (Math.abs(s) ** n + Math.abs(co) ** n) ** (-1 / n);
  out[0] = s * r * table(y, 1) * fat * broad;
  out[1] = y;
  out[2] = middle(y) - co * r * table(y, co > 0 ? 2 : 3) * fat;
}

/** Way around from the middle of the chest (or the spine) to angle `a`, along the section at height y. */
function arc(c: Ctx, y: number, from: number, a: number): number {
  const p: P3 = [0, 0, 0];
  const q: P3 = [0, 0, 0];
  section(c, y, from, p);
  let sum = 0;
  for (let i = 1; i <= 16; i++) {
    section(c, y, from + ((a - from) * i) / 16, q);
    sum += Math.hypot(q[0] - p[0], q[2] - p[2]);
    [p[0], p[2]] = [q[0], q[2]];
  }
  return sum;
}

/** How far the folds stand out at a point; `s` as printed, to keep numbers and words flat. */
function wrinkle(c: Ctx, y: number, a: number, s: number): number {
  const seed = c.kind.seed;
  const q = Math.abs(off(a, 0));
  const side = Math.sin(a) < 0 ? 3 : 9;
  const loose = c.kind.tucked ? 0 : 1;
  // Gathers above the hem, and the hem waving.
  const low = ramp(1.06, 0.9, y) * loose;
  let d =
    low *
    (0.015 * noise(a * 3.6 + 20, y * 5, seed) +
      0.005 * (folds(noise(a * 6, y * 9, seed + 1)) - 0.4));
  // Drag folds that fan out from the armpits, towards the belly and the small of the back.
  const ex = (q - 1.57) * 0.17;
  const ey = y - 1.37;
  const far = Math.hypot(ex, ey);
  const turn = Math.atan2(ey, ex);
  d +=
    0.018 *
    (folds(noise(turn * 4.6 + side * 3, far * 4, seed + 2)) - 0.4) *
    ramp(0.34, 0.1, far) *
    ramp(0.02, 0.08, far);
  // Creases where the trunk bends, and where a tucked shirt is bunched.
  const waist = bump(y - (c.kind.tucked ? 1.07 : 1.1), 0.065);
  d +=
    0.012 *
    (folds(noise(a * 1.6 + 7, y * 26 + 1.6 * Math.sin(a * 2), seed + 3)) - 0.45) *
    waist *
    (0.45 + 0.55 * Math.abs(Math.sin(a)));
  // Long slack folds down the body.
  d += 0.009 * noise(a * 2.6 + y * 3, y * 3.2, seed + 4) * ramp(1.32, 1.18, y);
  d += 0.0035 * noise(a * 5 - y * 16, y * 6, seed + 5) * ramp(1.24, 1.34, y) * ramp(1.5, 1.42, y);
  const calm = ramp(0.2, 0.14, Math.abs(s)) * ramp(1.08, 1.13, y) * ramp(1.48, 1.43, y);
  d *= 1 - 0.72 * calm;
  // What lies below: chest muscles, shoulder blades, the furrow of the spine.
  d += 0.007 * bump(y - 1.335, 0.045) * bump(q - 0.55, 0.38);
  d -= 0.003 * bump(y - 1.33, 0.07) * bump(q, 0.14);
  d += 0.008 * bump(y - 1.34, 0.065) * bump(Math.PI - q - 0.6, 0.32);
  d -= 0.0045 * bump(Math.PI - q, 0.13) * ramp(1.08, 1.2, y) * ramp(1.44, 1.38, y);
  return d * ramp(1.53, 1.49, y);
}

/** Below the belt cloth follows the hem's columns, the more the lower it is. */
function hemPull(y: number, a: number, x: number): Pull {
  const free = 0.8 * ramp(1.02, 0.86, y);
  if (free <= 0) return trunkPull(y, x);
  // Columns run from the front to the left; `a` runs to the right.
  const col = ((((-a / (Math.PI * 2)) * COLUMNS - 0.5) % COLUMNS) + COLUMNS) % COLUMNS;
  const i = Math.floor(col);
  const f = col - i;
  const out: Pull = trunkPull(y, x);
  const sum = out.reduce((s, [, w]) => s + w, 0);
  // What the thighs push out from below goes with them.
  const behind = ramp(0.5, -0.3, Math.cos(a));
  const pushed = 0.3 * (1 - 0.75 * behind) * ramp(0.98, 0.87, y) * ramp(0.02, 0.12, Math.abs(x));
  for (const p of out) p[1] *= (1 - free) / sum;
  for (const p of out) p[1] *= 1 - pushed / Math.max(1 - free, 0.35);
  out.push(
    [bone(x < 0 ? "thighL" : "thighR"), pushed],
    [bone(`hem${i % COLUMNS}_0`), free * (1 - f)],
    [bone(`hem${(i + 1) % COLUMNS}_0`), free * f],
  );
  return out;
}

const HEIGHTS = [
  [0.86, 0.98, 1.14, 1.32, 1.42, 1.49, TOP],
  [0.86, 0.9, 0.96, 1.04, 1.12, 1.22, 1.3, 1.36, 1.42, 1.46, 1.49, 1.515, TOP],
  [
    0.86,
    0.868,
    0.885,
    0.905,
    0.928,
    0.952,
    0.977,
    1.0,
    1.022,
    1.043,
    1.064,
    1.085,
    1.106,
    1.128,
    1.152,
    1.178,
    1.205,
    1.232,
    1.26,
    1.288,
    1.314,
    1.338,
    1.36,
    1.382,
    1.402,
    1.42,
    1.437,
    1.453,
    1.468,
    1.483,
    1.497,
    1.51,
    1.522,
    TOP,
  ],
] as const;

function shirtPoint(c: Ctx, y: number, a: number, s: number, out: P3): void {
  const at = height(c, y, a);
  section(c, at, a, out);
  // The hem turns in.
  const d = y <= 0.86 ? -0.004 : wrinkle(c, at, a, s);
  const n = Math.hypot(out[0], out[2] - middle(at)) || 1;
  out[0] += (out[0] / n) * d;
  out[2] += ((out[2] - middle(at)) / n) * d;
  if (!c.kind.tucked && y < 0.92)
    out[1] += 0.007 * noise(a * 2.4 + 5, 1, c.kind.seed + 6) * ramp(0.92, 0.86, y);
}

export function shirt(c: Ctx): void {
  for (const back of [false, true]) {
    const mid = back ? Math.PI : 0;
    const angle = (u: number): number => mid + (u - 0.5) * Math.PI;
    // Front: s grows with the angle; on the back it runs the other way, to the wearer's right as well.
    const sign = back ? -1 : 1;
    const way = (u: number, y: number): number => {
      const a = angle(u);
      return sign * Math.sign(a - mid) * arc(c, height(c, y, a), mid, a);
    };
    rows(c, back ? Region.shirtBack : Region.shirtFront, pick(c, 6, 12, 24), HEIGHTS[c.level], {
      flip: true,
      at: (u, y, out) => shirtPoint(c, y, angle(u), way(u, y), out),
      uv: (u, y) => [way(u, y), height(c, y, angle(u))],
      pull: (u, y, p) => {
        const at = height(c, y, angle(u));
        return c.kind.tucked ? trunkPull(at, p[0]) : hemPull(at, angle(u), p[0]);
      },
    });
  }
  collar(c);
}

/** A ribbed band along the neckline, turned in at its upper edge. */
function collar(c: Ctx): void {
  if (c.level === 0) return;
  const top: P3 = [0, 0, 0];
  const under: P3 = [0, 0, 0];
  const list = pick(c, [], [0, 0.6, 1], [0, 0.3, 0.7, 1]);
  rows(c, Region.trim, pick(c, 6, 14, 48), list, {
    closed: true,
    flip: true,
    at(u, v, out) {
      const a = (u - 0.5) * Math.PI * 2;
      section(c, height(c, TOP, a), a, top);
      section(c, height(c, 1.51, a), a, under);
      // On along the cloth, up to the neck.
      const t = [0, 1, 2].map((i) => top[i]! - under[i]!);
      const l = Math.hypot(...t) || 1;
      const along = v === 1 ? 0.003 : mix(-0.012, 0.005, v);
      const n = Math.hypot(top[0], top[2] - 0.012) || 1;
      const swell = v === 1 ? -0.006 : v === 0 ? 0.0008 : 0.0022;
      for (let i = 0; i < 3; i++) out[i] = top[i]! + (t[i]! / l) * along;
      out[0] += (top[0] / n) * swell;
      out[2] += ((top[2] - 0.012) / n) * swell;
    },
    uv: (u, v) => [(u - 0.5) * 0.42, v],
    pull: (_u, _v, p) => trunkPull(p[1], p[0]),
  });
}

// ---- sleeves ----

/** Half breadth outwards and fore-aft of a sleeve along the arm. */
function sleeveSize(c: Ctx, s: number, out: [number, number]): void {
  const end = c.kind.sleeves;
  const long = end > 0.4;
  const w = Math.sqrt(c.flesh);
  const table = long ? SNUG : WIDE;
  out[0] = table(s, 1) * w;
  out[1] = table(s, 2) * w;
}
const WIDE = curve([
  [-0.06, 0.008, 0.03],
  [-0.02, 0.018, 0.036],
  [0.02, 0.034, 0.05],
  [0.08, 0.05, 0.063],
  [0.16, 0.059, 0.065],
  [0.27, 0.062, 0.066],
]);
const SNUG = curve([
  [-0.06, 0.008, 0.03],
  [-0.02, 0.018, 0.036],
  [0.02, 0.035, 0.05],
  [0.08, 0.05, 0.065],
  [0.17, 0.054, 0.058],
  [0.28, 0.046, 0.048],
  [0.34, 0.048, 0.05],
  [0.44, 0.033, 0.041],
  [0.505, 0.0235, 0.033],
]);
function sleevePoint(c: Ctx, side: number, s: number, a: number, more: number, out: P3): void {
  const seed = c.kind.seed + (side < 0 ? 40 : 60);
  const long = c.kind.sleeves > 0.4;
  const size: [number, number] = [0, 0];
  sleeveSize(c, s, size);
  const end = c.kind.sleeves;
  const elbow = long ? bump(s - 0.29, 0.06) : 0;
  const wrist = long ? ramp(end - 0.14, end - 0.02, s) * ramp(end, end - 0.03, s) : 0;
  const ring = folds(noise(a * 0.7 + s * 6, s * 36 + 1.6 * Math.cos(a), seed)) - 0.4;
  const spiral = noise(Math.cos(a) * 1.5 + 3, Math.sin(a) * 1.5 + s * 16, seed + 1);
  // Folds where the arm hangs against the body: from the armpit.
  const pit = bump(s - 0.09, 0.07) * bump(off(a, Math.PI), 1.1);
  const d =
    (0.012 * ring * (elbow * (0.7 - 0.3 * Math.sin(a)) + wrist * 0.8 + pit * 0.9) +
      0.0055 * spiral * ramp(0.02, 0.09, s) +
      more) *
    ramp(-0.04, 0.03, s);
  armFrame(c, side, s, (size[0] + d) * Math.cos(a), (size[1] + d) * Math.sin(a), out);
}

export function sleeves(c: Ctx): void {
  const end = c.kind.sleeves;
  const long = end > 0.4;
  const band = long ? 0.028 : 0.022;
  const list = long
    ? pick(
        c,
        [-0.055, 0.02, 0.17, 0.3, end - band],
        [-0.055, -0.01, 0.05, 0.14, 0.24, 0.3, 0.38, end - band],
        [
          -0.055,
          -0.035,
          -0.01,
          0.015,
          0.04,
          0.07,
          0.1,
          0.135,
          0.17,
          0.205,
          0.24,
          0.265,
          0.285,
          0.305,
          0.33,
          0.36,
          0.39,
          0.42,
          0.45,
          end - band,
        ],
      )
    : pick(
        c,
        [-0.055, 0, 0.08, end - band],
        [-0.055, -0.02, 0.02, 0.09, 0.16, end - band],
        [
          -0.055,
          -0.04,
          -0.025,
          -0.008,
          0.01,
          0.03,
          0.052,
          0.075,
          0.1,
          0.13,
          0.16,
          0.19,
          end - band,
        ],
      );
  for (const side of [-1, 1]) {
    rows(c, Region.sleeve, pick(c, 7, 10, 22), list, {
      closed: true,
      flip: side > 0,
      at: (u, s, out) => sleevePoint(c, side, s, (u - 0.5) * Math.PI * 2, 0, out),
      uv: (u, s) => [(u - 0.5) * 0.38, s * K],
      pull: (_u, s) => armPull(side, s, long),
    });
    // The band at the end, turned in.
    const hem = pick(
      c,
      [end - band, end],
      [end - band, end, end - 0.008],
      [end - band, end - band * 0.5, end, end - 0.006],
    );
    rows(c, Region.trim, pick(c, 7, 10, 22), hem, {
      closed: true,
      flip: side > 0,
      at(u, s, out) {
        const turned = s !== hem.at(-1) || c.level === 0 ? 0 : -0.006;
        sleevePoint(
          c,
          side,
          s,
          (u - 0.5) * Math.PI * 2,
          (s > end - band ? 0.0012 : 0) + turned,
          out,
        );
      },
      uv: (u, s) => [(u - 0.5) * 0.36, clamp((s - end + band) / band)],
      pull: (_u, s) => armPull(side, s, long),
    });
  }
  // The captain's ring, painted away for everybody else.
  if (c.level === 0) return;
  rows(c, Region.band, pick(c, 0, 10, 24), [0.105, 0.14], {
    closed: true,
    at: (u, s, out) => sleevePoint(c, -1, s, (u - 0.5) * Math.PI * 2, 0.0026, out),
    uv: (u, s) => [(u - 0.5) * 0.38, (s - 0.105) / 0.035],
    pull: (_u, s) => armPull(-1, s, long),
  });
}

// ---- shorts ----

const WAIST = 1.045;
/** Height, half breadth, depth in front and behind of the part above the legs. */
const HIPS = curve([
  [0.845, 0.004, 0.003, 0.004],
  [0.854, 0.06, 0.035, 0.055],
  [0.875, 0.12, 0.072, 0.1],
  [0.91, 0.166, 0.1, 0.116],
  [0.945, 0.17, 0.105, 0.12],
  [1.0, 0.151, 0.096, 0.102],
  [1.03, 0.146, 0.094, 0.097],
  [WAIST, 0.143, 0.092, 0.095],
]);
/** Height, half breadth, depth in front and behind of a leg of the shorts. */
const WIDTH = curve([
  [0.59, 0.088, 0.103, 0.095],
  [0.66, 0.09, 0.108, 0.098],
  [0.74, 0.093, 0.112, 0.103],
  [0.82, 0.093, 0.102, 0.11],
  [0.9, 0.082, 0.092, 0.106],
  [0.95, 0.068, 0.086, 0.098],
]);

function cordAndHips(c: Ctx): void {
  const w = Math.sqrt(c.flesh);
  const list = pick(
    c,
    [0.845, 0.9, 0.95, WAIST],
    [0.845, 0.875, 0.92, 0.97, WAIST],
    [0.845, 0.854, 0.87, 0.89, 0.915, 0.945, 0.975, 1.0, 1.02, 1.024, 1.042, WAIST],
  );
  const point = (y: number, a: number, more: number, out: P3): void => {
    const s = Math.sin(a);
    const co = Math.cos(a);
    const r = (Math.abs(s) ** 2.3 + Math.abs(co) ** 2.3) ** (-1 / 2.3);
    // The waistband stands out, its elastic gathers.
    let d = more + (y > 1.022 && y < 1.044 ? 0.0028 + 0.0012 * Math.sin(a * 36) : 0);
    d += 0.004 * noise(a * 7, y * 30, c.kind.seed + 7) * bump(y - 0.93, 0.05);
    out[0] = s * (r * HIPS(y, 1) * w + d);
    out[1] = y;
    out[2] = 0.006 - co * (r * HIPS(y, co > 0 ? 2 : 3) * w + d);
  };
  rows(c, Region.shorts, pick(c, 8, 14, 36), list, {
    closed: true,
    flip: true,
    at: (u, y, out) => point(y, (u - 0.5) * Math.PI * 2, 0, out),
    // s from the outside of each hip.
    uv: (u, y) => {
      const a = (u - 0.5) * Math.PI * 2;
      return [(Math.abs(a) - Math.PI / 2) * 0.14, y];
    },
    pull: (_u, y, p) => {
      const t =
        0.4 * ramp(0.94, 0.85, y) * ramp(0.02, 0.11, Math.abs(p[0])) * (p[2] > 0.04 ? 0.5 : 1);
      return [
        [bone("hips"), 1 - t],
        [bone(p[0] < 0 ? "thighL" : "thighR"), t],
      ];
    },
  });
  if (c.level < 2) return;
  // Two ends of the drawcord.
  for (const side of [-1, 1])
    rows(c, Region.trim, 2, [1.036, 1.015, 0.985, 0.962], {
      flip: true,
      at(u, y, out) {
        const a = side * (0.07 + (1.036 - y) * 1.1) + (u - 0.5) * 0.06;
        point(y, a, u === 0.5 ? 0.0075 : 0.004, out);
      },
      uv: (u, y) => [y, u],
      pull: () => [[bone("hips"), 1]],
    });
}

export function shorts(c: Ctx): void {
  cordAndHips(c);
  const hem = 0.59;
  const w = Math.sqrt(c.flesh);
  const list = pick(
    c,
    [0.95, 0.86, 0.72, hem],
    [0.95, 0.89, 0.83, 0.72, 0.64, hem, hem + 0.014],
    [
      0.95,
      0.925,
      0.9,
      0.878,
      0.856,
      0.835,
      0.812,
      0.788,
      0.762,
      0.735,
      0.708,
      0.68,
      0.652,
      0.628,
      0.607,
      hem,
      hem + 0.016,
    ],
  );
  for (const side of [-1, 1]) {
    const seed = c.kind.seed + (side < 0 ? 80 : 90);
    const e = side < 0 ? "L" : "R";
    // The lining that turns in at the hem is listed after it.
    const inside = (i: number): boolean => i > 0 && list[i]! > list[i - 1]!;
    const lining = inside(list.length - 1) ? list.at(-1)! : -1;
    rows(c, Region.shorts, pick(c, 8, 12, 28), list, {
      closed: true,
      flip: side > 0,
      at(u, y, out) {
        const turned = y === lining;
        const yy = turned ? hem : y;
        const a = (u - 0.5) * Math.PI * 2;
        const s = Math.sin(a);
        const co = Math.cos(a);
        // Folds from the crotch over the thigh, ripples at the hem.
        const crotch = bump(y - 0.84, 0.065) * Math.max(0, -co + 0.5);
        let d = 0.012 * (folds(noise((y + co * 0.07 * s) * 34, a * 0.8, seed)) - 0.4) * crotch;
        d +=
          0.007 *
          noise(Math.cos(a) * 2.2 + 4, Math.sin(a) * 2.2 + y * 7, seed + 1) *
          ramp(0.9, 0.7, y);
        d += 0.004 * noise(a * 3 + y * 14, y * 9, seed + 2) * ramp(0.95, 0.85, y);
        if (turned) d -= 0.006;
        const half = WIDTH(yy, 1) * w + d;
        out[0] = side * Math.max(0.004, legX(yy) + 0.007 * ramp(0.8, 0.6, y) + co * half);
        // Slits at the sides.
        out[1] = y + (c.level > 0 && (y < hem + 0.001 || turned) ? 0.011 * bump(a, 0.14) : 0);
        out[2] = 0.006 - s * (WIDTH(yy, s > 0 ? 2 : 3) * w + d);
      },
      uv: (u, y) => [(u - 0.5) * 0.58, y],
      pull(u, y, p) {
        const thigh = ramp(0.94, 0.8, y);
        const a = Math.atan2(p[0], -(p[2] - 0.006));
        // Front and back lie on the thigh, which would come through; the outside swings.
        const free = (0.04 + 0.24 * Math.sin(a) ** 2) * ramp(0.8, hem + 0.02, y);
        const col = ((((-a / (Math.PI * 2)) * COLUMNS - 0.5) % COLUMNS) + COLUMNS) % COLUMNS;
        const i = Math.floor(col);
        const f = col - i;
        return [
          [bone("hips"), 1 - thigh],
          [bone(`thigh${e}`), thigh * (1 - free)],
          [bone(`hem${i % COLUMNS}_1`), thigh * free * (1 - f)],
          [bone(`hem${(i + 1) % COLUMNS}_1`), thigh * free * f],
        ];
      },
    });
  }
}

// ---- socks ----

export function socks(c: Ctx): void {
  const top = c.kind.socks;
  // Shin pad under the front.
  const high = Math.min(0.39, top - 0.04);
  const list = pick(
    c,
    [top, 0.33, 0.2, 0.12, 0.06],
    [top - 0.012, top, top - 0.03, high, 0.33, 0.25, 0.18, 0.13, 0.095, 0.06],
    [
      top - 0.012,
      top,
      top - 0.006,
      top - 0.018,
      top - 0.032,
      top - 0.036,
      high,
      high - 0.014,
      0.33,
      0.29,
      0.25,
      0.215,
      0.19,
      0.17,
      0.158,
      0.146,
      0.135,
      0.124,
      0.112,
      0.098,
      0.08,
      0.06,
    ],
  );
  const lining = c.level > 0;
  for (const side of [-1, 1])
    rows(c, Region.sock, pick(c, 7, 9, 20), list, {
      closed: true,
      flip: side < 0,
      at(u, y, out) {
        const a = (u - 0.5) * Math.PI * 2;
        const turned = lining && y === list[0];
        // Folded over at the top.
        let d = 0.0035 + 0.0028 * ramp(top - 0.035, top - 0.03, y);
        d +=
          0.0075 *
          ramp(0.17, 0.195, y) *
          ramp(high + 0.01, high - 0.012, y) *
          ramp(1.05, 0.7, Math.abs(off(a, Math.PI / 2)));
        d +=
          0.0055 *
          (folds(noise(a * 0.9 + 3, y * 55 + 1.2 * Math.cos(a), c.kind.seed + side)) - 0.3) *
          bump(y - 0.14, 0.03);
        legPoint(c, side, y, a, turned ? -0.001 : d, out);
      },
      uv: (u, y) => [(u - 0.5) * 0.3, y],
      pull: (_u, y) => legPull(side, y),
    });
}
