/** Everything on wheels, seen from above and a little from behind: roofs, bonnets and what stands on them. +x is ahead. */
import type { MaterialId } from "@vektor/engine";
import { KINDS, type KindId } from "../core/tuning";
import { type Kit, Model } from "./kit";

type V3 = [number, number, number];
/** One cut through a body: where, half as wide at the foot and at the top, from and to which height. */
export interface Cut {
  x: number;
  w: number;
  t?: number;
  y0: number;
  y1: number;
  r?: number;
}
const ringOf = ({ x, w, t = w, y0, y1, r = 0.1 }: Cut): V3[] => {
  const high = Math.min(r, (y1 - y0) * 0.45);
  const inner = Math.min(r, t * 0.6);
  const mid = w + (t - w) * 0.85;
  return [[x, y0, w], [x, y0 + (y1 - y0) * 0.45, w + 0.02], [x, y1 - high, mid], [x, y1 - high * 0.3, t - inner * 0.3], [x, y1, t - inner], [x, y1 + 0.012, 0], [x, y1, -t + inner], [x, y1 - high * 0.3, -t + inner * 0.3], [x, y1 - high, -mid], [x, y0 + (y1 - y0) * 0.45, -w - 0.02], [x, y0, -w]]; // prettier-ignore
};
/** A skin over cuts, front first or last. */
export function loft(m: Model, what: MaterialId, cuts: readonly Cut[], caps = true): void {
  const mesher = m.round(what);
  const rings = cuts.map(ringOf);
  for (let i = 0; i + 1 < rings.length; i++) {
    const [a, b] = [rings[i]!, rings[i + 1]!];
    const y = (cuts[i]!.y0 + cuts[i]!.y1) / 2;
    for (let k = 0; k + 1 < a.length; k++) {
      const [p, q] = [a[k]!, a[k + 1]!];
      mesher.face([p, q, b[k + 1]!, b[k]!], [0, (p[1] + q[1]) / 2 - y + (k > 2 && k < 7 ? 1 : 0), p[2] + q[2]]); // prettier-ignore
    }
  }
  if (!caps) return;
  const dir = Math.sign(cuts[0]!.x - cuts.at(-1)!.x) || 1;
  mesher.face(rings[0]!, [dir, 0, 0]);
  mesher.face(rings.at(-1)!, [-dir, 0, 0]);
}

export interface Paints {
  body: MaterialId;
  glass: MaterialId;
  chrome: MaterialId;
  tyre: MaterialId;
  white: MaterialId;
  black: MaterialId;
  cream: MaterialId;
  wood: MaterialId;
  sheet: MaterialId;
  red: MaterialId;
  lamp: MaterialId;
  tail: MaterialId;
  sign: MaterialId;
  leather: MaterialId;
  yellow: MaterialId;
}
export const paints = (kit: Kit): Paints => ({
  // Only stands for the colour of each car.
  body: kit.of("lacquer", 0x808081, { clearcoat: 1, tiling: 0.5 }),
  glass: kit.plain(0x1d2a30, 0.08, { clearcoat: 0.6 }),
  chrome: kit.plain(0xd8dcdc, 0.22, { metallic: 1 }),
  tyre: kit.plain(0x1a1a1b, 0.85),
  white: kit.of("lacquer", 0xf0ebdd, { clearcoat: 0.8 }),
  black: kit.of("lacquer", 0x202227, { clearcoat: 0.8 }),
  cream: kit.of("lacquer", 0xe9dcb8, { clearcoat: 0.6 }),
  wood: kit.of("wood", 0xa9784a),
  sheet: kit.of("sheet", 0xb7bcbc),
  red: kit.of("lacquer", 0xc9382a, { clearcoat: 0.6 }),
  lamp: kit.plain(0xfff3d2, 0.3, { emissive: [14, 11, 7], atNight: true }),
  tail: kit.plain(0xa51c14, 0.4, { emissive: [2.6, 0.12, 0.06], atNight: true }),
  sign: kit.plain(0xffe9a6, 0.5, { emissive: [5, 3.6, 1.2], atNight: true }),
  leather: kit.of("cloth", 0x8a4f34),
  yellow: kit.plain(0xf0b429, 0.6),
});

const box = (m: Model, what: MaterialId, x: number, y: number, z: number, hx: number, hy: number, hz: number, bevel = 0.03): void => m.flat(what).box([x, y, z], [hx, hy, hz], bevel); // prettier-ignore
/** A round slice, standing, its axis across. */
const disc = (
  m: Model,
  what: MaterialId,
  x: number,
  y: number,
  z: number,
  r: number,
  half: number,
): void => {
  // prettier-ignore
  m.round(what).pipe([[x, y, z - half], [x, y, z + half]], r, 14); // prettier-ignore
  const ring = (s: number): V3[] => Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * Math.PI * 2) * r, y + Math.sin((i / 14) * Math.PI * 2) * r, z + s * half]); // prettier-ignore
  for (const s of [-1, 1]) m.flat(what).face(ring(s), [0, 0, s]);
};
const wheels = (
  m: Model,
  p: Paints,
  xs: readonly number[],
  z: number,
  r: number,
  wide = 0.12,
): void => {
  // prettier-ignore
  for (const x of xs)
    for (const s of [-1, 1]) {
      disc(m, p.tyre, x, r, s * z, r, wide);
      disc(m, p.chrome, x, r, s * z, r * 0.6, wide + 0.015);
    }
};
const eyesOf = (m: Model, p: Paints, x: number, y: number, z: number, r = 0.13): void => {
  for (const s of [-1, 1]) m.round(p.lamp).lathe([[-0.05, r * 1.1], [0.02, r], [0.07, 0]], 10, [x, y, s * z], "x"); // prettier-ignore
};
const tails = (m: Model, p: Paints, x: number, y: number, z: number, h = 0.1): void => {
  for (const s of [-1, 1]) box(m, p.tail, x, y, s * z, 0.035, h, 0.1, 0.01);
};
const bumpers = (m: Model, p: Paints, x: number, w: number, y = 0.42): void => {
  for (const s of [-1, 1]) box(m, p.chrome, s * x, y, 0, 0.07, 0.07, w, 0.03);
};
/** A car with a bonnet, a cabin of glass and a roof. `c`: from, to of the cabin at its foot and at the roof. */
function saloon(
  m: Model,
  p: Paints,
  l: number,
  w: number,
  belt: number,
  high: number,
  c: readonly [number, number, number, number],
  roof: MaterialId,
  fins = 0,
): void {
  // prettier-ignore
  const h = l / 2;
  loft(m, p.body, [
    { x: -h + 0.06, w: w * 0.86, y0: 0.34, y1: belt - 0.16, r: 0.14 },
    { x: -h + 0.3, w: w * 0.97, y0: 0.26, y1: belt - 0.03, r: 0.14 },
    { x: -h * 0.45, w, y0: 0.24, y1: belt + 0.02, r: 0.12 },
    { x: h * 0.2, w, y0: 0.24, y1: belt + 0.02, r: 0.12 },
    { x: h * 0.62, w: w * 0.98, y0: 0.26, y1: belt - 0.05, r: 0.17 },
    { x: h - 0.2, w: w * 0.92, y0: 0.3, y1: belt - 0.14, r: 0.17 },
    { x: h - 0.03, w: w * 0.8, y0: 0.38, y1: belt - 0.26, r: 0.14 },
  ]);
  const [a, b, ra, rb] = c;
  loft(m, p.glass, [
    { x: a, w: w * 0.9, t: w * 0.88, y0: belt - 0.04, y1: belt + 0.03, r: 0.02 },
    { x: ra, w: w * 0.9, t: w * 0.76, y0: belt - 0.04, y1: high - 0.03, r: 0.08 },
    { x: rb, w: w * 0.9, t: w * 0.76, y0: belt - 0.04, y1: high - 0.03, r: 0.08 },
    { x: b, w: w * 0.9, t: w * 0.86, y0: belt - 0.04, y1: belt + 0.03, r: 0.02 },
  ]);
  // The roof, and posts between the panes.
  loft(m, roof, [
    { x: ra - 0.1, w: w * 0.75, y0: high - 0.07, y1: high - 0.02, r: 0.05 },
    { x: ra + 0.14, w: w * 0.8, y0: high - 0.1, y1: high + 0.02, r: 0.08 },
    { x: rb - 0.14, w: w * 0.8, y0: high - 0.1, y1: high + 0.02, r: 0.08 },
    { x: rb + 0.08, w: w * 0.74, y0: high - 0.07, y1: high - 0.02, r: 0.05 },
  ]);
  for (const s of [-1, 1]) {
    for (const [x0, x1] of [[a, ra], [(ra + rb) / 2, (ra + rb) / 2], [b, rb]] as const) // prettier-ignore
      m.flat(p.body).pipe([[x0, belt, s * w * 0.89], [x1, high - 0.05, s * w * 0.78]], 0.045, 5); // prettier-ignore
    box(m, p.chrome, h * 0.05, belt - 0.2, s * (w + 0.015), h * 0.75, 0.018, 0.012, 0);
    if (fins > 0) m.flat(p.body).box([-h + 0.5, belt + fins / 2, s * w * 0.88], [0.5, fins, 0.04], 0.03); // prettier-ignore
  }
  bumpers(m, p, h - 0.01, w * 0.88);
  box(m, p.chrome, h - 0.06, belt - 0.4, 0, 0.04, 0.1, w * 0.45, 0.02);
  eyesOf(m, p, h - 0.08, belt - 0.36, w * 0.68);
  tails(m, p, -h + 0.05, belt - 0.32, w * 0.74);
}
/** A box on wheels: vans and buses. `nose`: how far the screen leans in. */
function crate(
  m: Model,
  p: Paints,
  l: number,
  w: number,
  high: number,
  nose: number,
  roof: MaterialId,
  low: MaterialId | null,
): void {
  // prettier-ignore
  const h = l / 2;
  const mid = high * 0.52;
  loft(m, low ?? p.body, [
    { x: -h, w: w * 0.96, y0: 0.3, y1: mid, r: 0.04 },
    { x: h - 0.35, w, y0: 0.3, y1: mid, r: 0.04 },
    { x: h, w: w * 0.86, y0: 0.36, y1: mid - 0.08, r: 0.16 },
  ]);
  loft(m, p.body, [
    { x: -h, w: w * 0.96, t: w * 0.9, y0: mid - 0.02, y1: high - 0.08, r: 0.2 },
    { x: -h + 0.25, w, t: w * 0.94, y0: mid - 0.02, y1: high, r: 0.22 },
    { x: h - nose - 0.35, w, t: w * 0.94, y0: mid - 0.02, y1: high, r: 0.22 },
    { x: h - nose, w: w * 0.98, t: w * 0.88, y0: mid - 0.02, y1: high - 0.12, r: 0.2 },
  ]);
  // Windscreen.
  loft(m, p.glass, [
    { x: h - nose - 0.02, w: w * 0.94, t: w * 0.82, y0: mid - 0.02, y1: high - 0.16, r: 0.1 },
    { x: h - 0.16, w: w * 0.92, t: w * 0.88, y0: mid - 0.04, y1: mid + 0.05, r: 0.03 },
  ]);
  m.flat(roof).box(
    [-0.15 - nose / 2, high + 0.012, 0],
    [h - nose / 2 - 0.5, 0.02, w * 0.72],
    0.015,
  );
  bumpers(m, p, h, w * 0.92);
  eyesOf(m, p, h - 0.03, mid * 0.62, w * 0.68, 0.14);
  tails(m, p, -h, 0.72, w * 0.82, 0.13);
}
const side = (
  m: Model,
  what: MaterialId,
  x: number,
  y: number,
  z: number,
  hx: number,
  hy: number,
): void => {
  // prettier-ignore
  for (const s of [-1, 1]) box(m, what, x, y, s * z, hx, hy, 0.02, 0);
};

export function car(id: KindId, p: Paints): Model {
  const m = new Model();
  const k = KINDS.find((o) => o.id === id)!;
  const [h, w] = [k.long / 2, k.wide / 2];
  switch (id) {
    case "scooter": {
      wheels(m, p, [-0.62, 0.62], 0, 0.27, 0.07);
      loft(m, p.body, [
        { x: -0.92, w: 0.12, y0: 0.4, y1: 0.62, r: 0.08 },
        { x: -0.6, w: 0.25, y0: 0.36, y1: 0.78, r: 0.16 },
        { x: -0.2, w: 0.2, y0: 0.36, y1: 0.72, r: 0.1 },
        { x: -0.05, w: 0.15, y0: 0.26, y1: 0.36, r: 0.03 },
        { x: 0.38, w: 0.16, y0: 0.26, y1: 0.36, r: 0.03 },
      ]);
      m.flat(p.body).box([0.44, 0.7, 0], [0.05, 0.38, 0.25], 0.04);
      m.round(p.leather).box([-0.42, 0.84, 0], [0.36, 0.07, 0.15], 0.05);
      m.round(p.chrome).pipe(
        [
          [0.44, 1.05, -0.34],
          [0.5, 1.1, 0],
          [0.44, 1.05, 0.34],
        ],
        0.03,
        6,
      );
      loft(m, p.body, [{ x: 0.4, w: 0.12, y0: 0.3, y1: 0.42, r: 0.05 }, { x: 0.62, w: 0.13, y0: 0.4, y1: 0.58, r: 0.06 }, { x: 0.84, w: 0.1, y0: 0.32, y1: 0.42, r: 0.05 }]); // prettier-ignore
      m.round(p.lamp).lathe(
        [
          [-0.05, 0.1],
          [0.04, 0.09],
          [0.07, 0],
        ],
        10,
        [0.54, 1.02, 0],
        "x",
      );
      box(m, p.tail, -0.93, 0.55, 0, 0.02, 0.05, 0.06, 0.01);
      break;
    }
    case "bean":
      saloon(m, p, k.long, w, 0.84, 1.38, [-1.3, 0.86, -0.82, 0.32], p.body);
      wheels(m, p, [-0.95, 0.98], w - 0.1, 0.27);
      break;
    case "saloon":
      saloon(m, p, k.long, w, 0.92, 1.46, [-1.35, 0.95, -0.85, 0.4], p.body, 0.06);
      wheels(m, p, [-1.38, 1.4], w - 0.12, 0.32);
      break;
    case "limousine":
      saloon(m, p, k.long, w, 0.95, 1.5, [-2.35, 1.35, -1.85, 0.8], p.body, 0.07);
      wheels(m, p, [-2.3, 2.3], w - 0.12, 0.34);
      m.flat(p.leather).box([-0.9, 1.53, 0], [0.75, 0.012, w * 0.68], 0.01);
      for (const s of [-1, 1]) {
        m.round(p.chrome).pipe(
          [
            [h - 0.4, 0.8, s * 0.72],
            [h - 0.4, 1.15, s * 0.72],
          ],
          0.015,
          5,
        );
        box(m, p.red, h - 0.52, 1.08, s * 0.72, 0.12, 0.07, 0.01, 0);
      }
      break;
    case "taxi": {
      saloon(m, p, k.long, w, 0.95, 1.58, [-1.4, 0.98, -1, 0.42], p.body);
      wheels(m, p, [-1.38, 1.4], w - 0.12, 0.32);
      box(m, p.sign, 0, 1.72, 0, 0.16, 0.12, 0.42, 0.03);
      for (let i = 0; i < 12; i++) for (const s of [-1, 1]) box(m, i % 2 ? p.black : p.white, -1.38 + i * 0.25, 0.74 + (i % 2) * 0.05, s * (w + 0.025), 0.125, 0.06, 0.01, 0); // prettier-ignore
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) box(m, p.black, -0.55 + j * 0.17, 1.603, -0.49 + i * 0.14, 0.085, 0.006, 0.07, 0); // prettier-ignore
      break;
    }
    case "police": {
      saloon(m, p, k.long, w, 0.95, 1.5, [-1.35, 0.98, -0.85, 0.42], p.white);
      wheels(m, p, [-1.38, 1.4], w - 0.12, 0.32);
      side(m, p.white, -0.1, 0.66, w + 0.02, 0.78, 0.2);
      box(m, p.chrome, -0.2, 1.56, 0, 0.13, 0.03, 0.62, 0.02);
      // Its number, for those who fly.
      for (const z of [-0.3, 0.05, 0.4]) box(m, p.black, -0.62, 1.525, z, 0.13, 0.006, 0.05, 0);
      break;
    }
    case "van":
      crate(m, p, k.long, w, 2.2, 0.95, p.body, null);
      wheels(m, p, [-1.5, 1.5], w - 0.1, 0.34);
      side(m, p.glass, h - 1.5, 1.55, w * 0.98, 0.42, 0.24);
      for (const s of [-0.7, 0, 0.7]) box(m, p.chrome, -0.6, 2.28, s, 1.5, 0.025, 0.025, 0);
      for (const x of [-1.8, -0.6, 0.6]) box(m, p.chrome, x, 2.25, 0, 0.03, 0.03, 0.82, 0);
      side(m, p.white, -0.7, 1.3, w * 0.985, 1.35, 0.09);
      break;
    case "ices": {
      crate(m, p, k.long, w, 2.3, 0.9, p.white, p.cream);
      wheels(m, p, [-1.5, 1.5], w - 0.1, 0.34);
      side(m, p.glass, -0.5, 1.62, w * 0.99, 1, 0.34);
      // What everybody sees from afar: a cone on the roof.
      m.round(p.wood).lathe(
        [
          [0, 0],
          [1.05, 0.34],
          [1.12, 0.38],
        ],
        14,
        [-0.9, 2.85, 0],
        "x",
      );
      m.round(p.white).lathe([[0, 0.4], [0.18, 0.44], [0.42, 0.3], [0.56, 0]], 14, [0.2, 2.85, 0], "x"); // prettier-ignore
      m.round(p.red).lathe(
        [
          [0, 0],
          [0.05, 0.12],
          [0.2, 0.13],
          [0.28, 0],
        ],
        10,
        [0.72, 2.85, 0],
        "x",
      );
      for (let i = 0; i < 8; i++) for (const s of [-1, 1]) m.flat(i % 2 ? p.red : p.white).face([[-1.6 + i * 0.28, 2.02, s * w], [-1.32 + i * 0.28, 2.02, s * w], [-1.32 + i * 0.28, 1.86, s * (w + 0.5)], [-1.6 + i * 0.28, 1.86, s * (w + 0.5)]], [0, 1, 0]); // prettier-ignore
      break;
    }
    case "float": {
      wheels(m, p, [-1.05, 1.15], w - 0.1, 0.27);
      loft(m, p.body, [{ x: -h, w: w * 0.95, y0: 0.3, y1: 0.62, r: 0.05 }, { x: h - 0.3, w, y0: 0.3, y1: 0.62, r: 0.05 }, { x: h, w: w * 0.8, y0: 0.34, y1: 0.56, r: 0.12 }]); // prettier-ignore
      loft(m, p.body, [{ x: h - 0.25, w: w * 0.86, y0: 0.55, y1: 1.02, r: 0.1 }, { x: h - 0.06, w: w * 0.8, y0: 0.5, y1: 0.9, r: 0.12 }]); // prettier-ignore
      m.flat(p.body).box([0.05, 1.84, 0], [h - 0.12, 0.05, w], 0.04);
      for (const s of [-1, 1]) for (const x of [-h + 0.15, 0.55, h - 0.3]) m.round(p.chrome).pipe([[x, 0.6, s * (w - 0.08)], [x, 1.82, s * (w - 0.08)]], 0.03, 5); // prettier-ignore
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        box(m, p.wood, -1.45 + i * 0.4, 0.74, -0.46 + j * 0.46, 0.18, 0.11, 0.21, 0);
        m.round(p.white).lathe([[0, 0.05], [0.24, 0.05], [0.34, 0.02], [0.36, 0]], 6, [-1.45 + i * 0.4, 0.84, -0.46 + j * 0.46], "y"); // prettier-ignore
      } // prettier-ignore
      box(m, p.leather, 0.85, 0.78, 0, 0.2, 0.13, 0.5);
      eyesOf(m, p, h - 0.03, 0.7, w * 0.6, 0.1);
      tails(m, p, -h, 0.5, w * 0.8, 0.06);
      break;
    }
    case "sports": {
      loft(m, p.body, [
        { x: -h, w: w * 0.72, y0: 0.36, y1: 0.62, r: 0.12 },
        { x: -h + 0.35, w: w * 0.94, y0: 0.24, y1: 0.8, r: 0.2 },
        { x: -1.05, w, y0: 0.22, y1: 0.84, r: 0.2 },
        { x: -0.9, w: w * 0.98, y0: 0.22, y1: 0.8, r: 0.12 },
        { x: 0.35, w: w * 0.97, y0: 0.22, y1: 0.78, r: 0.12 },
        { x: 0.95, w, y0: 0.22, y1: 0.8, r: 0.2 },
        { x: h - 0.35, w: w * 0.9, y0: 0.26, y1: 0.66, r: 0.2 },
        { x: h, w: w * 0.62, y0: 0.34, y1: 0.48, r: 0.1 },
      ]);
      // Open: seats, a wheel, a low screen.
      m.flat(p.black).box([-0.3, 0.8, 0], [0.62, 0.025, w * 0.74], 0.02);
      for (const s of [-0.36, 0.36]) {
        m.round(p.leather).box([-0.3, 0.86, s], [0.24, 0.08, 0.24], 0.06);
        m.round(p.leather).box([-0.6, 1.02, s], [0.08, 0.24, 0.24], 0.06);
      }
      m.flat(p.glass).face([[0.42, 0.8, -w * 0.78], [0.42, 0.8, w * 0.78], [0.16, 1.14, w * 0.66], [0.16, 1.14, -w * 0.66]], [1, 0.6, 0]); // prettier-ignore
      m.flat(p.glass).face([[0.41, 0.8, -w * 0.78], [0.41, 0.8, w * 0.78], [0.15, 1.14, w * 0.66], [0.15, 1.14, -w * 0.66]], [-1, -0.6, 0]); // prettier-ignore
      m.round(p.chrome).pipe([[0.42, 0.8, -w * 0.78], [0.16, 1.14, -w * 0.66], [0.16, 1.14, w * 0.66], [0.42, 0.8, w * 0.78]], 0.025, 5); // prettier-ignore
      for (const s of [-0.16, 0.16]) box(m, p.white, 1.2, 0.8, s, 0.62, 0.012, 0.07, 0);
      wheels(m, p, [-1.25, 1.25], w - 0.08, 0.32, 0.13);
      bumpers(m, p, h - 0.02, w * 0.6, 0.4);
      eyesOf(m, p, h - 0.24, 0.55, w * 0.62, 0.12);
      tails(m, p, -h + 0.05, 0.55, w * 0.55, 0.06);
      break;
    }
    case "bus": {
      crate(m, p, k.long, w, 2.95, 0.3, p.cream, null);
      wheels(m, p, [-2.9, 2.9], w - 0.14, 0.46, 0.16);
      for (let i = 0; i < 7; i++) side(m, p.glass, -4 + i * 1.18, 2.02, w * 0.995, 0.5, 0.38);
      side(m, p.cream, -0.3, 1.45, w * 1.002, 4.3, 0.07);
      box(m, p.sign, h - 0.42, 2.75, 0, 0.2, 0.16, w * 0.62, 0.02);
      for (const x of [-2.8, -0.4, 2]) box(m, p.sheet, x, 3.03, 0, 0.45, 0.07, 0.4, 0.03);
      break;
    }
    case "flatbed": {
      wheels(m, p, [-2, -1.2, 2.2], w - 0.14, 0.4, 0.14);
      loft(m, p.body, [{ x: 1.35, w, y0: 0.45, y1: 2.05, r: 0.16 }, { x: 2.3, w, y0: 0.45, y1: 2.1, r: 0.2 }, { x: 2.42, w: w * 0.98, y0: 0.45, y1: 1.3, r: 0.1 }]); // prettier-ignore
      loft(m, p.body, [{ x: 2.3, w: w * 0.9, y0: 0.4, y1: 1.3, r: 0.18 }, { x: h - 0.1, w: w * 0.84, y0: 0.45, y1: 1.12, r: 0.22 }, { x: h, w: w * 0.7, y0: 0.55, y1: 1, r: 0.15 }]); // prettier-ignore
      loft(m, p.glass, [{ x: 2.28, w: w * 0.86, y0: 1.28, y1: 1.98, r: 0.1 }, { x: 2.5, w: w * 0.86, y0: 1.26, y1: 1.32, r: 0.03 }]); // prettier-ignore
      side(m, p.glass, 1.85, 1.62, w * 1.002, 0.3, 0.25);
      box(m, p.wood, -1.0, 0.98, 0, 2.2, 0.07, w, 0.02);
      for (const s of [-1, 1]) box(m, p.body, -1, 1.15, s * (w - 0.03), 2.2, 0.16, 0.04, 0.01);
      box(m, p.body, 1.24, 1.4, 0, 0.05, 0.42, w, 0.02);
      bumpers(m, p, h - 0.02, w * 0.86, 0.5);
      eyesOf(m, p, h - 0.05, 0.8, w * 0.66, 0.14);
      tails(m, p, -h, 0.8, w * 0.82, 0.08);
      break;
    }
    case "engine": {
      crate(m, p, k.long, w, 2.1, 0.7, p.sheet, null);
      wheels(m, p, [-2.3, 2.3], w - 0.14, 0.46, 0.16);
      side(m, p.glass, 2.55, 1.55, w * 1.0, 0.5, 0.26);
      side(m, p.sheet, -1.2, 1.1, w * 1.003, 1.9, 0.5);
      // The ladder, longer than itself.
      for (const s of [-0.38, 0.38]) box(m, p.chrome, -0.4, 2.5, s, 3.9, 0.06, 0.05, 0.01);
      for (let i = 0; i < 16; i++) box(m, p.chrome, -4.1 + i * 0.5, 2.5, 0, 0.03, 0.03, 0.36, 0);
      for (const x of [-2.4, 1.6]) box(m, p.black, x, 2.28, 0, 0.12, 0.16, 0.5, 0.02);
      disc(m, p.cream, -3.2, 2.32, 0.72, 0.42, 0.24);
      break;
    }
    case "tram": {
      loft(m, p.body, [{ x: -h, w: w * 0.8, y0: 0.35, y1: 1.5, r: 0.1 }, { x: -h + 0.7, w, y0: 0.3, y1: 1.5, r: 0.05 }, { x: h - 0.7, w, y0: 0.3, y1: 1.5, r: 0.05 }, { x: h, w: w * 0.8, y0: 0.35, y1: 1.5, r: 0.1 }]); // prettier-ignore
      loft(m, p.cream, [{ x: -h + 0.05, w: w * 0.78, y0: 1.48, y1: 2.9, r: 0.2 }, { x: -h + 0.7, w: w * 0.98, y0: 1.48, y1: 3.1, r: 0.3 }, { x: h - 0.7, w: w * 0.98, y0: 1.48, y1: 3.1, r: 0.3 }, { x: h - 0.05, w: w * 0.78, y0: 1.48, y1: 2.9, r: 0.2 }]); // prettier-ignore
      for (let i = 0; i < 9; i++) side(m, p.glass, -5.4 + i * 1.35, 2.15, w * 0.99, 0.56, 0.42);
      for (const s of [-1, 1]) box(m, p.glass, s * (h - 0.05), 2.15, 0, 0.03, 0.42, w * 0.6, 0);
      box(m, p.body, 0, 3.18, 0, 5.4, 0.1, 0.5, 0.05);
      for (const s of [-1, 1]) m.round(p.black).pipe([[-0.9, 3.3, s * 0.4], [0.5, 4.1, s * 0.4], [-0.6, 5, s * 0.6]], 0.035, 5); // prettier-ignore
      box(m, p.black, -0.6, 5.02, 0, 0.05, 0.03, 0.8, 0);
      eyesOf(m, p, h - 0.02, 1.0, 0.5, 0.15);
      eyesOf(m, p, -h + 0.02, 1.0, 0.5, 0.15);
      break;
    }
  }
  return m;
}

/** What stands on the back of a lorry, or on a roof. Its foot at 0. */
export function load(kit: Kit, p: Paints, what: string): Model {
  const m = new Model();
  const bronze = kit.plain(0x9a6a3a, 0.35, { metallic: 1 });
  switch (what) {
    case "piano": {
      const o: [number, number][] = [[-0.9, -0.75], [0.8, -0.75], [0.8, 0.2], [0.35, 0.35], [0.05, 0.75], [-0.5, 0.85], [-0.9, 0.6]]; // prettier-ignore
      m.flat(p.black).prism(o, [0, 0.95, 0], [1, 0, 0], [0, 0, 1], 0.16);
      m.flat(p.white).box([0.62, 1.12, -0.24], [0.13, 0.02, 0.46], 0);
      for (let i = 0; i < 7; i++) m.flat(p.black).box([0.57, 1.15, -0.62 + i * 0.12], [0.07, 0.01, 0.02], 0); // prettier-ignore
      for (const [x, z] of [[0.6, -0.6], [0.6, 0.1], [-0.6, 0.5]] as const) m.round(p.black).pipe([[x, 0, z], [x, 0.8, z]], 0.06, 6); // prettier-ignore
      m.flat(p.leather).box([1.25, 0.45, -0.25], [0.18, 0.06, 0.35], 0.03);
      break;
    }
    case "statue": {
      m.flat(kit.of("slabs", 0xcfc5b0)).box([0, 0.25, 0], [0.8, 0.25, 0.8], 0.05);
      m.round(bronze).lathe([[0.5, 0.55], [0.9, 0.42], [1.5, 0.28], [1.9, 0.36], [2.2, 0.24], [2.3, 0.1], [2.4, 0.17], [2.6, 0.19], [2.75, 0.1], [2.8, 0]], 12, [0, 0, 0], "y"); // prettier-ignore
      m.round(bronze).pipe(
        [
          [0, 2.05, 0.2],
          [0.35, 2.35, 0.5],
          [0.3, 2.95, 0.6],
        ],
        0.08,
        6,
      );
      m.round(bronze).pipe(
        [
          [0, 2.05, -0.2],
          [0.2, 1.6, -0.5],
          [0.45, 1.5, -0.3],
        ],
        0.08,
        6,
      );
      m.round(p.sign).lathe(
        [
          [0, 0],
          [0.1, 0.13],
          [0.3, 0.1],
          [0.42, 0],
        ],
        8,
        [0.3, 2.95, 0.6],
        "y",
      );
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        m.round([p.red, p.yellow, p.white][i % 3]!).lathe([[-0.1, 0], [0, 0.13], [0.1, 0]], 7, [Math.cos(a) * 1.05, 0.1, Math.sin(a) * 1.0], "y"); // prettier-ignore
      }
      break;
    }
    case "barrels":
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          m.round(p.sheet).lathe([[0, 0], [0, 0.32], [0.3, 0.35], [0.62, 0.35], [0.9, 0.32], [0.9, 0]], 12, [-1.4 + i * 0.85, 0, -0.72 + j * 0.72], "y"); // prettier-ignore
          m.round(kit.plain(0x8b8f90, 0.7)).lathe([[0, 0.24], [0.03, 0.22], [0.03, 0]], 10, [-1.4 + i * 0.85, 0.9, -0.72 + j * 0.72], "y"); // prettier-ignore
        }
      break;
    case "lens":
      m.round(kit.plain(0xbfe6ea, 0.05, { clearcoat: 1, emissive: [0.25, 0.5, 0.55] })).lathe([[0, 0.2], [0.12, 0.5], [0.4, 0.62], [0.68, 0.5], [0.8, 0.2], [0.8, 0]], 18, [0, 0.05, 0], "y"); // prettier-ignore
      m.round(bronze).lathe(
        [
          [0, 0.55],
          [0.06, 0.55],
          [0.06, 0],
        ],
        18,
        [0, 0, 0],
        "y",
      );
      break;
    case "band":
      for (let i = 0; i < 5; i++) {
        const x = -3 + i * 1.4;
        m.round(p.red).lathe(
          [
            [0, 0.26],
            [0.5, 0.2],
            [0.62, 0],
          ],
          9,
          [x, 0, (i % 2) * 0.9 - 0.45],
          "y",
        );
        m.round(p.cream).lathe([[-0.13, 0], [0, 0.14], [0.13, 0]], 9, [x, 0.75, (i % 2) * 0.9 - 0.45], "y"); // prettier-ignore
        m.round(bronze).lathe([[0, 0.03], [0.4, 0.06], [0.62, 0.24]], 10, [x + 0.15, 0.55, (i % 2) * 0.9 - 0.45], "x"); // prettier-ignore
      }
      break;
    default:
      m.flat(p.wood).box([0, 0.3, 0], [0.4, 0.3, 0.4], 0.02);
  }
  return m;
}
