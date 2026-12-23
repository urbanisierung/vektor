import { expect, test } from "vite-plus/test";
import { glyphs, textWidth } from "./glyphs";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-/←→↑↓";

/** Turns left at every corner: convex and counter-clockwise. */
function convex(p: readonly (readonly [number, number])[]): boolean {
  return p.every((a, i) => {
    const b = p[(i + 1) % p.length] ?? a;
    const c = p[(i + 2) % p.length] ?? a;
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-9;
  });
}

test("every glyph is made of convex counter-clockwise polygons inside its box", () => {
  for (const ch of CHARS) {
    const polygons = glyphs(ch, 1);
    expect(polygons.length, ch).toBeGreaterThan(0);
    const width = textWidth(ch, 1);
    for (const p of polygons) {
      expect(convex(p), ch).toBe(true);
      for (const [x, y] of p) {
        expect(x, ch).toBeGreaterThan(-0.06);
        expect(x, ch).toBeLessThan(width + 0.06);
        expect(y, ch).toBeGreaterThan(-0.01);
        expect(y, ch).toBeLessThan(1.01);
      }
    }
  }
});

test("text advances to the right and scales", () => {
  expect(glyphs(" ", 1)).toEqual([]);
  const right = Math.max(
    ...glyphs("11", 2)
      .flat()
      .map(([x]) => x),
  );
  expect(right).toBeGreaterThan(textWidth("1", 2));
  expect(right).toBeCloseTo(textWidth("11", 2), 1);
});
