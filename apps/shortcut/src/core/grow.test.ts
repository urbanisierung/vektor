import { expect, test } from "vite-plus/test";
import { playOut } from "./bot";
import { endless, findDay, growMaze } from "./grow";
import { parseMaze, troubles } from "./maze";
import { BARE } from "./tuning";
import { World } from "./world";

test("no grown maze has a corner without a way out", () => {
  for (let seed = 0; seed < 60; seed++)
    expect(troubles(parseMaze(growMaze(seed, { half: 4 + (seed % 5), high: 5 + (seed % 6), animals: "fgh", sheds: 1 })))).toEqual([]); // prettier-ignore
});
test("every day has a garden that can be done, the same for all", async () => {
  let pauses = 0;
  const pause = async (): Promise<void> => void pauses++;
  for (const day of ["2026-12-31", "2027-01-01", "2027-01-02", "2027-02-28"]) {
    const found = await findDay(day, pause);
    expect(await findDay(day, pause)).toEqual(found);
    const world = new World(found.night);
    playOut(world, {}, 60 * 200);
    expect(world.phase, day).toBe("won");
    // Found early: whoever waits for it waits a moment.
    expect(pauses, day).toBeLessThan(400);
    pauses = 0;
  }
}, 60_000);
test("the endless night grows", () => {
  const cells = [0, 6, 12].map((n) => {
    const { night } = endless(5, n, 0, 1, 3, BARE);
    const world = new World(night);
    if (n === 0) playOut(world);
    if (n === 0) expect(world.phase).toBe("won");
    return [world.cells, world.beasts.length];
  });
  expect(cells[1]![0]).toBeGreaterThan(cells[0]![0]!);
  expect(cells[2]![1]).toBeGreaterThan(cells[0]![1]!);
}, 60_000);
