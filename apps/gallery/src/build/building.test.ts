import { expect, test } from "vite-plus/test";
import { placed } from "../art/hang";
import { reach } from "../art/frames";
import { SCREENS, WORKS } from "../art/catalogue";
import { SHEETS } from "../art/sizes";
import {
  doorways,
  onWall,
  OPENINGS,
  roomAt,
  roomIndex,
  roomOf,
  ROOMS,
  wallLength,
  WINDOWS,
} from "../plan";
import { groundAt } from "../rooms/valley";
import { createCollider } from "../walk/collide";
import { boxes, buildingBlocks } from "./solids";

test("works have pictures, and names of their own", () => {
  expect(new Set(WORKS.map((w) => w.id)).size).toBe(WORKS.length);
  for (const s of [...placed().map((p) => p.work), ...SCREENS])
    expect(SHEETS[s.id], s.id).toBeDefined();
  for (const { text } of WORKS) expect(text.length).toBeGreaterThan(60);
});

test("frames and cards touch neither each other nor doors, windows and corners", () => {
  const taken = new Map<string, [number, number, string][]>();
  for (const { work, size } of placed()) {
    if (work.id === "bierstadt") continue;
    const scale =
      work.frame === "ornate" ? Math.min(1.9, Math.max(1, Math.sqrt(size[0] * size[1]) / 1.15)) : 1;
    const edge = size[0] / 2 + reach(work.frame) * scale;
    // The card hangs to the right.
    const [from, to] = [work.u - edge, work.u + edge + 0.35];
    const half = wallLength(work.room, work.side) / 2;
    expect(from, work.id).toBeGreaterThan(-half + 0.1);
    expect(to, work.id).toBeLessThan(half - 0.1);
    const windows = WINDOWS.filter((w) => w.room === work.room && w.side === work.side).map(
      (w) => w.rect,
    );
    for (const [a, , b] of [...doorways(work.room, work.side), ...windows])
      expect(to < a - 0.1 || from > b + 0.1, `${work.id} and an opening`).toBe(true);
    const wall = `${work.room} ${work.side}`;
    for (const [a, b, id] of taken.get(wall) ?? [])
      expect(to < a || from > b, `${work.id} and ${id}`).toBe(true);
    taken.set(wall, [...(taken.get(wall) ?? []), [from, to, work.id]]);
  }
});

test("one can walk from the entrance into every room and up to every painting", () => {
  const solids = boxes(buildingBlocks());
  const collider = createCollider(solids);
  const cell = 0.25;
  const key = (x: number, z: number): string => `${Math.round(x / cell)},${Math.round(z / cell)}`;
  const seen = new Set<string>();
  const queue: [number, number][] = [[0, 12.5]];
  const at = new Float64Array(3);
  while (queue.length > 0) {
    const [x, z] = queue.pop()!;
    if (seen.has(key(x, z))) continue;
    at.set([x, 0, z]);
    collider.push(at, 1.8);
    if (Math.hypot(at[0]! - x, at[2]! - z) > 0.1) continue;
    seen.add(key(x, z));
    for (const [dx, dz] of [
      [cell, 0],
      [-cell, 0],
      [0, cell],
      [0, -cell],
    ] as const)
      queue.push([x + dx, z + dz]);
  }
  const rooms = new Set(
    [...seen].map((k) => {
      const [x, z] = k.split(",").map((v) => Number(v) * cell) as [number, number];
      return roomAt(x, z);
    }),
  );
  expect([...rooms].toSorted((a, b) => a - b)).toEqual(ROOMS.map((_, i) => i));
  for (const { work } of placed()) {
    if (work.id === "bierstadt") continue;
    const [x, , z] = onWall(work.room, work.side, work.u, 0, work.id === "moran-canyon" ? 1.25 : 1);
    expect(seen.has(key(x, z)), work.id).toBe(true);
  }
  // Into the painting, but not out of the back of it.
  expect(seen.has(key(-1, -36))).toBe(true);
  const behindIt = [...seen].filter((k) => {
    const [x, z] = k.split(",").map((v) => Number(v) * cell) as [number, number];
    return Math.abs(x) < 6 && z < -37.3;
  });
  expect(behindIt).toEqual([]);
});

test("the valley starts level with the floor and climbs to the right", () => {
  expect(groundAt(0, 0)).toBeCloseTo(0);
  expect(groundAt(-2, 4)).toBeCloseTo(0, 1);
  expect(groundAt(5, 4)).toBeGreaterThan(groundAt(3, 4));
});

test("doors lie between the rooms they join", () => {
  for (const { between, at } of OPENINGS)
    for (const id of between) {
      const { min, max } = roomOf(id);
      expect(at[0], id).toBeGreaterThan(min[0] - 0.3);
      expect(at[0], id).toBeLessThan(max[0] + 0.3);
      expect(at[2], id).toBeGreaterThan(min[2] - 0.3);
      expect(at[2], id).toBeLessThan(max[2] + 0.3);
      expect(roomIndex(id)).toBeGreaterThanOrEqual(0);
    }
});
