import { expect, test } from "vite-plus/test";
import { createAtlas } from "./atlas";

const cells = (r: { x: number; y: number; width: number; height: number; page: number }) => r;

test("rectangles stay on their page and never overlap", () => {
  const atlas = createAtlas(256, 16, 3);
  const taken = [];
  for (let i = 0; i < 60; i++) {
    const found = atlas.alloc(20 + ((i * 37) % 90), 20 + ((i * 53) % 70));
    if (found) taken.push(cells(found));
  }
  expect(taken.length).toBeGreaterThan(20);
  for (const [i, a] of taken.entries()) {
    expect(a.x % 16 || a.y % 16).toBe(0);
    expect(a.x + a.width <= 256 && a.y + a.height <= 256 && a.page < 3).toBe(true);
    for (const b of taken.slice(i + 1))
      expect(
        a.page !== b.page ||
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y,
      ).toBe(true);
  }
});

test("pages are opened one by one, and what is freed is used again", () => {
  const atlas = createAtlas(64, 16, 2);
  const first = atlas.alloc(64, 64)!;
  expect(atlas.pages).toBe(1);
  expect(atlas.alloc(64, 64)!.page).toBe(1);
  expect(atlas.alloc(1, 1)).toBeNull();
  atlas.free(first);
  expect(atlas.alloc(33, 64)).toEqual({ page: 0, x: 0, y: 0, width: 48, height: 64 });
  expect(atlas.alloc(65, 1)).toBeNull();
});
