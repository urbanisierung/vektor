import { describe, expect, test } from "vite-plus/test";
import { autoplay } from "./bot";
import { Chance, hourX, hourY, seedOf, wave } from "./chance";
import { describe as says } from "./parties";
import { ARENA, HOURS, LOOP, LOOPS, SPRINGS, WEAPONS } from "./tuning";
import { MAX_EVENTS, type Night, World } from "./world";

const night = (more: Partial<Night> = {}): Night => ({
  seed: 7,
  hour: 1,
  keeper: "ines",
  weapons: WEAPONS,
  ...more,
});
const over = (w: World): boolean => w.phase === "won" || w.phase === "lost";
/** Steps until `done`. */
function until(world: World, done: () => boolean, each?: () => void): void {
  for (let i = 0; i < 60_000 && !done(); i++) {
    each?.();
    world.step();
    world.eventCount = 0;
  }
  expect(done()).toBe(true);
}
/** Nobody can hurt the flame or the living one. */
function easy(world: World): World {
  Object.assign(world, { flame: 1e9, hearts: 1e9 });
  return world;
}
const arm = (world: World): World => {
  world.arm(world.arms[0]!);
  return world;
};

test("sine without Math.sin", () => {
  for (let t = -2; t < 2; t += 0.013) expect(wave(t)).toBeCloseTo(Math.sin(t * Math.PI * 2), 5);
  expect([hourX(3), hourY(3), hourY(12), hourX(9)].map((n) => Math.round(n * 1e4) + 0)).toEqual([1e4, 0, -1e4, -1e4]); // prettier-ignore
});

const play = (seed: number): string => {
  const world = new World(night({ seed }));
  const chance = new Chance(3);
  const trace: number[] = [];
  for (let i = 0; i < 9000 && !over(world); i++) {
    autoplay(world, () => chance.next());
    if (i % 100 === 0)
      trace.push(world.flame, world.foes, world.fx[0]!, world.selves.at(-1)?.x ?? 0);
  }
  return trace.join();
};
test("the same seed is the same night to the last bit, another seed another one", () => {
  expect(play(7)).toBe(play(7));
  expect(play(7)).not.toBe(play(8));
  expect(seedOf("2026-12-30")).not.toBe(seedOf("2026-12-31"));
}, 60_000);

test("a night can be won and lost, and goes on for ever in no case", () => {
  const ends = new Set<string>();
  for (const [seed, hour] of [
    [1000, 1],
    [1017, 1],
    [1034, 12],
    [1051, 12],
    [1068, 12],
  ] as const) {
    const world = new World(night({ seed, hour }));
    const chance = new Chance(seed + 5);
    for (let i = 0; i < 30_000 && !over(world); i++) autoplay(world, () => chance.next());
    expect(over(world)).toBe(true);
    ends.add(world.phase);
  }
  expect([...ends].toSorted()).toEqual(["lost", "won"]);
}, 60_000);

test("each loop opens one more hour, and what came before comes again", () => {
  const { parties } = new World(night());
  expect(parties).toHaveLength(LOOPS);
  expect(new Set(parties.map((p) => p.hour)).size).toBe(LOOPS);
  expect(says(parties[0]!)).toEqual([{ kind: "moth", count: 14 }]);
  expect(says(parties[3]!)[0]!.kind).toBe("queen");
  expect(says(parties.at(-1)!)[0]!.kind).toBe("midnight");
  for (const { guests } of parties) for (const g of guests) expect(g.tick).toBeLessThan(LOOP - 300);
  expect(new World(night({ hour: HOURS })).parties).toHaveLength(LOOPS + 1);
});

test("an earlier self walks its way again, step for step", () => {
  const world = easy(arm(new World(night())));
  let i = 0;
  until(
    world,
    () => world.phase === "back",
    () => {
      world.input.x = wave(i / 400);
      world.input.y = wave(i++ / 230);
    },
  );
  const way = world.selves[0]!.path.slice();
  until(world, () => world.phase === "gear");
  world.gear(world.offers[0]!);
  easy(arm(world));
  expect(world.selves).toHaveLength(2);
  world.input.x = -1;
  for (let t = 0; t < 900; t++) {
    world.step();
    world.eventCount = 0;
    expect(world.selves[0]!.x).toBe(way[t * 2]);
    expect(world.selves[0]!.y).toBe(way[t * 2 + 1]);
  }
});

test("who loses a loop stays as company, for one spring", () => {
  const world = arm(new World(night()));
  world.hearts = 1;
  // Into the moths, wherever they are.
  until(
    world,
    () => world.phase === "back",
    () => {
      const s = world.living!;
      const [dx, dy] = [(world.fx[0] ?? 0) - s.x, (world.fy[0] ?? 0) - s.y];
      world.input.x = world.foes ? dx : 0;
      world.input.y = world.foes ? dy : 0;
      for (let k = 0; k < world.foes; k++) world.flife[k] = 99;
    },
  );
  expect(world.springs).toBe(SPRINGS - 1);
  expect(world.selves[0]!.fell).toBe(true);
  until(world, () => world.phase === "arm");
  expect(world.loop).toBe(0);
  // In the next try it falls at the same place, and can be helped up.
  easy(arm(world));
  const [old, live] = world.selves as [World["selves"][0], World["selves"][0]];
  until(
    world,
    () => old.lies,
    () => (world.input.x = world.input.y = 0),
  );
  expect(world.rescues).toBe(0);
  until(
    world,
    () => !old.lies,
    () => {
      world.input.x = old.x - live.x;
      world.input.y = old.y - live.y;
    },
  );
  expect([world.rescues, old.follows]).toEqual([1, true]);
});

test("without a spring the night is over", () => {
  const world = arm(new World(night()));
  world.springs = 0;
  until(
    world,
    () => world.phase === "lost",
    () => {
      world.flame = Math.min(world.flame, 5);
      world.living!.cool = 99;
    },
  );
  expect(world.living!.length).toBeGreaterThan(100);
});

test("one cannot leave the face, walk through the flame, or choose what is not offered", () => {
  const world = arm(new World(night()));
  easy(world);
  const chance = new Chance(4);
  for (let i = 0; i < LOOP - 1; i++) {
    if (i % 40 === 0) {
      world.input.x = chance.between(-9, 9);
      world.input.y = chance.between(-9, 9);
    }
    world.input.dash = i % 30 === 0;
    world.step();
    world.eventCount = 0;
    const s = world.living!;
    const d = Math.hypot(s.x, s.y);
    expect(d).toBeLessThan(ARENA);
    expect(d).toBeGreaterThan(1.2);
  }
  const other = new World(night({ weapons: ["needle", "bell", "spark"] }));
  other.arm("mortar");
  expect(other.phase).toBe("arm");
});

test("events that nobody reads do not pile up", () => {
  const world = easy(arm(new World(night({ seed: 3 }))));
  for (let i = 0; i < LOOP - 1; i++) world.step();
  expect(world.eventCount).toBeLessThanOrEqual(MAX_EVENTS);
});

describe("weapons", () => {
  test.each(WEAPONS)("%s brings foes down", (weapon) => {
    const world = easy(new World(night({ weapons: [weapon, weapon, weapon] })));
    world.arms = [weapon];
    world.arm(weapon);
    easy(world);
    const { hour } = world.parties[0]!;
    until(
      world,
      () => world.tick === LOOP - 2,
      () => {
        const s = world.living!;
        world.input.x = hourX(hour) * 5 - s.x;
        world.input.y = hourY(hour) * 5 - s.y;
      },
    );
    expect(world.fallen).toBeGreaterThan(4);
    expect(world.living!.done).toBeGreaterThan(30);
  });
});
