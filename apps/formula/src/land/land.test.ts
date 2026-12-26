import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vite-plus/test";
import { heightAt } from "../venue/ground";
import { landFields } from "./ground";
import { FIELDS, FIRST_FIELD, readCountry, readFar, readLand, TREES } from "./read";
import { groupTrees } from "./trees";

const file = (name: string): ArrayBuffer => {
  const bytes = readFileSync(new URL(`../../public/spielberg/${name}.bin`, import.meta.url));
  return new Uint8Array(bytes[0] === 0x1f ? gunzipSync(bytes) : bytes).buffer;
};
const land = readLand(file("land"));
const country = readCountry(file("country"), land.side);
const far = readFar(file("far"));

test("the land lies half a metre under the road, all around the lap", () => {
  expect([land.side, land.spacing]).toEqual([1025, 4]);
  const road = new DataView(
    readFileSync(new URL("../../../../crates/formula/tracks/spielberg.bin", import.meta.url))
      .buffer,
  );
  const nodes = road.getUint32(4, true);
  for (let i = 0; i < nodes; i++) {
    const [x, y, z] = [0, 4, 8].map((at) => road.getFloat32(12 + i * 76 + at, true)) as [
      number,
      number,
      number,
    ];
    expect(heightAt(land, x, z) - y).toBeGreaterThan(-0.7);
    expect(heightAt(land, x, z) - y).toBeLessThan(-0.3);
  }
});

test("the country names only what there is", () => {
  const { cover, fields, trees, outer } = country;
  expect(fields.length).toBeLessThanOrEqual(240); // MAX_FIELDS of the engine
  for (const [kind] of fields) expect(FIELDS[kind]).toBeDefined();
  expect(cover.reduce((most, v) => Math.max(most, v), 0)).toBeLessThan(FIRST_FIELD + fields.length);
  for (const { kind, x, z, count } of [trees, outer]) {
    expect(count).toBeGreaterThan(10_000);
    expect(kind.every((k) => k < TREES.length)).toBe(true);
    expect(x.every(Number.isFinite) && z.every(Number.isFinite)).toBe(true);
  }
  expect(trees.x.every((x) => Math.abs(x) <= 2048)).toBe(true);
  expect(landFields(fields)).toHaveLength(fields.length);
});

test("the far mountains are those of Styria", () => {
  expect(far.heights).toHaveLength(far.columns * far.rows);
  expect(far.cover).toHaveLength(far.columns * far.rows * 4);
  const top = far.heights.reduce((most, h) => Math.max(most, h), -1e9);
  expect(top).toBeGreaterThan(1200);
  expect(top).toBeLessThan(2300);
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
