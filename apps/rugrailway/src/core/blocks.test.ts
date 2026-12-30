import { readFile } from "node:fs/promises";
import { loadPhysics } from "@vektor/physics";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { ALL, CASTLE, FORMS } from "./blocks";
import { draw } from "./hand";
import { createSim } from "./sim";
import type { World } from "./world";

const physics = await loadPhysics(
  await readFile(new URL("../../../../packages/physics/dist/physics.wasm", import.meta.url)),
);
let world: World;
beforeEach(async () => {
  ({ world } = await createSim(physics));
});
const run = (seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) world.step();
};
const at = (i: number): number[] => world.blocks!.save()[i]!;
const far = (i: number, p: readonly number[]): number =>
  Math.hypot(...[0, 1, 2].map((k) => at(i)[k]! - p[k]!));
/** Where the middle of a block is in the beginning. */
const home = (i: number): [number, number, number] => {
  const { form, home: h } = ALL[i]!;
  return [h[0], h[1] + FORMS[form].foot, h[2]];
};
/** The ray of a finger, seen from where one stands. */
const ray = (p: readonly number[], x = p[0]!): [number[], number[]] => {
  const o = [x, 13, 16];
  return [o, p.map((v, k) => v - o[k]!)];
};
/** With one finger from here to there, in half a second. */
const carry = (from: readonly number[], to: readonly number[], id = 1): void => {
  // One stands still meanwhile.
  const x = (from[0]! + to[0]!) / 2;
  world.down(id, ...ray(from, x));
  for (let k = 1; k <= 30; k++) {
    world.move(
      id,
      ...ray(
        from.map((v, i) => v + ((to[i]! - v) * k) / 30),
        x,
      ),
    );
    world.step();
  }
  world.up(id, ...ray(to, x));
  run(2);
};
const free = ALL.findIndex((b, i) => b.form === "cube" && i >= CASTLE);

describe("blocks", () => {
  it("stand as they were built, and rest", () => {
    run(20);
    for (const i of ALL.keys()) expect(far(i, home(i)), `${i} ${ALL[i]!.form}`).toBeLessThan(0.05);
    expect(world.blocks!.bodies.every((b) => world.blocks!.space.asleep(b))).toBe(true);
    expect(world.events.some((e) => e.kind === "knock")).toBe(false);
  });

  it("a finger carries one to another place, and no track comes of it", () => {
    run(1);
    const { length } = world.net.edges;
    carry(home(free), [6, 0.16, -4]);
    expect(far(free, [6, 0.16 + 0.45, -4])).toBeLessThan(0.15);
    expect(world.net.edges).toHaveLength(length);
    expect(world.strokes.size).toBe(0);
  });

  it("a tap lifts it a little and puts it back, even before the first picture", () => {
    const [o, d] = ray(home(free));
    world.down(1, o, d);
    world.up(1, o, d);
    let high = 0;
    for (let i = 0; i < 120; i++) {
      world.step();
      high = Math.max(high, at(free)[1]!);
    }
    expect(high).toBeGreaterThan(0.6);
    expect(far(free, home(free))).toBeLessThan(0.03);
  });

  it("small hands build a tower of six that stands", () => {
    run(1);
    const cubes = [...ALL.keys()].filter((i) => i >= CASTLE && ALL[i]!.form !== "ball");
    const tower = cubes.filter((i) => ALL[i]!.form === "cube" || ALL[i]!.form === "pillar");
    expect(tower).toHaveLength(6);
    let y = 0.16;
    for (const [k, i] of tower.entries()) {
      // Never quite where it should go.
      const miss = 0.18 * (k % 2 ? 1 : -1);
      carry(at(i).slice(0, 3), [6 + (k ? miss : 0), y, -4 + (k ? miss * 0.6 : 0)]);
      y += 0.9;
    }
    run(5);
    for (const [k, i] of tower.entries())
      expect(far(i, [6, 0.61 + k * 0.9, -4]), `${k}`).toBeLessThan(0.35);
  });

  it("the train ploughs through the castle, and all of it stays in the room", () => {
    draw(world, [
      [2.1, 0.16, -0.2],
      [7.6, 0.16, -2],
      [9, 0.16, -6],
      [7.6, 0, -9.8],
      [-3, 0, -9.8],
      [-8, 0.16, -6],
      [-8, 0.16, -0.8],
      [-5.3, 0.16, -0.4],
    ]);
    world.events.length = 0;
    // The bear and others get on and off meanwhile.
    run(60);
    expect(world.trains[0]!.gone).toBeGreaterThan(40);
    const moved = [...ALL.keys()].filter((i) => i < CASTLE && far(i, home(i)) > 0.5);
    expect(moved.length).toBeGreaterThan(8);
    expect(world.events.filter((e) => e.kind === "knock").length).toBeGreaterThan(5);
    for (const i of ALL.keys()) {
      const [x, y, z] = at(i) as [number, number, number];
      expect(Math.abs(x) < 20 && y > 0 && y < 6 && z > -16 && z < 22, `${i}: ${x} ${y} ${z}`).toBe(
        true,
      );
    }
    // Afterwards the line is free: nothing lies in front of the train for ever.
    for (const i of ALL.keys()) {
      const { pos } = world.trains[0]!.bodies[1]!;
      expect(Math.hypot(at(i)[0]! - pos[0]!, at(i)[2]! - pos[2]!)).toBeGreaterThan(0.4);
    }
  });

  it("are where one left them the next day; without them an old railway loads, too", async () => {
    run(1);
    carry(home(free), [6, 0.16, -4]);
    const saved = JSON.parse(JSON.stringify(world.save()));
    const { world: next } = await createSim(physics);
    next.load(saved);
    for (let i = 0; i < 120; i++) next.step();
    const p = next.blocks!.save()[free]!;
    expect(Math.hypot(p[0]! - 6, p[2]! + 4)).toBeLessThan(0.15);
    delete saved.blocks;
    next.load(saved);
    expect(next.blocks!.save()[free]![0]).toBeCloseTo(home(free)[0], 2);
    saved.blocks = [[1, 2, "x"]];
    next.load(saved);
    expect(next.blocks!.save()[free]![0]).toBeCloseTo(home(free)[0], 2);
    const { world: bare } = await createSim();
    bare.load(saved);
    bare.step();
    expect(bare.blocks).toBeNull();
  });

  it("clearing up brings them home", () => {
    run(1);
    carry(home(free), [6, 0.16, -4]);
    world.clear();
    expect(far(free, home(free))).toBeLessThan(0.02);
  });
});
