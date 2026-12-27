import { expect, test } from "vite-plus/test";
import { EVERY, wayAt } from "./planes";

test("a plane rolls, lifts off and climbs without a jump, then there is none for a while", () => {
  let last = wayAt(0)!;
  let gone = false;
  for (let t = 0.1; t < EVERY; t += 0.1) {
    const way = wayAt(t);
    if (!way) {
      gone = true;
      continue;
    }
    expect(gone).toBe(false);
    expect(way.gone - last.gone).toBeLessThan(8.4);
    expect(way.gone).toBeGreaterThan(last.gone);
    expect(way.up - last.up).toBeLessThan(1.2);
    expect(way.up).toBeGreaterThanOrEqual(last.up);
    last = way;
  }
  expect(gone).toBe(true);
  expect(last.up).toBeGreaterThan(800);
});
