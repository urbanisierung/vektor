import { CYCLE, GREEN } from "@vektor/greenwave-wasm";
import { expect, test } from "vite-plus/test";
import { stepOf } from "../sound";
import { clock, gap } from "./clock";
import { advise } from "./wave";

test("times read as a clock", () => {
  expect(clock(187.42)).toBe("3:07.42");
  expect(clock(59.999)).toBe("0:59.99");
  expect(clock(204.16, 1)).toBe("3:24.1");
  expect([gap(-1.24), gap(0.8)]).toEqual(["-1.2", "+0.8"]);
});

test("the display says whether one meets the green", () => {
  const late = 5 * CYCLE + 600;
  expect(advise(late, 0, 300, 30)).toBe("good");
  // Ten seconds later than the first green of this light: it has just gone.
  expect(advise(late, GREEN + 60, 300, 30)).toBe("late");
  expect(advise(late, 0, 300, 60)).toBe("early");
  // Standing: it does not divide by nothing.
  expect(["good", "early", "late"]).toContain(advise(late, 0, 300, 0));
});

test("greens in a row climb and stay up", () => {
  expect(stepOf(2)).toBeGreaterThan(stepOf(1));
  expect(stepOf(60)).toBe(stepOf(11));
});
