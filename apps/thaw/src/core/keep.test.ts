import { expect, test } from "vite-plus/test";
import { SCENE_IDS, strokesOf } from "../play/frost";
import { hallOf } from "./halls";
import { endingOf, ENDINGS, Journey, keyOf } from "./journey";
import { beginnings, finish, fresh, known, LIGHTS, lightsOf, parse } from "./keep";
import { cross } from "./bot";
import { play } from "./solve";
import { setOut } from "./world";

const exit = (j: Journey): number => j.world.hall.things.findIndex((t) => t.kind === "exit");
/** A journey that is in its second hall and has been at a fire there. */
function away(): Journey {
  const j = new Journey(0);
  play(j.world, cross(j.world, exit(j))!.keys);
  j.next();
  const fire = j.world.hall.things.findIndex((t) => t.kind === "brazier" && t.x > 20);
  play(j.world, cross(j.world, fire)!.keys);
  return j;
}
test("a run comes back from the browser as it was saved", () => {
  const j = away();
  const kept = { ...fresh(), run: j.save() };
  const back = parse(JSON.stringify(kept));
  expect(back).toEqual(kept);
  const again = Journey.load(back.run!);
  expect(again.world.hall.id).toBe("gallery");
  expect(again.world.run).toEqual(j.world.run);
  expect(again.world.hearth).toBe(j.world.hearth);
  expect(again.world.hero.x).toBeCloseTo(hallOf("gallery").things[j.world.hearth]!.x + 0.5);
  expect(again.arrivals.map((a) => a.hall)).toEqual(["gate", "gallery"]);
});
test("one can go back to an earlier hall with the minute of then", () => {
  const j = away();
  const { time } = j.world.run;
  const w = j.back(0);
  expect(w.hall.id).toBe("gate");
  expect(w.run.time).toBe(0);
  expect(time).toBeGreaterThan(10);
  expect(j.arrivals.length).toBe(1);
});
test("whatever stands in the browser, the game starts", () => {
  const bad = ["", "null", "[]", "{", '"x"', "7", '{"run":7}', '{"run":{"hall":"attic"}}',
    '{"run":{"hall":"ball","mark":{"hearth":9999,"molten":[-1,2.5,"a",1e9],"gone":{}},"arrivals":[null,{"hall":"gate"}],"run":{"time":1e9,"ember":"1","guests":-5}}}',
    '{"sound":9,"music":"a","light":4,"birds":99999999,"endings":["two","x",{}],"trials":{"gate":-1,"ball":600,"__proto__":1},"climbs":{"2026-01-01":100,"x":5}}',
  ]; // prettier-ignore
  for (const json of [null, ...bad]) {
    const kept = parse(json);
    if (kept.run) {
      const j = Journey.load(kept.run);
      for (let i = 0; i < 100; i++) j.world.step();
      expect(Number.isFinite(j.world.run.time) && j.world.run.time <= 3600).toBe(true);
    }
    expect(kept.sound >= 0 && kept.sound <= 1).toBe(true);
    expect(kept.light).toBeLessThan(lightsOf(kept));
  }
  const last = parse(bad.at(-1)!);
  expect(last.endings).toEqual(["two"]);
  expect(last.trials).toEqual({ ball: 600 });
  expect(last.climbs).toEqual({ "2026-01-01": 100 });
  expect(last.light).toBe(0);
});
const of = (guests: number, spared: boolean, out = true): string => keyOf(endingOf(setOut({ guests, spared, time: 1500 }), out)); // prettier-ignore
test("the ways to end", () => {
  expect([of(0, false), of(0, true), of(5, false), of(1, true), of(4095, false), of(4095, true), of(4095, true, false)]).toEqual(ENDINGS); // prettier-ignore
});
test("a finished run opens later hours and all halls, and birds bring lights", () => {
  const kept = fresh();
  expect(beginnings(kept)).toEqual([0]);
  expect(known(kept)).toEqual(["gate"]);
  const run = setOut({ time: 1800, birds: 0b10101, guests: 0b11 });
  const first = finish(kept, endingOf(run, true), run, 0);
  expect(first).toEqual({ fresh: true, quicker: false, first: true });
  expect(beginnings(kept).length).toBe(3);
  expect(known(kept).length).toBe(12);
  expect(lightsOf(kept)).toBe(2);
  expect(LIGHTS.at(-1)!.needs).toBe(12);
  const second = finish(kept, endingOf({ ...run, time: 1500 }, true), run, 0);
  expect(second).toEqual({ fresh: false, quicker: true, first: false });
  expect(kept.quickest).toBe(25);
});
test("every wordless pane has something on it, inside its frame", () => {
  for (const id of SCENE_IDS) {
    const points = strokesOf(id).flatMap((s) => s.points);
    expect(points.length, id).toBeGreaterThan(150);
    expect(
      points.every(([x, y]) => x > -4 && x < 164 && y > -4 && y < 94),
      id,
    ).toBe(true);
  }
});
