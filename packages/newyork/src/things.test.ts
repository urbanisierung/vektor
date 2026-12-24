import { CityThing } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { Building } from "./tile";
import { furnish, type Site, type Thing } from "./things";

/** Metres to the outline of a rectangle, clockwise seen from above. */
const rect = (x0: number, z0: number, x1: number, z1: number) =>
  [x0, z0, x1, z0, x1, z1, x0, z1].map((v) => v * 8);
const courtyard = [20, 10, 20, 20, 30, 20, 30, 10].map((v) => v * 8);
const site = (seed: number, more: Partial<Site> = {}): Site => ({
  kind: Building.masonry,
  rings: [rect(0, 0, 50, 30), courtyard],
  top: 500,
  above: 40,
  seed,
  ridge: null,
  party: [],
  blockers: () => [],
  ...more,
});
const seeds = Array.from({ length: 200 }, (_, i) => i * 7 + 1);
const boxOf = (t: Thing) => {
  const all = t.rings.flat();
  const xs = all.filter((_, i) => !(i % 2)).map((v) => v / 8);
  const zs = all.filter((_, i) => i % 2).map((v) => v / 8);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const;
};
const meet = (a: readonly number[], b: readonly number[]) =>
  a[0]! < b[2]! - 0.13 && b[0]! < a[2]! - 0.13 && a[1]! < b[3]! - 0.13 && b[1]! < a[3]! - 0.13;
const share = (things: Thing[][], kind: number) =>
  things.filter((t) => t.some((v) => v.kind === kind)).length / things.length;

describe("things on roofs", () => {
  it("lie inside their roof, apart from each other and from what stands higher", () => {
    const tall = [rect(35, 0, 50, 30)];
    for (const seed of seeds.slice(0, 60)) {
      for (const kind of [Building.row, Building.masonry, Building.shed, Building.tower]) {
        const made = furnish(site(seed, { kind, blockers: () => [tall] }));
        made.forEach((t, i) => {
          const b = boxOf(t);
          expect(b[0]).toBeGreaterThanOrEqual(0.9);
          expect(b[1]).toBeGreaterThanOrEqual(0.9);
          expect(b[2]).toBeLessThanOrEqual(35.1);
          expect(b[3]).toBeLessThanOrEqual(29.1);
          expect(meet(b, [19.1, 9.1, 30.9, 20.9])).toBe(false);
          expect(t.low).toBeGreaterThanOrEqual(500);
          expect(t.high).toBeGreaterThan(t.low);
          for (const o of made.slice(i + 1))
            if (t.low < o.high && o.low < t.high)
              expect([t.kind, o.kind, meet(b, boxOf(o))]).toEqual([t.kind, o.kind, false]);
        });
      }
    }
  });

  it("is the same for the same roof", () => {
    expect(furnish(site(9))).toEqual(furnish(site(9)));
  });

  it("puts what belongs on each kind of roof", () => {
    const big = { rings: [rect(0, 0, 40, 30)] };
    const of = (more: Partial<Site>) => seeds.map((s) => furnish(site(s, { ...big, ...more })));
    const masonry = of({});
    expect(share(masonry, CityThing.bulkhead)).toBeGreaterThan(0.85);
    expect(share(masonry, CityThing.tank)).toBeCloseTo(0.55, 1);
    expect(share(masonry, CityThing.iron)).toBe(share(masonry, CityThing.tank));
    expect(share(masonry, CityThing.unit)).toBeGreaterThan(0.6);
    expect(share(masonry, CityThing.duct)).toBeGreaterThan(0.15);
    expect(share(of({ above: 15 }), CityThing.skylight)).toBeGreaterThan(0.2);
    const towers = of({ kind: Building.glass, above: 200 });
    expect(share(towers, CityThing.helipad)).toBeGreaterThan(0.005);
    expect(share(towers, CityThing.helipad)).toBeLessThan(0.08);
    expect(share(towers, CityThing.tank)).toBe(0);
    expect(of({ kind: Building.house }).flat()).toEqual([]);
  });

  it("puts chimneys beside a house's ridge and at a row's party walls", () => {
    const house = furnish(
      site(3, {
        kind: Building.house,
        rings: [rect(0, 0, 8, 14)],
        ridge: { x: 32, z: 56, ux: 0, uz: 1, half: 56 },
      }),
    );
    expect(house).toHaveLength(1);
    expect([house[0]!.kind, house[0]!.low, house[0]!.high]).toEqual([CityThing.chimney, 490, 509]);
    const rows = seeds.map((s) =>
      furnish(
        site(s, {
          kind: Building.row,
          above: 12,
          rings: [rect(0, 0, 6, 18)],
          party: [[48, 0, 48, 144]],
        }),
      ),
    );
    expect(share(rows, CityThing.chimney)).toBeGreaterThan(0.6);
    for (const t of rows.flat().filter((v) => v.kind === CityThing.chimney))
      expect(boxOf(t)[2]).toBeGreaterThan(4);
  });
});
