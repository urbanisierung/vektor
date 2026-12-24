import { expect, test } from "vite-plus/test";
import { BRANDS, sponsorOf } from "./brands";
import { crestOf } from "./crests";
import { type Drawing, toSvg } from "./drawing";
import { CLUBS } from "./list";
import { TROPHY } from "./trophy";
import { bannersOf, textsOf } from "./world";

/** Paths with absolute commands only, so that every number is a place (arc radii and flags included). */
const sound = (d: Drawing): void => {
  expect(d.length).toBeGreaterThan(1);
  for (const s of d) {
    expect(s.d).toMatch(/^M[MLHVCSQTAZ0-9 .-]*$/);
    expect(s.fill ?? s.stroke).toMatch(/^#[0-9a-f]{6}$/);
    for (const n of s.d.match(/-?[\d.]+/g)!)
      expect(Math.abs(Number(n) - 50)).toBeLessThanOrEqual(50);
  }
};

test("every club has a crest of its own in its colours", () => {
  for (const club of CLUBS) {
    const crest = crestOf(club);
    sound(crest);
    expect(toSvg(crest)).toContain(club.home.shirt);
  }
  expect(new Set(CLUBS.map((c) => toSvg(crestOf(c)))).size).toBe(CLUBS.length);
});

test("twelve brands, and every club wears one", () => {
  expect(BRANDS.length).toBe(12);
  expect(new Set(BRANDS.map((b) => b.name)).size).toBe(12);
  for (const b of BRANDS) sound(b.logo);
  expect(new Set(CLUBS.map((c) => sponsorOf(c).id)).size).toBe(12);
});

test("banners and two sentences for each club and city", () => {
  for (const club of CLUBS) {
    const banners = bannersOf(club);
    expect(banners.length).toBeGreaterThanOrEqual(3);
    for (const b of banners) expect(b.text.length).toBeLessThanOrEqual(28);
    const t = textsOf(club);
    for (const text of [t.club, t.city]) expect(text.match(/[.!?](\s|$)/g)?.length).toBe(2);
  }
});

test("the trophy is drawn", () => sound(TROPHY));
