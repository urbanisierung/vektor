import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vite-plus/test";
import { heightAt } from "../venue/ground";
import { readCountry, readLand } from "./read";
import { sheet } from "./sea";

const file = (name: string): ArrayBuffer => {
  const bytes = readFileSync(new URL(`../../public/zandvoort/${name}.bin`, import.meta.url));
  return new Uint8Array(bytes[0] === 0x1f ? gunzipSync(bytes) : bytes).buffer;
};

test("a sheet of water faces up and covers what it should", () => {
  const { vertices, indices } = sheet([-10, -20], [30, 40], 2, 4);
  let area = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[t + k]! * 8) as [number, number, number];
    const [ux, uz] = [vertices[b]! - vertices[a]!, vertices[b + 2]! - vertices[a + 2]!];
    const [vx, vz] = [vertices[c]! - vertices[a]!, vertices[c + 2]! - vertices[a + 2]!];
    const up = uz * vx - ux * vz;
    expect(up).toBeGreaterThan(0);
    area += up / 2;
  }
  expect(area).toBeCloseTo(2400);
});

test("the sea lies in the west, nothing else lies under it, and its surf breaks in the water", () => {
  const land = readLand(file("land"));
  const { sea, surf = [] } = readCountry(file("country"), land.side);
  expect(sea).toBeLessThan(0);
  for (let z = -2000; z <= 2000; z += 100)
    for (let x = 0; x <= 2000; x += 100) expect(heightAt(land, x, z)).toBeGreaterThan(sea! - 1.7);
  expect(heightAt(land, -1900, -1000)).toBeLessThan(sea! - 5);
  expect(surf.length).toBeGreaterThan(20);
  for (const [, ...line] of surf)
    for (let i = 0; i < line.length; i += 2)
      expect(heightAt(land, line[i]! / 10, line[i + 1]! / 10)).toBeLessThan(sea! + 0.35);
});
