/** `land.bin`: see crates/formula/tool/land.py. */
export function readLand(file: ArrayBuffer): {
  side: number;
  spacing: number;
  heights: Float32Array<ArrayBuffer>;
} {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x31444e4c) throw new Error("not a land file");
  const side = view.getUint32(4, true);
  const steps = new Uint16Array(file, 12, side * side);
  const heights = new Float32Array(side * side);
  for (let row = 0; row < side; row++) {
    let sum = 0;
    for (let i = row * side; i < (row + 1) * side; i++) {
      sum = (sum + steps[i]!) & 0xffff;
      heights[i] = sum / 10 - 200;
    }
  }
  return { side, spacing: view.getFloat32(8, true), heights };
}
