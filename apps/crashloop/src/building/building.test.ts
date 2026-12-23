import { MAX_ROOMS } from "@vektor/engine";
import { PLACES } from "@vektor/incidents";
import { expect, test } from "vite-plus/test";
import { createCollider } from "../walk/collide";
import { createWalk } from "../walk/walk";
import { ALL_HOMES, homeOf, slotAt } from "./homes";
import { AREAS, DOORS, OPENINGS, PLACE_PLAN, spotOf, STATIONS, type V3 } from "./plan";
import { boxes, buildingBoxes, hole, passableDoors } from "./solids";

const solids = boxes(buildingBoxes());
const doors = passableDoors(solids);
const collider = createCollider(solids, doors);
const HEIGHT = 1.8;
const CELL = 0.25;
const start = spotOf("desk", "start");
const inside = ([x, y, z]: V3, { min, max }: { min: V3; max: V3 }): boolean =>
  x > min[0] && x < max[0] && y > min[1] - 0.01 && y < max[1] && z > min[2] && z < max[2];

const key = (x: number, y: number, z: number): string =>
  `${Math.round(x / CELL)},${Math.round(y * 10)},${Math.round(z / CELL)}`;

/** Everywhere a person gets from the desk, cell by cell, with the cell they came from. */
const reached = (() => {
  const seen = new Map<string, { at: V3; from: string | null }>();
  const first = key(...start.at);
  seen.set(first, { at: start.at, from: null });
  const queue = [first];
  for (let i = 0; i < queue.length; i++) {
    const { at } = seen.get(queue[i]!)!;
    for (const [dx, dz] of [
      [CELL, 0],
      [-CELL, 0],
      [0, CELL],
      [0, -CELL],
    ] as const) {
      const [x, z] = [at[0] + dx, at[2] + dz];
      const y = collider.ground(x, z, at[1], HEIGHT);
      // No jumping down: every way must work in both directions.
      if (y < at[1] - 0.35 || !collider.free(x, y, z, HEIGHT)) continue;
      const k = key(x, y, z);
      if (seen.has(k)) continue;
      seen.set(k, { at: [x, y, z], from: queue[i]! });
      queue.push(k);
    }
  }
  return { cells: [...seen.values()], seen };
})();

test("every place of the incidents is in the plan, once", () => {
  expect(PLACE_PLAN.map((p) => p.id).toSorted()).toEqual([...PLACES].toSorted());
  expect(AREAS.length).toBeLessThanOrEqual(MAX_ROOMS);
});

test("areas do not overlap", () => {
  for (const [i, a] of AREAS.entries())
    for (const b of AREAS.slice(i + 1)) {
      const apart = [0, 1, 2].some((k) => a.max[k]! <= b.min[k]! || b.max[k]! <= a.min[k]!);
      expect(apart, `${a.id} and ${b.id}`).toBe(true);
    }
});

test("doors and windows go through the wall of both their areas", () => {
  for (const opening of OPENINGS) {
    const { min, max } = hole(opening);
    for (const id of opening.between) {
      const area = AREAS.find((a) => a.id === id)!;
      const touches = [0, 1, 2].every(
        (k) => min[k]! <= area.max[k]! + 1e-6 && max[k]! >= area.min[k]! - 1e-6,
      );
      expect(touches, opening.between.join()).toBe(true);
      const across = max[0] - min[0] < max[2] - min[2] ? 2 : 0;
      expect(min[across], opening.between.join()).toBeGreaterThanOrEqual(area.min[across]);
      expect(max[across], opening.between.join()).toBeLessThanOrEqual(area.max[across]);
      expect(max[1], opening.between.join()).toBeLessThanOrEqual(area.max[1]);
    }
  }
});

test("every area can be reached on foot from the desk", () => {
  const missing = AREAS.filter((a) => !reached.cells.some((c) => inside(c.at, a)));
  expect(missing.map((a) => a.id)).toEqual([]);
});

test("every door can be walked through", () => {
  for (const d of DOORS)
    expect(
      reached.cells.some((c) => Math.hypot(...c.at.map((v, k) => v - d.at[k]!)) < 0.3),
      d.between.join(),
    ).toBe(true);
});

test("nobody gets out of the building", () => {
  const out = reached.cells.filter(
    ({ at }) => Math.abs(at[0]) > 29.7 || Math.abs(at[2]) > 22.2 || at[1] < -0.01,
  );
  expect(out).toEqual([]);
});

test("spots lie in their place, clear of walls, and can be reached", () => {
  for (const area of AREAS)
    for (const { name, at } of area.spots) {
      const where = `${area.id}/${name}`;
      expect(inside(at, area), where).toBe(true);
      expect(collider.free(at[0], at[1], at[2], HEIGHT), where).toBe(true);
      expect(
        reached.cells.some((c) => Math.hypot(...c.at.map((v, k) => v - at[k]!)) < 0.3),
        where,
      ).toBe(true);
    }
  for (const area of AREAS)
    expect(new Set(area.spots.map((s) => s.name)).size, area.id).toBe(area.spots.length);
});

test("every machine of the incidents has a screen, inside its place", () => {
  const ids = new Set(STATIONS.map((s) => s.id));
  expect([...ids].toSorted()).toEqual(
    ["laptop", "noc", "bastion", "database", "vault", "node", "legacy"].toSorted(),
  );
  for (const s of STATIONS)
    expect(
      inside(
        s.screen,
        AREAS.find((a) => a.id === s.area)!,
      ),
      s.area,
    ).toBe(true);
});

test("the real walk goes from the desk down to the vault and up to the roof", () => {
  for (const [area, name] of [
    ["vault", "shelf"],
    ["rooftop", "board"],
  ] as const) {
    const goal = spotOf(area, name).at;
    let cell = reached.cells.find((c) => Math.hypot(...c.at.map((v, k) => v - goal[k]!)) < 0.3);
    const path: V3[] = [];
    while (cell) {
      path.unshift(cell.at);
      cell = cell.from === null ? undefined : reached.seen.get(cell.from);
    }
    const sim = createWalk(solids, start, doors);
    sim.view(1);
    for (const [x, , z] of path) {
      let ticks = 0;
      while (Math.hypot(x - sim.floats[0]!, z - sim.floats[2]!) > 0.12 && ticks++ < 60) {
        const yaw = Math.atan2(sim.floats[0]! - x, sim.floats[2]! - z);
        sim.setControls({ x: 0, y: 0.7, buttons: 0, yaw, pitch: 0 });
        sim.step();
        sim.view(1);
      }
    }
    expect(Math.hypot(...goal.map((v, k) => v - sim.floats[k]!)), area).toBeLessThan(0.6);
  }
});

test("pods have room: inside their place, in nobody's way", () => {
  for (const home of ALL_HOMES) {
    const area = AREAS.find((a) => a.id === home.place)!;
    const at = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
      slotAt(home, i, at);
      expect(inside(at as unknown as V3, area), home.place).toBe(true);
      expect(collider.free(at[0]!, at[1]!, at[2]!, 1), home.place).toBe(true);
      for (const s of area.spots)
        expect(
          Math.hypot(at[0]! - s.at[0], at[2]! - s.at[2]),
          `${home.place}/${s.name}`,
        ).toBeGreaterThan(0.9);
    }
  }
  expect(homeOf("loaf-newcomer").place).toBe("customers");
  expect(homeOf("whatever").place).toBe("lobby");
});
