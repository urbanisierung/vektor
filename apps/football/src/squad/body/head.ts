/**
 * The head of a footballer: rounded solids that flow into each other, sampled along rays from the middle of the head.
 * All points are relative to that middle, between the eyes and behind them, in metres of a head of size 1.
 */
import {
  bone,
  EYE,
  BALL,
  EYES,
  type Face,
  Mould,
  mouldEyes,
  type P3,
  type Pull,
  bump,
  clamp,
  ramp,
  type Skinned,
} from "@vektor/people";
import { FACE_BONES } from "./express";
import { mouldHairOf } from "./hair";
import type { Level } from "./mould";
import { boneRest, HEIGHT, type Person, roll } from "./person";
import { Region, shiftOf } from "./regions";

/** What a seed decides about a face beyond `personOf`'s own swings: each around 0, -1..1. */
export function traits(
  seed: number,
): Required<Pick<Face, "brow" | "chin" | "tilt" | "eyeSize" | "bridge">> {
  const swing = (n: number): number => roll(seed, n) + roll(seed, n + 71) - 1;
  return {
    brow: swing(201),
    chin: swing(202),
    tilt: swing(203),
    eyeSize: swing(204),
    bridge: swing(205),
  };
}

const join = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const cut = (a: number, b: number, k: number): number => -join(-a, b, k);
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => {
  const a = Math.hypot(x / rx, y / ry, z / rz);
  const b = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return b < 1e-9 ? -Math.min(rx, ry, rz) : (a * (a - 1)) / b;
};
/** A rounded stick from a to b, thicker or thinner at its end. */
const stick = (
  x: number,
  y: number,
  z: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  ra: number,
  rb: number,
): number => {
  const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
  const [wx, wy, wz] = [x - ax, y - ay, z - az];
  const t = clamp((wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz));
  return Math.hypot(wx - ux * t, wy - uy * t, wz - uz * t) - (ra + (rb - ra) * t);
};

/** Height of the slit between the lips. */
export const MOUTH = -0.069;

/** Distance to the skin, negative inside. */
export function skin(f: Face, px: number, py: number, z: number): number {
  // Broad and narrow heads, long and short chins.
  const x = Math.abs(px) / (1 + 0.045 * clamp(0.6 * f.wide + 0.4 * f.jaw, -1.2, 1.2));
  const y = py < 0 ? py / (1 + 0.04 * (f.chin ?? 0) + 0.025 * f.nose) : py;
  const { brow = 0, chin = 0, bridge = 0, jaw, wide, lips, old } = f;
  const man = f.man - 0.9;
  // Skull, forehead, the mass of the face.
  let d = egg(x, y - 0.031, z - 0.012, 0.0775, 0.087, 0.095);
  d = join(d, egg(x, y - 0.038, z + 0.028, 0.063, 0.054, 0.059), 0.03);
  d = join(d, egg(x, y + 0.026, z + 0.032, 0.06 + 0.002 * wide, 0.066, 0.055), 0.03);
  d = cut(d, egg(x - 0.09, y - 0.024, z + 0.056, 0.02, 0.028, 0.028), 0.022);
  // Cheekbones and the arch back to the ear.
  d = join(d, egg(x - 0.045, y + 0.025, z + 0.058, 0.018, 0.013, 0.022), 0.028);
  d = join(d, stick(x, y, z, 0.05, -0.024, -0.05, 0.065, -0.013, 0.0, 0.008, 0.007), 0.022);
  // Jaw: the corner under the ear, the body to the chin, the branch up to the ear.
  const broad = 0.0485 + 0.0085 * jaw + 0.004 * man;
  const low = -0.074 - 0.002 * jaw;
  d = join(
    d,
    stick(x, y, z, broad, low, -0.004, 0.015, -0.1 - 0.002 * chin, -0.074, 0.0145, 0.0135),
    0.022,
  );
  d = join(d, stick(x, y, z, broad, low, -0.004, 0.061, -0.02, 0.008, 0.0135, 0.012), 0.02);
  d = join(d, egg(x - broad + 0.001, y + 0.047, z + 0.02, 0.017, 0.031, 0.023), 0.02);
  d = join(d, egg(x, y + 0.066, z + 0.046, 0.04 + 0.003 * jaw, 0.039, 0.046), 0.022);
  d = join(
    d,
    egg(
      x,
      y + 0.1015 + 0.002 * chin,
      z + 0.078 + 0.003 * chin,
      0.022 + 0.004 * chin,
      0.015,
      0.0165,
    ),
    0.014,
  );
  // Flesh of the cheek, and the hollow of a lean one.
  const flesh = 0.0185 + 0.003 * f.cheeks - 0.002 * old;
  d = join(d, egg(x - 0.034, y + 0.047, z + 0.062, flesh, flesh * 1.3, 0.019), 0.028);
  d = cut(
    d,
    egg(x - 0.06, y + 0.053, z + 0.066, 0.009, 0.02, 0.012),
    0.001 + 0.007 * clamp(0.3 - f.cheeks),
  );
  // Brow ridge, eye sockets.
  const ridge = 0.0078 + 0.0018 * brow + 0.001 * man;
  d = join(
    d,
    stick(
      x,
      y,
      z,
      0.006,
      0.0175,
      -0.0875 - 0.0022 * brow,
      0.047,
      0.022,
      -0.07 - 0.001 * brow,
      ridge,
      ridge * 0.75,
    ),
    0.016,
  );
  d = cut(d, egg(x - 0.0318, y - 0.001, z + 0.101, 0.021, 0.0132, 0.0172), 0.012);
  d = cut(d, egg(x - 0.0145, y - 0.0, z + 0.0985, 0.0058, 0.011, 0.01), 0.01);
  // The nose: bridge, tip, wings, holes.
  const long = 0.0042 * f.nose + 0.001 * old;
  const tipY = -0.0385 - long * 0.8;
  const tipZ = -0.1125 - long;
  const flat = clamp(wide, -1, 1.5);
  d = join(
    d,
    stick(
      x,
      y,
      z,
      0,
      0.007,
      -0.0865 - 0.0022 * bridge,
      0,
      tipY + 0.004,
      tipZ + 0.0085 - 0.0012 * bridge,
      0.0062,
      0.0072 + 0.001 * flat,
    ),
    0.012,
  );
  d = join(d, egg(x, y - tipY, z - tipZ - 0.0092, 0.0092 + 0.001 * flat, 0.0082, 0.0092), 0.006);
  const wing = 0.0115 + 0.0028 * flat;
  d = join(d, egg(x - wing, y - tipY + 0.0035, z - tipZ - 0.019, 0.0062, 0.0066, 0.009), 0.0045);
  d = cut(
    d,
    egg(x - 0.0068 - 0.0008 * flat, y - tipY + 0.0108, z - tipZ - 0.0128, 0.0036, 0.004, 0.0054),
    0.003,
  );
  // The mound of the mouth, philtrum, lips, the slit, the hollow under the lower lip.
  const full = 1 + 0.2 * lips - 0.12 * old;
  d = join(d, egg(x, y - MOUTH - 0.001, z + 0.0745, 0.033, 0.025, 0.023), 0.018);
  d = cut(
    d,
    stick(x, y, z, 0, tipY - 0.012, -0.1035, 0, MOUTH + 0.01, -0.1025, 0.0016, 0.0026),
    0.004,
  );
  const bow = 0.0045 * full;
  const fwd = 0.0008 + 0.0008 * clamp(lips);
  d = join(
    d,
    stick(
      x,
      y,
      z,
      0.0042,
      MOUTH + 0.0046,
      -0.0945 - fwd,
      0.0262,
      MOUTH + 0.0002,
      -0.084,
      bow,
      0.0018,
    ),
    0.004,
  );
  d = join(d, egg(x, y - MOUTH - 0.0035, z + 0.0952 + fwd, 0.005, bow * 0.9, bow * 0.9), 0.0035);
  d = join(
    d,
    stick(
      x,
      y,
      z,
      0,
      MOUTH - 0.0062,
      -0.0932 - fwd,
      0.0225,
      MOUTH - 0.0018,
      -0.0845,
      bow * 1.28,
      0.002,
    ),
    0.004,
  );
  d = cut(
    d,
    stick(x, y, z, 0, MOUTH, -0.1025 - fwd, 0.028, MOUTH - 0.0006, -0.0885, 0.0011, 0.0011),
    0.003,
  );
  d = cut(d, egg(x, y - MOUTH + 0.0175, z + 0.101, 0.015, 0.0045, 0.0075), 0.008);
  // Fold from the nose past the mouth, deeper with the years.
  const fold = 0.0007 + 0.0012 * old;
  d = cut(
    d,
    stick(x, y, z, 0.018, tipY - 0.001, -0.0985, 0.034, MOUTH - 0.004, -0.0885, fold, fold * 0.6),
    0.007,
  );
  return d;
}

/** How far the skin is from the middle in a direction of unit length. */
export function reach(f: Face, x: number, y: number, z: number): number {
  let r = 0.2;
  for (let i = 0; i < 40; i++) {
    const d = skin(f, x * r, y * r, z * r);
    r -= d * 0.9;
    if (Math.abs(d) < 4e-5) break;
  }
  return r;
}
/** z of the skin straight in front of x, y. */
function front(f: Face, x: number, y: number): number {
  let z = -0.16;
  for (let i = 0; i < 40; i++) {
    const d = skin(f, x, y, z);
    z += d * 0.9;
    if (Math.abs(d) < 4e-5) break;
  }
  return z;
}

/** Where columns and rows lie: dense in the face. Angles from -Z to the right, and up. */
const azimuth = (u: number): number => {
  const t = 2 * u - 1;
  const a = Math.abs(t);
  return Math.sign(t) * Math.PI * (0.34 * a + 0.66 * a ** 2.6);
};
const elevation = (v: number): number => {
  const t = 2 * v - 0.82;
  const to = t < 0 ? -0.82 : 1.18;
  const s = t / to;
  // Slope 0.7 per unit of t near the mouth and eyes, more towards the poles.
  const end = t < 0 ? -1.27 : 1.87;
  return clamp(-0.3 + end * (0.45 * s + 0.55 * s * s), -Math.PI / 2, Math.PI / 2);
};
/** s and v of the face as paint.wgsl reads them: around the middle, and height over 0.3 m. */
const paint = (x: number, y: number, z: number): [number, number] => [
  0.5 + Math.atan2(x, -z) / (Math.PI * 2),
  0.5 - y / 0.3,
];

export interface HeadPlace {
  /** The middle of the head in the rest pose, and its size. */
  at: P3;
  size: number;
}

const HEAD = bone("head");
const JAW = bone("jaw");

/** What moves a point of the face: jaw below the mouth, face bones near their points. */
export function facePull(x: number, y: number, z: number): Pull {
  const jaw =
    ramp(MOUTH + 0.0012, MOUTH - 0.0012, y - 0.25 * Math.max(0, Math.abs(x) - 0.028)) *
    ramp(0.012, -0.035, z) *
    (1 - ramp(-0.116, -0.14, y));
  const out: Pull = [];
  let sum = 0;
  if (z < -0.04)
    for (const b of FACE_BONES) {
      const d = Math.hypot(x - b.at[0], y - b.at[1], z - b.at[2]) / b.r;
      if (d > 1.8) continue;
      let w = Math.exp(-d * d * 1.2) * 0.9;
      // The upper lip leaves the lower one alone.
      if (b.name.startsWith("upperLip")) w *= ramp(MOUTH - 0.001, MOUTH + 0.001, y);
      out.push([b.bone, w]);
      sum += w;
    }
  const take = Math.min(0.9, sum);
  if (sum > 0) for (const p of out) p[1] *= take / sum;
  out.push([JAW, jaw * (1 - take)], [HEAD, (1 - jaw) * (1 - take)]);
  return out;
}

/** Half axes of the patch that holds the lids. */
const OUTER = [0.0222, 0.0142] as const;
/** From the slit (v = 0) to the face (v = 1), relative to the eye; +x away from the nose. */
function lidPoint(f: Face, u: number, v: number): [x: number, y: number, t: number] {
  const { tilt = 0, eyeSize = 0 } = f;
  const a = u * Math.PI * 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // An almond, hooded a little: wider than high, the outer corner higher.
  const ax = (0.0145 + 0.0006 * eyeSize) * c;
  const ay =
    (s > 0 ? 0.0056 + 0.0007 * eyeSize : 0.0043 + 0.0004 * eyeSize) *
      Math.sign(s) *
      Math.abs(s) ** 1.2 +
    (0.0008 + 0.0011 * tilt) * c;
  const t = v ** 1.15;
  return [ax + (OUTER[0] * c - ax) * t, ay + (OUTER[1] * s - ay) * t, t];
}

function mouldFace(m: Mould, f: Face, { at, size }: HeadPlace, level: Level): void {
  const nu = [14, 26, 54][level]!;
  const nv = [10, 20, 42][level]!;
  const lids = level > 0;
  const point = (u: number, v: number, out: P3): void => {
    const az = azimuth(u);
    const el = elevation(v);
    const c = Math.cos(el);
    const [x, y, z] = [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
    const r = reach(f, x, y, z);
    out[0] = x * r;
    out[1] = y * r;
    out[2] = z * r;
  };
  const probe: P3 = [0, 0, 0];
  const uv: [number, number][] = [];
  const local: P3[] = [];
  m.sheet({
    nu,
    nv,
    closed: true,
    flip: true,
    at(u, v, out) {
      point(u, v, out);
      const [x, y, z] = out;
      const i = Math.round(u * nu);
      const j = Math.round(v * nv);
      local[j * (nu + 1) + i] = [x, y, z];
      uv[j * (nu + 1) + i] = paint(x, y, z);
      if (i === 0) {
        local[j * (nu + 1) + nu] = [x, y, z];
        uv[j * (nu + 1) + nu] = [1, 0.5 - y / 0.3];
        uv[j * (nu + 1)] = [0, 0.5 - y / 0.3];
      }
      for (let c = 0; c < 3; c++) out[c] = at[c]! + out[c]! * size;
    },
    uv: (u, v) => uv[Math.round(v * nv) * (nu + 1) + Math.round(u * nu)]!,
    pull: (u, v) => facePull(...local[Math.round(v * nv) * (nu + 1) + Math.round(u * nu)]!),
    hole(u, v) {
      if (!lids || Math.abs(azimuth(u)) > 0.8) return false;
      point(u, v, probe);
      // Coarse cells reach far: fewer of them make way for the lids.
      const k = level === 2 ? 0.86 : 0.66;
      return (
        ((Math.abs(probe[0]) - EYE[0]) / (OUTER[0] * k)) ** 2 +
          ((probe[1] - EYE[1]) / (OUTER[1] * k)) ** 2 <
        1
      );
    },
  });
}

/** z of the lids where they lie on the ball, x and y from the eye. */
const ballAt = (x: number, y: number): number =>
  -Math.sqrt(Math.max((BALL + 0.0012) ** 2 - x * x - y * y, 1e-6)) + EYE[2];

function mouldLids(m: Mould, f: Face, { at, size }: HeadPlace, level: Level): void {
  const rings = level === 2 ? 5 : 3;
  const round = level === 2 ? 28 : 12;
  for (const side of [-1, 1]) {
    const lid = bone(side < 0 ? "lidL" : "lidR");
    m.sheet({
      nu: round,
      nv: rings,
      closed: true,
      flip: side < 0,
      at(u, v, out) {
        const [x, y, t] = lidPoint(f, u, v);
        const face = front(f, EYE[0] + x, EYE[1] + y);
        const s = ramp(0.2, 1, t);
        const edge = 0.0016 * ramp(0.14, 0, t);
        // The fold of the lid: a crease, and the hood above it standing out.
        const fold = y > 0 ? 0.0019 * bump(t - 0.45, 0.11) - 0.0012 * bump(t - 0.68, 0.14) : 0;
        out[0] = at[0] + side * (EYE[0] + x) * size;
        out[1] = at[1] + (EYE[1] + y) * size;
        out[2] =
          at[2] + (Math.min(ballAt(x, y), face + 0.004) * (1 - s) + face * s + edge + fold) * size;
      },
      uv(u, v) {
        const [x, y] = lidPoint(f, u, v);
        return paint(side * (EYE[0] + x), EYE[1] + y, front(f, EYE[0] + x, EYE[1] + y));
      },
      pull(u, v) {
        const [, y, t] = lidPoint(f, u, v);
        const w = ramp(-0.001, 0.003, y) * ramp(1, 0.35, t);
        return [
          [lid, w],
          [HEAD, 1 - w],
        ];
      },
    });
    if (level < 2) continue;
    // Lashes: a narrow dark fringe along the upper lid. s = 2 tells paint.wgsl.
    const shift = m.shift;
    m.shift = shiftOf(Region.lock);
    m.sheet({
      nu: 14,
      nv: 1,
      flip: side < 0,
      at(u, v, out) {
        const [x, y] = lidPoint(f, 0.02 + 0.46 * u, 0);
        const long = v * (0.35 + 0.65 * Math.sin(Math.PI * u) + 0.25 * (1 - u));
        out[0] = at[0] + side * (EYE[0] + x * (1 + 0.04 * v)) * size;
        out[1] = at[1] + (EYE[1] + y + 0.0009 * long) * size;
        out[2] = at[2] + (ballAt(x, y) + 0.0012 - 0.0022 * long) * size;
      },
      uv: (u, v) => [2 + 0.01 * u, v],
      pull: () => [[lid, 1]],
    });
    m.shift = shift;
  }
}

/** An ear as a sheet from the bottom of its bowl (v = 0) over the rim (v = 0.55) to the root behind. */
function mouldEars(m: Mould, f: Face, { at, size }: HeadPlace, level: Level): void {
  if (level === 0) return;
  const nu = level === 2 ? 20 : 10;
  const nv = level === 2 ? 9 : 4;
  for (const side of [-1, 1]) {
    const from = reach(f, side * 0.995, -0.05, 0.09);
    m.sheet({
      nu,
      nv,
      closed: true,
      flip: side > 0,
      at(u, v, out) {
        // a: 0 to the back, PI/2 up.
        const a = u * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const rim = v <= 0.6;
        const r = rim ? v / 0.6 : 1 - ((v - 0.6) / 0.4) * 0.55;
        // Wider above, a soft lobe below, straight towards the face.
        const z = r * c * (0.0165 + 0.0025 * s) * (c < 0 ? 0.78 : 1);
        const y = r * s * (s < 0 ? 0.0305 : 0.031) - (s < 0 ? 0.002 * r : 0);
        const lobe = ramp(-0.5, -0.9, s);
        let w: number;
        if (rim) {
          const helix = 0.0045 * bump(r - 0.88, 0.13) * (1 - 0.7 * lobe) * ramp(-1, -0.4, c);
          const anti = 0.0032 * bump(r - 0.55, 0.11) * ramp(-0.75, -0.1, c + 0.3 * s);
          const tragus = 0.0048 * bump(r - 0.55, 0.2) * bump(a - 3.35, 0.35);
          const concha = -0.0062 * ramp(0.55, 0.15, r);
          w = 0.0052 + helix + anti + tragus + concha - 0.0015 * ramp(0.9, 1, r);
        } else w = -0.006 * ramp(0.6, 1, v) + 0.0037 * ramp(0.75, 0.6, v);
        // The whole ear stands off more at the back and leans back at the top.
        const stand = 0.009 * clamp((z + 0.012) / 0.03) * (rim ? 1 : r);
        out[0] = at[0] + side * (from - 0.001 + w + stand) * size;
        out[1] = at[1] + (-0.008 + y) * size;
        out[2] = at[2] + (0.011 + z + 0.17 * y) * size;
      },
      uv: (u, v) => [0.74 + 0.02 * u * (side < 0 ? -1 : 1), 0.52 + 0.04 * v],
      pull: () => [[HEAD, 1]],
    });
  }
}

export function mouldHeadOf(p: Person, level: Level): Skinned {
  const rest = boneRest(p.kind, p.head);
  const o = HEAD * 3;
  const size = (p.head * HEIGHT) / 1.7;
  const place: HeadPlace = {
    at: [0, rest[o + 1]! + EYES * size, rest[o + 2]! - 0.004],
    size,
  };
  const m = new Mould();
  m.shift = shiftOf(Region.face);
  mouldFace(m, p.face, place, level);
  mouldEars(m, p.face, place, level);
  if (level > 0) {
    mouldLids(m, p.face, place, level);
    m.shift = shiftOf(Region.eye);
    mouldEyes(m, place, 0, level === 2 ? 0.6 : 0.34);
  }
  mouldHairOf(m, p, place, level);
  return m.build();
}
