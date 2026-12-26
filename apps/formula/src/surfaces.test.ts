import { expect, test } from "vite-plus/test";
import { SETS } from "./surfaces";

test("every surface has a name of its own, and all fit into 24 layers", () => {
  const names = SETS.flatMap(({ layers }) => Object.keys(layers));
  expect(new Set(names).size).toBe(names.length);
  expect(names.length).toBeLessThanOrEqual(24);
});
