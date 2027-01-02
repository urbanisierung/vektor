import { expect, test } from "vite-plus/test";
import { play } from "./bot";
import type { RoomData, ThingData } from "./room";
import { World } from "./world";

// About ten times what the longest takes here: a busy computer must not fail them.
const LIMIT = 60_000;
const box = (id: string, s: number, x: number, z: number, more: Partial<ThingData> = {}): ThingData => ({ id, kind: "parcel", s, at: [x, 0, z], tint: "red", ...more }); // prettier-ignore
const room = (things: ThingData[], more: Partial<RoomData> = {}): RoomData => ({ id: "t", name: "t", wing: 0, size: [20, 12, 20], start: { x: 10, z: 17 }, solids: [], things, exit: { side: "n", at: 10 }, par: 9, solve: [], ...more }); // prettier-ignore

test("what one gets another gives", () => {
  const w = new World(room([box("a", 3, 6, 10), box("b", 3, 14, 10)]));
  expect(w.transfer(0, 1)).toBe(null);
  expect([w.size(0), w.size(1), w.sum]).toEqual([2, 4, new World(w.room).sum]);
});
test("nothing goes below its least", () => {
  const w = new World(room([box("a", 1, 6, 10), box("b", 3, 14, 10)]));
  expect(w.transfer(0, 1)).toBe("least");
  expect(w.size(0)).toBe(1);
});
test("undo and reset bring back the sizes", () => {
  const w = new World(room([box("a", 4, 6, 10), box("b", 2, 14, 10)]));
  w.transfer(0, 1);
  w.transfer(0, 1);
  w.undo();
  expect([w.size(0), w.size(1)]).toEqual([3, 3]);
  w.reset();
  expect([w.size(0), w.size(1)]).toEqual([4, 2]);
});
test("a program walks out of a room without a riddle", () => {
  expect(play(new World(room([])), ["exit"])).toBe(null);
}, LIMIT); // prettier-ignore
test("growing never pushes anybody into a wall", () => {
  // One stands between the thing and the wall.
  const w = new World(room([box("a", 3, 10, 14), box("b", 8, 4, 4)], { start: { x: 10, z: 19 } }));
  for (let i = 0; i < 5; i++) {
    w.transfer(1, 0);
    for (let k = 0; k < 20; k++) w.step();
    expect(w.me.z).toBeLessThan(20);
    expect(w.me.x).toBeGreaterThan(0);
    expect(w.me.x).toBeLessThan(20);
    expect(w.me.y).toBeGreaterThanOrEqual(-0.01);
  }
}, LIMIT); // prettier-ignore
test("a hole is taken by its frame, and what stands behind it through it", () => {
  const w = new World(room([{ id: "hole", kind: "hole", s: 3, at: [10, 0, 10.5], tint: "green", way: "n" }, box("a", 2, 10, 5)], { solids: [{ kind: "wall", at: [0, 0, 10], by: [20, 12, 1] }] })); // prettier-ignore
  const look = (y: number, z: number): number => {
    w.input.pitch = Math.atan2(y - w.eyeY(), w.me.z - z);
    w.step();
    return w.aim;
  };
  expect(look(1, 6)).toBe(1);
  expect(look(3.2, 11)).toBe(0);
});
test("what owes grows downwards from the ceiling and upwards from the floor", () => {
  const w = new World(room([box("debt", 1, 6, 10, { owes: true }), box("b", 2, 14, 10)]));
  // Three at once, before it has left the floor.
  for (let i = 0; i < 3; i++) expect(w.transfer(0, 1)).toBe(null);
  for (let i = 0; i < 120; i++) w.step();
  expect(w.size(0)).toBe(-2);
  expect(w.things[0]!.y).toBeCloseTo(10, 1);
});
