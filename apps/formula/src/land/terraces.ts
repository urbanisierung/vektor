/**
 * Walls of stone beside the road that hold the hill, in one or two steps: arches with shops below, piers and a balustrade above. They stand where
 * the land climbs; its own slope, which a grid of four metres cannot make steep, disappears under the paving on top.
 */
import { type Engine, isLean } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import type { V3 } from "@vektor/shell/shape";
import type { Ground } from "../part";
import { sinkAt } from "../road/lay";
import { SURFACES } from "../surfaces";
import { builtIn } from "./walks";
import { clearOf, heightAt } from "../venue/ground";
import { cast, Kit, paint, PANE, type Piece, type Stuff, type Surface } from "../venue/kit";
import { dice, sign, type Side, type Spot, spotAt, wallAt } from "../venue/plan";

export interface Terrace {
  readonly from: number;
  readonly to: number;
  readonly side: Side;
  /** Metres from the road's wall to its face. */
  readonly behind: number;
  /** Shops in the arches; without, they are blind. */
  readonly shops?: boolean;
  /** Times the usual number of people on it. */
  readonly crowd?: number;
  /** Metres of paving on top; default 10. */
  readonly deep?: number;
  /** Metres that it is at the most high; default what the hill has. */
  readonly most?: number;
}

/** A layer of land/, which the page's array of surfaces has as well. */
const of = (surface: string, size: number, baseColor: [number, number, number]): Stuff => ({
  surface: surface as Surface,
  repeat: [size, size],
  roughness: 1,
  baseColor,
});
/** Dressed limestone: takes the place of the crop, see surfaces.wgsl. */
export const ASHLAR = of("crop", 2, [0.86, 0.74, 0.57]);
export const RUBBLE = of("crop", 3, [0.66, 0.57, 0.45]);
export const COPING = cast([0.8, 0.75, 0.65]);
export const FLAGS = cast([0.6, 0.545, 0.47]);
const SHADE = paint([0.05, 0.045, 0.04], 0.9);
const FRAME = paint([0.06, 0.11, 0.085], 0.45);
const INSIDE: Stuff = {
  baseColor: [0.2, 0.14, 0.09],
  roughness: 0.8,
  emissive: [2.6, 1.8, 0.95],
  atNight: true,
};
/** Bougainvillea among the green. */
const IVY = [
  paint([0.05, 0.1, 0.025], 0.9),
  paint([0.075, 0.13, 0.035], 0.9),
  paint([0.42, 0.03, 0.17], 0.8),
];
const AWNINGS = [
  [0.6, 0.03, 0.025],
  [0.72, 0.69, 0.6],
  [0.03, 0.17, 0.1],
  [0.72, 0.69, 0.6],
  [0.04, 0.1, 0.27],
  [0.62, 0.36, 0.06],
].map((c) => paint(c as [number, number, number], 0.85));

const BAY = 7;
/** Below the first step, and how far the upper wall stands back. */
const LOWER = 8.2;
const STEP = 2.6;
/** Metres of paving on top, over the land's own slope. */
const TOP = 10;

export interface LaidTerrace {
  readonly terrace: Terrace;
  /** One row per pier: along the road; where the face stands, the road's height there and that of the top. */
  readonly rows: readonly {
    readonly s: number;
    readonly foot: number;
    readonly top: number;
    /** Metres from the lower face to the end of the paving on top: another road may be close behind. */
    readonly deep: number;
    /** Where a slope from there meets the land: metres from the lower face, and its height. */
    skirt: readonly [number, number];
  }[];
  at(row: number, back: number, y: number): V3;
}

export function layTerraces(
  road: Road,
  ground: Ground,
  terraces: readonly Terrace[],
): LaidTerrace[] {
  // All of them ask the hill before the first one cuts into it.
  const laid = terraces.map((terrace): LaidTerrace => {
    const { from, to, side, behind, most = 40 } = terrace;
    const count = Math.max(1, Math.round((to - from) / BAY));
    const spot = (s: number, back: number) =>
      spotAt(road, s, sign(side) * (wallAt(road, s, side) + behind + back));
    const raw = Array.from({ length: count + 1 }, (_, i) => {
      const s = from + ((to - from) * i) / count;
      const foot = spotAt(road, s, sign(side) * wallAt(road, s, side)).y - 0.02;
      const [a, b] = [spot(s, 12), spot(s, 17)];
      const high = Math.max(heightAt(ground, a.x, a.z), heightAt(ground, b.x, b.z)) - foot;
      return { s, foot, high: Math.min(most, Math.max(3.2, high)) };
    });
    // The top runs in long level lines.
    const rows = raw.map(({ s, foot }, i) => {
      const near = [-2, -1, 0, 1, 2].map((k) => raw[Math.max(0, Math.min(count, i + k))]!);
      const sorted = near.map((r) => r.high + r.foot).toSorted((p, q) => p - q);
      return { s, foot, top: sorted[2]! };
    });
    const smooth = rows.map((row, i) => ({
      ...row,
      top: ((rows[i - 1] ?? row).top + 2 * row.top + (rows[i + 1] ?? row).top) / 4,
    }));
    const two = inSteps(smooth);
    const deep = smooth.map(({ s }) => {
      const wanted = (two ? STEP : 0) + (terrace.deep ?? TOP);
      let free = 0.6;
      while (free < wanted) {
        const { x, z } = spot(s, free + 0.5);
        if (clearOf(road, x, z) < 0.5) break;
        free += 0.5;
      }
      return Math.min(free, wanted);
    });
    const full = smooth.map((row, i) => ({
      ...row,
      deep: deep[i]!,
      skirt: [deep[i]!, row.top] as readonly [number, number],
    }));
    return {
      terrace,
      rows: full,
      at(i, back, y) {
        const { x, z } = spot(smooth[i]!.s, back);
        return [x, y, z];
      },
    };
  });
  const { walks, solid } = builtIn(ground);
  for (const { rows, at, terrace } of laid) {
    const two = inSteps(rows);
    const lines = two
      ? [
          [STEP + 0.5, 1],
          [0.55, 0],
          [STEP + 1.3, 1],
        ]
      : [
          [0.5, 1],
          [1.3, 1],
        ];
    lines.forEach(([back, high], line) => {
      const spots: Spot[] = [];
      for (let i = 1; i < rows.length; i++)
        for (let k = 0; k < 10; k++) {
          const t = (k + 0.5 * (line % 2)) / 10;
          const [a, b] = [rows[i - 1]!, rows[i]!];
          const y0 = high ? a.top : lowOf(a);
          const y1 = high ? b.top : lowOf(b);
          const [p, q, r] = [at(i - 1, back!, 0), at(i, back!, 0), at(i - 1, back! + 1, 0)];
          // Their faces to the road.
          spots.push({
            x: p[0] + (q[0] - p[0]) * t,
            y: y0 + (y1 - y0) * t,
            z: p[2] + (q[2] - p[2]) * t,
            yaw: Math.atan2(r[0] - p[0], r[2] - p[2]),
          });
        }
      walks.push({ spots, crowd: [0.62, 0.45, 0.3][line]! * (terrace.crowd ?? 1) });
    });
    for (let i = 0; i < rows.length; i++)
      for (let d = 0; d < rows[i]!.deep; d += 1.8) {
        const [x, , z] = at(i, d, 0);
        for (const [dx, dz] of [
          [0, 0],
          [2, 2],
          [-2, 2],
        ] as const)
          solid.push([x + dx, z + dz, rows[i]!.top]);
      }
  }
  for (const { rows, at, terrace } of laid)
    for (let round = 0, found = true; found && round < 5; round++) {
      found = false;
      for (let i = 1; i < rows.length; i++)
        for (let k = 0; k < 5; k++) {
          const t = k / 5;
          const [a, b] = [rows[i - 1]!, rows[i]!];
          const [foot, top] = [a.foot + (b.foot - a.foot) * t, a.top + (b.top - a.top) * t];
          const back = stepped(foot, top) ? STEP : 0;
          for (
            let d = -terrace.behind - 1;
            d < Math.min(rows[i - 1]!.deep, rows[i]!.deep) - 0.5;
            d += 1.4
          ) {
            const [p, q] = [at(i - 1, d, 0), at(i, d, 0)];
            const y = d < back + 5.8 ? foot - 0.05 : top - 0.15;
            if (sinkAt(ground, p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t)) found = true;
          }
        }
    }
  // Only now the land has its last shape.
  for (const { rows, at } of laid)
    for (const [i, row] of rows.entries()) {
      let out = row.deep;
      while (out < row.deep + 6) {
        const [x, , z] = at(i, out + 1, 0);
        if (clearOf(road, x, z) < 0.4) break;
        out += 1;
      }
      const [x, , z] = at(i, out, 0);
      row.skirt = [out, Math.min(row.top, heightAt(ground, x, z) - 0.15)];
    }
  return laid;
}
const lowOf = ({ foot, top }: { foot: number; top: number }): number =>
  Math.min(foot + LOWER, top - 2);
/** One or two steps for the whole wall, or it would jump. */
const inSteps = (rows: readonly { readonly foot: number; readonly top: number }[]): boolean =>
  rows.filter(({ foot, top }) => stepped(foot, top)).length > rows.length / 2;
const stepped = (foot: number, top: number): boolean => top - foot > LOWER + 5;

export function buildTerraces(laid: readonly LaidTerrace[], lean: boolean): Piece[] {
  const kit = new Kit(lean);
  const roll = dice(1929);
  for (const { rows, at, terrace } of laid) {
    const last = rows.length - 1;
    const outAt = (i: number): V3 => {
      const [a, b] = [at(i, 0, 0), at(i, 1, 0)];
      return [a[0] - b[0], 0, a[2] - b[2]];
    };
    const out = (i: number): V3 => outAt(Math.min(i, last));
    const two = inSteps(rows);
    const low = rows.map((row) => (two ? lowOf(row) : row.top));
    const back = two ? STEP : 0;
    /** Between two piers, `t` of the way, `off` metres behind the face. */
    const between = (i: number, t: number, off: number, y: number): V3 => {
      const [p, q] = [at(i, off, y), at(i + 1, off, y)];
      return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t];
    };
    const quad = (
      stuff: Stuff,
      i: number,
      face: number,
      [t0, t1]: readonly [number, number],
      ys: readonly [number, number, number, number],
    ): void =>
      kit
        .of(stuff)
        .facing(
          [
            between(i, t0, face, ys[0]),
            between(i, t1, face, ys[1]),
            between(i, t1, face, ys[2]),
            between(i, t0, face, ys[3]),
          ],
          out(i),
        );
    for (let i = 0; i < last; i++) {
      const [a, b] = [rows[i]!, rows[i + 1]!];
      const foot = Math.min(a.foot, b.foot);
      const high = Math.min(low[i]!, low[i + 1]!) - foot;
      // An arch: its spring and its crown, as shares of the bay.
      const [t0, t1] = [0.17, 0.83];
      const half = ((t1 - t0) * BAY) / 2;
      const rise = Math.min(half * 0.82, high * 0.3);
      const spring = foot + Math.min(high - rise - 0.8, 3.1);
      const arched = high > 4.4;
      const deep = 0.9;
      const kind = Math.floor(roll() * AWNINGS.length);
      if (!arched) quad(ASHLAR, i, 0, [0, 1], [a.foot - 1, b.foot - 1, low[i + 1]!, low[i]!]);
      else {
        quad(ASHLAR, i, 0, [0, t0], [a.foot - 1, a.foot - 1, low[i]!, low[i]!]);
        quad(ASHLAR, i, 0, [t1, 1], [b.foot - 1, b.foot - 1, low[i + 1]!, low[i + 1]!]);
        const n = lean ? 4 : 10;
        const arc = (k: number): [number, number] => {
          const angle = Math.PI * (1 - k / n);
          return [0.5 + (Math.cos(angle) * (t1 - t0)) / 2, spring + Math.sin(angle) * rise];
        };
        const topAt = (t: number): number => low[i]! + (low[i + 1]! - low[i]!) * t;
        for (let k = 0; k < n; k++) {
          const [p, q] = [arc(k), arc(k + 1)];
          quad(ASHLAR, i, 0, [p[0], q[0]], [p[1], q[1], topAt(q[0]), topAt(p[0])]);
          if (lean) continue;
          kit
            .of(COPING)
            .facing(
              [
                between(i, p[0], 0, p[1]),
                between(i, q[0], 0, q[1]),
                between(i, q[0], deep, q[1]),
                between(i, p[0], deep, p[1]),
              ],
              [0, -1, 0],
            );
          // Voussoirs stand out a little.
          kit
            .of(COPING)
            .bar(
              between(i, p[0], -0.04, p[1] + 0.2),
              between(i, q[0], -0.04, q[1] + 0.2),
              0.16,
              0.4,
            );
        }
        for (const t of [t0, t1]) {
          const inner: V3 = (() => {
            const [p, q] = [between(i, 0.5, 0, 0), between(i, t, 0, 0)];
            return [p[0] - q[0], 0, p[2] - q[2]];
          })();
          kit
            .of(ASHLAR)
            .facing(
              [
                between(i, t, 0, foot - 1),
                between(i, t, deep, foot - 1),
                between(i, t, deep, spring),
                between(i, t, 0, spring),
              ],
              inner,
            );
        }
        const shut = !terrace.shops || kind === 3;
        const behind = shut ? RUBBLE : INSIDE;
        quad(behind, i, deep, [t0, t1], [foot - 1, foot - 1, spring + rise, spring + rise]);
        if (!shut) {
          // A shop: glass in dark frames, light behind it, an awning with a white edge.
          quad(
            PANE,
            i,
            deep - 0.12,
            [t0 + 0.04, 0.43],
            [foot + 0.5, foot + 0.5, foot + 2.7, foot + 2.7],
          );
          quad(
            PANE,
            i,
            deep - 0.12,
            [0.57, t1 - 0.04],
            [foot + 0.5, foot + 0.5, foot + 2.7, foot + 2.7],
          );
          quad(SHADE, i, deep - 0.05, [0.44, 0.56], [foot, foot, foot + 2.5, foot + 2.5]);
          const frame = kit.of(FRAME);
          frame.bar(
            between(i, t0, deep - 0.15, foot + 2.85),
            between(i, t1, deep - 0.15, foot + 2.85),
            0.14,
            0.4,
          );
          if (!lean)
            for (const t of [t0 + 0.02, 0.43, 0.57, t1 - 0.02])
              frame.bar(
                between(i, t, deep - 0.15, foot - 0.1),
                between(i, t, deep - 0.15, foot + 2.8),
                0.12,
              );
          const cloth = [
            between(i, t0, -0.05, foot + 3.15),
            between(i, t1, -0.05, foot + 3.15),
            between(i, t1, -1.5, foot + 2.45),
            between(i, t0, -1.5, foot + 2.45),
          ];
          const shape = kit.of(AWNINGS[kind]!);
          shape.facing(cloth, [0, 1, 0]);
          shape.facing(cloth, [0, -1, 0]);
          const edge = [
            between(i, t0, -1.5, foot + 2.2),
            between(i, t1, -1.5, foot + 2.2),
            between(i, t1, -1.5, foot + 2.45),
            between(i, t0, -1.5, foot + 2.45),
          ];
          kit.of(AWNINGS[1]!).facing(edge, out(i));
        }
      }
      // The paving on the step and on top.
      const flat = (y0: number, y1: number, from: number, to: number): void =>
        kit
          .of(FLAGS)
          .facing(
            [at(i, from, y0), at(i + 1, from, y1), at(i + 1, to, y1), at(i, to, y0)],
            [0, 1, 0],
          );
      if (two) {
        flat(low[i]!, low[i + 1]!, 0, STEP + 0.1);
        quad(RUBBLE, i, STEP, [0, 1], [low[i]! - 0.3, low[i + 1]! - 0.3, b.top, a.top]);
        // Courses every few metres, tall windows of the vaults behind, plants that hang over the edge.
        const tall = Math.min(a.top - low[i]!, b.top - low[i + 1]!);
        const base = Math.max(low[i]!, low[i + 1]!);
        const storeys = Math.floor((tall - 1.2) / 5.4);
        for (let k = 0; k < storeys; k++) {
          const y = base + 1.3 + k * 5.4;
          if (k)
            kit
              .of(COPING)
              .bar(at(i, STEP - 0.1, y - 0.9), at(i + 1, STEP - 0.1, y - 0.9), 0.3, 0.26);
          const [w0, w1] = [0.36, 0.64];
          const arc: V3[] = Array.from({ length: lean ? 4 : 9 }, (_, j, n = lean ? 3 : 8) => {
            const angle = (Math.PI * j) / n;
            return between(
              i,
              0.5 + 0.14 * Math.cos(angle),
              STEP - 0.06,
              y + 2.4 + 0.95 * Math.sin(angle),
            );
          });
          const hole = [between(i, w0, STEP - 0.06, y), between(i, w1, STEP - 0.06, y), ...arc];
          kit.of(roll() < 0.3 ? INSIDE : SHADE).facing(hole, out(i));
          if (lean) continue;
          kit
            .of(COPING)
            .bars([between(i, w1, STEP - 0.1, y), ...arc, between(i, w0, STEP - 0.1, y)], 0.3, 0.3);
          kit
            .of(COPING)
            .bar(
              between(i, w0 - 0.04, STEP - 0.2, y - 0.1),
              between(i, w1 + 0.04, STEP - 0.2, y - 0.1),
              0.5,
              0.22,
              true,
            );
          for (const t of [0.43, 0.5, 0.57])
            kit
              .of(FRAME)
              .bar(between(i, t, STEP - 0.1, y), between(i, t, STEP - 0.1, y + 3.1), 0.07);
        }
        for (let k = 0; k < (lean ? 3 : 14); k++) {
          const t = roll();
          const clump = 0.5 + 0.5 * Math.sin((i + t) * 0.8);
          if (roll() > clump) continue;
          const y = a.top + (b.top - a.top) * t;
          const [hang, broad] = [0.8 + 5 * roll() ** 2 * clump, 0.05 + 0.05 * roll()];
          const leaves = [
            between(i, t - broad, STEP - 0.34, y + 0.15),
            between(i, t + broad, STEP - 0.34, y + 0.15),
            between(i, t + broad * 0.7, STEP - 0.2, y - hang * 0.7),
            between(i, t + broad * 0.1, STEP - 0.12, y - hang),
            between(i, t - broad * 0.8, STEP - 0.2, y - hang * 0.6),
          ];
          kit.of(IVY[k % 3]!).facing(leaves, out(i));
        }
      }
      kit
        .of(FLAGS)
        .facing(
          [
            at(i, back, a.top),
            at(i + 1, back, b.top),
            at(i + 1, b.deep, b.top),
            at(i, a.deep, a.top),
          ],
          [0, 1, 0],
        );
      if (a.skirt[0] > a.deep && b.skirt[0] > b.deep)
        kit
          .of(FLAGS)
          .facing(
            [
              at(i, a.deep, a.top),
              at(i + 1, b.deep, b.top),
              at(i + 1, ...b.skirt),
              at(i, ...a.skirt),
            ],
            [0, 1, 0],
          );
      const rails: [number, number, number][] = two
        ? [
            [low[i]!, low[i + 1]!, 0],
            [a.top, b.top, STEP],
          ]
        : [[a.top, b.top, 0]];
      for (const [y0, y1, off] of rails) {
        const coping = kit.of(COPING);
        const line = (y: number, o: number): [V3, V3] => [
          at(i, off + o, y0 + y),
          at(i + 1, off + o, y1 + y),
        ];
        coping.bar(...line(-0.2, -0.06), 0.5, 0.4);
        coping.bar(...line(1, 0.06), 0.3, 0.15);
        const posts = lean ? 5 : 14;
        for (let k = 0; k < posts; k++) {
          const t = k / posts;
          const y = y0 + (y1 - y0) * t;
          coping.bar(
            between(i, t, off + 0.06, y),
            between(i, t, off + 0.06, y + 0.95),
            k ? 0.15 : 0.44,
          );
        }
      }
    }
    // Piers from bottom to top, and the ends of the wall.
    for (let i = 0; i <= last; i++) {
      const { foot, top } = rows[i]!;
      kit.of(ASHLAR).bar(at(i, -0.1, foot - 1), at(i, -0.1, low[i]! - 0.3), 0.95, 0.55);
      if (two)
        kit.of(ASHLAR).bar(at(i, STEP - 0.08, low[i]!), at(i, STEP - 0.08, top - 0.3), 0.8, 0.45);
    }
    for (const [i, way] of [
      [0, 1],
      [last, -1],
    ] as const) {
      const { foot, top } = rows[i]!;
      const [p, q] = [at(i, 0, 0), at(i + way, 0, 0)];
      const away: V3 = [p[0] - q[0], 0, p[2] - q[2]];
      const side = kit.of(RUBBLE);
      side.facing(
        [
          at(i, 0, foot - 4),
          at(i, rows[i]!.deep, foot - 4),
          at(i, rows[i]!.deep, low[i]!),
          at(i, 0, low[i]!),
        ],
        away,
      );
      if (two)
        side.facing(
          [
            at(i, STEP, low[i]!),
            at(i, rows[i]!.deep, low[i]!),
            at(i, rows[i]!.deep, top),
            at(i, STEP, top),
          ],
          away,
        );
    }
  }
  return kit.pieces();
}

export function addPieces(engine: Engine, pieces: readonly Piece[], castsShadow = true): void {
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  for (const { stuff, ...mesh } of pieces) {
    const { surface, repeat: _, ...as } = stuff;
    engine.addBatch({
      mesh: engine.addMesh(mesh),
      material: engine.addMaterial({ ...as, layer: surface ? SURFACES[surface]! : -1 }),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow,
    });
  }
}
export const createTerraces = (engine: Engine, laid: readonly LaidTerrace[]): void =>
  addPieces(engine, buildTerraces(laid, isLean(engine.context.quality.tier)));
