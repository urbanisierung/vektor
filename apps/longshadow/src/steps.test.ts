import { expect, test } from "vite-plus/test";
import { runInSteps, runNow, type Steps } from "./steps";

function* count(seen: string[]): Steps<number> {
  seen.push("a");
  yield;
  seen.push("b");
  yield;
  return 3;
}

test("runs at once, or with a pause after every step", async () => {
  const seen: string[] = [];
  expect(runNow(count(seen))).toBe(3);
  expect(seen).toEqual(["a", "b"]);

  const order: string[] = [];
  const done = await runInSteps(count(order), async (n) => void order.push(`pause ${n}`));
  expect(done).toBe(3);
  expect(order).toEqual(["a", "pause 1", "b", "pause 2"]);
});
