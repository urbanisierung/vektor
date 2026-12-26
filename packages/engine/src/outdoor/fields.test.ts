import { expect, test } from "vite-plus/test";
import { halved } from "./beyond";
import { MAX_FIELDS, packFields } from "./terrain";

test("a field carries its tint, layer, rows and kind of work", () => {
  const rows = { work: "hay", direction: Math.PI / 2, apart: 6, strength: 0.5 } as const;
  const [r, g, b, layer, x, z, apart, work, ...rest] = packFields(
    [{ layer: 3, tint: [2, 1, 0.5], rows }, { layer: 1 }],
    4,
  );
  expect([r, g, b, layer]).toEqual([2, 1, 0.5, 3]);
  expect(x).toBeCloseTo(0);
  expect([z, apart, work]).toEqual([1, 6, 2.5]);
  expect(rest).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
});

test("a strength of 1 does not become another kind of work", () => {
  const rows = { work: "swaths", direction: 0, apart: 9, strength: 1 } as const;
  expect(Math.floor(packFields([{ layer: 0, rows }], 1)[7]!)).toBe(0);
});

test("too many fields and unknown layers are refused", () => {
  expect(() => packFields([{ layer: 2 }], 2)).toThrow(RangeError);
  const many = Array.from({ length: MAX_FIELDS + 1 }, () => ({ layer: 0 }));
  expect(() => packFields(many, 1)).toThrow(RangeError);
});

test("a level of the cover is the mean of the one before, down to one texel", () => {
  const data = Uint8Array.from([0, 8, 0, 0, 4, 8, 0, 0, 8, 8, 0, 0, 12, 8, 0, 255]);
  const one = halved({ width: 2, height: 2, data });
  expect([one.width, one.height, ...one.data]).toEqual([1, 1, 6, 8, 0, 64]);
  const line = halved({ width: 2, height: 1, data: data.slice(0, 8) });
  expect([line.width, line.height, line.data[0]]).toEqual([1, 1, 2]);
});
