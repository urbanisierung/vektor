/**
 * An old banked oval that nobody races on any more: a trough of weathered concrete between the trees that crosses the road once on a
 * bridge. A circuit's file gives its line; heights come from the land, which carries it on a low bank where it climbs to the bridge.
 */
import type { Road } from "@vektor/formula-wasm";
import { type P2, Shape, type V3 } from "@vektor/shell/shape";
import type { Ground } from "../part";
import { clearOf, heightAt, Taken } from "./ground";
import { cast, paint, type Piece, type Stuff } from "./kit";

export interface Banking {
  /** x and z of its inner edge, driven clockwise as seen from above. */
  readonly line: readonly (readonly number[])[];
  /** Metres along the road where it passes over it. */
  readonly over: number;
}
/** A line across it. */
export interface Row {
  /** Metres along it. */
  t: number;
  /** The inner edge of the slab. */
  x: number;
  y: number;
  z: number;
  /** Level, away from the inside of the bend. */
  out: P2;
  /** 0 flat, 1 as steep as it gets. */
  bank: number;
}
export interface Laid {
  rows: Row[];
  /** The road's `s`; from abutment to abutment and from column to column, metres along the oval. */
  crossing: { s: number; at: number; from: number; to: number; columns: readonly [number, number] };
}

const STEP = 4;
export const WIDE = 10.4;
/** Free height over the road. */
export const OVER = 6.3;
/** From the slab's inner edge down to the lowest beam. */
const BEAMS = 1.15;
/** Metres on each side over which it climbs to the bridge. */
const CLIMB = 220;
/** Of the earth beside it. */
const [FALLS, RISES] = [0.5, 0.6];

/** Height of the slab over its inner edge, `w` metres further out: it bends up like a shell. */
export const lift = (w: number, bank: number): number =>
  w <= 0 ? 0 : bank * w * (0.14 + 0.034 * w);

const smooth = (t: number): number => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};
/** Means over a bell of `sigma` samples; the ends hold. */
function soften(values: readonly number[], sigma: number): number[] {
  const reach = Math.ceil(sigma * 2.5);
  const bell = Array.from({ length: 2 * reach + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - reach) / sigma) ** 2),
  );
  const last = values.length - 1;
  return values.map((_, i) => {
    let [sum, weight] = [0, 0];
    bell.forEach((b, k) => {
      const at = i + k - reach;
      if (at < 0 || at > last) return;
      sum += values[at]! * b;
      weight += b;
    });
    return sum / weight;
  });
}

const even = (x: readonly number[], z: readonly number[], step: number) => {
  const out = { x: [x[0]!], z: [z[0]!] };
  let left = step;
  for (let i = 1; i < x.length; i++) {
    const [dx, dz] = [x[i]! - x[i - 1]!, z[i]! - z[i - 1]!];
    const long = Math.hypot(dx, dz);
    let at = left;
    for (; at <= long; at += step) {
      out.x.push(x[i - 1]! + (dx * at) / long);
      out.z.push(z[i - 1]! + (dz * at) / long);
    }
    left = at - long;
  }
  return out;
};

/** Even steps along a line that is rounded where its points are. */
function trace(line: Banking["line"]): { x: number[]; z: number[] } {
  const fine = even(
    line.map((p) => p[0]!),
    line.map((p) => p[1]!),
    2,
  );
  return even(soften(fine.x, 16), soften(fine.z, 16), STEP);
}

function lay(road: Road, ground: Ground, { line, over }: Banking): Laid {
  const { x, z } = trace(line);
  const n = x.length;
  const turn = x.map((_, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
    return Math.atan2(z[b]! - z[a]!, x[b]! - x[a]!);
  });
  const bends = turn.map((_, i) => {
    const [a, b] = [Math.max(0, i - 3), Math.min(n - 1, i + 3)];
    const by = turn[b]! - turn[a]!;
    return Math.abs(Math.atan2(Math.sin(by), Math.cos(by))) / ((b - a) * STEP);
  });
  // A bend of 320 m counts whole; it ends in flat ground, so that nobody sees a cut.
  const banks = soften(
    bends.map((v, i) => (Math.min(i, n - 1 - i) < 8 ? 0 : smooth(v * 480 - 0.25))),
    6,
  );
  const rows = x.map((_, i): Row => ({
    t: i * STEP,
    x: x[i]!,
    y: 0,
    z: z[i]!,
    out: [Math.sin(turn[i]!), -Math.cos(turn[i]!)],
    bank: banks[i]!,
  }));
  const low = soften(
    rows.map((r) => {
      const of = [0, 0.5, 1].map((k) =>
        heightAt(ground, r.x + r.out[0] * WIDE * k, r.z + r.out[1] * WIDE * k),
      );
      return of.reduce((sum, h) => sum + h, 0) / 3 + 0.16;
    }),
    24,
  );
  const [cx, cy, cz] = road.at([over, 0]) as unknown as V3;
  const far = (r: Row): number =>
    Math.hypot(r.x + r.out[0] * (WIDE / 2) - cx, r.z + r.out[1] * (WIDE / 2) - cz);
  const at = rows.reduce((best, r) => (far(r) < far(best) ? r : best)).t;
  // The first line across it, going away from the road, that is clear of both walls all along.
  const clear = (way: 1 | -1): number => {
    for (let t = at; ; t += way) {
      const r = rowAt(rows, t);
      const free = [0, 0.25, 0.5, 0.75, 1].every(
        (k) => clearOf(road, r.x + r.out[0] * WIDE * k, r.z + r.out[1] * WIDE * k) > 2,
      );
      if (free) return t;
    }
  };
  const columns = [clear(-1), clear(1)] as const;
  const needs = cy + 0.4 + OVER + BEAMS;
  rows.forEach((r, i) => {
    const off = Math.max(0, Math.abs(r.t - at) - 30);
    r.y = low[i]! + Math.max(0, needs - low[i]!) * smooth(1 - off / CLIMB);
  });
  return {
    rows,
    crossing: { s: over, at, columns, from: columns[0] - 9, to: columns[1] + 9 },
  };
}

function rowAt(rows: readonly Row[], t: number): Row {
  const f = Math.min(rows.length - 1.001, Math.max(0, t / STEP));
  const i = Math.floor(f);
  const [a, b] = [rows[i]!, rows[i + 1]!];
  const mix = (p: number, q: number): number => p + (q - p) * (f - i);
  return {
    t,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    out: [mix(a.out[0], b.out[0]), mix(a.out[1], b.out[1])],
    bank: mix(a.bank, b.bank),
  };
}

const laid = new WeakMap<Ground["heights"], Laid>();
export const bankingIn = (ground: Ground): Laid | undefined => laid.get(ground.heights);

/** For `prepare` of ground.ts: shapes the land under and beside it. `free` as there: 0 where the road has a say. */
export function bed(
  road: Road,
  ground: Ground,
  banking: Banking,
  taken: Uint8Array,
  free: Float32Array,
): void {
  const { side, spacing, heights } = ground;
  const made = lay(road, ground, banking);
  laid.set(heights, made);
  const half = ((side - 1) * spacing) / 2;
  const low = new Map<number, number>();
  const high = new Map<number, number>();
  const { from, to } = made.crossing;
  const reach = 26;
  for (const r of made.rows) {
    const bridge = r.t > from && r.t < to;
    const middle = [r.x + r.out[0] * (WIDE / 2), r.z + r.out[1] * (WIDE / 2)] as const;
    const range = (v: number): [number, number] => [
      Math.max(0, Math.ceil((v - reach + half) / spacing)),
      Math.min(side - 1, Math.floor((v + reach + half) / spacing)),
    ];
    const [[i0, i1], [k0, k1]] = [range(middle[0]), range(middle[1])];
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const [dx, dz] = [i * spacing - half - r.x, k * spacing - half - r.z];
        const w = dx * r.out[0] + dz * r.out[1];
        const along = Math.abs(dx * -r.out[1] + dz * r.out[0]);
        const beside = Math.max(-w, w - WIDE, 0);
        const off = Math.hypot(Math.max(0, beside - 1.5), Math.max(0, along - STEP / 2));
        const o = k * side + i;
        if (beside < 2.2 && along < STEP && (!bridge || free[o]! > 0)) taken[o] = Taken.built;
        // Under the bridge the land stays as it is.
        if (bridge) continue;
        const y = r.y - 0.35;
        low.set(o, Math.max(low.get(o) ?? -1e9, y - off * FALLS));
        high.set(o, Math.min(high.get(o) ?? 1e9, y + off * RISES));
      }
  }
  for (const [o, least] of low) {
    const now = heights[o]!;
    // Where it climbs, neighbours ask for a little more and less: the lower one counts.
    const goal = Math.min(Math.max(now, least), high.get(o)!);
    heights[o] = now + (goal - now) * free[o]!;
  }
}

const OLD: Stuff = { ...cast([0.33, 0.295, 0.235]), repeat: [8, 8] };
const DAMP: Stuff = { ...cast([0.17, 0.165, 0.11]), repeat: [8, 8] };
const RUST = paint([0.17, 0.075, 0.035], 0.9);
/** Metres of it in one mesh, so that what is out of sight is not drawn. */
const PART = 320;

/** 0..1, the same for the same slab. */
const chance = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const point = (r: Row, w: number, up = 0): V3 => [
  r.x + r.out[0] * w,
  r.y + lift(w, r.bank) + up,
  r.z + r.out[1] * w,
];

export function piecesOf({ rows, crossing }: Laid, ground: Ground, lean: boolean): Piece[] {
  const out: Piece[] = [];
  const every = lean ? 2 : 1;
  const across = lean ? [0, 2.6, 5.2, 7.8, WIDE] : [0, 1.5, 3, 4.5, 6, 7.5, 9, WIDE];
  const kept = rows.filter((_, i) => i % every === 0);
  const each = Math.round(PART / (STEP * every));
  for (let first = 0; first < kept.length - 1; first += each) {
    const part = kept.slice(first, first + each + 1);
    const [old, damp, rust] = [OLD, DAMP, RUST].map((s) => new Shape(s.repeat)) as [
      Shape,
      Shape,
      Shape,
    ];
    for (const [i, r] of part.entries()) {
      const next = part[i + 1];
      if (!next) break;
      const inward: V3 = [-r.out[0], 0, -r.out[1]];
      const outward: V3 = [r.out[0], 0, r.out[1]];
      const id = Math.floor(r.t / 8);
      const bridge = r.t > crossing.from - STEP && r.t < crossing.to + STEP;
      // The slab, some of it damp: along the foot, under trees, in runs down the bank.
      for (let k = 1; k < across.length; k++) {
        const [a, b] = [across[k - 1]!, across[k]!];
        const wet = chance(id, k > 4 ? 9 : 1) < (k === 1 ? 0.5 : 0.17);
        (wet ? damp : old).grid(
          [
            [point(r, a), point(r, b)],
            [point(next, a), point(next, b)],
          ].toReversed(),
          (row, c) => [(row ? r.t : next.t) / 8, (c ? b : a) / 8],
        );
      }
      const foot = (at: Row, w: number): number =>
        bridge
          ? at.y + lift(w, at.bank) - 0.95
          : Math.min(
              at.y - 0.6,
              heightAt(ground, at.x + at.out[0] * w, at.z + at.out[1] * w) - 0.4,
            );
      const wall = (w: number, top: number, faces: V3): void => {
        const [p, q] = [point(r, w, top), point(next, w, top)];
        old.facing([p, q, [q[0], foot(next, w), q[2]], [p[0], foot(r, w), p[2]]], faces);
      };
      // Edges: a low wall on top of the bank, and on the bridge on both sides.
      const lip = r.bank > 0.12 || bridge;
      const edge = (w: number, thick: number, up: number, back: V3, front: V3): void => {
        const [a, b] = [point(r, w), point(next, w)];
        const [c, d] = [w + thick, w + thick].map((v, n) => {
          const at = n ? next : r;
          return [at.x + at.out[0] * v, (n ? b : a)[1], at.z + at.out[1] * v] as V3;
        }) as [V3, V3];
        const high = (p: V3): V3 => [p[0], p[1] + up, p[2]];
        // Rain has run down it for a lifetime.
        const face = chance(Math.floor(r.t / 4), back === outward ? 7 : 8) < 0.42 ? damp : old;
        face.facing([a, b, high(b), high(a)], front);
        face.facing([high(a), high(b), high(d), high(c)], [0, 1, 0]);
        face.facing(
          [high(c), high(d), [d[0], foot(next, w), d[2]], [c[0], foot(r, w), c[2]]],
          back,
        );
      };
      if (lip) edge(WIDE, 0.35, 0.45, outward, inward);
      else wall(WIDE, 0, outward);
      if (bridge) edge(0, -0.3, 0.8, inward, outward);
      else wall(0, 0, inward);
      // A bent rail on posts, long rusted, and buttresses behind the wall.
      if (r.bank > 0.3 || bridge) {
        const [a, b] = [point(r, WIDE + 0.17, 0.45), point(next, WIDE + 0.17, 0.45)];
        const wild = (n: number): number => (chance(n, 5) - 0.5) * 0.09;
        if (chance(id, 3) > 0.12 || bridge)
          for (const h of lean ? [0.62] : [0.36, 0.72])
            rust.bar(
              [a[0], a[1] + h + wild(r.t), a[2]],
              [b[0], b[1] + h + wild(next.t), b[2]],
              0.07,
              0.13,
            );
        if (!lean) rust.bar([a[0], a[1] - 0.05, a[2]], [a[0], a[1] + 0.8, a[2]], 0.09);
      }
      if (!lean && !bridge && r.bank > 0.35 && i % 2 === 0) {
        const top = point(r, WIDE + 0.35, -0.5);
        const [bottom, deep] = [foot(r, WIDE), 0.5 + 1.5 * r.bank];
        const lies: V3 = [top[0] + r.out[0] * deep, bottom, top[2] + r.out[1] * deep];
        const way: V3 = [-r.out[1] * 0.25, 0, r.out[0] * 0.25];
        const [f, g] = [1, -1].map((k) =>
          [top, [top[0], bottom, top[2]] as V3, lies].map((p): V3 => [
            p[0] + way[0] * k,
            p[1],
            p[2] + way[2] * k,
          ]),
        ) as [V3[], V3[]];
        old.facing(f, way);
        old.facing(g, [-way[0], 0, -way[2]]);
        old.facing([f[0]!, g[0]!, g[2]!, f[2]!], outward);
      }
      if (!bridge) continue;
      // Ribs on its faces, as the wall has buttresses.
      for (const [w, faces] of [
        [WIDE + 0.35, 1],
        [-0.3, -1],
      ] as const) {
        const inner = faces > 0 ? WIDE : 0;
        const [x, , z] = point(r, w + 0.14 * faces);
        const [high, low] = [r.y + lift(inner, r.bank) + (faces > 0 ? 0.35 : 0.7), foot(r, inner)];
        old.bar([x, low, z], [x, high, z], 0.42, 0.42, true);
      }
      // Underneath: the slab's lower face, and beams that run along.
      damp.facing(
        [point(r, 0, -0.4), point(next, 0, -0.4), point(next, WIDE, -0.4), point(r, WIDE, -0.4)],
        [0, -1, 0],
      );
      for (const w of [0.6, 3.6, 6.7, 9.7])
        old.bar(point(r, w, -0.75), point(next, w, -0.75), 0.55, 0.8);
    }
    for (const [shape, stuff] of [
      [old, OLD],
      [damp, DAMP],
      [rust, RUST],
    ] as const)
      if (shape.triangles) out.push({ stuff, ...shape.build() });
  }

  // What carries the bridge.
  const old = new Shape(OLD.repeat);
  for (const t of crossing.columns) {
    const r = rowAt(rows, t);
    const yaw = Math.atan2(-r.out[1], r.out[0]);
    old.bar(point(r, -0.4, -1.45), point(r, WIDE + 0.3, -1.45), 1, 0.7, true);
    for (const w of [0.9, 3.7, 6.6, 9.4]) {
      const [x, y, z] = point(r, w, -1.6);
      const bottom = heightAt(ground, x, z) - 1;
      old.place([x, 0, z], yaw);
      old.box([0, (y + bottom) / 2, 0], [0.8, y - bottom, 0.8], false);
      old.place();
    }
  }
  for (const [t, way] of [
    [crossing.from, -1],
    [crossing.to, 1],
  ] as const) {
    const r = rowAt(rows, t);
    // A block across the end of the bank, deep enough that the earth meets it, and a wing on each side.
    const along: P2 = [-r.out[1] * way, r.out[0] * way];
    const bottom = heightAt(ground, r.x, r.z) - 7;
    const corner = (w: number, back: number, y: number): V3 => [
      r.x + r.out[0] * w + along[0] * back,
      y,
      r.z + r.out[1] * w + along[1] * back,
    ];
    const [left, right] = [-1.4, WIDE + 1.4];
    const tops = across.map((w) => corner(w, 0, r.y + lift(w, r.bank) - 0.3));
    old.facing([corner(0, 0, bottom), ...tops, corner(WIDE, 0, bottom)], [-along[0], 0, -along[1]]);
    for (const [a, b, faces] of [
      [left, 0, -1],
      [WIDE, right, 1],
    ] as const) {
      const outer = faces > 0 ? b : a;
      const y = r.y + lift(faces > 0 ? WIDE : 0, r.bank) + 0.3;
      const [p, q, u, v] = [corner(a, 0, y), corner(b, 0, y), corner(b, 7, y), corner(a, 7, y)];
      old.facing([corner(a, 0, bottom), p, q, corner(b, 0, bottom)], [-along[0], 0, -along[1]]);
      old.facing([p, q, u, v], [0, 1, 0]);
      const side = [
        corner(outer, 0, bottom),
        corner(outer, 0, y),
        corner(outer, 7, y),
        corner(outer, 7, bottom),
      ];
      old.facing(side, [r.out[0] * faces, 0, r.out[1] * faces]);
      old.facing([u, v, corner(a, 7, bottom), corner(b, 7, bottom)], [along[0], 0, along[1]]);
    }
  }
  out.push({ stuff: OLD, ...old.build() });
  return out;
}
