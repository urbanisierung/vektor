import { expect, test } from "vite-plus/test";
import { ACTIONS } from "./settings";
import { backoff, LABELS, parts, TIPS } from "./menu-text";

test("the toaster waits longer each time, up to a point", () => {
  expect([0, 1, 2, 3, 4, 5, 60].map(backoff)).toEqual([1, 2, 4, 8, 16, 16, 16]);
});

test("there are 15 different tips and a label for every action", () => {
  expect(new Set(TIPS).size).toBe(15);
  expect(Object.keys(LABELS)).toEqual([...ACTIONS]);
});

test("backticks mark code", () => {
  expect(parts("run `kubectl get pods` now")).toEqual(["run ", "kubectl get pods", " now"]);
  expect(parts("`ls` it")).toEqual(["", "ls", " it"]);
});
