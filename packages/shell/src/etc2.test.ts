import { expect, it } from "vite-plus/test";
import { packPicture } from "./etc2";

const STEPS = [2, 8, 5, 17, 9, 29, 13, 42, 18, 60, 24, 80, 33, 106, 47, 183];
const clamp = (v: number): number => Math.max(0, Math.min(255, v));

/** Reads one texel the way a GPU does; for blocks whose halves differ by nothing. */
function texel(blocks: Uint8Array, across: number, x: number, y: number): number[] {
  const o = ((y >> 2) * across + (x >> 2)) * 16 + 8;
  const i = (x & 3) * 4 + (y & 3);
  const bits = new DataView(blocks.buffer).getUint32(o + 4);
  const table = blocks[o + 3]! >> 5;
  const step = STEPS[table * 2 + ((bits >>> i) & 1)]! * ((bits >>> (i + 16)) & 1 ? -1 : 1);
  return [0, 1, 2].map((k) => {
    const five = blocks[o + k]! >> 3;
    return clamp(((five << 3) | (five >> 2)) + step);
  });
}

it("packs a picture into blocks that read almost the same", () => {
  const [w, h] = [16, 8];
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const light = (x % 4) * 20 + y * 4;
      rgba.set([60 + light, 90 + light, 30 + light, 255], (y * w + x) * 4);
    }
  }
  const out = new Uint8Array(w * h);
  packPicture(rgba, w, h, out);
  let worst = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      texel(out, w / 4, x, y).forEach((v, k) => {
        worst = Math.max(worst, Math.abs(v - rgba[(y * w + x) * 4 + k]!));
      });
  expect(worst).toBeLessThanOrEqual(16);
  expect([...out.subarray(0, 8)]).toEqual([255, 0x1f, 0x92, 0x49, 0x24, 0x92, 0x49, 0x24]);
});
