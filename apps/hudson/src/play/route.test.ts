import { expect, test } from "vite-plus/test";
import { addressOf } from "../places";
import { KARLSRUHE } from "../places/karlsruhe";
import { NEW_YORK } from "../places/new-york";
import { TASK_TEXTS } from "./tasks";
import { TASKS } from "@vektor/hudson-wasm";
import {
  hourAfter,
  KILOMETRES,
  ON_THE_WAY,
  stageAddress,
  stageIn,
  stageOf,
  STAGES,
  stageTask,
} from "./route";

test("every aircraft can fly every stage", () => {
  for (const [stage, place] of STAGES.entries())
    for (const aircraft of [0, 1, 2]) {
      const task = TASKS[stageTask(stage, aircraft)]!;
      expect(task.place).toBe(place.sim);
      expect(TASK_TEXTS[task.id]!.name).toContain(`stage ${stage + 1}`);
    }
  expect(ON_THE_WAY).toHaveLength(STAGES.length);
});

test("it is about five hundred kilometres to Venice", () => {
  expect(KILOMETRES).toEqual([0, 250, 400, 520]);
});

test("a stage takes aircraft, hour and sky along", () => {
  const load = { aircraft: 1, hour: hourAfter(11), sky: "scattered" };
  const there = stageAddress(1, load, "https://x.dev/play/?city=karlsruhe&start=3&tier=low");
  const url = new URL(there);
  expect(url.search).toBe("?city=allgaeu&tier=low&stage=2&aircraft=1&hour=12.5&sky=scattered");
  expect(stageIn(url.search, STAGES[1])).toEqual({ stage: 1, aircraft: 1 });
  expect(hourAfter(23.5)).toBe(1);
  // Another place chosen from the menu begins there as always.
  expect(addressOf(KARLSRUHE, there)).toBe("https://x.dev/play/?city=karlsruhe&tier=low");
});

test("without a stage in the address the game begins as always", () => {
  expect(stageIn("?city=allgaeu", STAGES[1])).toBeNull();
  expect(stageIn("?stage=1", NEW_YORK)).toBeNull();
  expect(stageOf(NEW_YORK)).toBe(-1);
  expect(stageIn("?stage=2&aircraft=9", STAGES[1])).toEqual({ stage: 1, aircraft: 0 });
});
