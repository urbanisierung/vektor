/** The country beyond a map, `far.bin`: crates/formula/tool/country.py and packages/newyork/tool/far.py write it. */
import type { BeyondMap } from "@vektor/engine";

export function readFar(file: ArrayBuffer): BeyondMap & { reach: number } {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x31524146) throw new Error("not a file of the far land");
  const [columns, rows] = [view.getUint32(4, true), view.getUint32(8, true)];
  const count = columns * rows;
  const steps = new Int16Array(file, 16, count);
  const heights = new Float32Array(count);
  for (let row = 0; row < rows; row++) {
    let sum = 0;
    for (let i = row * columns; i < (row + 1) * columns; i++) {
      sum += steps[i]!;
      heights[i] = sum / 2;
    }
  }
  const cover = new Uint8Array(file.slice(16 + count * 2));
  return { columns, rows, reach: view.getFloat32(12, true), heights, cover };
}
