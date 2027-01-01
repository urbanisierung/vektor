/**
 * A mountain that the map knows only every forty metres: its ridges and faces drawn sharp over the map's own ground, and up to the height
 * it really has. Where the shape sinks below the map, the map goes on.
 */
import type { V3 } from "@vektor/shell";
import { noise } from "../dolomites/rock";
import type { Kit, Level } from "./model";
import type { P2 } from "./shape";
import { STUFFS } from "./stuffs";

export interface Ridge {
  /** Compass degrees from the summit; `bend` more at its lower end. */
  bearing: number;
  bend?: number;
  /** Metres from the summit, height above the sea. */
  crest: readonly P2[];
  /** How steep its flanks fall away: metres down for each to the side. */
  flank?: number;
}
export interface Massif {
  /** Map metres of the summit. */
  x: number;
  z: number;
  /** The map around it: a row for each ten degrees, a height each `step` metres. */
  ground: readonly (readonly number[])[];
  step: number;
  ridges: readonly Ridge[];
  rock: "alpGraniteSnow" | "gneissSnow";
  seed: number;
  /** 0..1: snow on a wall that looks to this bearing. */
  snow: (bearing: number) => number;
  /** Metres that the rock goes in and out, and the thickness of its beds. */
  rough?: number;
  bed?: number;
  /** 0..1: how much of a stair the beds make. */
  shelf?: number;
  columns?: number;
  rings?: number;
}

const clamp = (t: number): number => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

function along(line: readonly P2[], s: number): number {
  let i = 1;
  while (i < line.length - 1 && line[i]![0] < s) i++;
  const [a, b] = [line[i - 1]!, line[i]!];
  return mix(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
}

/** Height of the shape by bearing and distance, without its roughness, and how near the crest of a ridge it is, 0..1. */
export function heightOf(m: Massif, bearing: number, r: number): [height: number, crest: number] {
  const long = (m.ground[0]!.length - 1) * m.step;
  const [u, v] = [(((bearing % 360) + 360) % 360) / 10, Math.min(r / m.step, long / m.step - 1e-3)];
  const [i, j] = [Math.floor(u) % 36, Math.floor(v)];
  const [a, b] = [m.ground[i]!, m.ground[(i + 1) % 36]!];
  const under = mix(mix(a[j]!, a[j + 1]!, v - j), mix(b[j]!, b[j + 1]!, v - j), u - Math.floor(u));
  // Just over the map, and at the edge under it.
  const foot = under + 16 - 60 * clamp((r / long - 0.8) / 0.2);
  // The map is right about the feet: the farther out, the less a flank may stand over it.
  const most = foot + 340 * (1 - r / long);
  let high = foot;
  let crest = 0;
  for (const ridge of m.ridges) {
    const end = ridge.crest.at(-1)![0];
    const turn =
      (wrap(bearing - ridge.bearing - (ridge.bend ?? 0) * clamp(r / end)) * Math.PI) / 180;
    if (Math.abs(turn) > Math.PI / 2) continue;
    const s = r * Math.cos(turn);
    const off = r * Math.abs(Math.sin(turn));
    if (s > end) continue;
    const y = Math.min(most, along(ridge.crest, s) - off * (ridge.flank ?? 1.25));
    if (y > high) high = y;
    crest = Math.max(crest, clamp(1 - off / 45) * (y >= high - 1 ? 1 : 0));
  }
  return [high, crest];
}

function draw(kit: Kit, at: V3, m: Massif, level: Level, columns: number, rings: number): void {
  const { rough = 14, bed = 34, seed } = m;
  const long = (m.ground[0]!.length - 1) * m.step;
  const rows = Array.from({ length: rings + 1 }, (__, i) => {
    const r = long * (i / rings) ** 1.4;
    return Array.from({ length: columns }, (_, k): V3 => {
      const bearing = (k / columns) * 360;
      const turn = (bearing * Math.PI) / 180;
      const [x, z] = [m.x + Math.sin(turn) * r, m.z - Math.cos(turn) * r];
      const [y, crest] = heightOf(m, bearing, r);
      const free = clamp(r / 160) * (1 - 0.72 * crest) * clamp((long - r) / 200);
      // Gullies run down the wall, beds run across it, blocks lie anywhere.
      const gully =
        0.7 * noise((k / columns) * 48, r / 420, seed, 48) +
        0.7 * noise((k / columns) * 17, r / 700, seed + 8, 17);
      const fine = noise((k / columns) * 110, r / 160, seed + 1, 110);
      const block = noise(x / 34, z / 34, seed + 2);
      const lift = rough * free * (1.1 * gully - 0.9 * clamp(1 - Math.abs(fine) * 5) + 0.7 * block);
      const step = y / bed + 0.6 * noise(x / 190, z / 190, seed + 3);
      const shelf = (Math.floor(step) + clamp((step - Math.floor(step)) * 2.2 - 0.6) - step) * bed;
      return [x - at[0], y + lift + (m.shelf ?? 0.55) * shelf * free - at[1], z - at[2]];
    });
  });
  // How flat each piece lies, and at a corner the mean around it: snow lies in fields, not in flakes.
  const flat = Array.from({ length: rings }, (_, i) =>
    Array.from({ length: columns }, (__, k) => {
      const j = (k + 1) % columns;
      const [a, b, c, d] = [rows[i]![k]!, rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![k]!];
      const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const [vx, vy, vz] = [b[0] - d[0], b[1] - d[1], b[2] - d[2]];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      return Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
    }),
  );
  // 0 at the edge of the snow. The edge itself is drawn by `Material.snow`, pixel by pixel.
  const lies = rows.map((row, i) =>
    row.map((p, k) => {
      let up = 0;
      for (const di of [i - 1, i])
        for (const dk of [k - 1, k])
          up += flat[Math.min(rings - 1, Math.max(0, di))]![(dk + columns) % columns]! / 4;
      const share = k / columns;
      const patch =
        0.55 * noise(p[0] / 150, p[2] / 150, seed + 5) +
        0.4 * noise(share * 36, i / 9, seed + 6, 36) +
        0.35 * noise(share * 14, p[1] / 26, seed + 7, 14);
      return SHARP * (up + 0.26 * patch - 0.96 + 0.5 * m.snow(share * 360));
    }),
  );
  // One wall from ridge to ridge: the light breaks on them, and the picture of the rock runs along each without a seam.
  const shape = kit[level](m.rock);
  const wide = STUFFS[m.rock].repeat![0];
  for (const [from, to] of walls(m.ridges, columns)) {
    const turn = ((from + to) / columns) * Math.PI;
    const [x, z] = [Math.cos(turn), Math.sin(turn)];
    const span = Array.from({ length: to - from + 1 }, (_, k) => (from + k) % columns);
    shape.grid(
      rows.map((row) => span.map((k) => row[k]!)),
      (i, k) => {
        const column = span[k]!;
        const p = rows[i]![column]!;
        return [(p[0] * x + p[2] * z) / wide, lies[i]![column]!];
      },
    );
  }
}

/** How fast rock turns white with what lies flatter. */
const SHARP = 2.6;

/** From which column to which each wall reaches: from ridge to ridge, none over a quarter of the round. */
export function walls(ridges: readonly Ridge[], columns: number): [from: number, to: number][] {
  const at = [
    ...new Set(
      ridges.map(({ bearing }) => Math.round((((bearing % 360) + 360) % 360) / (360 / columns))),
    ),
  ]
    .map((k) => k % columns)
    .toSorted((a, b) => a - b);
  return at.flatMap((from, i) => {
    const to = at[i + 1] ?? at[0]! + columns;
    const parts = Math.ceil((to - from) / (columns / 4));
    const cut = (k: number): number => from + Math.round(((to - from) * k) / parts);
    return Array.from({ length: parts }, (_, k): [number, number] => [cut(k), cut(k + 1)]);
  });
}

/** The mountain near and far, with something hard along its ridges. */
export function massif(kit: Kit, at: V3, m: Massif): void {
  draw(kit, at, m, "near", m.columns ?? 220, m.rings ?? 64);
  draw(kit, at, m, "far", 72, 26);
  for (const { bearing, bend = 0, crest } of m.ridges)
    for (let i = 1; i < crest.length; i++) {
      const put = ([s, y]: P2): V3 => {
        const turn = ((bearing + bend * (s / crest.at(-1)![0])) * Math.PI) / 180;
        return [m.x + Math.sin(turn) * s - at[0], y - 34 - at[1], m.z - Math.cos(turn) * s - at[2]];
      };
      const [a, b] = [crest[i - 1]!, crest[i]!];
      if (heightOf(m, bearing, b[0])[0] > along(crest, b[0]) + 5) break;
      kit.solid(put(a), put(b), 34, 50);
    }
}
