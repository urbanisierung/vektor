import { expect, test } from "vite-plus/test";
import { joinSurfaces } from "./surfaces";

test("sets are joined in order, and each name is there once", () => {
  const set = (name: string) => ({ layers: { [name]: 0.5 }, wgsl: `fn paint_${name}() {}` });
  const { wgsl, sizes } = joinSurfaces([set("moss"), set("bark")]);
  expect(sizes).toEqual([0.5, 0.5]);
  expect(wgsl).toMatch(/case 0u: \{ return paint_moss[\s\S]*case 1u: \{ return paint_bark/);
  expect(() => joinSurfaces([set("moss"), set("moss")])).toThrow("two surfaces");
});
