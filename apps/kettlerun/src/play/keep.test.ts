import { expect, test } from "vite-plus/test";
import { clock, finish, parse } from "./keep";

test("broken or foreign data gives a fresh start", () => {
  const fresh = parse(null);
  for (const text of ["", "null", "{", '{"sound":7,"best":{"garden":{"sugar":"x"},"moon":1}}'])
    expect(parse(text)).toEqual(fresh);
});
test("the best of all runs is kept", () => {
  const kept = parse(null);
  expect(finish(kept, "garden", { sugar: 1, time: 80, drops: 50 })).toBe(false);
  expect(finish(kept, "garden", { sugar: 4, time: 70, drops: 40 })).toBe(true);
  expect(finish(kept, "garden", { sugar: 0, time: 75, drops: 10 })).toBe(false);
  expect(parse(JSON.stringify(kept)).best.garden).toEqual({ sugar: 5, time: 70, drops: 50 });
});
test("times are written as one reads them", () => {
  expect(clock(65.25)).toBe("1:05.3");
  expect(clock(9)).toBe("0:09.0");
});
