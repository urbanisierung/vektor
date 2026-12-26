import { expect, test } from "vite-plus/test";
import type { Run } from "./flow";
import { arrival } from "./travel";

const run: Run = {
  track: 3,
  mode: "race",
  laps: 5,
  level: 0.5,
  weather: 0,
  tyre: 1,
  wing: 0,
  qualify: false,
  place: 9,
};
const disk = (text: string | null) => ({
  getItem: () => text,
  removeItem: () => (text = null),
});

test("a run arrives once, and only at its own circuit", () => {
  const at = disk(JSON.stringify(run));
  expect(arrival(3, at)).toEqual(run);
  expect(arrival(3, at)).toBeNull();
  expect(arrival(2, disk(JSON.stringify(run)))).toBeNull();
  expect(arrival(0, disk("{"))).toBeNull();
});
