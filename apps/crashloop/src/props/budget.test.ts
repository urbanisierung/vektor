import { expect, test } from "vite-plus/test";
import { budgetFor, cellsOf, sharpSize, thumbnailSize } from "./budget";
import { drawingOf } from "./drawing";
import { ALL_PROPS } from "./samples";
import type { Drawing } from "./types";

const drawings = ALL_PROPS.flatMap((p) => drawingOf(p) ?? []);
const paper = (width: number, height: number, density?: number): Drawing => ({
  width,
  height,
  ...(density && { density }),
  paint() {},
});
const PAGE = 2048 * 2048;

test("all thumbnails together leave room on every tier", () => {
  expect(drawings.length).toBeGreaterThan(50);
  for (const [tier, pages] of [
    ["low", 1],
    ["medium", 2],
    ["high", 3],
    ["ultra", 4],
  ] as const) {
    const { thumbnails, sharp, largest } = budgetFor(tier, drawings);
    const taken = drawings.reduce((s, d, i) => s + cellsOf(thumbnailSize(d, thumbnails[i]!)), 0);
    expect(taken).toBeLessThanOrEqual(0.55 * pages * PAGE);
    expect(taken + sharp).toBeLessThan(pages * PAGE);
    expect(largest).toBeGreaterThan(2e5);
  }
});

test("post-its are finer than posters, and low tier is coarser than high", () => {
  const both = [paper(76, 76), paper(700, 1000)];
  const [note, poster] = budgetFor("high", both).thumbnails;
  expect(note).toBeCloseTo(1.6);
  expect(poster).toBeCloseTo(0.65);
  const many = Array.from({ length: 40 }, () => paper(1000, 700));
  expect(budgetFor("low", many).thumbnails[0]).toBeLessThan(budgetFor("high", many).thumbnails[0]!);
});

test("a sharp picture stays within its side and its share", () => {
  expect(sharpSize(paper(76, 76))).toEqual({ width: 168, height: 168 });
  expect(sharpSize(paper(4000, 1000)).width).toBeLessThanOrEqual(1900);
  expect(cellsOf(sharpSize(paper(900, 900), 4e5))).toBeLessThanOrEqual(4e5);
});
