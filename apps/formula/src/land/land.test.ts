import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { heightAt } from "../venue/ground";
import { landFields } from "./ground";
import { FIELDS, FIRST_FIELD, readCountry, readLand, TREES } from "./read";
import { readFar } from "@vektor/shell/far";
import { lampsAlong, ROAD_KINDS } from "./things";
import { groupTrees } from "./trees";

/** The highest of the far land, metres above the start line. */
const TOPS: Record<string, readonly [number, number]> = {
  spielberg: [1200, 2300],
  silverstone: [20, 300],
  monza: [600, 3000],
  suzuka: [500, 2000],
  spa: [100, 500],
  saopaulo: [100, 900],
  montreal: [50, 600],
  zandvoort: [10, 200],
  sakhir: [20, 300],
  austin: [50, 500],
  monaco: [300, 3500],
  lasvegas: [300, 3500],
  mexico: [300, 6000],
  melbourne: [50, 1000],
  sepang: [50, 2200],
};
const nearBridge = (s: number): boolean => BRIDGES.some((at) => Math.abs(at - s) < 40);
/** Metres along the road to the middle of the bridge that carries it over itself: `bridge` in crates/formula/tracks/suzuka.json. */
const BRIDGES = [4688];
describe.each(CIRCUITS.map((it) => [it.folder]))("%s", (folder) => {
  const file = (name: string): ArrayBuffer => {
    const bytes = readFileSync(new URL(`../../public/${folder}/${name}.bin`, import.meta.url));
    return new Uint8Array(bytes[0] === 0x1f ? gunzipSync(bytes) : bytes).buffer;
  };
  const land = readLand(file("land"));
  const country = readCountry(file("country"), land.side);
  const far = readFar(file("far"));

  test("the land lies half a metre under the road, all around the lap", () => {
    expect([land.side, land.spacing]).toEqual([1025, 4]);
    const road = new DataView(
      readFileSync(new URL(`../../../../crates/formula/tracks/${folder}.bin`, import.meta.url))
        .buffer,
    );
    const nodes = road.getUint32(4, true);
    for (let i = 0; i < nodes; i++) {
      const [x, y, z] = [0, 4, 8].map((at) => road.getFloat32(12 + i * 76 + at, true)) as [
        number,
        number,
        number,
      ];
      // Under a bridge the land belongs to the road below.
      if (folder === "suzuka" && nearBridge(i * 4)) continue;
      expect(heightAt(land, x, z) - y).toBeGreaterThan(-0.8);
      expect(heightAt(land, x, z) - y).toBeLessThan(-0.3);
    }
  });

  test("the country names only what there is", () => {
    const { cover, fields, trees, outer } = country;
    expect(fields.length).toBeLessThanOrEqual(240); // MAX_FIELDS of the engine
    for (const [kind] of fields) expect(FIELDS[kind]).toBeDefined();
    expect(cover.reduce((most, v) => Math.max(most, v), 0)).toBeLessThan(
      FIRST_FIELD + fields.length,
    );
    // In towns and in the desert few stand past the edge.
    expect(trees.count).toBeGreaterThan(3_000);
    for (const { kind, x, z } of [trees, outer]) {
      expect(kind.every((k) => k < TREES.length)).toBe(true);
      expect(x.every(Number.isFinite) && z.every(Number.isFinite)).toBe(true);
    }
    expect(trees.x.every((x) => Math.abs(x) <= 2048)).toBe(true);
    expect(landFields(fields)).toHaveLength(fields.length);
  });

  test("the far mountains are as high as they are", () => {
    expect(far.heights).toHaveLength(far.columns * far.rows);
    expect(far.cover).toHaveLength(far.columns * far.rows * 4);
    const top = far.heights.reduce((most, h) => Math.max(most, h), -1e9);
    expect(top).toBeGreaterThan(TOPS[folder]![0]);
    expect(top).toBeLessThan(TOPS[folder]![1]);
  });

  test("every tree that stands is in one group, by its kind", () => {
    const { trees } = country;
    const groups = groupTrees(
      trees,
      TREES.map(() => 2),
      (i) => i % 2 === 0,
    );
    const all = [...groups.values()].flat();
    expect(all).toHaveLength(Math.ceil(trees.count / 2));
    expect(new Set(all).size).toBe(all.length);
    for (const [key, which] of groups)
      expect(which.every((i) => trees.kind[i] === key >> 4)).toBe(true);
  });
});

test("street lamps stand beside their road by turns, not along lanes", () => {
  const lane = [ROAD_KINDS.indexOf("service"), 36, 0, 0, 4000, 0];
  const street = [ROAD_KINDS.indexOf("residential"), 48, 0, 0, 4000, 0];
  expect(lampsAlong([lane])).toEqual([]);
  const lamps = lampsAlong([street]);
  expect(lamps.length).toBeGreaterThan(8);
  lamps.forEach(([, z], i) => expect(z).toBeCloseTo(i % 2 ? 3.4 : -3.4));
});
