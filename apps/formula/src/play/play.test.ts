import { expect, test } from "vite-plus/test";
import { readLand } from "../land/read";
import { clock } from "./clock";

test("times are written as on a timing screen", () => {
  expect(clock(0)).toBe("-:--.---");
  expect(clock(65.4321)).toBe("1:05.432");
  expect(clock(59.9999)).toBe("1:00.000");
});

test("a land file gives its heights back", () => {
  const file = new ArrayBuffer(12 + 8);
  const view = new DataView(file);
  new Uint8Array(file).set(new TextEncoder().encode("LND1"));
  view.setUint32(4, 2, true);
  view.setFloat32(8, 4, true);
  // Up by 2010, down by 5; then 2000 and the same again.
  [2010, 65536 - 5, 2000, 0].forEach((v, i) => view.setUint16(12 + i * 2, v, true));
  const { side, spacing, heights } = readLand(file);
  expect([side, spacing]).toEqual([2, 4]);
  expect([...heights]).toEqual([1, 0.5, 0, 0]);
});
