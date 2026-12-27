/** Column-major 4x4 matrices in caller-owned arrays. */
export type Mat4 = Float32Array<ArrayBuffer>;
type Vec = ArrayLike<number>;

export const mat4 = (): Mat4 => new Float32Array(16);
const at = (v: Vec, i: number): number => v[i] ?? 0;

/** Reversed Z with an infinite far plane: depth is near / distance. */
export function perspective(out: Mat4, fov: number, aspect: number, near: number): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[11] = -1;
  out[14] = near;
  return out;
}

const UP = [0, 1, 0] as const;

/** World to view: the camera looks along -Z. The way from `eye` to `target` must not be parallel to `up`. */
export function lookAt(out: Mat4, eye: Vec, target: Vec, roll = 0, up: Vec = UP): Mat4 {
  let zx = at(eye, 0) - at(target, 0);
  let zy = at(eye, 1) - at(target, 1);
  let zz = at(eye, 2) - at(target, 2);
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl;
  zy /= zl;
  zz /= zl;
  // right = up x back
  let rx = at(up, 1) * zz - at(up, 2) * zy;
  let ry = at(up, 2) * zx - at(up, 0) * zz;
  let rz = at(up, 0) * zy - at(up, 1) * zx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const ux = zy * rz - zz * ry;
  const uy = zz * rx - zx * rz;
  const uz = zx * ry - zy * rx;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const row = (o: number, x: number, y: number, z: number): void => {
    out[o] = x;
    out[o + 4] = y;
    out[o + 8] = z;
    out[o + 12] = -(x * at(eye, 0) + y * at(eye, 1) + z * at(eye, 2));
  };
  row(0, c * rx + s * ux, c * ry + s * uy, c * rz + s * uz);
  row(1, c * ux - s * rx, c * uy - s * ry, c * uz - s * rz);
  row(2, zx, zy, zz);
  out[3] = 0;
  out[7] = 0;
  out[11] = 0;
  out[15] = 1;
  return out;
}

/** out = a * b. `out` must be neither. */
export function multiply(out: Mat4, a: Vec, b: Vec): Mat4 {
  for (let c = 0; c < 16; c += 4) {
    for (let r = 0; r < 4; r++) {
      out[c + r] =
        at(a, r) * at(b, c) +
        at(a, r + 4) * at(b, c + 1) +
        at(a, r + 8) * at(b, c + 2) +
        at(a, r + 12) * at(b, c + 3);
    }
  }
  return out;
}

/** General inverse; leaves zeros for a singular matrix. */
export function invert(out: Mat4, m: Vec): Mat4 {
  // Read everything first: `out` may be `m`.
  const a = at(m, 0);
  const b = at(m, 1);
  const c = at(m, 2);
  const d = at(m, 3);
  const e = at(m, 4);
  const f = at(m, 5);
  const g = at(m, 6);
  const h = at(m, 7);
  const i = at(m, 8);
  const j = at(m, 9);
  const k = at(m, 10);
  const l = at(m, 11);
  const n = at(m, 12);
  const o = at(m, 13);
  const p = at(m, 14);
  const q = at(m, 15);
  const b0 = a * f - b * e;
  const b1 = a * g - c * e;
  const b2 = a * h - d * e;
  const b3 = b * g - c * f;
  const b4 = b * h - d * f;
  const b5 = c * h - d * g;
  const b6 = i * o - j * n;
  const b7 = i * p - k * n;
  const b8 = i * q - l * n;
  const b9 = j * p - k * o;
  const b10 = j * q - l * o;
  const b11 = k * q - l * p;
  const det = b0 * b11 - b1 * b10 + b2 * b9 + b3 * b8 - b4 * b7 + b5 * b6;
  const r = det === 0 ? 0 : 1 / det;
  out[0] = (f * b11 - g * b10 + h * b9) * r;
  out[1] = (c * b10 - b * b11 - d * b9) * r;
  out[2] = (o * b5 - p * b4 + q * b3) * r;
  out[3] = (k * b4 - j * b5 - l * b3) * r;
  out[4] = (g * b8 - e * b11 - h * b7) * r;
  out[5] = (a * b11 - c * b8 + d * b7) * r;
  out[6] = (p * b2 - n * b5 - q * b1) * r;
  out[7] = (i * b5 - k * b2 + l * b1) * r;
  out[8] = (e * b10 - f * b8 + h * b6) * r;
  out[9] = (b * b8 - a * b10 - d * b6) * r;
  out[10] = (n * b4 - o * b2 + q * b0) * r;
  out[11] = (j * b2 - i * b4 - l * b0) * r;
  out[12] = (f * b7 - e * b9 - g * b6) * r;
  out[13] = (a * b9 - b * b7 + c * b6) * r;
  out[14] = (o * b1 - n * b3 - p * b0) * r;
  out[15] = (i * b3 - j * b1 + k * b0) * r;
  return out;
}

/** Translation, rotation (quaternion xyzw) and scale into `out` at `offset`. */
export function compose(out: Mat4, offset: number, t: Vec, q: Vec, s: Vec): void {
  const x = at(q, 0);
  const y = at(q, 1);
  const z = at(q, 2);
  const w = at(q, 3);
  const [sx, sy, sz] = [at(s, 0), at(s, 1), at(s, 2)];
  out.set(
    [
      (1 - 2 * (y * y + z * z)) * sx,
      2 * (x * y + w * z) * sx,
      2 * (x * z - w * y) * sx,
      0,
      2 * (x * y - w * z) * sy,
      (1 - 2 * (x * x + z * z)) * sy,
      2 * (y * z + w * x) * sy,
      0,
      2 * (x * z + w * y) * sz,
      2 * (y * z - w * x) * sz,
      (1 - 2 * (x * x + y * y)) * sz,
      0,
      at(t, 0),
      at(t, 1),
      at(t, 2),
      1,
    ],
    offset,
  );
}
