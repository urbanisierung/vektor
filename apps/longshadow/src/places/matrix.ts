import { Thing } from "@vektor/longshadow-wasm";

/** Writes place and turn of a held thing as a matrix. */
export function thingMatrix(out: Float32Array, o: number, floats: Float32Array, at: number): void {
  const x = floats[at + Thing.turn]!;
  const y = floats[at + Thing.turn + 1]!;
  const z = floats[at + Thing.turn + 2]!;
  const w = floats[at + Thing.turn + 3]!;
  out[o] = 1 - 2 * (y * y + z * z);
  out[o + 1] = 2 * (x * y + z * w);
  out[o + 2] = 2 * (x * z - y * w);
  out[o + 4] = 2 * (x * y - z * w);
  out[o + 5] = 1 - 2 * (x * x + z * z);
  out[o + 6] = 2 * (y * z + x * w);
  out[o + 8] = 2 * (x * z + y * w);
  out[o + 9] = 2 * (y * z - x * w);
  out[o + 10] = 1 - 2 * (x * x + y * y);
  for (let c = 0; c < 3; c++) out[o + 12 + c] = floats[at + c]!;
  out[o + 15] = 1;
}
