import { describe, expect, it } from "vite-plus/test";
import {
  apertureOf,
  clockText,
  focalOf,
  focusOf,
  focusSlider,
  fovOf,
  latestMark,
  markText,
  nextMark,
  prevMark,
  startOf,
} from "./deck";
import type { Mark } from "./types";

const mark = (time: number, kind: Mark["kind"] = "pass"): Mark => ({
  time,
  kind,
  car: 0,
  other: 1,
});

describe("time", () => {
  it("writes minutes, seconds and tenths", () => {
    expect(clockText(0)).toBe("0:00.0");
    expect(clockText(65.27)).toBe("1:05.2");
    expect(clockText(600)).toBe("10:00.0");
    expect(clockText(-1)).toBe("0:00.0");
  });
});

describe("lens", () => {
  it("turns a focal length into the vertical angle of a 24 mm high picture and back", () => {
    expect(fovOf(12)).toBeCloseTo(Math.PI / 2);
    expect(fovOf(50)).toBeCloseTo(0.4711, 3);
    for (const mm of [14, 35, 200, 400]) expect(focalOf(fovOf(mm))).toBeCloseTo(mm);
  });
  it("maps the focus slider, finer near by", () => {
    expect(focusOf(0)).toBe(0);
    expect(focusOf(1)).toBeCloseTo(1);
    expect(focusOf(1000)).toBeCloseTo(300);
    expect(focusOf(500)).toBeLessThan(20);
    for (const m of [0, 1, 7, 40, 300]) expect(focusOf(focusSlider(m))).toBeCloseTo(m, 0);
  });
  it("opens wider for a smaller number and a longer lens", () => {
    expect(apertureOf(50, 1.4)).toBeGreaterThan(apertureOf(50, 16));
    expect(apertureOf(200, 4)).toBeGreaterThan(apertureOf(50, 4));
    expect(apertureOf(50, 1.4)).toBeGreaterThan(0.1);
    expect(apertureOf(400, 1.4)).toBeLessThanOrEqual(1);
  });
});

const name = (car: number) => ["Vera Lind", "Jean Moreau"][car]!;

describe("marks", () => {
  const marks = [mark(2), mark(30), mark(50)];
  it("starts four seconds before, but not before the tape", () => {
    expect(startOf(marks[1]!, 0)).toBe(26);
    expect(startOf(marks[0]!, 0)).toBe(0);
  });
  it("finds the next and the previous one", () => {
    expect(nextMark(marks, 0, 0)).toBe(1);
    expect(nextMark(marks, 26, 0)).toBe(2);
    expect(nextMark(marks, 46, 0)).toBe(-1);
    expect(prevMark(marks, 46, 0)).toBe(1);
    expect(prevMark(marks, 47, 0)).toBe(1);
    expect(prevMark(marks, 26, 0)).toBe(0);
    expect(prevMark(marks, 0, 0)).toBe(-1);
  });
  it("names the latest one that has happened", () => {
    expect(latestMark(marks, 1)).toBe(-1);
    expect(latestMark(marks, 30)).toBe(1);
    expect(latestMark(marks, 99)).toBe(2);
  });
  it("says what happened with family names", () => {
    expect(markText(mark(0), name)).toBe("Lind passes Moreau");
    expect(markText(mark(0, "hit"), name)).toBe("Contact: Lind and Moreau");
    expect(markText({ ...mark(0, "stop"), other: -1 }, name)).toBe("Pit stop: Lind");
  });
});
