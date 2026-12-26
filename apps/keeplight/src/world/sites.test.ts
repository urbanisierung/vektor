import { describe, expect, it } from "vite-plus/test";
import { PER_ISLAND } from "../cards/set";
import { BED, Ground, HOME, homeland, island, LAMP_SPACE, PATCH, SITES, SPACING } from "./sites";

describe("islands", () => {
  const all = SITES.map((_, i) => island(i));

  it("keep clear of each other and of the lighthouse", () => {
    for (const a of SITES) {
      expect(Math.hypot(a.x, a.z)).toBeGreaterThan(HOME.reach + 60);
      for (const b of SITES)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(230);
    }
  });

  it("have room for forty lamps on dry, walkable ground", () => {
    for (const land of all) {
      expect(land.lamps).toHaveLength(PER_ISLAND);
      land.lamps.forEach((a, i) => {
        expect(a.y).toBeGreaterThan(1.5);
        expect(a.y).toBeCloseTo(land.height(a.x, a.z), 5);
        for (const b of land.lamps.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(LAMP_SPACE - 0.01);
      });
    }
  });

  it("fall to the bed of the sea before their patch ends", () => {
    for (const land of all)
      for (let i = 0; i < PATCH; i++) {
        expect(land.heights[i]).toBeLessThan(BED + 3);
        expect(land.heights[i * PATCH]).toBeLessThan(BED + 3);
      }
  });

  it("lie on the grid of the terrain", () => {
    for (const { x, z } of SITES) {
      expect(Math.abs(x % SPACING)).toBe(0);
      expect(Math.abs(z % SPACING)).toBe(0);
    }
  });

  it("have a hidden thing high on a rock in the sea, houses and trees that stand clear of the lamps", () => {
    for (const land of all) {
      expect(land.find.y).toBeGreaterThan(38);
      expect(land.houses.length).toBeGreaterThanOrEqual(3);
      expect(land.trees.length).toBeGreaterThan(15);
      for (const t of [...land.houses, ...land.trees])
        for (const l of land.lamps) expect(Math.hypot(t.x - l.x, t.z - l.z)).toBeGreaterThan(4.5);
    }
  });

  it("have grass, sand and rock", () => {
    for (const land of all)
      for (const kind of [Ground.turf, Ground.sand, Ground.rock, Ground.path])
        expect(land.cover.includes(kind)).toBe(true);
  });

  it("are the same every time", () => {
    expect(island(3).lamps).toEqual(all[3]!.lamps);
  });
});

it("the lighthouse stands on a hill with a jetty in the water", () => {
  const home = homeland();
  expect(home.height(HOME.x, HOME.z)).toBeGreaterThan(12);
  expect(home.height(HOME.jetty.x, HOME.jetty.z)).toBeLessThan(0);
});
