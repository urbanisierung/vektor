/**
 * Heads: a skull and a face put together from rounded solids that flow into each other, sampled along rays from the
 * middle of the head. Everything here is relative to that middle, between the eyes and behind them, in metres.
 */
import { bump, clamp, Mould, noise, type P3, type Pull, ramp } from "./mould";
import { bone } from "./skeleton";

export interface Face {
  /** 0 woman .. 1 man: jaw, brow, nose. */
  man: number;
  /** 0 child .. 1 grown up. */
  grown: number;
  /** 0 .. 1: hollow cheeks, bags, a longer nose. */
  old: number;
  /** Around 0: breadth of the jaw, length and breadth of the nose, fullness of cheeks and lips. */
  jaw: number;
  nose: number;
  wide: number;
  cheeks: number;
  lips: number;
  /** Around 0, read by sculpts that know them (not by this one): brow ridge, chin, eyes (outer corner up, size), bridge of the nose. */
  brow?: number;
  chin?: number;
  tilt?: number;
  eyeSize?: number;
  bridge?: number;
}
export const PLAIN_FACE: Face = {
  man: 0,
  grown: 1,
  old: 0,
  jaw: 0,
  nose: 0,
  wide: 0,
  cheeks: 0,
  lips: 0,
};

/** Of the head's middle above the head bone. */
export const EYES = 0.07;
export const EYE: Readonly<P3> = [0.0315, 0, -0.0725];
export const BALL = 0.0122;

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
const stick = (p: P3, a: P3, b: P3, ra: number, rb: number): number => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [wx, wy, wz] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp((wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz));
  return Math.hypot(wx - ux * t, wy - uy * t, wz - uz * t) - (ra + (rb - ra) * t);
};

/** Distance to the skin, negative inside. */
function skin(f: Face, px: number, y: number, z: number): number {
  const x = Math.abs(px);
  const p: P3 = [x, y, z];
  const young = 1 - f.grown;
  const { man, old } = f;
  let d = egg(x, y - 0.03, z - 0.014, 0.0735, 0.087, 0.0935);
  // Forehead, a little flatter than the skull.
  d = join(d, egg(x, y - 0.034, z + 0.03, 0.06, 0.055, 0.055), 0.03);
  d = join(d, egg(x, y + 0.03, z + 0.03, 0.055 + 0.003 * f.wide, 0.066, 0.053), 0.03);
  const low = -0.0685 + 0.01 * young - 0.004 * man;
  const broad = 0.0435 + 0.006 * man + 0.007 * f.jaw + 0.003 * young;
  // Corners of the jaw, then the chin.
  d = join(
    d,
    stick(p, [broad, low + 0.02, 0.006], [0.016, low - 0.022, -0.062], 0.017, 0.015),
    0.024,
  );
  d = join(d, egg(x, y - low + 0.03, z + 0.068, 0.02 + 0.004 * man, 0.013, 0.014), 0.018);
  // Cheekbones and the flesh below them.
  d = join(d, egg(x - 0.045, y + 0.02, z + 0.06, 0.019, 0.013, 0.016), 0.026);
  const flesh = 0.017 + 0.004 * f.cheeks + 0.004 * young - 0.004 * old;
  d = join(d, egg(x - 0.034, y + 0.045, z + 0.062, flesh, flesh * 1.3, 0.017), 0.022);
  // Brow and the hollow under it.
  const brow = 0.0075 + 0.0022 * man;
  d = join(
    d,
    stick(p, [0.008, 0.017, -0.085 - 0.002 * man], [0.046, 0.0215, -0.066], brow, brow * 0.8),
    0.018,
  );
  d = cut(d, egg(x - 0.0305, y - 0.001, z + 0.1, 0.0205, 0.0125, 0.0165), 0.014);
  d = cut(d, egg(x - 0.014, y - 0.001, z + 0.098, 0.006, 0.011, 0.01), 0.01);
  // The nose: bridge, tip, wings, holes.
  const long = 0.003 * f.nose + 0.003 * old + 0.002 * man - 0.007 * young;
  const tipY = -0.0375 - long * 0.8;
  const tipZ = -0.1095 - long;
  d = join(
    d,
    stick(p, [0, 0.01, -0.0855], [0, tipY + 0.004, tipZ + 0.0075], 0.0058, 0.0072 + 0.001 * f.wide),
    0.011,
  );
  d = join(d, egg(x, y - tipY, z - tipZ - 0.0085, 0.0088, 0.0078, 0.0085), 0.006);
  const wing = 0.0105 + 0.0014 * f.wide + 0.0012 * man;
  d = join(d, egg(x - wing, y - tipY + 0.0035, z - tipZ - 0.0175, 0.0056, 0.0062, 0.0088), 0.005);
  d = cut(d, egg(x - 0.0062, y - tipY + 0.0105, z - tipZ - 0.0125, 0.0034, 0.0042, 0.0052), 0.003);
  // Around the mouth, then the lips.
  const mouth = -0.0642 + 0.006 * young;
  d = join(d, egg(x, y - mouth - 0.001, z + 0.075, 0.03, 0.023, 0.0185), 0.02);
  d = cut(
    d,
    stick(p, [0, tipY - 0.013, -0.0985], [0, mouth + 0.0075, -0.0985], 0.0018, 0.003),
    0.005,
  );
  const full = 1 + 0.2 * f.lips - 0.25 * old - 0.12 * man;
  const bow = 0.0044 * full;
  d = join(
    d,
    stick(p, [0.0035, mouth + 0.0042, -0.0905], [0.0215, mouth + 0.0002, -0.0815], bow, 0.0021),
    0.0045,
  );
  d = join(
    d,
    stick(p, [0, mouth - 0.0055, -0.0898], [0.0195, mouth - 0.0012, -0.0818], bow * 1.22, 0.0022),
    0.0045,
  );
  d = cut(
    d,
    stick(p, [0, mouth, -0.0975], [0.0245, mouth - 0.0004, -0.0865], 0.001, 0.0011),
    0.0032,
  );
  d = cut(d, egg(x, y - mouth + 0.016, z + 0.0965, 0.014, 0.0042, 0.0075), 0.008);
  // Folds that come with the years, from the nose past the mouth.
  if (old > 0)
    d = cut(
      d,
      stick(
        p,
        [0.0165, tipY - 0.001, -0.0925],
        [0.0285, mouth - 0.006, -0.0855],
        0.0016 * old,
        0.0012 * old,
      ),
      0.007,
    );
  return d;
}

/** How far the skin is from the middle in a direction of unit length. */
export function reach(f: Face, x: number, y: number, z: number): number {
  let r = 0.19;
  for (let i = 0; i < 40; i++) {
    const d = skin(f, x * r, y * r, z * r);
    r -= d * 0.9;
    if (Math.abs(d) < 2e-5) break;
  }
  return r;
}
/** z of the skin straight in front of x, y. */
function front(f: Face, x: number, y: number): number {
  let z = -0.16;
  for (let i = 0; i < 40; i++) {
    const d = skin(f, x, y, z);
    z += d * 0.9;
    if (Math.abs(d) < 2e-5) break;
  }
  return z;
}

const TURN = Math.PI;
/** Where columns and rows of the head lie: dense in the face. Angles from -Z to the right, and up. */
export const azimuth = (u: number): number => {
  const t = 2 * u - 1;
  const a = Math.abs(t);
  return Math.sign(t) * TURN * (0.36 * a + 0.64 * a ** 2.6);
};
const elevation = (v: number): number => {
  const t = 2 * v - 0.86;
  return -0.3 + (t < 0 ? 0.76 * t - 0.76 * t * t : 0.8 * t + 0.72 * t * t);
};
/** Texture coordinates from the angles; `face` in surfaces.wgsl undoes them. */
const paint = (az: number, el: number): [number, number] => {
  const t = Math.abs(az) / TURN;
  return [0.5 + 0.5 * Math.sign(az) * (1 - (1 - t) ** 2), 0.5 - el / TURN];
};

export interface HeadPlace {
  /** The middle of the head in the rest pose, and its size. */
  at: P3;
  size: number;
}

export function mouldHead(m: Mould, f: Face, { at, size }: HeadPlace, fine: number): void {
  const nu = Math.round((112 * fine) / 2) * 2;
  const nv = Math.round(96 * fine);
  const [head, jaw, neck] = [bone("head"), bone("jaw"), bone("neck")];
  const lids = fine > 0.4;
  const pull = (x: number, y: number, z: number): Pull => {
    // What hangs on the jaw: below the lips and in front of the ears.
    const j = ramp(-0.062, -0.072, y) * ramp(0.0, -0.045, z);
    const n = ramp(-0.1, -0.13, y) * ramp(-0.03, 0.03, z);
    return [
      [jaw, j],
      [neck, n * 0.6],
      [head, 1 - j - n * 0.6],
    ];
  };
  const eye = (x: number, y: number, k: number): boolean =>
    lids &&
    ((Math.abs(x) - EYE[0]) / (OUTER[0] * k)) ** 2 + ((y - EYE[1]) / (OUTER[1] * k)) ** 2 < 1;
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
  m.sheet({
    nu,
    nv,
    closed: true,
    flip: true,
    at(u, v, out) {
      point(u, v, out);
      for (let c = 0; c < 3; c++) out[c] = at[c]! + out[c]! * size;
    },
    uv: (u, v) => paint(azimuth(u), elevation(v)),
    pull: (_u, _v, p) => pull((p[0] - at[0]) / size, (p[1] - at[1]) / size, (p[2] - at[2]) / size),
    hole(u, v) {
      if (!lids || Math.abs(azimuth(u)) > 0.8) return false;
      point(u, v, probe);
      return eye(probe[0], probe[1], 0.86);
    },
  });
  if (!lids) return;
  // Lids: rings from the slit between them, close to the ball, out to the face.
  const rings = Math.max(6, Math.round(11 * fine));
  const round = Math.max(16, Math.round(36 * fine));
  for (const side of [-1, 1]) {
    const lid = bone(side < 0 ? "lidL" : "lidR");
    m.sheet({
      nu: round,
      nv: rings,
      closed: true,
      flip: side < 0,
      at(u, v, out) {
        const [x, y, t] = lidPoint(u, v);
        const ball = -Math.sqrt(Math.max((BALL + 0.0013) ** 2 - x * x - y * y, 1e-6)) + EYE[2];
        const face = front(f, EYE[0] + x, EYE[1] + y);
        const s = ramp(0.25, 1, t);
        // The edge turns in to the ball; the fold above the upper lid lies deeper.
        const edge = 0.0016 * ramp(0.14, 0, t);
        const fold = y > 0 ? 0.0011 * bump(t - 0.52, 0.13) : 0.0004 * bump(t - 0.6, 0.2);
        out[0] = at[0] + side * (EYE[0] + x) * size;
        out[1] = at[1] + (EYE[1] + y) * size;
        out[2] = at[2] + (Math.min(ball, face + 0.004) * (1 - s) + face * s + edge + fold) * size;
      },
      uv(u, v) {
        const [x, y] = lidPoint(u, v);
        const z = front(f, EYE[0] + x, y);
        const [px, py] = [side * (EYE[0] + x), EYE[1] + y];
        return paint(Math.atan2(px, -z), Math.atan2(py, Math.hypot(px, z)));
      },
      pull(u, v) {
        const [, y, t] = lidPoint(u, v);
        const w = ramp(-0.001, 0.003, y) * ramp(1, 0.35, t);
        return [
          [lid, w],
          [head, 1 - w],
        ];
      },
    });
  }
}

/** Half axes of the patch that holds the lids. */
const OUTER = [0.0222, 0.0142] as const;
/** From the slit (v = 0) to the face (v = 1), relative to the eye; +x away from the nose. */
function lidPoint(u: number, v: number): [x: number, y: number, t: number] {
  const a = u * Math.PI * 2;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  // The slit: an almond, its outer corner a little higher.
  const ax = 0.0136 * c;
  const ay = (s > 0 ? 0.0047 : 0.0039) * Math.sign(s) * Math.abs(s) ** 1.25 + 0.0009 * c;
  const t = v ** 1.15;
  return [ax + (OUTER[0] * c - ax) * t, ay + (OUTER[1] * s - ay) * t, t];
}

/** Eyeballs; their texture is a disc seen from the front, `which` of four colours. */
export function mouldEyes(m: Mould, { at, size }: HeadPlace, which: number, fine: number): void {
  const n = Math.max(8, Math.round(24 * fine));
  for (const side of [-1, 1]) {
    const b = bone(side < 0 ? "eyeL" : "eyeR");
    m.sheet({
      nu: n,
      nv: Math.round(n * 0.6),
      closed: true,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const r = v * 1.75;
        // The cornea stands out.
        const R = BALL * (1 + 0.055 * ramp(0.52, 0.2, r));
        out[0] = at[0] + (side * EYE[0] + Math.sin(r) * Math.cos(a) * R) * size;
        out[1] = at[1] + (EYE[1] + Math.sin(r) * Math.sin(a) * R) * size;
        out[2] = at[2] + (EYE[2] - Math.cos(r) * R) * size;
      },
      uv(u, v) {
        const a = u * Math.PI * 2;
        const r = (v * 1.75) / 1.8 / 4;
        return [
          (which % 2) * 0.5 + 0.25 + r * Math.cos(a),
          (which >> 1) * 0.5 + 0.25 - r * Math.sin(a),
        ];
      },
      pull: () => [[b, 1]],
    });
  }
}

export function mouldEars(m: Mould, f: Face, { at, size }: HeadPlace, fine: number): void {
  const head = bone("head");
  const n = Math.max(8, Math.round(22 * fine));
  for (const side of [-1, 1]) {
    const from = reach(f, side * 0.998, -0.06, 0.02);
    m.sheet({
      nu: n,
      nv: n,
      closed: true,
      flip: side < 0,
      at(u, v, out) {
        // A shell: seen from the side (a, r) is a disc, thick at the rim and hollow in the middle.
        const a = u * Math.PI * 2;
        const el = v * Math.PI;
        const r = Math.sin(el);
        const h = Math.cos(el);
        const egged = 1 + 0.16 * Math.sin(a) - 0.1 * Math.cos(a);
        const z = r * Math.cos(a) * 0.0175 * egged;
        const y = r * Math.sin(a) * 0.031 * (Math.sin(a) < 0 ? 0.92 : 1);
        const hollow = h > 0 ? 0.0085 * bump(r - 0.25, 0.42) - 0.0024 * bump(r - 0.62, 0.12) : 0;
        const w = h * 0.0062 - hollow * 0.9 + 0.012 * clamp((z + 0.01) / 0.03) * r;
        out[0] = at[0] + side * (from + 0.002 + w) * size;
        out[1] = at[1] + (-0.006 + y) * size;
        out[2] = at[2] + (0.012 + z + 0.12 * y) * size;
      },
      uv: (u, v) => [0.02 + 0.03 * u, 0.55 + 0.05 * v],
      pull: () => [[head, 1]],
    });
  }
}

export interface Hair {
  /** Metres it stands off the skull. */
  thick: number;
  /** How far down: 0 cropped above the ears, 1 to the neck. */
  long: number;
  /** 0 .. 1 of the crown is bald. */
  bald?: number;
  plait?: boolean;
  /** Pressed flat under a hat. */
  hat?: boolean;
  /** Length of a beard, metres. */
  beard?: number;
}

/** Elevation where the hair begins at an angle from the front. */
function hairline(az: number, long: number): number {
  const a = Math.abs(az);
  const brow = 0.82 + 0.06 * Math.cos(a * 5);
  const temple = ramp(0.62, 0.92, a);
  const ear = ramp(1.25, 1.62, a) * ramp(1.9, 1.7, a) * 0.35 * (1 - long);
  const nape = -0.42 - 0.3 * long;
  return brow * (1 - temple) + temple * (-0.16 + (nape + 0.16) * ramp(1.35, 2.0, a)) + ear;
}

export function mouldHair(m: Mould, f: Face, place: HeadPlace, hair: Hair, fine: number): void {
  const { at, size } = place;
  const head = bone("head");
  const { thick, long, bald = 0 } = hair;
  const nu = Math.round((96 * fine) / 2) * 2;
  const top = Math.PI / 2 - bald * 0.95;
  m.sheet({
    nu,
    nv: Math.max(6, Math.round(26 * fine)),
    closed: true,
    flip: true,
    at(u, v, out) {
      const az = (2 * u - 1) * Math.PI;
      const from = hairline(az, long) + 0.05 * noise(u * 46, 0, 11, 46) * (1 - v);
      const el = from + (top - from) * v ** 0.9;
      const c = Math.cos(el);
      const [x, y, z] = [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
      const locks = noise(u * 34, v * 1.5, 7, 34) * 0.55 + noise(u * 80, v * 2, 8, 80) * 0.3;
      const body = ramp(0, 0.22, v) * (bald ? ramp(1, 0.75, v) : 1);
      const free = hair.hat ? ramp(0.045, 0.02, y * 0.11) : 1;
      const r =
        reach(f, x, y, z) -
        0.0012 -
        0.004 * (1 - free) +
        thick * body * free * (1 + 0.34 * locks * ramp(1, 0.6, v));
      out[0] = at[0] + x * r * size;
      out[1] = at[1] + y * r * size;
      out[2] = at[2] + z * r * size;
    },
    pull: () => [[head, 1]],
  });
  if (hair.beard) mouldBeard(m, f, place, hair.beard, fine);
  if (hair.plait) mouldPlait(m, place, fine);
}

function mouldBeard(
  m: Mould,
  f: Face,
  { at, size }: HeadPlace,
  length: number,
  fine: number,
): void {
  const [head, jaw] = [bone("head"), bone("jaw")];
  m.sheet({
    nu: Math.round(60 * fine),
    nv: Math.max(6, Math.round(22 * fine)),
    at(u, v, out) {
      const az = (2 * u - 1) * 1.5;
      const a = Math.abs(az);
      // The upper edge runs from the ear under the cheek, dips at the mouth's corner and passes above the lip.
      const upper =
        -0.52 - 0.12 * bump(a - 0.55, 0.3) + 0.5 * ramp(0.75, 1.5, a) + 0.03 * noise(u * 40, 0, 5);
      const el = upper + (-1.25 - upper) * v;
      const c = Math.cos(el);
      const [x, y, z] = [Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c];
      const strand = 1 + 0.3 * noise(u * 42, v * 1.4, 21) + 0.16 * noise(u * 90, v * 2, 22);
      const lip = 1 - 0.9 * bump((el + 0.63) / 0.05, 1) * ramp(0.26, 0.16, a);
      const grow = ramp(0, 0.35, v) * ramp(1.5, 1.1, a) * lip;
      const r = reach(f, x, y, z) - 0.001 + 0.006 * grow * strand;
      out[0] = at[0] + x * r * size;
      out[1] = at[1] + (y * r - length * ramp(0.35, 1, v) * ramp(1.4, 0.2, a) * strand) * size;
      out[2] = at[2] + (z * r - 0.012 * grow * Math.min(1, length * 20)) * size;
    },
    pull(_u, _v, p) {
      const j = ramp(-0.05, -0.075, (p[1] - at[1]) / size);
      return [
        [jaw, j],
        [head, 1 - j],
      ];
    },
  });
}

/** Three strands over each other down the back. */
function mouldPlait(m: Mould, { at, size }: HeadPlace, fine: number): void {
  const bones = [bone("head"), ...[0, 1, 2, 3].map((i) => bone(`plait${i}`))];
  const length = 0.34;
  for (let s = 0; s < 3; s++) {
    m.sheet({
      nu: Math.max(5, Math.round(10 * fine)),
      nv: Math.round(56 * fine),
      closed: true,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const phase = v * 21 + (s * Math.PI * 2) / 3;
        const end = ramp(1, 0.86, v);
        const slim = (0.0125 - 0.005 * v) * (v > 0.9 ? 0.75 : 1) * (0.25 + 0.75 * end);
        const cx = 0.0125 * (1 - 0.4 * v) * Math.sin(phase);
        const cz = 0.0062 * Math.sin(2 * phase);
        out[0] = at[0] + (0.012 + cx + Math.cos(a) * slim) * size;
        out[1] = at[1] - (0.05 + v * length + 0.004 * Math.sin(a) * Math.cos(phase)) * size;
        out[2] = at[2] + (0.098 + 0.012 * ramp(0, 0.2, v) + cz + Math.sin(a) * slim * 0.85) * size;
      },
      pull(_u, v) {
        const down = v * 4 + 0.4;
        return bones.map((b, i) => [b, Math.max(0, 1 - Math.abs(down - i))] as [number, number]);
      },
    });
  }
}
