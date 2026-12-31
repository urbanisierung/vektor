/** That the palace can be played: at every minute out of every place, early and late to the end, and everything hidden found at some time. */
import { expect, test } from "vite-plus/test";
import { cross } from "./bot";
import { count, endingOf, Journey } from "./journey";
import { BIRDS, GUESTS, hallOf, ORDER } from "./halls";
import { distances, net, placesOf } from "./reach";
import { enter, play } from "./solve";
import { World } from "./world";

const FULL = process.env["FULL"] !== undefined;
const goalsOf = (id: (typeof ORDER)[number]): number[] => hallOf(id).things.flatMap((t, i) => (t.kind === "exit" || t.kind === "eskil" ? [i] : [])); // prettier-ignore

test("no minute leaves a place from which there is no way out", () => {
  const stuck: string[] = [];
  for (const id of ORDER) {
    const hall = hallOf(id);
    const goals = goalsOf(id).flatMap((g) => placesOf(hall, g));
    /** Wherever one may have got to until now, for one may stay there and let the ice change. */
    const been = new Set<number>();
    for (let minute = 0; minute < 60; minute++) {
      const n = net(hall, minute);
      been.add(n.start);
      const list = [...been];
      while (list.length > 0) for (const { to } of n.ways.get(list.pop()!) ?? []) if (!been.has(to) && been.add(to)) list.push(to); // prettier-ignore
      const far = distances(n, goals);
      const bad = [...been].filter((p) => n.ways.has(p) && far[p] === Infinity);
      if (bad.length > 0) stuck.push(`${id}@${minute}: ${bad.map((p) => `${p % hall.w},${Math.floor(p / hall.w)}`).join(" ")}`); // prettier-ignore
    }
  }
  expect(stuck).toEqual([]);
}, 60_000);

test("out of every hall by the real rules, at any time", () => {
  for (const id of ORDER) {
    const step = FULL ? 1 : 20;
    for (let minute = 0; minute < 60; minute += step) {
      const ways = goalsOf(id).filter((g) => cross(enter(hallOf(id), minute), g));
      expect(ways.length, `${id} at ${minute}`).toBeGreaterThan(0);
    }
  }
}, 600_000);

/** A whole run by the rules, hall after hall. `door`: which exit where there are two. */
function through(began: number, door: number): { journey: Journey; end: World } {
  const journey = new Journey(began);
  for (let i = 0; i < ORDER.length; i++) {
    const { world } = journey;
    const goals = goalsOf(world.hall.id as (typeof ORDER)[number]);
    const wanted = [goals[Math.min(door, goals.length - 1)]!, ...goals];
    let found = null;
    // The solver works in copies: the run that goes on is the one that is played again by its keys.
    for (const g of wanted) if (!found) found = cross(world, g);
    expect(found, `${world.hall.id} at ${world.minute.toFixed(1)}`).not.toBeNull();
    play(world, found!.keys);
    expect(world.left).toBeGreaterThanOrEqual(0);
    if (world.hall.things[world.left]!.kind === "eskil") return { journey, end: world };
    expect(journey.next()).not.toBeNull();
  }
  throw new Error("the halls lead in a circle");
}
test("the computer reaches the heart by the real rules: early, late, by either way", () => {
  for (const [began, door] of [
    [0, 0],
    [0, 1],
    [30, 1],
    [45, 0],
  ] as const) {
    const { journey, end } = through(began, door);
    const ending = endingOf(end.run, true);
    expect(journey.arrivals.length).toBeGreaterThanOrEqual(10);
    expect(ending.minute).toBeLessThan(60);
    expect(ending.id).toBe(ending.guests ? "sleigh" : "two");
    if (process.env["TELL"]) console.log(`from ${began}: ${journey.arrivals.map((a) => a.hall).join(" ")}, heart after ${(ending.minute - began).toFixed(1)} minutes, ${count(end.run.birds)} birds by the way`); // prettier-ignore
  }
}, 120_000);

test("every bird and every guest can be got at some time, and some of them only early or only late", () => {
  const when = new Map<string, number[]>();
  for (const id of ORDER) {
    const hall = hallOf(id);
    for (const [i, t] of hall.things.entries()) {
      if (t.spec.kind !== "bird" && t.spec.kind !== "guest") continue;
      const key = t.spec.kind === "bird" ? `bird ${t.spec.id}` : `guest ${t.spec.who}`;
      const minutes = FULL ? Array.from({ length: 12 }, (_, k) => k * 5) : [4, 28, 50];
      const got = minutes.filter((m) => cross(enter(hall, m), i, 7000));
      when.set(key, got);
      expect(got.length, `${key} in ${id}`).toBeGreaterThan(0);
      if (process.env["TELL"]) console.log(`${id} ${key}: ${got.join(" ")}`);
    }
  }
  expect([...when.keys()].filter((k) => k.startsWith("bird")).length).toBe(BIRDS);
  // The bear is a guest, too, of a kind.
  expect([...when.keys()].filter((k) => k.startsWith("guest")).length).toBeGreaterThanOrEqual(GUESTS - 1); // prettier-ignore
  const some = [...when.values()].filter((l) => l.length < (FULL ? 12 : 3));
  expect(some.length).toBeGreaterThanOrEqual(6);
}, 600_000);
