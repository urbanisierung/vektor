import { readFileSync } from "node:fs";
import { type City, loadCity, type Point, RoadKind, Stat, Tale, Zone } from "@vektor/wayleave-wasm";
import { beforeAll, beforeEach, expect, test } from "vite-plus/test";
import type { Setup } from "../game";
import type { Ghost } from "./ghost";
import { KEYS } from "./hands";
import { type Given, keyGroups, lessonSteps } from "./learn";
import { readTale } from "./scenario/read";
import { createThings } from "./things";
import { createTools, type Tool } from "./tools";

const DT = 1 / 60;
let city: City;
beforeAll(async () => {
  const wasm = new URL(import.meta.resolve("@vektor/wayleave-wasm/sim.wasm"));
  city = await loadCity(readFileSync(wasm));
});
let given: Given & { camera: { target: number[]; yaw: number; distance: number } };
let tools: ReturnType<typeof createTools>;
const none = () => {};
beforeEach(() => {
  city.act({ do: "begin", scenario: 1 });
  city.refresh();
  const plan = { begin: none, end: none, disc: none, plate: none, road: none, thread: none };
  const ghost = { plan: { ...plan, house: none } } as unknown as Ghost;
  tools = createTools({ city } as Setup, ghost, createThings(city), () => 0);
  given = {
    camera: { target: [-1300, 0, -150], yaw: 0.5, distance: 700 },
    hands: { undone: 0, view: -1, selection: null, tool: { do: "look" } },
    stats: city.stats,
    tale: () => (city.tale().words[Tale.number] ? readTale(city.tale()) : null),
    go(x, z) {
      given.camera.target = [x, 0, z];
    },
  };
});
const step = (title: string) => lessonSteps(given).find((s) => s.title === title)!;
/** As the mouse draws it: press at the first place, pull over the others, let go. */
const draw = (key: keyof typeof KEYS, places: Point[]): void => {
  const tool: Tool = KEYS[key]!;
  tools.pick(tool);
  tools.press(places[0]!);
  for (const p of places) tools.move(p);
  tools.release(places.at(-1)!, false);
  tools.reset();
  city.step();
  city.refresh();
};
const first = (): void =>
  draw("Digit1", [
    [-1500, -200],
    [-1280, -200],
  ]);
const branches = (): void => {
  for (const x of [-1400, -1290])
    draw("Digit1", [
      [x, -200],
      [x, 0],
    ]);
};
const houses = (): void => {
  for (const x of [-1400, -1290])
    draw("Digit3", [
      [x, -110],
      [x, -50],
    ]);
};

test("the land is moved, turned and zoomed, each to its own end", () => {
  const move = step("Move");
  move.begin!();
  expect(move.done(DT)).toBe(0);
  given.camera.target[0]! += 900;
  expect(Number(move.done(DT))).toBeGreaterThanOrEqual(1);
  const turn = step("Turn and zoom");
  turn.begin!();
  given.camera.yaw += 9;
  expect(turn.done(DT)).toBe(0.5);
  given.camera.distance *= 0.3;
  expect(Number(turn.done(DT))).toBe(1);
});

test("the keys that it names put the right things into the hand", () => {
  expect(KEYS["Digit1"]).toEqual({ do: "road", kind: RoadKind.street });
  expect(KEYS["Digit3"]).toEqual({ do: "zone", zone: Zone.houses });
});

test("a road from the highway, side streets and houses are done as the story counts them", () => {
  const [road, side, zone] = [step("A road"), step("Side streets"), step("Houses")];
  road.begin!();
  expect(given.camera.target).toEqual([-1500, 0, -200]);
  expect(Number(road.done(DT))).toBeCloseTo(0);
  // Somewhere else is not enough.
  draw("Digit1", [
    [-900, 300],
    [-900, 360],
  ]);
  expect(Number(road.done(DT))).toBeLessThan(1);
  first();
  expect(Number(road.done(DT))).toBe(1);
  expect(Number(side.done(DT))).toBeLessThan(1);
  branches();
  expect(Number(side.done(DT))).toBe(1);
  expect(Number(zone.done(DT))).toBeCloseTo(0);
  houses();
  expect(Number(zone.done(DT))).toBe(1);
});

test("then families come within a minute, and only to those who hurry the clock", () => {
  first();
  branches();
  houses();
  const time = step("Let time run");
  time.begin!();
  let seconds = 0;
  for (; seconds < 60 && city.stats[Stat.people] === 0; seconds++) {
    for (let i = 0; i < 60; i++) city.step();
    city.refresh();
    given.stats = city.stats;
  }
  expect(seconds).toBeLessThan(40);
  expect(Number(time.done(DT))).toBeLessThan(1);
  city.act({ do: "speed", speed: 2 });
  city.step();
  city.refresh();
  expect(Number(time.done(DT))).toBe(1);
});

test("undo, a house and a view are each seen when they happen, not before", () => {
  const { hands } = given;
  for (const [title, does] of [
    ["Take it back", () => hands.undone++],
    ["Ask a house", () => (hands.selection = { kind: "building", id: 3, x: 0, z: 0 })],
    ["See what is missing", () => (hands.view = 0)],
  ] as const) {
    const it = step(title);
    it.begin?.();
    expect(Number(it.done(DT))).toBe(0);
    does();
    expect(Number(it.done(DT))).toBe(1);
  }
});

test("every tool that a key takes is on the page of keys", () => {
  const caps = keyGroups().flatMap((g) => g.rows.flatMap((r) => r.keys ?? []));
  for (const code of Object.keys(KEYS)) expect(caps).toContain(code.replace("Digit", ""));
});
