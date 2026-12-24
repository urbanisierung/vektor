import { expect, test } from "vite-plus/test";
import { CLUBS } from "../clubs/list";
import { createSweep, crest, WIPE_SECONDS } from "./wipe";

test("cuts once, later than the call, with the picture covered", () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.3, 5]) {
    const sweep = createSweep();
    const seen: number[] = [];
    sweep.play(() => seen.push(sweep.at));
    expect(seen).toEqual([]);
    expect(sweep.running).toBe(true);
    for (let i = 0; i < 200; i++) sweep.update(dt);
    expect(seen.length).toBe(1);
    expect(seen[0]).toBeGreaterThanOrEqual(0.4);
    expect(seen[0]).toBeLessThanOrEqual(0.6);
    expect(sweep.running).toBe(false);
  }
});

test("lasts 0.7 s", () => {
  const sweep = createSweep();
  sweep.play(() => {});
  sweep.update(WIPE_SECONDS * 0.99);
  sweep.update(0);
  expect(WIPE_SECONDS).toBe(0.7);
  expect(sweep.running).toBe(true);
  sweep.update(0.3);
  sweep.update(0.3);
  expect(sweep.running).toBe(false);
});

test("a second call only replaces the cut; one that comes late is not lost", () => {
  const sweep = createSweep();
  const calls: string[] = [];
  sweep.play(() => calls.push("a"));
  sweep.update(0.1);
  const before = sweep.at;
  sweep.play(() => calls.push("b"));
  expect(sweep.at).toBe(before);
  sweep.update(0.3);
  expect(calls).toEqual(["b"]);
  sweep.play(() => calls.push("c"));
  expect(calls).toEqual(["b"]);
  sweep.update(0.01);
  expect(calls).toEqual(["b", "c"]);
});

test("a still holds where it is put and cuts nothing", () => {
  const sweep = createSweep();
  let cuts = 0;
  sweep.play(() => cuts++);
  sweep.show(0.35);
  sweep.update(1);
  expect(sweep.at).toBe(0.35);
  expect(sweep.visible).toBe(true);
  expect(cuts).toBe(0);
  sweep.show(1);
  expect(sweep.visible).toBe(false);
});

test("every crest carries its letters", () => {
  for (const club of CLUBS) expect(crest(club)).toContain(`>${club.code}<`);
});
