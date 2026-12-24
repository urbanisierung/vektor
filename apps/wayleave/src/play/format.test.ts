import { describe, expect, test } from "vite-plus/test";
import { dateOf, short, signed } from "./format";

describe("format", () => {
  test("the calendar starts in January of year 1", () => {
    expect(dateOf(0)).toBe("1 January, year 1");
    expect(dateOf(30.9)).toBe("1 February, year 1");
    expect(dateOf(360)).toBe("1 January, year 2");
  });
  test("big numbers stay short", () => {
    expect([short(950), short(12_400), short(-3_200_000)]).toEqual(["950", "12.4k", "−3.20M"]);
    expect([signed(5), signed(-5), signed(0)]).toEqual(["+5", "−5", "0"]);
  });
});
