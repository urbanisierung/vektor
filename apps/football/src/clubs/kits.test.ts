import { expect, test } from "vite-plus/test";
import { difference, KEEPERS, kitsFor, lightness, seen, styleOf, VISIONS } from "./kits";
import { CLUBS, type Kit } from "./list";

const distinct = (a: Kit, b: Kit, delta: number, light: number, tag: string): void => {
  for (const vision of VISIONS)
    expect(difference(seen(a), seen(b), vision), `${tag} ${vision}`).toBeGreaterThanOrEqual(delta);
  expect(Math.abs(lightness(seen(a)) - lightness(seen(b))), `${tag} light`).toBeGreaterThanOrEqual(
    light,
  );
};

test("red and green are close for the colour-blind, black and white never", () => {
  expect(difference("#c03020", "#4a7a20", "deutan")).toBeLessThan(
    difference("#c03020", "#4a7a20", "normal") / 2,
  );
  expect(difference("#000000", "#ffffff", "protan")).toBeGreaterThan(90);
});

test("all 240 pairings: shirts clearly apart, keepers apart from both", () => {
  for (const home of CLUBS)
    for (const away of CLUBS) {
      if (home === away) continue;
      for (const keeper of [0, 1] as const) {
        const k = kitsFor(home, away, { keeper });
        const tag = `${home.id} ${away.id}`;
        expect(k.home).toBe(home.home);
        distinct(k.home, k.away, 24, 16, tag);
        for (const keep of [k.homeKeeper, k.awayKeeper])
          for (const shirt of [k.home, k.away]) distinct(keep, shirt, 22, 12, `${tag} keeper`);
        distinct(k.homeKeeper, k.awayKeeper, 18, 0, `${tag} keepers`);
      }
    }
});

test("visitors wear their own kits where those will do", () => {
  const all = CLUBS.flatMap((home) =>
    CLUBS.filter((away) => away !== home).map((away) => ({ away, worn: kitsFor(home, away).away })),
  );
  const own = all.filter(({ away, worn }) => worn === away.home || worn === away.away);
  expect(own.length).toBeGreaterThan(140);
});

test("two keeper kits and a style of its own for each club", () => {
  for (const c of CLUBS) {
    const [a, b] = KEEPERS[c.id]!;
    expect(a.shirt).not.toBe(b.shirt);
    expect(styleOf(c).fine.pitch).toBeGreaterThan(0);
  }
  expect(new Set(CLUBS.map((c) => JSON.stringify(styleOf(c)))).size).toBe(16);
});
