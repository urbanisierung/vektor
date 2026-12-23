import { describe, expect, test } from "vite-plus/test";
import lightRs from "../../../../crates/longshadow/src/light.rs?raw";
import mapRs from "../../../../crates/longshadow/src/map.rs?raw";
import { Hour } from "@vektor/longshadow-wasm";
import {
  addPin,
  contours,
  createShade,
  createVisited,
  parseVisited,
  serialiseVisited,
  VISITED_CELL,
  VISITED_SIDE,
  visitedAt,
  walk,
  hatching,
  LAKE,
  MAX_PINS,
  parsePins,
  PLACES,
  removePin,
  serialisePins,
  SUN,
  sunOf,
} from "./map-data";

const numbers = (s: string) => s.match(/-?\d+(\.\d+)?/g)!.map(Number);

/** side 5, spacing 10: rises to the east, 10 m per column. */
const slopeEast = () => Float32Array.from({ length: 25 }, (_, k) => (k % 5) * 10);

test("the sun table is that of light.rs", () => {
  const table = /const SUN[^=]*=\s*\[([\s\S]*?)\];/.exec(lightRs)![1]!;
  expect(SUN.flat()).toEqual(numbers(table));
});

test("places and lake are those of map.rs", () => {
  const places = [...mapRs.matchAll(/place\("([^"]+)", (-?[\d.]+), (-?[\d.]+)/g)];
  expect(PLACES.map((p) => [p.name, p.x, p.z])).toEqual(
    places.map((m) => [m[1], Number(m[2]), Number(m[3])]),
  );
  const lake = /LAKE: Vec2 = Vec2::new\(([^)]*)\)[\s\S]*?LAKE_SIZE: Vec2 = Vec2::new\(([^)]*)\)/;
  const [, at, half] = lake.exec(mapRs)!;
  expect([LAKE.x, LAKE.z, LAKE.halfX, LAKE.halfZ]).toEqual([...numbers(at!), ...numbers(half!)]);
});

test("the sun is in the south at noon and in the east at six", () => {
  const [x, y, z] = sunOf(Hour.noon);
  expect(x).toBeCloseTo(0);
  expect(y).toBeGreaterThan(0.8);
  expect(z).toBeGreaterThan(0.5);
  expect(sunOf(Hour.six)[0]).toBeGreaterThan(0.9);
  expect(sunOf(Hour.midnight)[1]).toBeLessThan(0);
});

describe("contours", () => {
  test("a plane gives straight lines where it crosses each level, heavy ones apart", () => {
    const { minor, major } = contours(slopeEast(), 5, 10, 15, 30);
    // Level 15 at x = -5, level 30 at x = 10: four cells tall each.
    expect(minor.length).toBe(16);
    expect(major.length).toBe(16);
    for (let i = 0; i < minor.length; i += 2) expect(minor[i]).toBeCloseTo(-5);
    for (let i = 0; i < major.length; i += 2) expect(major[i]).toBeCloseTo(10);
  });

  test("flat land has none", () => {
    expect(contours(new Float32Array(25).fill(7), 5, 10).minor.length).toBe(0);
  });
});

test("hatching lies on slopes, runs downhill and grows with steepness", () => {
  expect(hatching(new Float32Array(25), 5, 10).length).toBe(0);
  const gentle = hatching(slopeEast(), 5, 10);
  const [, , dx, dz, strength] = gentle;
  expect(dx).toBeCloseTo(-1);
  expect(dz).toBeCloseTo(0);
  const steep = hatching(
    slopeEast().map((h) => h * 2),
    5,
    10,
  );
  expect(steep[4]!).toBeGreaterThanOrEqual(strength!);
});

describe("where Tam has been", () => {
  test("walking marks the ground about her, once", () => {
    const seen = createVisited();
    expect(visitedAt(seen, -420, 420)).toBe(false);
    expect(walk(seen, -420, 420)).toBe(true);
    expect(walk(seen, -420, 420)).toBe(false);
    expect(visitedAt(seen, -420, 420)).toBe(true);
    expect(visitedAt(seen, -420 + VISITED_CELL, 420)).toBe(true);
    expect(visitedAt(seen, 400, -400)).toBe(false);
  });
  test("off the sheet marks nothing outside the grid", () => {
    const seen = createVisited();
    expect(walk(seen, 5000, 5000)).toBe(false);
    expect(walk(seen, Number.NaN, 0)).toBe(false);
    walk(seen, 1023, 1023);
    expect(seen).toHaveLength(VISITED_SIDE ** 2);
  });
  test("is stored and read back; anything else reads as nowhere", () => {
    const seen = createVisited();
    walk(seen, 100, -200);
    expect(parseVisited(serialiseVisited(seen))).toEqual(seen);
    const text = serialiseVisited(seen);
    for (const bad of [null, "", "{}", text.slice(1), `${text}0`, text.replace("1", "x")])
      expect(parseVisited(bad)).toEqual(createVisited());
  });
});

describe("shade", () => {
  const flat = new Float32Array(25);

  test("is computed in chunks and follows the ray towards the sun", () => {
    let rays = 0;
    const ray = (x: number, ...rest: number[]) => {
      rays++;
      return x < 0 ? 1 : rest[rest.length - 1]!;
    };
    const shade = createShade(ray, flat, 5, 10, 4);
    expect(shade.step(Hour.noon, 6)).toBe(false);
    expect(rays).toBe(6);
    expect(shade.step(Hour.noon, 100)).toBe(true);
    expect(rays).toBe(16);
    expect([...shade.data.subarray(0, 4)]).toEqual([1, 1, 0, 0]);
    // Another hour starts over.
    expect(shade.step(Hour.six, 1)).toBe(false);
  });

  test("all is shade with the sun down, without a ray", () => {
    const shade = createShade(() => expect.fail(), flat, 5, 10, 4);
    expect(shade.step(Hour.midnight, 100)).toBe(true);
    expect(shade.data.every((v) => v === 1)).toBe(true);
  });
});

describe("pins", () => {
  test("add, remove the nearest, round trip", () => {
    const pins = addPin(addPin([], 10, 20), 100, 100);
    expect(removePin(pins, 12, 21, 8)).toEqual([{ x: 100, z: 100 }]);
    expect(removePin(pins, 50, 50, 8)).toBeUndefined();
    expect(parsePins(serialisePins(pins))).toEqual(pins);
  });

  test("what is read back is not trusted", () => {
    expect(parsePins(null)).toEqual([]);
    expect(parsePins("{")).toEqual([]);
    expect(parsePins('{"a":1}')).toEqual([]);
    expect(parsePins('[[1,2],[1e9,0],["1",2],null,[3]]')).toEqual([{ x: 1, z: 2 }]);
    expect(parsePins(JSON.stringify(Array.from({ length: 500 }, () => [1, 1]))).length).toBe(
      MAX_PINS,
    );
  });
});
