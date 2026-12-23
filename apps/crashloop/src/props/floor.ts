/** Where nothing may stand: people, doors, machines and the ways to them. */
import type { V3 } from "@vektor/shell";
import { standOf } from "../book/stands";
import {
  type Area,
  type AreaId,
  areaOf,
  DOORS,
  PLACE_PLAN,
  RACKS,
  spotOf,
  STATIONS,
} from "../building/plan";
import { boxes, buildingBoxes, passableDoors, type SolidBox } from "../building/solids";
import { ALL_HOMES, DEPTH, inRow } from "../machines/places";
import { PLACES as TANKS } from "../machines/tanks";
import { createCollider, STEP } from "../walk/collide";
import { bounds, type Obb, overlap, upright } from "./geometry";

/** Free floor before the front of a machine. */
const ACCESS = 0.9;
/** The same before and behind a door. */
const DOORWAY = 1.1;
/** Around somebody at a spot. */
const ELBOWS = 0.75;
/** Between two pieces of furniture, or one and a wall. */
export const APART = 0.1;
const TALL = 1.9;

export interface Zone {
  what: string;
  box: Obb;
}

/** Floor that must stay free, whatever the incident puts there. */
export function zonesOf(id: AreaId): Zone[] {
  const { min } = areaOf(id);
  const y = min[1];
  const flat = (x0: number, z0: number, x1: number, z1: number): Obb =>
    upright(
      [Math.min(x0, x1), y, Math.min(z0, z1)],
      [Math.max(x0, x1), y + TALL, Math.max(z0, z1)],
    );
  const out: Zone[] = [];
  for (const home of ALL_HOMES)
    if (home.place === id)
      for (const row of home.rows) {
        const [a, , b] = inRow(home, row, 0).point(0, 0, -DEPTH / 2);
        const [c, , d] = inRow(home, row, row.length).point(0, 0, DEPTH / 2 + ACCESS);
        out.push({ what: `row ${row.x} ${row.z}`, box: flat(a, b, c, d) });
      }
  if (id === "storage")
    for (const yaw of new Set(TANKS.map((t) => t.yaw))) {
      const row = TANKS.filter((t) => t.yaw === yaw);
      const [first, last] = [row[0]!, row.at(-1)!];
      const s = Math.cos(yaw);
      out.push({
        what: `tanks ${first.z}`,
        box: flat(first.x - 0.3, first.z - s * 0.3, last.x + 0.3, first.z + s * (0.3 + ACCESS)),
      });
    }
  if (id === "nodes")
    for (const [name, [x, , z]] of Object.entries(RACKS))
      out.push({ what: name, box: flat(x - 1 - ACCESS, z - 1.6, x + 1 + ACCESS, z + 1.6) });
  if (id === "lobby") out.push({ what: "desk", box: flat(-2.5, 11 - ACCESS, 2.5, 12 + ACCESS) });
  for (const d of DOORS) {
    if (!d.between.includes(id)) continue;
    const across = d.at[0] < min[0] || d.at[0] > areaOf(id).max[0];
    const [w, deep] = [d.width / 2, DOORWAY + 0.15];
    const [hx, hz] = across ? [deep, w] : [w, deep];
    out.push({
      what: `door ${d.between.join()}`,
      box: flat(d.at[0] - hx, d.at[2] - hz, d.at[0] + hx, d.at[2] + hz),
    });
  }
  const place = PLACE_PLAN.find((p) => p.id === id);
  if (place?.spots.some((s) => s.name === "shelf")) {
    const [x, , z] = standOf(place.id);
    const { yaw } = spotOf(id, "shelf");
    out.push({
      what: "stand",
      box: upright([x - 0.27, y, z - 0.19], [x + 0.27, y + TALL, z + 0.19], yaw),
    });
  }
  return out;
}

/** What is wrong with something standing there, or null. `spot`: it is what people come for. */
export function objection(
  area: Area,
  zones: readonly Zone[],
  box: Obb,
  spot?: string,
): string | null {
  const { min, max } = bounds(box);
  for (const k of [0, 2] as const)
    if (min[k] < area.min[k] + APART - 1e-6 || max[k] > area.max[k] - APART + 1e-6) return "wall";
  if (max[1] - min[1] < 0.04) return null;
  const zone = zones.find((z) => overlap(z.box, box, z.what === "stand" ? -APART : 1e-4));
  if (zone) return zone.what;
  for (const s of area.spots) {
    if (s.name === spot) continue;
    if (footprint(box, s.at) < ELBOWS) return `spot ${s.name}`;
  }
  return null;
}

/** Metres on the floor from a point to a box. */
export function footprint({ c, a, h }: Obb, [x, , z]: V3): number {
  const [dx, dz] = [x - c[0], z - c[2]];
  const out = [0, 2].map((k) => {
    const axis = a[k as 0 | 2];
    return Math.max(0, Math.abs(dx * axis[0] + dz * axis[2]) - h[k as 0 | 2]);
  });
  return Math.hypot(...out);
}

export const CELL = 0.25;
const HEIGHT = 1.8;
/** So near to the middle of a cell is somebody there. */
const THERE = 0.3;
const near = ({ min, max }: SolidBox, area: Area): boolean =>
  [0, 1, 2].every((k) => min[k]! < area.max[k]! + 1 && max[k]! > area.min[k]! - 1);

/**
 * Where a person gets to in an area from its first door, up and down its steps, and the doors and
 * spots that no way leads to.
 */
export function walkable(id: AreaId, more: readonly SolidBox[]): { cells: V3[]; lost: string[] } {
  const area = areaOf(id);
  const solids = boxes([...buildingBoxes(), ...more].filter((b) => near(b, area)));
  const { free, ground } = createCollider(solids, passableDoors(solids));
  const [nx, nz] = [0, 2].map((k) => Math.floor((area.max[k]! - area.min[k]!) / CELL)) as [
    number,
    number,
  ];
  const doors = DOORS.filter((d) => d.between.includes(id)).map((d) => {
    const inside = [0, 1, 2].map((k) =>
      Math.min(area.max[k]! - 0.4, Math.max(area.min[k]! + 0.4, d.at[k]!)),
    );
    return { name: `door ${d.between.join()}`, at: [inside[0]!, d.at[1], inside[2]!] as V3 };
  });
  const goals = [...doors, ...area.spots.map((s) => ({ name: `spot ${s.name}`, at: s.at }))];
  const start = goals[0]!.at;
  const cells: V3[] = [];
  const seen = new Set<string>();
  const visit = (i: number, k: number, feet: number): void => {
    if (i < 0 || k < 0 || i >= nx || k >= nz) return;
    const [x, z] = [area.min[0] + (i + 0.5) * CELL, area.min[2] + (k + 0.5) * CELL];
    const y = ground(x, z, feet, HEIGHT);
    const key = `${i} ${k} ${Math.round(y * 5)}`;
    if (y < feet - STEP || seen.has(key) || !free(x, y, z, HEIGHT)) return;
    seen.add(key);
    cells.push([x, y, z]);
  };
  const cellOf = (v: number, k: 0 | 2): number => Math.floor((v - area.min[k]) / CELL);
  visit(cellOf(start[0], 0), cellOf(start[2], 2), start[1]);
  for (const [x, y, z] of cells) {
    const [i, k] = [cellOf(x, 0), cellOf(z, 2)];
    visit(i + 1, k, y);
    visit(i - 1, k, y);
    visit(i, k + 1, y);
    visit(i, k - 1, y);
  }
  const lost = goals
    .filter(({ at }) => !cells.some((c) => Math.hypot(...c.map((v, k) => v - at[k]!)) < THERE))
    .map((g) => g.name);
  return { cells, lost };
}

/** Stations of an area as boxes to put a mug on. */
export const stationsOf = (id: AreaId) => STATIONS.filter((s) => s.area === id);
