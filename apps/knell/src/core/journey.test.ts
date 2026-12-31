/** The whole city, played by the rules: to the last bell and the choice. `JOURNEY=1` tells of every leg. */
import { expect, test } from "vite-plus/test";
import { JOURNEY, SKILLS, Traveller } from "./bot";
import { NAMES } from "./map";
import { freshProgress, steps } from "./progress";
import { World } from "./world";

const tell = process.env["JOURNEY"];

test("somebody who listens gets from the stair to the last bell", { timeout: 120_000 }, () => {
  const p = freshProgress();
  const world = new World({ mode: "story", seed: 5, progress: p });
  const traveller = new Traveller(
    world,
    SKILLS[(process.env["SKILL"] ?? "good") as keyof typeof SKILLS],
    3,
  );
  let leg = 0;
  let began = 0;
  for (let i = 0; i < 60 * 60 * 150 && !world.choosing; i++) {
    traveller.think();
    world.step();
    world.eventCount = 0;
    if (tell && traveller.leg !== leg) {
      console.log(
        String(leg).padStart(2),
        JSON.stringify(JOURNEY[leg]),
        `${Math.round((p.time - began) / 60)} s, falls ${p.falls}, bronze ${p.bronze}, steps ${steps(p)}, stills ${p.stills}`,
      );
      leg = traveller.leg;
      began = p.time;
    }
  }
  if (tell)
    console.log(
      `at the end: leg ${traveller.leg}, ${Math.round(p.time / 3600)} min, at ${world.x.toFixed(1)}, ${world.y.toFixed(1)}, ${world.z.toFixed(1)}`,
      JSON.stringify(p),
    );
  expect(p.stilled).toEqual(["osmund", "merrow", "prime", "cantor", "ashlar"]);
  expect(world.choosing).toBe(true);
  // The third ending is closed to who has not found all the names.
  if (p.names.length < NAMES.length) expect(world.endWith("peal")).toBe(false);
  expect(world.endWith("ring")).toBe(true);
  expect(p.ended).toBe("ring");
});
