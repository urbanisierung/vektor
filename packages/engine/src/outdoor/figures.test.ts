import { expect, test } from "vite-plus/test";
import opaque from "../renderer/opaque.wgsl?raw";
import { batchFlags, BatchFlag } from "../renderer/geometry";
import { fleshly } from "./figures";

test("the shading of figures still fits into opaque.wgsl", () => {
  const code = fleshly(opaque);
  expect(code).toContain("lit_from(nl)");
});

test("figures have a flag that no other batch has", () => {
  const plain = batchFlags(true, 1, true, true, 31);
  expect(plain & BatchFlag.figure).toBe(0);
});
