/** A wall of rock along a valley, upright where the map can only lean, and water that falls down it. */
import type { V3 } from "@vektor/shell";
import { noise } from "../dolomites/rock";
import type { Kit, Level } from "./model";
import type { StuffName } from "./stuffs";

/** The wall's place, its foot and its lip, and the place behind it where the ground lies flat: map metres. */
export interface Station {
  wall: readonly [x: number, z: number];
  foot: number;
  lip: number;
  back: readonly [x: number, z: number];
}
export interface Cliff {
  /** From one end to the other. */
  stations: readonly Station[];
  stuff: StuffName;
  meadow: StuffName;
  seed: number;
  rough?: number;
  /** Share of its face, 0..1, on which bushes hold on. */
  shrubs?: number;
  /** Slate: its beds stand on edge and lean, so the wall is cut finer and breaks into ribs, this many metres deep. */
  ribs?: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Between two stations, `t` 0..1. */
function between(a: Station, b: Station, t: number): Station {
  const p = (u: readonly [number, number], v: readonly [number, number]): [number, number] => [
    mix(u[0], v[0], t),
    mix(u[1], v[1], t),
  ];
  return {
    wall: p(a.wall, b.wall),
    foot: mix(a.foot, b.foot, t),
    lip: mix(a.lip, b.lip, t),
    back: p(a.back, b.back),
  };
}

function draw(kit: Kit, at: V3, c: Cliff, level: Level, cut: number, beds: number): void {
  const n = (c.stations.length - 1) * cut;
  const { rough = 13, seed, ribs = 0 } = c;
  const columns = Array.from({ length: n + 1 }, (_, i): V3[] => {
    const k = Math.min(Math.floor(i / cut), c.stations.length - 2);
    const s = between(c.stations[k]!, c.stations[k + 1]!, i / cut - k);
    const [ox, oz] = [s.wall[0] - s.back[0], s.wall[1] - s.back[1]];
    const far = Math.hypot(ox, oz) || 1;
    const [ux, uz] = [ox / far, oz / far];
    // Into the hill at both ends.
    const end = Math.min(1, Math.min(i, n - i) / cut);
    const push = (d: number, y: number): V3 => [
      s.wall[0] + ux * d - (1 - end) * ux * far - at[0],
      y - at[1],
      s.wall[1] + uz * d - (1 - end) * uz * far - at[2],
    ];
    const along = i / cut;
    const lip = mix(s.foot, s.lip, 0.35 + 0.65 * end) - 4 + 7 * noise(along * 2.3, 0.4, seed + 4);
    const wall = Array.from({ length: beds + 1 }, (__, j) => {
      const t = j / beds;
      const pillar = noise(along * 2.1, t * 0.8, seed);
      const crack = noise(along * 6.5, t * 1.7, seed + 1);
      const shelf = noise(along * 0.9, t * 9, seed + 2);
      // Sharp on their edge, hollow between; they lean along the wall, and no two stand out as far.
      const lean = along * 4.2 - t * 2.6;
      const edge = 1 - 2 * Math.abs(noise(lean, t * 1.3, seed + 5));
      const chip = noise(along * 15, t * 11, seed + 6);
      const d =
        (0.5 - t) * 26 +
        rough * (pillar + 0.45 * crack + 0.5 * shelf) +
        ribs * (edge * (0.6 + 0.4 * pillar) + 0.35 * chip);
      return push(d, mix(s.foot - 45, lip, t));
    });
    return [...wall, [s.back[0] - ux * 30 - at[0], s.lip - 6 - at[1], s.back[1] - uz * 30 - at[2]]];
  });
  const [rock, grass] = [kit[level](c.stuff), kit[level](c.meadow)];
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= beds; j++) {
      const [a, b, d, e] = [
        columns[i]![j]!,
        columns[i + 1]![j]!,
        columns[i + 1]![j + 1]!,
        columns[i]![j + 1]!,
      ];
      const s = c.stations[Math.min(Math.floor(i / cut), c.stations.length - 2)]!;
      const out: V3 = j === beds ? [0, 1, 0] : [s.wall[0] - s.back[0], 0, s.wall[1] - s.back[1]];
      const stuff = j === beds ? grass : rock;
      stuff.facing([a, b, d], out);
      stuff.facing([a, d, e], out);
    }
  if (level === "far" || !c.shrubs) return;
  const green = kit.near("foliageDark");
  // As many bushes however finely the wall is cut.
  const each = c.ribs ? 1 : 3;
  const chance = (i: number, j: number, k: number): number =>
    0.5 + 0.5 * noise(i * 7.3 + k * 3.1, j * 5.9 - k * 1.7, seed + 11 + k);
  for (let i = 0; i < n; i++)
    for (let j = 1; j < beds; j++)
      // Up to three in each field, in clusters: where one holds on there is earth for more.
      for (let k = 0; k < each; k++) {
        if (0.55 * chance(i >> 1, j >> 1, 7) + 0.45 * chance(i, j, k) > c.shrubs) continue;
        const [u, v] = [chance(i, j, k + 20), chance(i, j, k + 30)];
        const [a, b] = [columns[i]!, columns[i + 1]!];
        const at3 = (q: 0 | 1 | 2): number =>
          mix(mix(a[j]![q], b[j]![q], u), mix(a[j + 1]![q], b[j + 1]![q], u), v);
        const r = 1.6 + 4.2 * chance(i, j, k + 40) ** 2;
        green.lathe(
          [at3(0), at3(1) - r * 0.7, at3(2)],
          [
            [0, r * 0.8],
            [r * 0.7, r],
            [r * 1.3, r * 0.5],
            [r * 1.5, 0.05],
          ],
          5,
        );
      }
}

/** Inside the rock, at its foot. */
const inside = (at: V3, s: Station): V3 => [
  mix(s.wall[0], s.back[0], 0.45) - at[0],
  s.foot - at[1],
  mix(s.wall[1], s.back[1], 0.45) - at[2],
];

export function cliff(kit: Kit, at: V3, c: Cliff): void {
  draw(kit, at, c, "near", c.ribs ? 14 : 5, c.ribs ? 20 : 8);
  draw(kit, at, c, "far", 1, 1);
  c.stations.slice(1).forEach((b, i) => {
    const a = c.stations[i]!;
    const deep = Math.hypot(a.wall[0] - a.back[0], a.wall[1] - a.back[1]);
    kit.solid(
      inside(at, a),
      inside(at, b),
      Math.max(20, deep * 0.8),
      Math.min(a.lip, b.lip) - a.foot - 4,
    );
  });
}

/** Water that leaves the lip at `top` towards (dx, dz), thins on its way and ends as mist. */
export function waterfall(
  kit: Kit,
  top: V3,
  f: { dx: number; dz: number; high: number; wide: number; out?: number },
): void {
  const { high, wide, out = 14 } = f;
  const l = Math.hypot(f.dx, f.dz);
  const [ux, uz] = [f.dx / l, f.dz / l];
  const put = (t: number, side: number, more: number): V3 => {
    const d = out * Math.sqrt(t) + more;
    return [top[0] + ux * d - uz * side, top[1] - high * t, top[2] + uz * d + ux * side];
  };
  const strand = (level: "near" | "far", k: number, from: number, to: number, w: number): void => {
    const steps = level === "far" ? 2 : 7;
    for (let i = 0; i < steps; i++) {
      const [t, u] = [mix(from, to, i / steps), mix(from, to, (i + 1) / steps)];
      const [a, b] = [w * (0.45 + 0.9 * t), w * (0.45 + 0.9 * u)];
      const [s, r] = [k * wide * (0.25 + 0.5 * t), k * wide * (0.25 + 0.5 * u)];
      const sway = (v: number): number => Math.sin(v * 9 + k * 5) * wide * 0.12;
      kit[level]("alpSnow").facing(
        [
          put(t, s - a + sway(t), k * k * 1.2),
          put(t, s + a + sway(t), k * k * 1.2),
          put(u, r + b + sway(u), k * k * 1.2),
          put(u, r - b + sway(u), k * k * 1.2),
        ],
        [ux, 0.1, uz],
      );
    }
  };
  strand("near", 0, 0, 1, wide * 0.32);
  strand("near", -0.8, 0.03, 0.9, wide * 0.14);
  strand("near", 0.9, 0.06, 0.96, wide * 0.12);
  strand("near", 1.7, 0.35, 0.86, wide * 0.07);
  strand("near", -1.6, 0.28, 0.8, wide * 0.08);
  strand("far", 0, 0, 1, wide * 0.5);
}
