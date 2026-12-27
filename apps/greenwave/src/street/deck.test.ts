import { expect, it } from "vite-plus/test";
import { decksOf } from "./deck";

it("leaves the ground between two bridges to the city, but for a few metres", () => {
  const points = [..."0110110000111"].map((c) => ({ deck: c === "1" }));
  expect(decksOf({ points } as unknown as Parameters<typeof decksOf>[0])).toEqual([
    [4, 20],
    [40, 48],
  ]);
});
