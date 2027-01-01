import { expect, test } from "vite-plus/test";
import { addressOf } from "../places";
import { KARLSRUHE } from "../places/karlsruhe";
import { NEW_YORK } from "../places/new-york";
import { TASK_TEXTS } from "./tasks";
import { TASKS } from "@vektor/hudson-wasm";
import { projection } from "./crossing-map";
import { hourAfter, routeOf, ROUTES, stageAddress, stageIn, stageOf, stageTask } from "./route";

const [VENICE, BARCELONA, ROME, RIVIERA, AMSTERDAM, MONT] = ROUTES as [
  (typeof ROUTES)[0],
  (typeof ROUTES)[0],
  (typeof ROUTES)[0],
  (typeof ROUTES)[0],
  (typeof ROUTES)[0],
  (typeof ROUTES)[0],
];

test("every aircraft can fly every stage of every way", () => {
  for (const way of ROUTES) {
    for (const [stage, place] of way.stages.entries())
      for (const aircraft of [0, 1, 2]) {
        const index = stageTask(way, stage, aircraft);
        const task = TASKS[index]!;
        expect(task.place).toBe(place.sim);
        expect(task.machines & (1 << aircraft)).toBeTruthy();
        expect(TASK_TEXTS[task.id]!.name).toContain(`To ${way.name}, stage ${stage + 1}`);
        expect(routeOf(index)).toBe(way);
      }
    expect(way.onTheWay).toHaveLength(way.stages.length);
    expect(way.hours).toHaveLength(way.stages.length);
  }
  expect(routeOf(0)).toBeUndefined();
});

test("how far it is", () => {
  expect(VENICE.kilometres).toEqual([0, 250, 400, 520]);
  expect(BARCELONA.kilometres.at(-1)).toBeGreaterThan(850);
  expect(ROME.kilometres.at(-1)).toBeGreaterThan(750);
  expect(RIVIERA.kilometres.at(-1)).toBeGreaterThan(550);
  expect(AMSTERDAM.kilometres.at(-1)).toBeGreaterThan(430);
  expect(MONT.kilometres.at(-1)).toBeGreaterThan(700);
});

test("a stage takes aircraft, hour and sky along", () => {
  const load = { aircraft: 1, hour: hourAfter(ROME, 1, 11), sky: "scattered" };
  const there = stageAddress(ROME, 1, load, "https://x.dev/play/?city=karlsruhe&start=3&tier=low");
  const url = new URL(there);
  expect(url.search).toBe(
    "?city=como&tier=low&route=rome&stage=2&aircraft=1&hour=12.5&sky=scattered",
  );
  expect(stageIn(url.search, ROME.stages[1])).toEqual({ way: ROME, stage: 1, aircraft: 1 });
  expect(hourAfter(ROME, 1, 23.5)).toBe(1);
  // Over night to the Matterhorn.
  expect(hourAfter(RIVIERA, 2, 12.25)).toBe(9.25);
  expect(hourAfter(RIVIERA, 2, 1)).toBe(22);
  // Another place chosen from the menu begins there as always.
  expect(addressOf(KARLSRUHE, there)).toBe("https://x.dev/play/?city=karlsruhe&tier=low");
});

test("without a stage in the address the game begins as always", () => {
  const second = VENICE.stages[1];
  expect(stageIn("?city=allgaeu", second)).toBeNull();
  expect(stageIn("?stage=1", NEW_YORK)).toBeNull();
  expect(stageIn("?route=rome&stage=2", second)).toBeNull();
  expect(stageOf(VENICE, NEW_YORK)).toBe(-1);
  // An address from before there were several ways.
  expect(stageIn("?stage=2&aircraft=9", second)).toEqual({ way: VENICE, stage: 1, aircraft: 0 });
});

test("every way lies whole on its picture, from the left to the right", () => {
  for (const { stages } of ROUTES) {
    const all = stages.map(({ clock }) => [clock.latitude, clock.longitude] as const);
    const at = all.map(projection(all));
    expect(at[0]![0]).toBeCloseTo(54);
    expect(at.at(-1)![0]).toBeCloseTo(424);
    for (const [i, [x, y]] of at.entries()) {
      if (i > 0) expect(x).toBeGreaterThan(at[i - 1]![0]);
      expect(y).toBeGreaterThan(50);
      expect(y).toBeLessThan(215);
    }
  }
});
