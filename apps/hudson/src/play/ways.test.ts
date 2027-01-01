import { expect, test } from "vite-plus/test";
import { ROUTES } from "./route";
import { HIGH, overview, WIDE } from "./ways-map";

const point = overview(ROUTES);
const all = ROUTES.map(({ stages }) =>
  stages.map(({ clock }) => point([clock.latitude, clock.longitude])),
);

test("every stop of every way lies on the small map, with room for its name", () => {
  for (const [x, y] of all.flat()) {
    expect(x).toBeGreaterThan(30);
    expect(x).toBeLessThan(WIDE - 30);
    expect(y).toBeGreaterThan(20);
    expect(y).toBeLessThan(HIGH - 20);
  }
});

test("a finger can tell the ends of the ways apart", () => {
  const ends = all.map((way) => way.at(-1)!);
  for (const [i, a] of ends.entries())
    for (const b of ends.slice(i + 1))
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(30);
});

test("the menu says how far and how long, in few words", () => {
  for (const way of ROUTES) {
    expect(way.character.length).toBeLessThan(28);
    expect(way.about.length).toBeLessThan(95);
    expect(way.minutes).toBeGreaterThan(30);
  }
});
