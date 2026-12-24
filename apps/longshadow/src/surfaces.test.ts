import { expect, test } from "vite-plus/test";
import { joinSurfaces, SURFACES, surfaceJobs, surfaceSize } from "./surfaces";

const set = (name: string) => ({ layers: { [name]: 0.5 }, wgsl: `fn paint_${name}() {}` });

test("sets are joined in order, and each name is there once", () => {
  const { wgsl, sizes } = joinSurfaces([set("moss"), set("bark")]);
  expect(sizes).toEqual([0.5, 0.5]);
  expect(wgsl).toMatch(/case 0u: \{ return paint_moss[\s\S]*case 1u: \{ return paint_bark/);
  expect(() => joinSurfaces([set("moss"), set("moss")])).toThrow("two surfaces");
});

test("jobs take a few layers each, count from 0 and keep the order", () => {
  const sets = [{ layers: { a: 1, b: 2, c: 3 }, wgsl: "// abc" }, set("d")];
  const jobs = surfaceJobs(sets, sets, 2);
  expect(jobs.map((j) => j.sizes)).toEqual([[1, 2], [3], [0.5]]);
  expect(jobs[1]!.wgsl).toMatch(/\/\/ abc[\s\S]*case 0u: \{ return paint_c/);
  expect(jobs[1]!.wgsl).not.toContain("paint_a(");
  // A set that is not wanted keeps its room and stays white.
  const [first] = surfaceJobs(sets, [sets[1]!], 2);
  expect(first!.sizes).toEqual([1, 2]);
  expect(first!.wgsl).not.toContain("case");
  expect(first!.wgsl).not.toContain("// abc");
});

test("the plants have layers", () => {
  for (const name of ["twigs", "brush", "beechbark", "pinebark"]) {
    expect(SURFACES).toHaveProperty(name);
  }
});

test("surfaces are half the size on the low tier only", () => {
  expect((["low", "medium", "high", "ultra"] as const).map(surfaceSize)).toEqual([
    256, 512, 512, 512,
  ]);
});
