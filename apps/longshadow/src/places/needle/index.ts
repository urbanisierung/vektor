/**
 * The Needle: a spire of rock outside, a clock tower inside. The rock is one skin over the simulation's bands, never more
 * than half a metre away from them, so that hands and feet meet what the eye sees.
 */
import { runNow, type Steps } from "../../steps";
import type { Engine } from "@vektor/engine";
import { Place, type Valley } from "@vektor/longshadow-wasm";
import { add, type Sim, scale, unit, type V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { EAST } from "../kit/east";
import { Site } from "../kit";
import { type Block, blocksOf, type Dress, dress, noise, timber, underground } from "../kit/ruin";
import type { Stock } from "../kit/stock";
import { createWorks } from "./works";

/** Roles in crates/longshadow/src/places/needle.rs. */
const Role = {
  shell: 0,
  stair: 1,
  landing: 2,
  home: 3,
  hall: 4,
  pier: 5,
  dial: 6,
  crown: 7,
  ring: 8,
  furniture: 9,
  works: 10,
  foot: 11,
} as const;

const DRESS: Readonly<Record<number, Dress>> = {
  [Role.shell]: { as: "masonry", stuff: "ashlar", round: 0.12, rough: 0.05, cell: 0.9 },
  [Role.stair]: { as: "stairs", stuff: "ashlar" },
  [Role.landing]: { as: "masonry", stuff: "ashlar", round: 0.05, rough: 0.02 },
  [Role.home]: { as: "boards", stuff: "wood" },
  [Role.hall]: { as: "masonry", stuff: "paving", round: 0.05, rough: 0.015, cell: 1.6 },
  [Role.pier]: { as: "masonry", stuff: "ashlar", round: 0.14, rough: 0.05 },
  [Role.dial]: { as: "nothing" },
  [Role.crown]: { as: "rock", stuff: "crag" },
  [Role.ring]: { as: "rock", stuff: "crag", cell: 0.35, rough: 0.05 },
  [Role.furniture]: { as: "nothing" },
  [Role.works]: { as: "timber", stuff: "bronze" },
  [Role.foot]: { as: "rock", stuff: "crag" },
};

/** As in needle.rs. */
const HALL = 119.55;
const CEILING = 132;
const BANDS = 12;
const TALL = HALL / BANDS;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
function outer(h: number): readonly [number, number] {
  const t = 1 - Math.min(1, Math.max(0, h / HALL));
  const foot = t * t * t;
  return [lerp(8.6, 10.4, t) + 4.6 * foot, lerp(12, 14, t) + 6 * foot];
}

interface Hole {
  /** Side of the wall: 1 east, -1 west, 0 south. */
  side: number;
  min: readonly [number, number];
  max: readonly [number, number];
}

/** Openings of the simulation's shell, along the wall and up. */
function holes(): Hole[] {
  const found: Hole[] = [{ side: 0, min: [-1.6, -9], max: [1.6, 4.4] }];
  for (let b = 3; b < 11; b++) {
    const c = 2.6 * Math.sin(b * 1.35) - 0.6;
    found.push({ side: -1, min: [c - 0.9, b * TALL], max: [c + 0.9, (b + 1) * TALL] });
  }
  for (const i of [17, 16]) {
    const y = (i >> 1) * 11.3 + (i % 2) * 6.55;
    const z = i % 4 === 0 || i % 4 === 3 ? 7 : -7;
    found.push({ side: 1, min: [z - 1.3, y], max: [z + 1.3, y + 3] });
  }
  return found;
}

/** Half the width of the rock: between the bands, which are boxes, and a straight line. */
function around(y: number): readonly [number, number] {
  const h = Math.max(0, y);
  const [a, b] = [outer(h), outer(Math.floor(h / TALL) * TALL)];
  return [lerp(a[0], b[0], 0.4), lerp(a[1], b[1], 0.4)];
}

/** The rock outside, from below the ground to the hall's floor. */
function skin(stock: Stock, base: V3, step: number): void {
  const openings = holes();
  // Once around: corners rounded a little, a point at least every `step` metres.
  const outline: { p: readonly [number, number]; n: V3; side: number }[] = [];
  const [w, d] = [1, 1];
  const along = (from: V3, to: V3, n: V3, side: number, long: number): void => {
    const count = Math.max(3, Math.round(long / step));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      outline.push({
        p: [lerp(from[0], to[0], t) * w, lerp(from[2], to[2], t) * d],
        n: n,
        side,
      });
    }
  };
  along([-1, 0, 1], [1, 0, 1], [0, 0, 1], 0, 20);
  along([1, 0, 1], [1, 0, -1], [1, 0, 0], 1, 26);
  along([1, 0, -1], [-1, 0, -1], [0, 0, -1], 2, 20);
  along([-1, 0, -1], [-1, 0, 1], [-1, 0, 0], -1, 26);
  outline.push({ ...outline[0]!, side: outline.at(-1)!.side });

  const low = -5;
  const rows = Math.ceil((HALL + 0.4 - low) / step);
  const point = (r: number, i: number, deep = 0): V3 => {
    const y = low + r * step;
    const o = outline[i]!;
    const [ox, oz] = around(y);
    // Corners pulled in where both are at their end.
    const corner = Math.max(0, Math.abs(o.p[0]) + Math.abs(o.p[1]) - 1.8) / 0.2;
    const from: V3 = [o.p[0] * (ox - 0.55 * corner), y, o.p[1] * (oz - 0.55 * corner)];
    const out = unit([
      o.p[0] * (Math.abs(o.p[0]) > 0.98 ? 1 : 0),
      0,
      o.p[1] * (Math.abs(o.p[1]) > 0.98 ? 1 : 0),
    ]);
    // Upright ribs that wander, ledges, grain.
    const q: V3 = [from[0], y, from[2]];
    const rib = 1 - Math.abs(noise([q[0] * 0.42, y * 0.05, q[2] * 0.42]));
    const fine = 1 - Math.abs(noise([q[0] * 1.1 + 7, y * 0.16, q[2] * 1.1]));
    const ledge = noise([q[0] * 0.12, y * 0.55 + 0.1 * q[0], q[2] * 0.12]);
    const push = 0.7 * rib * rib + 0.25 * fine * fine + 0.25 * ledge - 0.35 - deep;
    return add(from, scale(out, push));
  };
  const open = (r: number, i: number): boolean => {
    const a = outline[i]!;
    const y = low + (r + 0.5) * step;
    const [ox, oz] = outer(Math.max(0, y));
    const b = outline[i + 1]!;
    const across = a.side === 0 ? ((a.p[0] + b.p[0]) / 2) * ox : ((a.p[1] + b.p[1]) / 2) * oz;
    const edge = step * 0.35;
    return openings.some(
      (h) =>
        h.side === a.side &&
        across > h.min[0] - edge &&
        across < h.max[0] + edge &&
        y > h.min[1] - edge &&
        y < h.max[1] + edge,
    );
  };
  const wide = outline.length;
  const points = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: wide }, (_p, i) => point(r, i)),
  );
  const normal = (r: number, i: number): V3 => {
    const ring = wide - 1;
    const a = points[r]![(i + 1) % ring]!;
    const b = points[r]![(i - 1 + ring) % ring]!;
    const c = points[Math.min(rows, r + 1)]![i]!;
    const e = points[Math.max(0, r - 1)]![i]!;
    const [u, v]: [V3, V3] = [
      [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      [c[0] - e[0], c[1] - e[1], c[2] - e[2]],
    ];
    return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  };
  const vertices: number[] = [];
  const indices: number[] = [];
  const put = (p: V3, n: V3): number => {
    vertices.push(...add(base, p), ...n, 0, 0);
    return vertices.length / 8 - 1;
  };
  for (let r = 0; r <= rows; r++) for (let i = 0; i < wide; i++) put(points[r]![i]!, normal(r, i));
  const inward = (r: number, i: number): V3 => point(r, i, 1.3);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < wide - 1; i++) {
      if (open(r, i)) continue;
      const a = r * wide + i;
      const b = a + wide;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
      // The thickness of the rock around an opening.
      const sides: [boolean, [number, number], [number, number]][] = [
        [i > 0 && open(r, i - 1), [r + 1, i], [r, i]],
        [i < wide - 2 && open(r, i + 1), [r, i + 1], [r + 1, i + 1]],
        [r > 0 && open(r - 1, i), [r, i], [r, i + 1]],
        [r < rows - 1 && open(r + 1, i), [r + 1, i + 1], [r + 1, i]],
      ];
      for (const [there, p, q] of sides) {
        if (!there) continue;
        const [p0, q0] = [points[p[0]]![p[1]]!, points[q[0]]![q[1]]!];
        const [p1, q1] = [inward(...p), inward(...q)];
        const u: V3 = [q0[0] - p0[0], q0[1] - p0[1], q0[2] - p0[2]];
        const v: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const n = unit([
          v[1] * u[2] - v[2] * u[1],
          v[2] * u[0] - v[0] * u[2],
          v[0] * u[1] - v[1] * u[0],
        ]);
        const s = put(p0, n);
        put(q0, n);
        put(q1, n);
        put(p1, n);
        indices.push(s, s + 3, s + 2, s, s + 2, s + 1);
      }
    }
  stock.stand([0, 0, 0], 0).mesh({
    vertices: new Float32Array(vertices),
    indices: new Uint32Array(indices),
  });
}

/** Two boxes' worth of life on each landing: a bed, a table for two, a cradle. By the order of the solids. */
function furnish(site: Site, blocks: readonly Block[]): void {
  const wood = site.stock("wood");
  const linen = site.stock("linen");
  const part = (b: Block, half: V3, shift: V3): void => timber(wood, b, half, shift, 1);
  const things = blocks.filter((b) => b.role === Role.furniture);
  things.forEach((b, i) => {
    const [w, h, d] = b.half;
    const seat = i === 3 || i === 4 || i === 6;
    if (i === 0) {
      // The bed, made for twenty-three years: posts, a frame, a blanket folded back.
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          part(b, [0.04, h + 0.12, 0.04], [x * (w - 0.04), 0.1, z * (d - 0.04)]);
      part(b, [w, 0.08, d], [0, -0.06, 0]);
      const c = add(b.at, [0, h - 0.06, 0]);
      linen.stand(c, 0).box([0.05, 0, 0], [2 * w - 0.2, 0.2, 2 * d - 0.1], 1, 0.06);
      linen.box([-w + 0.28, 0.13, 0], [0.36, 0.12, 0.6], 1, 0.05);
      linen.box([0.3, 0.11, 0], [2 * w - 0.9, 0.04, 2 * d - 0.02], 1, 0.015);
    } else if (i === 1) {
      part(b, [w, h - 0.05, d], [0, -0.05, 0]);
      part(b, [w + 0.03, 0.04, d + 0.03], [0, h - 0.04, 0]);
      for (const x of [-0.6, 0.6])
        site
          .stock("iron")
          .stand(b.at, 0)
          .box([x * w, 0.02, 0], [0.05, 2 * h, 2 * d + 0.02], 1, 0.005);
    } else if (i === 2) {
      part(b, [w, 0.03, d], [0, h - 0.03, 0]);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) part(b, [0.035, h, 0.035], [x * (w - 0.1), -0.02, z * (d - 0.1)]);
      // Laid for two: plates, cups, the candle between them.
      const top = b.at[1] + h;
      for (const x of [-0.5, 0.5]) {
        const at: V3 = [b.at[0] + x, top, b.at[2]];
        site
          .stock("linen")
          .stand(at, 0)
          .lathe(
            [0, 0, 0],
            [
              [0, 0.001],
              [0, 0.09],
              [0.018, 0.13],
              [0.014, 0.001],
            ],
            18,
            1,
          );
        site
          .stock("iron")
          .stand(at, 0)
          .lathe(
            [0.05, 0, 0.2],
            [
              [0, 0.001],
              [0, 0.035],
              [0.1, 0.042],
              [0.1, 0.034],
              [0.02, 0.001],
            ],
            12,
            1,
          );
      }
      site
        .stock("linen")
        .stand([b.at[0], top, b.at[2]], 0)
        .lathe(
          [0, 0, 0],
          [
            [0, 0.02],
            [0.11, 0.02],
            [0.115, 0.001],
          ],
          10,
          1,
        );
    } else if (seat) {
      part(b, [w, 0.025, d], [0, h - 0.025, 0]);
      const back = i === 4 ? 1 : -1;
      for (const x of [-1, 1])
        for (const z of [-1, 1]) part(b, [0.025, h, 0.025], [x * (w - 0.03), 0, z * (d - 0.03)]);
      for (const z of [-1, 1])
        part(b, [0.022, 0.24, 0.022], [back * (w - 0.03), h + 0.24, z * (d - 0.03)]);
      for (const y of [0.2, 0.4]) part(b, [0.014, 0.045, d - 0.03], [back * (w - 0.03), h + y, 0]);
    } else {
      // The cradle: open on top, on two rockers, never used.
      part(b, [w, 0.03, d - 0.06], [0, -h * 0.3, 0]);
      for (const z of [-1, 1]) part(b, [w, h * 0.55, 0.016], [0, h * 0.2, z * (d - 0.02)]);
      for (const x of [-1, 1]) {
        part(b, [0.018, h * 0.75, d], [x * (w - 0.02), h * 0.3, 0]);
        for (let k = 0; k < 6; k++) {
          const at = (t: number): V3 => {
            const a = (t / 6 - 0.5) * 1.7;
            return [
              b.at[0] + x * (w - 0.1),
              b.at[1] - h + 0.03 + 0.16 * (1 - Math.cos(a)),
              b.at[2] + Math.sin(a) * 0.5,
            ];
          };
          wood.stand([0, 0, 0], 0).beam(at(k), at(k + 1), 0.04, 0.05, 1);
        }
      }
      linen.stand(b.at, 0).box([0, -h * 0.1, 0], [2 * w - 0.12, 0.16, 2 * d - 0.12], 1, 0.05);
    }
  });
}

export const createNeedle = (engine: Engine, sim: Sim, valley: Valley): Part =>
  runNow(buildNeedle(engine, sim, valley));

export function* buildNeedle(engine: Engine, sim: Sim, valley: Valley): Steps<Part> {
  const blocks = blocksOf(sim.solids, Place.needle);
  const floor = blocks.find((b) => b.role === Role.hall)!;
  const base: V3 = [0, floor.at[1] + floor.half[1] - HALL, 0];
  const deep = underground(valley);
  // The bands' outer sides lie behind the skin.
  const [ix, iz] = [6.6, 8];
  const back = (p: V3): boolean => {
    const y = p[1] - base[1];
    const reach = y > 1 && y < HALL - 1 ? 1.3 : 9;
    return deep(p) || Math.abs(p[0]) > ix + reach || Math.abs(p[2]) > iz + reach;
  };

  // Outside, seen from the whole valley.
  const rock = new Site(engine, add(base, [0, 60, 0]), EAST, 260);
  skin(rock.stock("crag", "near"), base, 0.62);
  yield;
  skin(rock.stock("crag", "far"), base, 2.6);
  yield;
  const outside = new Set<number>([Role.crown, Role.foot, Role.ring]);
  dress(
    rock,
    blocks.filter((b) => outside.has(b.role)),
    DRESS,
    deep,
  );
  yield* rock.finishing();

  // The bands reach into each other a little: no light between them.
  const whole = blocks.map((b): Block => {
    const [w, h, d] = b.half;
    return b.role === Role.shell ? { ...b, half: [w, h + 0.15, d] } : b;
  });
  // Inside, in three storeys, each drawn only near by.
  for (let part = 0; part < 3; part++) {
    yield;
    const [low, high] = [part * 44 - 8, part === 2 ? 200 : part * 44 + 36];
    const inside = new Site(engine, add(base, [0, (part + 0.4) * 44, 0]), EAST, 110);
    const own = whole.filter((b) => {
      const y = b.at[1] - base[1];
      return !outside.has(b.role) && y >= low && y < high;
    });
    dress(inside, own, DRESS, back);
    if (part === 0) furnish(inside, blocks);
    yield* inside.finishing();
  }
  return createWorks(engine, sim, { base, hall: HALL, ceiling: CEILING });
}
