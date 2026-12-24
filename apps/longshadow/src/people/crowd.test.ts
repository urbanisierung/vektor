import { LAYOUT, openValley } from "@vektor/longshadow-wasm";
import wasm from "@vektor/longshadow-wasm/sim.wasm?url&inline";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { TALKS } from "../story/texts";
import { WHERE } from "../story/where";
import { NAMES } from "./cast";
import { closest, FINE, groundOf, nameOf } from "./crowd";
import { STANCES } from "./work";

test("everybody who talks has a body, and everybody who is held a moment", () => {
  for (const { person, held } of TALKS) {
    const name = nameOf(person);
    expect(name, person).toBeDefined();
    if (held) expect(STANCES[name!].held, person).toBeDefined();
  }
  expect(new Set(TALKS.map((t) => nameOf(t.person))).size).toBe(NAMES.length);
});

test("people stand on the ground of the valley", async () => {
  const valley = openValley(await loadSim(fetch(wasm), LAYOUT));
  const { floor, under } = groundOf(valley);
  for (const [name, { at }] of Object.entries(WHERE)) {
    const y = floor(...at);
    expect(under(at[0], y, at[1]), name).toBeCloseTo(y, 1);
  }
});

test("only the nearest are fine, and nobody further than 26 m", () => {
  const all = [30, 9, 8, 7, 1, 2, 3, 4].map((far) => ({ spot: {}, far }));
  const near = closest(all);
  expect(all.filter(({ far }) => far <= near)).toHaveLength(FINE);
  expect(near).toBe(8);
  expect(closest([{ spot: undefined, far: 1 }, ...all.slice(0, 2)])).toBe(26);
});
