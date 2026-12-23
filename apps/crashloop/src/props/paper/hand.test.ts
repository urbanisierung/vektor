import { describe, expect, it } from "vite-plus/test";
import { seeded } from "../random";
import type { Ctx } from "../types";
import { fit, HANDS, LINE, measure, wrap, write } from "./hand";
import { glyph, known } from "./strokes";

const recorder = () => {
  const log: number[] = [];
  const note = (...n: number[]) => void log.push(...n);
  const c = {
    save() {},
    restore() {},
    beginPath() {},
    stroke() {},
    fill() {},
    moveTo: note,
    lineTo: note,
    arc: note,
  };
  return { c: c as unknown as Ctx, log };
};
const run = (text: string, seed: string) => {
  const { c, log } = recorder();
  write(c, text, { hand: "marker", random: seeded(seed), x: 0, y: 0, size: 8 });
  return log;
};
/** A path as it looks, wherever it starts. */
const shape = (p: number[]) => p.map((v, i) => Math.round((v - p[i % 2]!) * 100));
const TEXT = "Please do NOT restart the toaster.\nIt is load-bearing since 2019, ask Günther. - M.";

describe("strokes", () => {
  it("has its own glyph for every printable character", () => {
    const ascii = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i));
    for (const char of [...ascii, ..."äöüÄÖÜßé–—’“”…→←✓✗•€°"]) {
      expect(known(char), char).toBe(true);
      for (const stroke of glyph(char).strokes)
        for (const p of stroke) expect(Number.isFinite(p.x + p.y), char).toBe(true);
    }
  });
  it("falls back for unknown characters", () => {
    expect(glyph("ñ")).toEqual(glyph("n"));
    expect(glyph("‘")).toEqual(glyph("'"));
    expect(glyph("☃")).toEqual(glyph("?"));
  });
});

describe("handwriting", () => {
  it("fits what it writes, in every hand", () => {
    for (const hand of HANDS) {
      const size = fit(TEXT, hand, 60, 50, 9);
      expect(size).toBeGreaterThan(1);
      const { c } = recorder();
      const made = write(c, TEXT, { hand, random: seeded("a"), x: 0, y: 0, size, width: 60 });
      expect(made.height).toBeLessThanOrEqual(50);
      expect(made.width).toBeLessThanOrEqual(60);
      expect(made.height).toBe(wrap(TEXT, hand, size, 60).length * size * LINE);
    }
  });
  it("cuts a word that no line can hold", () => {
    const lines = wrap("kubectlkubectlkubectl", "neat", 8, 30);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line, "neat", 8)).toBeLessThanOrEqual(30);
  });
  it("is the same for the same seed and never the same twice in a word", () => {
    expect(run(TEXT, "x")).toEqual(run(TEXT, "x"));
    expect(run(TEXT, "x")).not.toEqual(run(TEXT, "y"));
    const two = run("ee", "x");
    const half = two.length / 2;
    expect(shape(two.slice(0, half))).not.toEqual(shape(two.slice(half)));
  });
});
