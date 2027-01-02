import { beforeAll, expect, test } from "vite-plus/test";
import { B, RECIPES, T } from "./blocks";
import { grow, RUINS } from "./gen";
import { cellOf, disc, HIGH, ring, SEA, xOf, yOf, zOf } from "./grid";
import { growNow, keep, peek, revive } from "./keep";
import { DAY, HZ, nextSpring, tideOf } from "./tide";
import type { Land } from "./gen";
import { type Mode, World } from "./world";

let land: Land;
beforeAll(() => {
  land = growNow(grow(5));
}, 60_000);
/** Land again as it was: the rules write into it. */
const fresh = (mode: Mode = "story"): World =>
  new World({ ...land, blocks: land.blocks.slice(), thing: land.thing.slice(), thingAt: land.thingAt.slice() }, mode); // prettier-ignore
const run = (w: World, steps: number): void => {
  for (let i = 0; i < steps; i++) {
    w.step();
    w.eventCount = 0;
  }
};
/** Turns to a place. */
const face = (w: World, x: number, y: number, z: number): void => {
  w.input.yaw = Math.atan2(-(x - w.x), -(z - w.z));
  w.input.pitch = Math.atan2(y - w.y - 1.58, Math.hypot(x - w.x, z - w.z));
};

test("one stands, walks, jumps, and does not go through walls", () => {
  const w = fresh();
  run(w, 60);
  expect(w.onGround).toBe(true);
  const from = [w.x, w.z];
  w.input.y = 1;
  run(w, 60);
  const gone = Math.hypot(w.x - from[0]!, w.z - from[1]!);
  expect(gone).toBeGreaterThan(2);
  expect(gone).toBeLessThan(5.5);
  w.input.y = 0;
  run(w, 60);
  // A pen of three layers around one: nobody gets out of it, by running or jumping.
  const c = w.columnHere();
  const y = w.topOf(c);
  for (const n of ring(c, 1)) for (let l = w.topOf(n); l < y + 4; l++) w.set(cellOf(n, l), B.dike);
  w.stand(c);
  for (let k = 0; k < 12; k++) {
    Object.assign(w.input, { yaw: k * 0.55, y: 1, run: true, jump: k % 2 === 0 });
    run(w, 40);
    expect(Math.hypot(w.x - xOf(c), w.z - zOf(c))).toBeLessThan(0.6);
  }
});
test("what is dug is in the pack, what is placed is gone from it", () => {
  const w = fresh();
  run(w, 30);
  w.input.pitch = -1.3;
  w.input.dig = true;
  run(w, 90);
  w.input.dig = false;
  expect(w.count("sand") + w.count("soil") + w.count("shingle") + w.count("clay")).toBeGreaterThan(0); // prettier-ignore
  const item = (["sand", "soil", "shingle", "clay"] as const).find((i) => w.count(i) > 0)!;
  const n = w.count(item);
  w.holding = item;
  // Onto the ground beside one.
  const c = ring(w.columnHere(), 2)[0]!;
  const top = w.topOf(c);
  face(w, xOf(c), yOf(top), zOf(c));
  w.input.use = true;
  run(w, 8);
  w.input.use = false;
  run(w, 2);
  expect(w.count(item)).toBe(n - 1);
});
test("every recipe can be made from what the islands have", () => {
  const w = fresh();
  const have = new Set<string>(["timber", "reed", "shell", "clay", "sand", "soil", "palestone", "slate", "copper", "amber", "berry", "jelly", "sapling"]); // prettier-ignore
  for (let i = 0; i < 6; i++) for (const r of RECIPES) if (Object.keys(r.of).every((k) => have.has(k))) have.add(r.makes); // prettier-ignore
  for (const r of RECIPES) expect(have.has(r.makes), r.makes).toBe(true);
  // Jelly burns as well as amber.
  const lamp = RECIPES.find((r) => r.makes === "lamp")!;
  for (const i of ["clay", "reed", "jelly"] as const) w.give(i);
  expect(w.make(lamp)).toBe(true);
  expect([w.count("jelly"), w.count("lamp")]).toEqual([0, 1]);
});
test("nights rise by a rhythm that is known, and every relic comes dry on some day", () => {
  for (let d = 1; d < 60; d++) {
    const t = tideOf(d);
    expect(t.spring).toBe(d % 4 === 0);
    expect(t.high).toBeLessThanOrEqual(12);
  }
  const lows = Array.from({ length: 16 }, (_, d) => tideOf(d + 1).low);
  expect(Math.max(...lows.slice(0, 8))).toBeGreaterThanOrEqual(7);
  expect(Math.max(...lows)).toBeGreaterThanOrEqual(8);
  expect(nextSpring(9)).toBe(12);
  // The great one is higher than all others.
  expect(tideOf(12, 12).high).toBeGreaterThan(Math.max(...lows.map((_, d) => tideOf(d + 1).high)));
});
test("on every island the ebb lets go of each ruin as soon as it is low enough", () => {
  for (const seed of [1, 7, 1077, 2054, 98765]) {
    const w = new World(growNow(grow(seed)));
    for (const [n, c] of w.land.ruins.entries()) {
      w.water.settle(SEA - RUINS[n]! - 0.04);
      expect(w.water.at(cellOf(c, SEA - RUINS[n]!)), `island ${seed}, ruin ${n}`).toBeLessThan(0.1);
    }
  }
}, 60_000);
test("a night floods open ground, spares what is walled in, and what stayed dry turns green", () => {
  const w = fresh();
  w.day = 6;
  w.tide = w.tideFor(6);
  w.hour = Math.round(DAY * 0.6);
  w.water.settle(w.seaLevel());
  // A ring of dikes around low ground near the landing.
  const c = disc(land.spawn, 14).find((n) => land.ground[n] === SEA + 2 && disc(n, 2).every((m) => land.ground[m]! <= SEA + 3 && land.ground[m]! >= SEA + 1 && land.ground[m] === land.blocks.subarray(cellOf(m, 0), cellOf(m, HIGH)).findLastIndex((b) => b > 0) + 1))!; // prettier-ignore
  for (const n of ring(c, 2)) for (let y = land.ground[n]!; y < SEA + 6; y++) w.set(cellOf(n, y), B.dike); // prettier-ignore
  const outside = ring(c, 4).find((n) => land.ground[n]! <= SEA + 3)!;
  let peak = false;
  for (let i = 0; i < DAY * 0.45; i++) {
    w.step();
    for (let e = 0; e < w.eventCount; e++) if (w.events[e]!.what === "peak") peak = true;
    w.eventCount = 0;
    if (peak && !w.morning && w.part < 0.85 && w.part > 0.84) {
      expect(w.water.isWet(cellOf(outside, land.ground[outside]!))).toBe(true);
      expect(w.water.isWet(cellOf(c, land.ground[c]!))).toBe(false);
    }
  }
  expect(w.morning!.held).toBeGreaterThanOrEqual(7);
  expect(w.blocks[cellOf(c, land.ground[c]! - 1)]).toBe(B.polder);
}, 60_000);
const count = (block: number): number => {
  const w = fresh("quiet");
  w.day = 8;
  w.tide = w.tideFor(8);
  w.hour = Math.round(DAY * 0.6);
  const cells = disc(land.spawn, 3).map((n) => cellOf(n, w.topOf(n)));
  w.stand(land.tower);
  for (const cell of cells) w.set(cell, block);
  run(w, DAY * 0.38);
  return cells.filter((cell) => w.blocks[cell] === block).length / cells.length;
};
test("loose ground that was heaped up against the sea does not last, a dike does", () => {
  expect(count(B.sand)).toBeLessThan(0.6);
  expect(count(B.dike)).toBe(1);
}, 60_000);
const met = (mode: Mode, lamp: boolean): number => {
  const w = fresh(mode);
  w.day = 8;
  w.tide = w.tideFor(8);
  w.hour = Math.round(DAY * 0.72);
  const c = disc(land.spawn, 40).find((n) => land.ground[n] === SEA + 9 && !w.thing[n])!;
  w.stand(c);
  if (lamp) for (const n of [0, 3]) w.set(cellOf(ring(c, 2)[n * 2]!, w.topOf(ring(c, 2)[n * 2]!)), B.lamp); // prettier-ignore
  let near = 0;
  for (let i = 0; i < DAY * 0.2; i++) {
    w.step();
    w.eventCount = 0;
    w.hearts = 10;
    if (w.foes.near(w.x, w.z, 3)) near++;
  }
  return near;
};
test("light keeps the night's guests away, and in quiet mode none come", () => {
  expect(met("quiet", false)).toBe(0);
  expect(met("story", true)).toBeLessThan(60);
}, 60_000);
test("who faints wakes up on dry ground, and half of the pack lies on a shore in the morning", () => {
  const w = fresh();
  w.give("timber", 20);
  w.give("dike", 10);
  w.hour = Math.round(DAY * 0.7);
  w.hurt(20);
  expect([w.count("timber"), w.count("dike")]).toEqual([10, 10]);
  expect(w.hearts).toBe(w.mostHearts);
  run(w, DAY * 0.31);
  expect(w.lostAt).toBeGreaterThanOrEqual(0);
  expect(w.thing[w.lostAt]).toBe(T.bundle);
}, 60_000);
const sum = (a: Uint8Array): number => a.reduce((h, b) => (Math.imul(h, 31) + b) | 0, 7);
test("an island comes back out of its text as it was", () => {
  const w = fresh();
  w.give("plank", 30);
  w.tools.add("pick");
  for (const c of disc(land.spawn, 4)) w.set(cellOf(c, w.topOf(c)), c % 2 ? B.dike : B.sand);
  w.set(cellOf(land.spawn + 5, w.topOf(land.spawn + 5)), B.lamp, 2);
  run(w, Math.round(DAY * 0.8));
  const text = keep(w);
  expect(text.length).toBeLessThan(60_000);
  const v = peek(text)!;
  const again = revive({ ...land, blocks: land.blocks.slice(), thing: land.thing.slice(), thingAt: land.thingAt.slice() }, v); // prettier-ignore
  expect(sum(again.blocks)).toBe(sum(w.blocks));
  expect(sum(again.thing)).toBe(sum(w.thing));
  expect([again.day, again.hour, again.count("plank"), again.hearts]).toEqual([w.day, w.hour, w.count("plank"), w.hearts]); // prettier-ignore
  expect([...again.parts.values()]).toEqual([...w.parts.values()].map((p) => ({ ...p, rest: 0 })));
  let wet = 0;
  for (let i = 0; i < w.water.sea.length; i++) if (w.water.isWet(i) !== again.water.isWet(i)) wet++;
  expect(wet).toBeLessThan(400);
  expect(keep(again).length).toBe(text.length);
}, 60_000);
test("a text that somebody else has written breaks nothing", () => {
  expect(peek(null)).toBeNull();
  for (const bad of ["", "{", "[]", "7", '{"v":1}', '{"v":1,"seed":-4,"mode":"story"}', '{"v":1,"seed":5,"mode":"x"}']) expect(peek(bad)).toBeNull(); // prettier-ignore
  const good = JSON.parse(keep(fresh())) as Record<string, unknown>;
  const junk: unknown[] = [null, -1, 1e99, "x", [], {}, "AAAA////", [1, "a", null], NaN, { timber: -5, plank: 1e9, x: 3 }]; // prettier-ignore
  for (const j of junk) {
    const all = Object.fromEntries(Object.keys(good).map((k) => [k, ["v", "seed", "mode"].includes(k) ? good[k] : j])); // prettier-ignore
    const w = revive({ ...land, blocks: land.blocks.slice(), thing: land.thing.slice(), thingAt: land.thingAt.slice() }, peek(JSON.stringify(all))!); // prettier-ignore
    run(w, 30);
    expect(Number.isFinite(w.x + w.y + w.z + w.hearts)).toBe(true);
    expect(w.count("plank")).toBeLessThanOrEqual(400);
    expect(w.count("timber")).toBeGreaterThanOrEqual(0);
  }
}, 60_000);
test("the daily tide is one day, and ends with its number", () => {
  const w = fresh("daily");
  run(w, DAY);
  expect(w.over).toBe(true);
  expect(w.morning!.held).toBeGreaterThanOrEqual(0);
  expect(HZ).toBe(60);
}, 60_000);
