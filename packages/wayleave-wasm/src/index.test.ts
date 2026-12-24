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
  FLOW_SIDE,
  FLOW_UNIT,
  Goal,
  ITEMS,
  LaidNode,
  LaidRoad,
  loadCity,
  MAPS,
  Measure,
  News,
  Past,
  POLICIES,
  Road,
  ROADS,
  RoadKind,
  RULES,
  Supply,
  SERVICES,
  Shape,
  Society,
  Stat,
  Tale,
  View,
  VIEW_SIDE,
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

test("a town can say everything about itself", async () => {
  const city = await load();
  city.act({ do: "begin", scenario: 0, map: 1, rich: true });
  city.act(street(0, -1500, -200, -1000, -200));
  for (const [item, x] of [
    [0, -1450],
    [1, -1400],
  ] as const)
    expect(city.act({ do: "place", item, at: [x, -170] })).toBe(Fault.none);
  const places = [[-1200, -200]] as const;
  city.act({ do: "zone", zone: Zone.houses, radius: 150, places });
  for (let i = 0; i < 60 * 150; i++) city.step();
  city.refresh();
  const people = city.stats[Stat.people]!;
  expect(people).toBeGreaterThan(20);

  let home = -1;
  for (let c = 0; c < CHUNKS * CHUNKS; c++) {
    const { words } = city.buildings(c);
    for (let o = 0; o < words.length; o += Building.words)
      if ((words[o + Building.people]! & 0xffff) > 0) home = words[o + Building.id]!;
  }
  const about = city.about(home)!;
  expect(about.id).toBe(home);
  expect(about.zone).toBe(Zone.houses);
  expect(about.ages.reduce((a, b) => a + b)).toBe(about.people);
  expect(about.why.length).toBeGreaterThan(0);
  expect(city.about(9999)).toBeNull();

  const news = city.news(0);
  expect(news[0]!.code).toBe(News.milestone);
  expect(city.news(news.at(-1)!.number)).toEqual([]);
  expect(city.stats[Stat.news]).toBe(news.at(-1)!.number);

  const { floats } = city.past();
  expect(floats.length).toBe(5 * Past.words);
  const power = city.view(View.power);
  expect(power.length).toBe(VIEW_SIDE * VIEW_SIDE);
  expect(power[((2048 - 200) >> 4) * VIEW_SIDE + ((2048 - 1200) >> 4)]).toBe(255);
  expect(power[0]).toBe(0);

  expect(city.act({ do: "budget", of: Supply.water, percent: 80 })).toBe(Fault.none);
  expect(city.act({ do: "policy", number: 3, on: true })).toBe(Fault.none);
  expect(city.act({ do: "borrow", size: 0 })).toBe(Fault.none);
  const books = city.books();
  expect(books.budget[Supply.water]).toBeCloseTo(0.8);
  expect(books.policies[3]).toBe(true);
  expect(books.loans[0]!.left).toBe(20_000);
  expect(books.now.expenses[ROADS + 1]).toBeGreaterThan(300);

  const society = city.society();
  expect(society.length).toBe(Society.services + 4 * SERVICES);
  expect(society[Society.services + 4 * Supply.power + 2]).toBeGreaterThan(20);
  expect(city.posts(Supply.power).length).toBe(1);
  const facts = city.facts();
  expect(facts.items.length).toBe(ITEMS.length);
  expect(facts.policies.length).toBe(POLICIES.length);
  expect(facts.loans[0]!.coins).toBe(20_000);
}, 30_000);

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
}, 30_000);

test("a scenario tells how it stands", async () => {
  const city = await load();
  expect(city.act({ do: "begin", scenario: 1 })).toBe(Fault.none);
  const { words, floats } = city.tale();
  expect(words[Tale.number]).toBe(1);
  expect(words[Tale.steps]).toBe(12);
  expect(words[Tale.stepMeasure]! & 255).toBe(Measure.road);
  const goal = Tale.rulesF + RULES;
  expect(words[goal + Goal.measure]! & 255).toBe(Measure.people);
  expect(floats[goal + Goal.wantF + 1]).toBe(1700);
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

const count = (wet: Uint8Array): number => wet.reduce((sum, v) => sum + v / 255, 0);
test("rivers flow, and a flood wets low land", async () => {
  const city = await load();
  city.found(4); // Withy Bend
  const flow = city.flow();
  expect(flow.length).toBe(2 * FLOW_SIDE ** 2);
  expect(flow.some((v) => Math.abs(v * FLOW_UNIT) > 0.5)).toBe(true);
  expect(city.flood()).toBeNull();
  const heights = city.heights();
  const [low, high] = [city.flood(1)!, city.flood(3)!];
  expect(count(high)).toBeGreaterThan(count(low));
  expect(low.every((v, k) => v === 0 || heights[k]! < 1)).toBe(true);
}, 30_000);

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
  // Goal 400 ms on a desktop; a busy test machine takes over ten times that.
  expect(longest).toBeLessThan(8000);
}, 90_000);
