import { expect, test } from "vite-plus/test";
import { FLOOR_KINDS, towerOf } from "./climb";
import { enter, solve } from "./solve";

/** Climbs it whole, floor by floor. */
const up = (kinds?: number[], day = "x"): string => {
  const { hall, minute, posts } = towerOf(day, kinds);
  const way = [...posts, hall.things.findIndex((t) => t.kind === "exit")];
  let says = "";
  let world = enter(hall, minute);
  for (const goal of way) {
    const found = solve(world, goal, 9000, (s) => (says = s));
    if (!found) return says;
    ({ world } = found);
  }
  return "up";
};
test("every kind of floor can be climbed, to the right and to the left", () => {
  for (let k = 0; k < FLOOR_KINDS; k++) expect(up([k, 1, k]), `floor ${k}`).toBe("up");
}, 120_000);
test("towers of whole days can be climbed", () => {
  const days = Number(process.env["DAYS"] ?? 4);
  for (let d = 0; d < days; d++) expect(up(undefined, `2027-01-${d}`), `day ${d}`).toBe("up");
}, 600_000);
