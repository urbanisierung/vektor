/** Places of parts, without allocating: x axis, y axis, z axis, origin, three numbers each. Every change happens in the part's own axes. */
export type Frame = Float64Array<ArrayBuffer>;
export const frame = (): Frame => new Float64Array(12);

export function fromCar(m: Frame, f: ArrayLike<number>, pos: number, rot: number): void {
  const [x, y, z, w] = [f[rot]!, f[rot + 1]!, f[rot + 2]!, f[rot + 3]!];
  m[0] = 1 - 2 * (y * y + z * z);
  m[1] = 2 * (x * y + w * z);
  m[2] = 2 * (x * z - w * y);
  m[3] = 2 * (x * y - w * z);
  m[4] = 1 - 2 * (x * x + z * z);
  m[5] = 2 * (y * z + w * x);
  m[6] = 2 * (x * z + w * y);
  m[7] = 2 * (y * z - w * x);
  m[8] = 1 - 2 * (x * x + y * y);
  for (let k = 0; k < 3; k++) m[9 + k] = f[pos + k]!;
}
const spin = (m: Frame, a: number, b: number, angle: number): void => {
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  for (let k = 0; k < 3; k++) {
    const [p, q] = [m[a + k]!, m[b + k]!];
    m[a + k] = c * p + s * q;
    m[b + k] = c * q - s * p;
  }
};
export const turnX = (m: Frame, angle: number): void => spin(m, 3, 6, angle);
export const turnY = (m: Frame, angle: number): void => spin(m, 6, 0, angle);
export const turnZ = (m: Frame, angle: number): void => spin(m, 0, 3, angle);
export function move(m: Frame, x: number, y: number, z: number): void {
  for (let k = 0; k < 3; k++) m[9 + k] = m[9 + k]! + m[k]! * x + m[3 + k]! * y + m[6 + k]! * z;
}
export function stretch(m: Frame, x: number, y: number, z: number): void {
  for (let k = 0; k < 3; k++) {
    m[k] = m[k]! * x;
    m[3 + k] = m[3 + k]! * y;
    m[6 + k] = m[6 + k]! * z;
  }
}
/** Into the matrices for the engine, column by column. */
export function put(out: Float32Array, index: number, m: Frame): void {
  const o = index * 16;
  for (let c = 0; c < 4; c++) {
    for (let k = 0; k < 3; k++) out[o + c * 4 + k] = m[c * 3 + k]!;
    out[o + c * 4 + 3] = c === 3 ? 1 : 0;
  }
}
export const hide = (out: Float32Array, index: number): void =>
  void out.fill(0, index * 16, index * 16 + 16);
/** From `a` so that its -z ends in `b`: an arm between two joints. */
export function reach(m: Frame, a: Frame, b: Frame): void {
  const [x, y, z] = [a[9]! - b[9]!, a[10]! - b[10]!, a[11]! - b[11]!];
  const long = Math.hypot(x, y, z) || 1;
  const [ux, uy, uz] = [a[3]!, a[4]!, a[5]!];
  // up x back, then back x right.
  let [rx, ry, rz] = [uy * z - uz * y, uz * x - ux * z, ux * y - uy * x];
  const r = Math.hypot(rx, ry, rz) || 1;
  rx /= r;
  ry /= r;
  rz /= r;
  m[0] = rx;
  m[1] = ry;
  m[2] = rz;
  m[3] = (y * rz - z * ry) / long;
  m[4] = (z * rx - x * rz) / long;
  m[5] = (x * ry - y * rx) / long;
  m[6] = x;
  m[7] = y;
  m[8] = z;
  for (let k = 9; k < 12; k++) m[k] = a[k]!;
}
