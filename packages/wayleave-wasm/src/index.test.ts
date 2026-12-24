import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import {
  Building,
  CHUNKS,
  type City,
  Draft,
  DraftGuide,
  DraftPiece,
  DraftPlot,
  Fault,
  Goal,
  LaidNode,
  LaidRoad,
  loadCity,
  MAPS,
  Measure,
  Road,
  RoadKind,
  RULES,
  Shape,
  Stat,
  Tale,
  Wish,
  Zone,
} from "./index";

const load = (): Promise<City> =>
  loadCity(readFileSync(new URL("../dist/sim.wasm", import.meta.url)));
const street = (kind: number, ax: number, az: number, bx: number, bz: number) =>
  ({
    do: "road",
    kind,
    curve: [
      [ax, az],
      [(ax + bx) / 2, (az + bz) / 2],
      [bx, bz],
    ],
  }) as const;

test("commands reach the sim, and its tables come back", async () => {
  const city = await load();
  const seen = city.versions[14 * CHUNKS + 10]!;
  const road = street(1, -1500, -200, -1100, -200);
  const preview = city.preview(road);
  expect(preview.fault).toBe(Fault.none);
  expect(preview.floats[0]).toBeCloseTo(400 * 28, -2);
  expect(city.act(road)).toBe(Fault.none);
  expect(city.roads().words.length).toBe(2 * Road.words);
  const places = [[-1300, -200]] as const;
  expect(city.act({ do: "zone", zone: Zone.houses, radius: 150, places })).toBe(Fault.none);
  for (let i = 0; i < 1200; i++) city.step();
  city.refresh();
  expect(city.stats[Stat.people]).toBeGreaterThan(0);
  expect(city.versions[14 * CHUNKS + 10]).toBeGreaterThanOrEqual(seen);
  let houses = 0;
  for (let c = 0; c < CHUNKS * CHUNKS; c++)
    houses += city.buildings(c).words.length / Building.words;
  expect(houses).toBeGreaterThan(3);
});

test("a preview of a road says all about it, and it can be taken back", async () => {
  const city = await load();
  const command = {
    do: "path",
    kind: RoadKind.street,
    wish: Wish.free,
    places: [
      [-1500, -200],
      [-1300, -180],
      [-1100, -100],
    ],
  } as const;
  const { fault, words, floats } = city.preview(command);
  expect(fault).toBe(Fault.none);
  const count = (at: number) => words[at]!;
  expect(count(Draft.pieces)).toBeGreaterThan(0);
  expect(count(Draft.plots)).toBeGreaterThan(50);
  expect(words.length).toBe(
    Draft.words +
      count(Draft.pieces) * DraftPiece.words +
      count(Draft.guides) * DraftGuide.words +
      count(Draft.houses) +
      count(Draft.plots) * DraftPlot.words,
  );
  const cost = floats[Draft.costF]!;
  city.refresh();
  const money = city.stats[Stat.money]!;
  expect(city.act(command)).toBe(Fault.none);
  city.refresh();
  expect(city.stats[Stat.money]).toBe(money - cost);
  const { roads, nodes } = city.laid();
  expect(roads.words.length % LaidRoad.words).toBe(0);
  expect(nodes.words.length % LaidNode.words).toBe(0);
  expect(nodes.words.length / LaidNode.words).toBe(roads.words.length / LaidRoad.words + 1);
  expect(city.preview({ do: "undo" }).floats[0]).toBe(-cost);
  expect(city.act({ do: "undo" })).toBe(Fault.none);
  city.refresh();
  expect(city.stats[Stat.money]).toBe(money);
  expect(city.act({ do: "undo" })).toBe(Fault.nothing);
});

test("a saved city goes on as the one it was", async () => {
  const [one, two] = [await load(), await load()];
  one.act(street(0, -1500, -200, -1300, -200));
  expect(two.load(one.save())).toBe(true);
  expect(two.hash()).toBe(one.hash());
  expect(two.load(new Uint8Array(9))).toBe(false);
  expect(two.hash()).toBe(one.hash());
});

test("a scenario tells how it stands", async () => {
  const city = await load();
  expect(city.act({ do: "begin", scenario: 1 })).toBe(Fault.none);
  const { words, floats } = city.tale();
  expect(words[Tale.number]).toBe(1);
  expect(words[Tale.steps]).toBe(12);
  expect(words[Tale.stepMeasure]! & 255).toBe(Measure.road);
  const goal = Tale.rulesF + RULES;
  expect(words[goal + Goal.measure]! & 255).toBe(Measure.people);
  expect(floats[goal + Goal.wantF + 1]).toBe(1000);
  expect(words.length).toBe(goal + words[Tale.goals]! * Goal.words);
  expect(city.act({ do: "begin", scenario: 99 })).toBe(Fault.unknown);
});

test("land is shaped, and says where", async () => {
  const city = await load();
  const stroke = [
    [-700, -300],
    [-640, -300],
  ] as const;
  const raise = { do: "shape", how: Shape.raise, radius: 40, metres: 5, stroke } as const;
  const preview = city.preview(raise);
  expect(preview.fault).toBe(Fault.none);
  const [cost, cut, fill] = preview.floats;
  expect(cut).toBe(0);
  expect(fill).toBeGreaterThan(10_000);
  expect(cost).toBeGreaterThan(100);
  city.refresh();
  const version = city.stats[Stat.land]!;
  expect(city.landSince(version)).toBeNull();
  const before = city.height(-670, -300);
  city.act(raise);
  expect(city.height(-670, -300)).toBeCloseTo(before + 5, 0);
  const box = city.landSince(version)!;
  expect(box[0]).toBeLessThan(-720);
  expect(box[2]).toBeGreaterThan(-620);
});

test("every map is made in time and says what it is", async () => {
  const city = await load();
  let longest = 0;
  for (let map = 1; map <= MAPS.length; map++) {
    const start = performance.now();
    city.found(map);
    longest = Math.max(longest, performance.now() - start);
    const place = city.place();
    expect(place.finds.length).toBeGreaterThan(1);
    expect(place.highway.length).toBeGreaterThan(0);
  }
  console.log(`the longest map: ${longest.toFixed(0)} ms`);
  expect(longest).toBeLessThan(3000);
}, 30_000);
