import { expect, it } from "vite-plus/test";
import { Kit, make, type Model, placer } from "./model";
import { together } from "./together";

const stone: Model = {
  id: "stone",
  at: [100, 5, 40],
  bearing: 90,
  marks: [3],
  build(kit) {
    // As some models do: from the world's metres to their own axes.
    const [x] = this.at;
    kit.both("marble").box([102 - x, 1, 0], [1, 2, 4]);
    kit.solid([0, 0, 0], [0, 0, -8], 2);
  },
};
const corners = (model: Model): number[][] => {
  const place = placer(model);
  return make(model).pieces.flatMap(({ vertices: v }) =>
    Array.from({ length: v.length / 8 }, (_, i) => {
      const p = place([v[i * 8]!, v[i * 8 + 1]!, v[i * 8 + 2]!]);
      // The normal, turned like the shape.
      const [from, to] = [place([0, 0, 0]), place([v[i * 8 + 3]!, v[i * 8 + 4]!, v[i * 8 + 5]!])];
      return [...p, ...to.map((c, k) => c - from[k]!)];
    }),
  );
};

const round = (points: number[][]) =>
  points.map((p) => p.map((c) => (Math.round(c * 1000) / 1000 + 0).toFixed(3)).join()).toSorted();
it("makes one model of several, each moved from its old place in the world", () => {
  const model = together("both", [50, 0, 50], [stone, { ...stone, marks: [7] }], () => [10, -2, 3]);
  expect(model.marks).toEqual([3, 7]);
  const moved = corners(stone).map(([x, y, z, ...n]) => [x! + 10, y! - 2, z! + 3, ...n]);
  expect(round(corners(model))).toEqual(round([...moved, ...moved]));
  const kit = new Kit();
  model.build(kit);
  expect(kit.triangles("near")).toBe(24);
  // Bearing 90: the front looks to +x.
  const { a, b } = kit.solids[0]!;
  expect([a[0], b[0]].map(Math.round)).toEqual([60, 68]);
});
