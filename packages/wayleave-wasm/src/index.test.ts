import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import {
  Building,
  CHUNKS,
  type City,
  Fault,
  Goal,
  loadCity,
  Measure,
  Road,
  RULES,
  Stat,
  Tale,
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
