/**
 * Whole matches of the computer against itself. `BALANCE=20 npx vp test run --silent=false src/core/balance.test.ts` prints a table;
 * SIZE=2, TUB=pond, TWIST=soap, SKILLS=1,2 as one likes.
 */
import { expect, test } from "vite-plus/test";
import { Mind } from "./bot";
import { TUB_NAMES, type TubName, type Twist } from "./tuning";
import { type Crew, World } from "./world";

const crew: Crew[] = [
  { name: "a", boat: "tug" },
  { name: "b", boat: "duck" },
  { name: "c", boat: "sub" },
];
export function match(
  tub: TubName,
  twist: Twist,
  size: number,
  skills: [number, number],
  seed: number,
  seconds = 180,
): World {
  // prettier-ignore
  const world = new World({ tub, twist, seed, seconds, teams: [crew.slice(0, size), crew.slice(0, size)] });
  const all = world.boats.map((b) => new Mind(b, skills[b.team], seed));
  for (let i = 0; i < 60 * 60 * 12 && world.phase !== "over"; i++) {
    for (const m of all) m.think(world);
    world.step();
    world.eventCount = 0;
  }
  return world;
}

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env;
test.runIf(env["BALANCE"])(
  "table",
  () => {
    const games = Number(env["BALANCE"]);
    const size = Number(env["SIZE"] ?? 1);
    const twist = (env["TWIST"] ?? "none") as Twist;
    const pairs = env["SKILLS"] ? [env["SKILLS"].split(",").map(Number) as [number, number]] : ([[0, 0], [1, 1], [2, 2], [3, 3], [0, 1], [1, 2], [2, 3]] as [number, number][]); // prettier-ignore
    for (const pair of pairs) {
      const sum = [0, 0, 0, 0];
      const tally: Record<string, number> = {};
      let over = 0;
      const t = performance.now();
      for (let g = 0; g < games; g++) {
        const tub = (env["TUB"] as TubName) ?? TUB_NAMES[g % TUB_NAMES.length]!;
        const w = match(tub, twist, size, pair, 100 + g);
        sum[0]! += w.score[0];
        sum[1]! += w.score[1];
        if (w.golden) over++;
        sum[w.score[0] > w.score[1] ? 2 : 3]!++;
        for (const b of w.boats) for (const [k, v] of Object.entries(b.tally)) tally[k] = (tally[k] ?? 0) + v / games; // prettier-ignore
      }
      console.log(
        `${pair.join(" v ")}  goals ${(sum[0]! / games).toFixed(1)} : ${(sum[1]! / games).toFixed(1)}  wins ${sum[2]} : ${sum[3]}  golden ${over}  ${Object.entries(tally).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ")}  ${((performance.now() - t) / games).toFixed(0)} ms`, // prettier-ignore
      );
    }
  },
  600_000,
);

test("the same seed gives the same match, to the bit", () => {
  const [a, b] = [match("sink", "none", 2, [2, 1], 7, 30), match("sink", "none", 2, [2, 1], 7, 30)];
  expect([a.score, a.tick, a.balls[0]!.x, a.boats[1]!.z, a.water.h[900]]).toEqual([b.score, b.tick, b.balls[0]!.x, b.boats[1]!.z, b.water.h[900]]); // prettier-ignore
}, 60_000);
test("better ones win, and there are goals to see", () => {
  let [goals, won] = [0, 0];
  for (let g = 0; g < 6; g++) {
    const w = match(TUB_NAMES[g % 5]!, "none", 1, g % 2 ? [0, 2] : [2, 0], 40 + g, 120);
    goals += w.score[0] + w.score[1];
    if (w.score[g % 2]! > w.score[1 - (g % 2)]!) won++;
  }
  expect(won).toBeGreaterThanOrEqual(5);
  expect(goals).toBeGreaterThan(6);
}, 60_000);
