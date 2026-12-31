import { expect, test } from "vite-plus/test";
import { build, type Recipe } from "./build";
import type { Draft } from "./build";
import type { Level } from "./level";
import { D, M, PILLOWS, S } from "./tuning";
import { F, type What, World } from "./world";

const level = (draw: (t: Draft) => void, more: Partial<Recipe> = {}): Level =>
  build({ id: "test", name: "", says: "", stock: { statue: 9, feather: 9, mason: 9, mole: 9, pudding: 9, goat: 9, swimmer: 9, giant: 9, song: 9 }, need: 1, par: 1, plan: [], draw, ...more }, 0); // prettier-ignore
/** Runs until something has happened, or so many steps. Returns who it happened to, -2 for never. */
function until(world: World, what: What, most = 6000): number {
  for (let i = 0; i < most; i++) {
    world.eventCount = 0;
    world.step();
    for (let k = 0; k < world.eventCount; k++)
      if (world.events[k]!.what === what) return world.events[k]!.who;
  }
  return -2;
}
const run = (world: World, steps: number): void => {
  for (let i = 0; i < steps; i++) world.step();
};
/** Flat ground 10 high, one door at 20, walls left and right. */
const flat = (more: (t: Draft) => void = () => {}, count = 1, every = 30): Level =>
  level((t) => {
    t.wall(0, 0, 128, 10).wall(0, 10, 4, 30).door(20, 10, 1, count, every, 1);
    more(t);
  });

const canal = (t: Draft): Draft => t.hole(50, 4, 20, 6).water(50, 4, 20, 4);
test("they walk whatever happens, turn at walls and go up what is two cells high", () => {
  const w = new World(flat((t) => t.wall(40, 10, 10, 2).wall(60, 10, 10, 3)));
  expect(until(w, "turn")).toBe(0);
  expect(w.get(0, F.y)).toBe(10);
  // Over the low wall, and back from the higher one.
  expect(w.get(0, F.x)).toBeGreaterThan(52);
  expect(w.get(0, F.dir)).toBe(-1);
});
test.each([
  [14, 6, 0],
  [15, 6, 1],
  [22, 1, 0],
  [23, 1, 1],
  [60, 2, 0],
])("a fall of %i cells onto stuff %i loses %i", (high, stuff, lost) => {
  const w = new World(level((t) => {
    t.box(stuff, 0, 0, 128, 4).box(M.hard, 0, 4, 30, high).door(20, 4 + high, 1, 1, 10, 1);
  })); // prettier-ignore
  run(w, 1200);
  expect(w.lost).toBe(lost);
});
test("a dream passes on when two meet, never twice to the same one, and not along the row", () => {
  const w = new World(flat((t) => t.wall(70, 10, 5, 20), 3));
  until(w, "out");
  until(w, "out");
  until(w, "out");
  expect(w.give(1, D.feather)).toBe(true);
  // Behind each other: nothing.
  run(w, 60);
  expect(w.get(1, F.dream)).toBe(D.feather);
  const had = [until(w, "pass"), until(w, "pass")];
  expect(had.toSorted()).toEqual([0, 2]);
  run(w, 4000);
  expect(w.get(had[1]!, F.dream)).toBe(D.feather);
  expect(w.used).toBe(1);
});
test("a statue turns the others, and is relieved from behind", () => {
  const w = new World(flat((t) => t.wall(70, 10, 5, 20), 2, 200));
  until(w, "out");
  run(w, 100);
  w.give(0, D.statue);
  run(w, 10);
  expect(w.get(0, F.state)).toBe(S.stand);
  const at = w.get(0, F.x);
  // It looks back to the door, from where the second one comes.
  until(w, "out");
  expect(until(w, "turn")).toBe(1);
  expect(w.get(0, F.x)).toBe(at);
  w.take(0);
  run(w, 30);
  expect(w.get(0, F.x)).not.toBe(at);
});
test("twelve pillows belong to the dream", () => {
  const w = new World(flat());
  run(w, 60);
  w.give(0, D.mason);
  let laid = 0;
  for (let i = 0; i < 1000; i++) {
    w.eventCount = 0;
    w.step();
    for (let k = 0; k < w.eventCount; k++) laid += Number(w.events[k]!.what === "pillow");
  }
  expect(laid).toBe(PILLOWS);
  expect(w.cells.filter((c) => c === M.pillow).length).toBe(PILLOWS * 2);
  expect(w.get(0, F.dream)).toBe(0);
});
test("the mole digs through snow but not through a house, the pudding down to it", () => {
  const w = new World(flat((t) => t.snow(40, 10, 20, 14).wall(60, 10, 6, 20)));
  run(w, 40);
  w.give(0, D.mole);
  expect(until(w, "through")).toBe(0);
  expect(w.cell(50, 12)).toBe(M.air);
  expect(w.cell(50, 20)).toBe(M.snow);
  const p = new World(level((t) => t.wall(0, 0, 128, 4).snow(0, 4, 128, 10).door(20, 14, 1, 1, 9, 1))); // prettier-ignore
  run(p, 60);
  p.give(0, D.pudding);
  run(p, 600);
  expect(p.get(0, F.y)).toBe(4);
  expect(p.get(0, F.dream)).toBe(0);
});
test("the goat climbs, the feather floats and rises, the swimmer swims", () => {
  const goat = new World(flat((t) => t.wall(50, 10, 78, 30)));
  run(goat, 40);
  goat.give(0, D.goat);
  run(goat, 1500);
  expect(goat.get(0, F.y)).toBe(40);
  const feather = new World(level((t) => t.wall(0, 0, 128, 4).wall(0, 4, 40, 40).draught(60, 64, 4, 30).door(20, 44, 1, 1, 9, 1))); // prettier-ignore
  run(feather, 40);
  feather.give(0, D.feather);
  let top = 0;
  for (let i = 0; i < 3000; i++) {
    feather.step();
    if (feather.get(0, F.x) > 58) top = Math.max(top, feather.get(0, F.y));
  }
  expect([feather.lost, top]).toEqual([0, 30]);
  const swimmer = new World(flat(canal, 2, 300));
  run(swimmer, 40);
  swimmer.give(0, D.swimmer);
  run(swimmer, 900);
  expect(swimmer.lost).toBe(1);
  expect(swimmer.get(0, F.state)).toBe(S.walk);
});
test("a giant breaks a skylight and tips a plank", () => {
  const w = new World(level((t) => t.wall(0, 0, 128, 4).wall(0, 4, 40, 6).wall(50, 4, 40, 6).glass(40, 9, 10).door(20, 10, 1, 2, 60, 1))); // prettier-ignore
  run(w, 40);
  w.give(0, D.giant);
  expect(until(w, "glass")).toBe(0);
  expect(w.cell(45, 9)).toBe(M.air);
  const s = new World(flat((t) => t.saw(60, 14, 8, 1)));
  expect(s.tilt(0)).toBe(1);
});
test("noise wakes, the woken shout, and a song sends them back to sleep", () => {
  const w = new World(flat((t) => t.cat(60, 10), 4, 40));
  until(w, "out");
  expect(until(w, "hiss")).toBe(0);
  const { woken } = w;
  expect(woken).toBeGreaterThan(1);
  expect(until(w, "shout")).toBeGreaterThan(-1);
  run(w, 600);
  // Without a song they go home by themselves.
  expect(w.lost).toBeGreaterThan(1);
  const sung = new World(flat((t) => t.cat(60, 10), 3, 40));
  until(sung, "out");
  sung.give(0, D.song);
  run(sung, 480);
  expect([sung.woken, sung.catThere(0)]).toEqual([0, true]);
});
test("loose snow comes down with the first noise and stays snow", () => {
  const w = new World(flat((t) => t.wall(80, 10, 4, 20).loose([[84, 10], [100, 10], [100, 30], [84, 30]]).bell(60, 14, 60))); // prettier-ignore
  const before = w.cells.filter((c) => c === M.loose).length;
  expect(until(w, "bell")).toBe(0);
  expect(until(w, "slide", 2)).toBe(-2);
  run(w, 900);
  expect(w.cells.includes(M.loose) || w.cells.includes(M.slide)).toBe(false);
  expect(w.cells.filter((c) => c === M.snow).length).toBe(before);
});
test("a bed with room for two takes two", () => {
  const w = new World(flat((t) => t.wall(70, 10, 4, 20).bed(50, 10, 2), 3));
  run(w, 2000);
  expect([w.home, w.full(0), w.over]).toEqual([2, true, false]);
});
test("the stork, the lift, the line and the hand carry", () => {
  const stork = new World(level((t) => t.wall(0, 0, 128, 4).wall(80, 4, 48, 30).stork(40, 4, 90, 34, 1).door(20, 4, 1, 1, 9, 1))); // prettier-ignore
  run(stork, 700);
  expect(stork.get(0, F.y)).toBe(34);
  const lift = new World(level((t) => t.wall(0, 0, 40, 10).wall(50, 0, 78, 30).lift(40, 9, 40, 29, 10).door(20, 10, 1, 1, 9, 1))); // prettier-ignore
  let top = 0;
  for (let i = 0; i < 3000 && top < 30; i++) {
    lift.step();
    top = Math.max(top, lift.get(0, F.y));
  }
  expect([top, lift.lost]).toEqual([30, 0]);
  const line = new World(level((t) => t.wall(0, 0, 20, 40).wall(60, 0, 68, 10).line(20, 38, 62, 16).door(10, 40, 1, 1, 9, 1))); // prettier-ignore
  run(line, 1200);
  expect(line.lost).toBe(0);
});
test("two worlds with the same deeds are the same", () => {
  const [a, b] = [0, 1].map(() => {
    const w = new World(flat((t) => t.snow(40, 10, 20, 10).cat(90, 10), 12, 25));
    for (let i = 0; i < 3000; i++) {
      if (i === 200) w.give(2, D.mole);
      if (i === 700) w.give(5, D.mason);
      w.step();
    }
    return w.hash();
  });
  expect(a).toBe(b);
});
