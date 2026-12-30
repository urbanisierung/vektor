import { expect, it } from "vite-plus/test";
import type { World } from "../core/world";
import { words } from "./words";

const at = (on: number, more: object = {}, things = [0, 1]): World =>
  ({ on, stop: null, held: -1, cut: false, done: 0, hopping: 0, where: (i: number) => ({ on: things[i]!, u: 0 }), ...more }) as unknown as World; // prettier-ignore

it("says how to walk, then why it does not go on", () => {
  expect(words(at(0), "keys", 1, null)).toContain("A and D");
  expect(words(at(0), "touch", 1, null)).toContain("thumb");
  expect(words(at(0), "keys", 1, "high")).toContain("too high");
  expect(words(at(0, {}, [-1, 1]), "keys", 1, null)).toBeNull();
});
it("names the step back when something needed is gone", () => {
  expect(words(at(1, {}, [-1, 0]), "pad", 1, null)).toContain("Step back with Y");
  expect(words(at(0, {}, [1, 1]), "keys", 1, null)).toContain("Step back with R");
});
it("gets plainer with time", () => {
  expect(words(at(3), "keys", 2, null)).toBeNull();
  expect(words(at(3), "keys", 20, null)).toContain("What pulls");
  expect(words(at(3), "keys", 40, null)).toContain("Untie the knot");
});
