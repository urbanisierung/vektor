/** Writes a rotation xyzw and a position from `floats` as a matrix. */
export function pose(out: Float32Array, floats: Float32Array, rot: number, pos: number): void {
  const x = floats[rot]!;
  const y = floats[rot + 1]!;
  const z = floats[rot + 2]!;
  const w = floats[rot + 3]!;
  out[0] = 1 - 2 * (y * y + z * z);
  out[1] = 2 * (x * y + z * w);
  out[2] = 2 * (x * z - y * w);
  out[4] = 2 * (x * y - z * w);
  out[5] = 1 - 2 * (x * x + z * z);
  out[6] = 2 * (y * z + x * w);
  out[8] = 2 * (x * z + y * w);
  out[9] = 2 * (y * z - x * w);
  out[10] = 1 - 2 * (x * x + y * y);
  for (let k = 0; k < 3; k++) out[12 + k] = floats[pos + k]!;
  out[15] = 1;
}
