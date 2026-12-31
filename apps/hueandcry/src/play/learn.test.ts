import { expect, test } from "vite-plus/test";
import { Bot } from "../core/bot";
import type { Goal } from "../core/job";
import { createSim } from "../core/sim";
import { noInput, type Input } from "../core/world";
import { keyGroups, lessonSteps, lessonWorld, type Stage } from "./learn";
import type { Pin } from "./map";

test("the lesson can be done by doing what it says", () => {
  const sim = createSim();
  const { world, van } = lessonWorld();
  sim.world = world;
  let pin: Pin | null = null;
  const stage: Stage = { sim, van, aim: (p) => void (pin = p) };
  const bot = new Bot();
  const goal = (how: Goal["how"], p: { x: number; z: number }, r = 9): Goal => ({ how, x: p.x, z: p.z, r, car: van, colour: -1 }); // prettier-ignore
  const does: Record<string, (i: number) => Input> = {
    "Your town": () => bot.step(world, goal("foot", van, 1.6)),
    "Any car will do": (i) => ({ ...noInput(), use: i % 20 < 3 }),
    Drive: () => bot.step(world, goal("reach", pin!)),
    "The slip": () => ({ ...noInput(), hand: true, spray: true }),
    "Somebody else": () => bot.step(world, goal("reach", world.city.place("museum"))),
    "An innocent car": (i) => {
      const { me } = world;
      const off = Math.atan2(pin!.z - me.z, pin!.x - me.x);
      return { ...noInput(), compass: true, x: Math.cos(off) * 0.4, z: Math.sin(off) * 0.4, spray: i % 50 < 6 }; // prettier-ignore
    },
    "Another coat": (i) => {
      const { me } = world;
      if (!me.car && world.here()?.kind === "home") return { ...noInput(), use: i % 20 < 3 };
      return bot.step(world, goal("foot", pin!, 2.5));
    },
  };
  let all = 0;
  for (const step of lessonSteps(stage)) {
    step.begin?.();
    let i = 0;
    for (; i < 60 * 120; i++) {
      world.step(does[step.title]!(i));
      const done = step.done(1 / 60);
      if (done === true || Number(done) >= 1) break;
    }
    all += i / 60;
    expect(i, `${step.title}, at ${world.me.x.toFixed(0)}, ${world.me.z.toFixed(0)}`).toBeLessThan(60 * 120); // prettier-ignore
  }
  expect(all).toBeLessThan(240);
}, 60_000);
test("the page of keys has words for every row", () => {
  expect(keyGroups().every((g) => g.rows.every((r) => r.what.length > 0))).toBe(true);
});
