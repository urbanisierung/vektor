/**
 * The expressways over the streets, in pieces of half a kilometre: steel girders on piers that stand beside the course, walls against
 * the noise, lamps. Where they run and stand: `overhead/make.ts`.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { type P2, rect } from "@vektor/shell/shape";
import file from "../overhead/overhead.json";

/** Metres a side of the squares that make a model each. */
const SIDE = 512;
/** From the roadway down to the girder's underside, and the beam's depth below it. */
const GIRDER = 1.7;
const BEAM = 1.5;

interface Piece {
  wide: number;
  points: V3[];
  /** Where in its line it begins. */
  first: number;
  line: number;
}
interface Pier {
  at: V3;
  side: P2;
  beam: P2;
  legs: number[];
}
const cells = new Map<string, { pieces: Piece[]; piers: Pier[] }>();
const cell = (x: number, z: number): { pieces: Piece[]; piers: Pier[] } => {
  const key = `${Math.floor(x / SIDE)}:${Math.floor(z / SIDE)}`;
  let found = cells.get(key);
  if (!found) cells.set(key, (found = { pieces: [], piers: [] }));
  return found;
};
file.lines.forEach(({ wide, points }, line) => {
  const all = points as unknown as V3[];
  let first = 0;
  for (let i = 1; i < all.length; i++) {
    const here = cell(all[first]![0], all[first]![2]);
    if (i < all.length - 1 && cell(all[i]![0], all[i]![2]) === here) continue;
    here.pieces.push({ wide, points: all.slice(first, i + 1), first, line });
    first = i;
  }
});
for (const p of file.piers as unknown as Pier[]) cell(p.at[0], p.at[2]).piers.push(p);

/** To the right of each point, unit. */
function rights(points: readonly V3[]): P2[] {
  return points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const [x, z] = [b[0] - a[0], b[2] - a[2]];
    const long = Math.hypot(x, z) || 1;
    return [-z / long, x / long];
  });
}

function girder(kit: Kit, { wide, points, first, line }: Piece): void {
  const right = rights(points);
  const half = wide / 2 + 0.4;
  const at = (i: number, x: number, y: number): V3 => {
    const [px, py, pz] = points[i]!;
    return [px + right[i]![0] * x, py + y, pz + right[i]![1] * x];
  };
  /** Along the line, between two places of its section; it faces to the left of the way from the first to the second, seen ahead. */
  const skin = (
    stuff: "steelPale" | "concrete" | "steelGrey",
    level: "near" | "far",
    [ax, ay]: P2,
    [bx, by]: P2,
    step = 1,
  ): void => {
    for (let i = 0; i < points.length - 1; i += step) {
      const j = Math.min(points.length - 1, i + step);
      kit[level](stuff).face([at(i, ax, ay), at(j, ax, ay), at(j, bx, by), at(i, bx, by)]);
    }
  };
  kit.near("road").road(
    points.map(([x, y, z]): V3 => [x, y + 0.02, z]),
    wide,
    wide > 9 ? 3 : 2,
  );
  // Every other one has high walls against the noise.
  const wall = line % 2 === 0 ? 2.6 : 1.05;
  for (const s of [-1, 1]) {
    // Seen from the other side the order turns.
    const both = (
      stuff: "steelPale" | "concrete" | "steelGrey",
      a: P2,
      b: P2,
      level: "near" | "far" = "near",
      step = 1,
    ): void =>
      s > 0
        ? skin(stuff, level, a, b, step)
        : skin(stuff, level, [-b[0], b[1]], [-a[0], a[1]], step);
    both("concrete", [half, -0.55], [half, 0.95]);
    both("concrete", [half, 0.95], [half - 0.3, 0.95]);
    both("concrete", [half - 0.3, 0.95], [half - 0.3, 0]);
    if (wall > 2) {
      both("steelGrey", [half - 0.1, 0.95], [half - 0.1, wall]);
      both("steelGrey", [half - 0.18, wall], [half - 0.18, 0.95]);
    }
    // The bracket's slope, the girder's side.
    both("steelPale", [half - 1.5, -0.75], [half, -0.55]);
    both("steelPale", [half - 1.7, -GIRDER], [half - 1.5, -0.75]);
    both("steelPale", [half - 1.7, -GIRDER], [half, 0.95], "far", 4);
  }
  skin("steelPale", "near", [1.7 - half, -GIRDER], [half - 1.7, -GIRDER]);
  skin("steelPale", "far", [1.7 - half, -GIRDER], [half - 1.7, -GIRDER], 4);
  skin("concrete", "far", [half, 0.1], [-half, 0.1], 4);
  points.forEach((_, i) => {
    const k = first + i;
    // Ribs under the brackets, posts of the walls.
    for (const s of [-1, 1]) {
      kit
        .near("steelPale")
        .bar(at(i, s * (half - 1.55), -0.95), at(i, s * (half - 0.1), -0.62), 0.12, 0.3);
      if (wall > 2) kit.near("lineGrey").line([at(i, s * half, 0), at(i, s * half, wall)], 0.06, 6);
    }
    if (k % 4 !== 0) return;
    const s = k % 8 === 0 ? 1 : -1;
    kit
      .near("lineGrey")
      .line([at(i, s * half, 0.9), at(i, s * half, 9.4), at(i, s * (half - 2.2), 9.9)], 0.08);
    const [x, y, z] = at(i, s * (half - 2.4), 9.85);
    kit.near("lampWarm").box([x, y, z], [0.55, 0.12, 0.55]);
    kit.both("lineLampWarm").lamp([x, y, z], 0.16, 36);
  });
}

function pier(kit: Kit, { at: [x, y, z], side, beam, legs }: Pier): void {
  const put = (off: number, high: number): V3 => [x + side[0] * off, high, z + side[1] * off];
  const top = y - GIRDER;
  const yaw = Math.atan2(-side[1], side[0]);
  const near = kit.near("concrete");
  const wide = legs.length > 1 ? 1.8 : Math.min(3, (beam[1] - beam[0]) * 0.28);
  for (const off of legs) {
    // Down to below any ground.
    near.place([x, 0, z], yaw).walls(rect(off, 0, wide, 2.1), { from: -4, to: top - 0.2 });
    kit
      .far("concrete")
      .place([x, 0, z], yaw)
      .walls(rect(off, 0, wide, 2.1), { from: -4, to: top - 0.2, top: false });
    // Yellow and black against bumps, and the plate with its number.
    kit
      .near("steelWhite")
      .place([x, 0, z], yaw)
      .walls(rect(off, 0, wide + 0.06, 2.16), { from: top - 5.2, to: top - 4.6, top: false });
  }
  if (legs.length > 1)
    near.place([x, 0, z], yaw).walls(rect((beam[0] + beam[1]) / 2, 0, beam[1] - beam[0], 2), {
      from: top - BEAM,
      to: top,
      bottom: true,
    });
  else {
    // Arms that grow thinner outwards.
    const [leg] = legs as [number];
    near.place([x, 0, z], yaw).plate(
      [
        [beam[0] + 0.3, top - 0.7],
        [leg - wide / 2, top - 2.3],
        [leg + wide / 2, top - 2.3],
        [beam[1] - 0.3, top - 0.7],
        [beam[1] - 0.3, top],
        [beam[0] + 0.3, top],
      ],
      [],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      2,
    );
  }
  near.place();
  kit
    .far("concrete")
    .place()
    .bar(put(beam[0] + 0.5, top - 0.7), put(beam[1] - 0.5, top - 0.7), 2, 1.3);
  kit.near("steelWhite").place();
}

export const RAISED: readonly Model[] = [...cells].map(([key, { pieces, piers }]) => {
  const all = pieces.flatMap((p) => p.points);
  const near = all.length > 0 ? all : piers.map((p) => p.at);
  const mean = (c: 0 | 2): number => near.reduce((sum, p) => sum + p[c], 0) / near.length;
  const at: V3 = [Math.round(mean(0)), 0, Math.round(mean(2))];
  const here = ([x, y, z]: V3): V3 => [x - at[0], y, z - at[2]];
  return {
    id: `raised-${key}`,
    at,
    far: 700,
    build(kit) {
      for (const p of pieces) girder(kit, { ...p, points: p.points.map(here) });
      for (const p of piers) pier(kit, { ...p, at: here(p.at) });
    },
  };
});
