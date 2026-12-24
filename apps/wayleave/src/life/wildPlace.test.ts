import { Area } from "@vektor/newyork";
import { expect, test } from "vite-plus/test";
import { boats, built, free, herds, type Ground, waters } from "./wildPlace";

const SIDE = 2049;
/** Grass, with a river 160 m wide down x = 400. */
function land(): Ground {
  const cover = new Uint8Array(SIDE * SIDE).fill(Area.grass);
  for (let j = 0; j < SIDE; j++) {
    cover.fill(Area.water, j * SIDE + (4096 + 320) / 4, j * SIDE + (4096 + 480) / 4);
  }
  return { cover, side: SIDE, height: () => 2 };
}

test("finds the river and keeps its boats on it", () => {
  const rivers = waters(land());
  expect(rivers).toHaveLength(1);
  const { sailing } = boats(rivers, false);
  for (let i = 0; i < sailing.data.length; i += 8) {
    expect(Math.abs(sailing.data[i]! - 400)).toBeLessThan(80);
  }
});

test("animals are on grass and gone where built", () => {
  const ground = land();
  const open = herds(ground, built([], new Uint32Array(0)), false);
  expect(open.data.length).toBeGreaterThan(0);
  const town = { x: -900, z: -200, bx: 0, bz: 1, wide: 1200, deep: 1200 };
  const house = { ...town, y: 0, zone: 1, item: 0, floors: 1, seed: 1, people: 1, workers: 0 };
  const taken = built([house], new Uint32Array(0));
  expect(free(taken, -900, -200, 0)).toBe(false);
  const rest = herds(ground, taken, false);
  expect(rest.data.length).toBeLessThan(open.data.length);
});
