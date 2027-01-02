/** The proof: every room is played to its end through the rules, and the ways that would spoil one stay shut. */
import { expect, test } from "vite-plus/test";
import { play } from "./bot";
import { ALL, ROOMS } from "./rooms";
import { farewell } from "./rooms/wing5";
import { World } from "./world";

// About ten times what one takes here: a busy computer must not fail them.
const LIMIT = 60_000;

test("rooms have names of their own", () => {
  expect(new Set(ALL.map((r) => r.id)).size).toBe(ALL.length);
});
for (const room of ALL) {
  test(`${room.id} can be finished within its par`, () => {
    const world = new World(room);
    expect(play(world, room.solve)).toBe(null);
    expect(world.count).toBeLessThanOrEqual(room.par);
  }, LIMIT); // prettier-ignore
  if (room.shut?.length)
    test(`${room.id} has no short cut`, () => {
      for (const plan of room.shut!) expect(play(new World(room), plan)).not.toBe(null);
    }, LIMIT); // prettier-ignore
}
test("in the last room every way to share is a way out, and each gets its own answer", () => {
  const last = ROOMS.at(-1)!;
  const share = (...flows: string[]): World => {
    const world = new World(last);
    const plan = last.solve.flatMap((line) => (line === "until exit" ? [...flows, line] : [line]));
    expect(play(world, plan), flows.join()).toBe(null);
    return world;
  };
  const said = [[], ["flow hole halm 1", "flow hole varga 1"], ["flow hole varga 2"], ["flow hole halm 2"]].map((flows) => { // prettier-ignore
    const { things, me } = share(...flows);
    const size = (id: string): number => things.find((t) => t.data.id === id)!.s;
    return farewell(size("halm"), size("varga"), me.s)[0]![1];
  });
  expect(new Set(said).size).toBe(4);
  expect(farewell(2, 2, 2)).not.toEqual(farewell(2, 2, 3));
}, LIMIT); // prettier-ignore
