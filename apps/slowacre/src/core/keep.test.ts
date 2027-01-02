import { describe, expect, it } from "vite-plus/test";
import { Bot } from "./bot";
import { Chance } from "./chance";
import { parse, parseFarm, write } from "./keep";
import { World } from "./world";

function played(days: number): World {
  const world = new World(3);
  const bot = new Bot(world, "careful");
  while (world.s.day <= days) {
    bot.step();
    world.step();
  }
  world.events.length = 0;
  return world;
}

describe("what is kept", () => {
  const world = played(16);
  it("comes back as it was", () => {
    const back = parse(write({ sound: 0.3, music: 0, taught: true, farm: world.s }));
    expect([back.sound, back.music, back.taught]).toEqual([0.3, 0, true]);
    expect(back.farm).toEqual(world.s);
  }, 60_000);
  it("goes on alike", () => {
    const other = new World(parseFarm(JSON.parse(JSON.stringify(world.s)))!);
    const [a, b] = [new Bot(world, "careful"), new Bot(other, "careful")];
    world.phase = other.phase = "morning";
    // A dawn makes the chance anew from seed and day, so from there on both are the same.
    world.sleep();
    other.sleep();
    while (world.s.day < 20) {
      a.step();
      world.step();
      b.step();
      other.step();
    }
    expect(other.s.buttons).toBe(world.s.buttons);
    expect(other.s.roads).toEqual(world.s.roads);
  }, 60_000);
  it("nonsense begins anew", () => {
    for (const json of [null, "", "{", "[]", "7", '{"version":1,"farm":[]}', '{"version":9}'])
      expect(parse(json).farm).toBeNull();
  }, 60_000);
  it("whatever is broken in it, the rules can go on", () => {
    const chance = new Chance(4);
    const junk = [null, -1, 1e99, "x", [], {}, true, NaN, "__proto__", [null, 3, {}], 2.5];
    for (let i = 0; i < 400; i++) {
      const raw = JSON.parse(JSON.stringify(world.s)) as unknown;
      // Some places in it, at any depth, become something else.
      for (let k = 0; k < 1 + chance.below(4); k++) {
        let at = raw as Record<string, unknown>;
        for (;;) {
          const keys = Object.keys(at);
          if (keys.length === 0) break;
          const key = keys[chance.below(keys.length)]!;
          const next = at[key];
          if (typeof next === "object" && next && chance.next() < 0.7) {
            at = next as Record<string, unknown>;
            continue;
          }
          at[key] = junk[chance.below(junk.length)];
          break;
        }
      }
      const farm = parseFarm(JSON.parse(JSON.stringify(raw)));
      if (!farm) continue;
      const w = new World(farm);
      const bot = new Bot(w, "careful");
      for (let t = 0; t < 40; t++) {
        bot.step();
        w.step();
      }
      w.sleep();
      expect(Number.isFinite(w.s.buttons + w.s.trust + w.s.miles + w.me.x)).toBe(true);
    }
  }, 60_000);
});
