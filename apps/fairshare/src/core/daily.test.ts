import { expect, test } from "vite-plus/test";
import { play } from "./bot";
import { draft, roomOf } from "./daily";
import { World } from "./world";

// About ten times what the longest takes here: a busy computer must not fail them.
const LIMIT = 60_000;
const DAYS = Number(process.env["DAYS"] ?? 30);

test("every day has a room, it can be finished, and it is the same for everybody", () => {
  let tries = 0;
  const kinds = new Set<string>();
  for (let i = 0; i < DAYS; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    const room = roomOf(day);
    expect(roomOf(day)).toEqual(room);
    const w = new World(room);
    expect(play(w, room.solve), day).toBe(null);
    expect(w.count).toBeLessThanOrEqual(room.par);
    kinds.add(room.things.map((t) => t.kind).join());
  }
  expect(kinds.size).toBeGreaterThan(4);
  // Most of what is made is good: one does not wait for it.
  for (let i = 0; i < 40; i++) { const r = draft(i * 7919, "t"); if (play(new World(r), r.solve) === null) tries++; } // prettier-ignore
  expect(tries).toBeGreaterThan(8);
}, LIMIT); // prettier-ignore
