import { readFile } from "node:fs/promises";
import { loadPhysics } from "@vektor/physics";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { ISLANDS, THINGS, VILLAGE } from "./level";
import { follow, type Order, ROUTE } from "./route";
import { ROW, World } from "./world";

const physics = await loadPhysics(
  await readFile(new URL("../../../../packages/physics/dist/physics.wasm", import.meta.url)),
);
let world: World;
beforeEach(async () => {
  world = await World.create(physics);
});
/** Plays a route for at most so many seconds. */
const play = (route: readonly Order[], seconds = 40, on = world): void => {
  const more = follow(on, route);
  for (let i = 0; i < seconds * 60 && more(); i++) on.step();
};
const height = (island: number): number => world.spot(island, 0)[1];
const villageAt = (): number => world.bodies.matrices[ROW.village * 16 + 13]!;
const all = (on: World): string =>
  JSON.stringify([0, 1, 2, 3].map((i) => [...on.spot(i, 0), on.tilt(i)]));

describe("the mobile", () => {
  it("hangs still, and weighs what the level says", () => {
    const before = [0, 1, 2, 3].map(height);
    for (let i = 0; i < 600; i++) world.step();
    [0, 1, 2, 3].forEach((i) => expect(height(i)).toBeCloseTo(before[i]!, 1));
    ISLANDS.forEach(({ weight }, i) =>
      expect(world.bodies.mass(ROW.island + i)).toBeCloseTo(weight, 1),
    );
    expect(world.bodies.mass(ROW.village)).toBeCloseTo(VILLAGE.weight, 1);
    THINGS.forEach((t, i) => expect(world.bodies.mass(world.row(i))).toBeCloseTo(t.weight, 2));
  });
  it("sinks where weight comes and rises on the other side", () => {
    const [near, far] = [height(1), height(0)];
    play([...ROUTE.slice(0, 5), { wait: 240 }]);
    expect(world.on).toBe(1);
    expect(height(1)).toBeLessThan(near - 0.6);
    expect(height(0)).toBeGreaterThan(far + 2);
  });
});

describe("the way to the lamp", () => {
  it("can be finished, twice the same to the last bit", async () => {
    play(ROUTE);
    expect(world.done).toBeGreaterThan(0);
    const other = await World.create(physics);
    play(ROUTE, 40, other);
    expect(other.tick).toBe(world.tick);
    expect(all(other)).toBe(all(world));
  });
  it("also for somebody who takes a long rest everywhere", () => {
    play(
      ROUTE.flatMap((o) => [o, { wait: 400 }]),
      200,
    );
    expect(world.done).toBeGreaterThan(0);
  });
  it.each<[string, Order[], number]>([
    ["with the pumpkin still there", [{ hop: 1 }], 0],
    ["with the pumpkin on the next island", [{ lift: 0 }, { go: 2.6 }, { act: "throw", face: 1 }, { wait: 400 }, { hop: 1 }], 0], // prettier-ignore
    ["with the acorns still there", [...ROUTE.slice(0, 5), { wait: 200 }, { hop: 1 }], 1],
    ["with the acorns thrown away", [...ROUTE.slice(0, 6), { go: -2.6 }, { act: "throw", face: -1 }, { wait: 300 }, { hop: 1 }], 1], // prettier-ignore
    ["with the acorns taken along", [...ROUTE.slice(0, 6), { wait: 200 }, { hop: 1 }], 1],
    ["without the cut", [...ROUTE.slice(0, 10), { wait: 200 }, { hop: 1 }], 3],
  ])("is shut %s", (_, route, on) => {
    play(route, 30);
    expect(world.on).toBe(on);
    expect(world.stop).not.toBeNull();
  });
});

describe("the village", () => {
  it("floats away slowly under its sail", () => {
    play([...ROUTE.slice(0, 12), { wait: 5 }]);
    const from = villageAt();
    play([{ wait: 180 }]);
    expect(from - villageAt()).toBeGreaterThan(1.5);
    expect(from - villageAt()).toBeLessThan(6);
  });
});

describe("a step back", () => {
  it("puts everything where it was when Pim came to the island", () => {
    play(ROUTE.slice(0, 5));
    const landed = [0, 1, 2, 3].map(height);
    world.back();
    const [then, u] = [all(world), world.u];
    [0, 1, 2, 3].forEach((i) => expect(height(i)).toBeCloseTo(landed[i]!, 0));
    play([{ lift: 1 }, { go: -2.6 }, { act: "throw", face: -1 }, { wait: 300 }]);
    expect(world.where(1).on).toBe(0);
    world.back();
    expect(world.u).toBe(u);
    expect(all(world)).toBe(then);
    expect(world.where(1).on).toBe(1);
    play(ROUTE.slice(5));
    expect(world.done).toBeGreaterThan(0);
  });
  it("works from the very beginning, too, after the cut", () => {
    const first = all(world);
    play(ROUTE);
    world.restart();
    expect(all(world)).toBe(first);
    expect(world.cut).toBe(false);
    play(ROUTE);
    expect(world.done).toBeGreaterThan(0);
  });
});
