import { expect, test } from "vite-plus/test";
import { DEFAULTS, merge } from "./settings";

test("merge keeps what fits and drops the rest", () => {
  const got = merge(DEFAULTS, { calm: true, zoom: "far", keys: { pass: "KeyJ" }, junk: 1 });
  expect(got.calm).toBe(true);
  expect(got.zoom).toBe(0.5);
  expect(got.keys.pass).toBe("KeyJ");
  expect(got.keys.shoot).toBe("KeyD");
  expect("junk" in got).toBe(false);
  expect(merge(DEFAULTS, null)).toEqual(DEFAULTS);
});
