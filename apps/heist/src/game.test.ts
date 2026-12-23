import { expect, test } from "vite-plus/test";
import { pose } from "./game";

test("a quarter turn about y takes z to x, and the position ends up last", () => {
  const out = new Float32Array(16);
  pose(out, new Float32Array([0, Math.SQRT1_2, 0, Math.SQRT1_2, 7, 8, 9]), 0, 4);
  const want = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 7, 8, 9, 1];
  out.forEach((v, i) => expect(v).toBeCloseTo(want[i]!));
});
