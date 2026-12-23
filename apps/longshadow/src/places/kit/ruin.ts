/** Rock and old masonry: boxes of the simulation, dressed with rough shapes that stay inside or just at the box. */
import type { MeshData } from "@vektor/engine";
import type { Valley } from "@vektor/longshadow-wasm";
import { add, dot, scale, SOLID_STRIDE, Solid, unit, type V3 } from "@vektor/shell";
import type { Level, Site } from "./index";
import type { Stock } from "./stock";

/** One solid of the simulation. `turn` goes from its own directions to the world. */
export interface Block {
  at: V3;
  half: V3;
  turn: (v: V3) => V3;
  role: number;
  /** `SolidKind`. */
  made: number;
  /** Its number among all solids, for luck. */
  index: number;
}

export function turner(x: number, y: number, z: number, w: number): (v: V3) => V3 {
  return (v) => {
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    return [
      v[0] + w * tx + y * tz - z * ty,
      v[1] + w * ty + z * tx - x * tz,
      v[2] + w * tz + x * ty - y * tx,
    ];
  };
}

/** The solids of a place whose kind carries a role in its upper bits (`ruin::part` in Rust). */
export function blocksOf(solids: Float32Array, place: number): Block[] {
  const found: Block[] = [];
  for (let i = 0; i * SOLID_STRIDE < solids.length; i++) {
    const s = solids.subarray(i * SOLID_STRIDE, (i + 1) * SOLID_STRIDE);
    if (s[Solid.room] !== place) continue;
    const three = (o: number): V3 => [s[o]!, s[o + 1]!, s[o + 2]!];
    const kind = s[Solid.kind]!;
    found.push({
      at: three(Solid.center),
      half: three(Solid.half),
      turn: turner(s[Solid.rot]!, s[Solid.rot + 1]!, s[Solid.rot + 2]!, s[Solid.rot + 3]!),
      role: kind >> 3,
      made: kind & 7,
      index: i,
    });
  }
  return found;
}

const fract = (v: number): number => v - Math.floor(v);
/** 0 to 1, always the same for the same numbers. */
export const luck = (a: number, b = 0, c = 0): number =>
  fract(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);

const smooth = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Value noise, -1 to 1. */
export function noise([x, y, z]: V3): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(x - i), smooth(y - j), smooth(z - k)];
  const at = (a: number, b: number, c: number): number => luck(i + a, j + b, k + c);
  const row = (b: number, c: number): number => lerp(at(0, b, c), at(1, b, c), u);
  return 2 * lerp(lerp(row(0, 0), row(1, 0), v), lerp(row(0, 1), row(1, 1), v), w) - 1;
}

/** The three axes of each face: normal, along the row, up the rows. */
const FACES: readonly (readonly [V3, V3, V3])[] = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
];

/** Where a point of the box's surface goes. */
type Shape = (p: V3) => V3;

/**
 * Puts a box with `shape` applied into a stock, its faces cut into cells of about `cell` metres. Normals come from the
 * shape itself, so that faces meet without a seam. `hidden` leaves out cells nobody sees.
 */
function shaped(
  stock: Stock,
  { at, half, turn }: Pick<Block, "at" | "half" | "turn">,
  cell: number,
  shape: Shape,
  hidden: (world: V3) => boolean,
  most = 48,
): void {
  const vertices: number[] = [];
  const indices: number[] = [];
  const tiny = Math.min(0.02, cell * 0.1);
  for (const [n, u, v] of FACES) {
    const [hu, hv, hn] = [u, v, n].map((a) => Math.abs(dot(a, half))) as [number, number, number];
    const wide = Math.min(most, Math.max(1, Math.round((2 * hu) / cell)));
    const high = Math.min(most, Math.max(1, Math.round((2 * hv) / cell)));
    const p = (i: number, j: number): V3 =>
      add(scale(n, hn), add(scale(u, i * hu), scale(v, j * hv)));
    const first = vertices.length / 8;
    const unseen: boolean[] = [];
    for (let j = 0; j <= high; j++)
      for (let i = 0; i <= wide; i++) {
        const [a, b] = [(2 * i) / wide - 1, (2 * j) / high - 1];
        const q = shape(p(a, b));
        // Slopes measured into the face, so that a corner keeps the normal of its own side.
        const [sa, sb] = [a > 0 ? -1 : 1, b > 0 ? -1 : 1];
        const qu = shape(p(a + (sa * tiny) / hu, b));
        const qv = shape(p(a, b + (sb * tiny) / hv));
        const e = [0, 1, 2].map((k) => (qu[k]! - q[k]!) * sa) as unknown as V3;
        const f = [0, 1, 2].map((k) => (qv[k]! - q[k]!) * sb) as unknown as V3;
        const m = unit(
          turn([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]),
        );
        const world = add(at, turn(q));
        vertices.push(...world, ...m, 0, 0);
        unseen.push(hidden(world));
      }
    for (let j = 0; j < high; j++)
      for (let i = 0; i < wide; i++) {
        const a = j * (wide + 1) + i;
        const b = a + wide + 1;
        if (unseen[a] && unseen[a + 1] && unseen[b] && unseen[b + 1]) continue;
        indices.push(first + a, first + a + 1, first + b + 1, first + a, first + b + 1, first + b);
      }
  }
  stock.stand([0, 0, 0], 0).mesh({
    vertices: new Float32Array(vertices),
    indices: new Uint32Array(indices),
  });
}

/** Worn masonry: rounded edges, chipped here and there, sides not quite flat. */
export function worn(block: Block, round: number, rough: number): Shape {
  const { at, half, turn } = block;
  const r = Math.min(round, ...half.map((h) => h * 0.6));
  return (p) => {
    const w = add(at, turn(p));
    const chip = Math.max(0, noise(scale(w, 1.1)) * 0.7 + noise(scale(w, 2.7)) * 0.5);
    const e = r * (0.35 + 1.6 * chip);
    const c = p.map((v, k) => {
      const inner = Math.max(0, half[k]! - e);
      return Math.min(inner, Math.max(-inner, v));
    }) as unknown as V3;
    const d: V3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    const l = Math.hypot(...d);
    if (l < 1e-6) return p;
    const out = Math.min(l, e) - rough * (0.5 + 0.5 * noise(scale(w, 0.8)));
    return add(c, scale(d, out / l));
  };
}

/** A rock broken along flat faces. Everything stays inside the box. */
export function broken(half: V3, seed: number, cuts = 16, rough = 0.05): Shape {
  const planes: { n: V3; d: number }[] = [];
  for (let i = 0; i < cuts; i++) {
    // Spread evenly over the ball, then pushed a little.
    const y = 1 - (2 * (i + 0.5)) / cuts;
    const a = i * 2.39996 + luck(seed, i) * 1.3;
    const flat = Math.sqrt(1 - y * y);
    const n = unit([Math.cos(a) * flat, y + 0.5 * (luck(seed, i, 1) - 0.5), Math.sin(a) * flat]);
    const corner = Math.hypot(n[0] * half[0], n[1] * half[1], n[2] * half[2]);
    planes.push({ n, d: corner * (0.86 + 0.3 * luck(seed, i, 2)) });
  }
  const size = Math.cbrt(half[0] * half[1] * half[2]);
  return (p) => {
    let t = 1;
    // The lowest two, blended: edges are broken, not cut with a knife.
    let second = 1;
    for (const { n, d } of planes) {
      const s = dot(n, p);
      if (s <= d * 0.5) continue;
      const k = d / s;
      if (k < t) [second, t] = [t, k];
      else if (k < second) second = k;
    }
    t -= 0.035 * Math.max(0, 1 - (second - t) / 0.09) ** 2;
    const q = scale(p, t);
    const w = add(q, [seed * 7.3, seed * 1.9, seed * 4.1]);
    // Ledges of the bedding, then grain.
    const bed = Math.abs(fract((w[1] + 0.35 * noise(scale(w, 0.4))) / (size * 0.42)) - 0.5) * 2;
    const dent =
      0.35 * Math.max(0, bed - 0.8) * 5 +
      0.5 * (0.5 + 0.5 * noise(scale(w, 1.4 / size))) +
      0.3 * (0.5 + 0.5 * noise(scale(w, 4.2 / size)));
    return scale(q, 1 - rough * dent);
  };
}

/** A rock around its own middle, for held things: UVs in metres on the side it faces most. */
export function boulder(half: V3, seed: number, cells = 14): MeshData {
  const vertices: number[] = [];
  const indices: number[] = [];
  const cell = (2 * Math.max(...half)) / cells;
  const collect = {
    stand: () => collect,
    mesh: (m: MeshData) => {
      vertices.push(...m.vertices);
      indices.push(...m.indices);
    },
  } as unknown as Stock;
  const block = { at: [0, 0, 0] as V3, half, turn: (v: V3) => v };
  shaped(collect, block, cell, broken(half, seed), () => false);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** What a role is drawn as. Names are materials of the place. */
export type Dress =
  | { as: "masonry"; stuff: string; round?: number; rough?: number; cell?: number }
  | { as: "rock"; stuff: string; cell?: number; rough?: number }
  | { as: "timber"; stuff: string; size?: number }
  /** Boards along the longer side of a flat box. */
  | { as: "boards"; stuff: string; wide?: number }
  /** A tilted slab as stairs of stone or wood. */
  | { as: "stairs"; stuff: string; rise?: number }
  | { as: "nothing" };

/** Whether a point lies well inside one of the boxes other than `self`. */
export function buried(blocks: readonly Block[]): (self: Block) => (p: V3) => boolean {
  return (self) => {
    const reach = Math.hypot(...self.half);
    const near = blocks.filter((b) => {
      if (b === self) return false;
      const d = Math.hypot(b.at[0] - self.at[0], b.at[1] - self.at[1], b.at[2] - self.at[2]);
      return d < reach + Math.hypot(...b.half);
    });
    const frames = near.map((b) => ({
      b,
      axes: [b.turn([1, 0, 0]), b.turn([0, 1, 0]), b.turn([0, 0, 1])] as const,
    }));
    return (p) =>
      frames.some(({ b, axes }) => {
        const d: V3 = [p[0] - b.at[0], p[1] - b.at[1], p[2] - b.at[2]];
        return axes.every((axis, k) => Math.abs(dot(axis, d)) < b.half[k]! - 0.06);
      });
  };
}

/** Whether a point lies half a metre deep in the land. */
export function underground({ side, spacing, heights }: Valley): (p: V3) => boolean {
  const middle = (side - 1) / 2;
  return ([x, y, z]) => {
    const i = Math.round(x / spacing + middle);
    const j = Math.round(z / spacing + middle);
    return y < heights[j * side + i]! - 0.5;
  };
}

/**
 * Draws the solids by role. `hide`: what nobody sees, for example `underground`. Near by in full detail, far away as few
 * triangles.
 */
export function dress(
  site: Site,
  blocks: readonly Block[],
  table: Readonly<Record<number, Dress>>,
  hide: (p: V3) => boolean,
): void {
  const inside = buried(blocks);
  for (const block of blocks) {
    const how = table[block.role];
    if (!how) throw new Error(`no dress for role ${block.role}`);
    if (how.as === "nothing") continue;
    const covered = inside(block);
    const hidden = (p: V3): boolean => hide(p) || covered(p);
    const levels: readonly [Level, number][] = [
      ["near", 1],
      ["far", 5],
    ];
    if (how.as === "masonry" || how.as === "rock") {
      const least = how.as === "rock" ? 0.7 : 0.45;
      const cell = how.cell ?? Math.max(least, Math.max(...block.half) / 14);
      const shape =
        how.as === "rock"
          ? broken(block.half, block.index, 18, how.rough ?? 0.07)
          : worn(block, how.round ?? 0.06, how.rough ?? 0.03);
      for (const [level, coarse] of levels)
        shaped(site.stock(how.stuff, level), block, cell * coarse, shape, hidden);
    } else if (how.as === "timber") {
      timber(site.stock(how.stuff, "near"), block, block.half, [0, 0, 0], how.size ?? 1);
      if (Math.max(...block.half) > 0.8)
        timber(site.stock(how.stuff, "far"), block, block.half, [0, 0, 0], how.size ?? 1, 0);
    } else if (how.as === "boards") {
      boards(site.stock(how.stuff, "near"), block, how.wide ?? 0.22);
      timber(site.stock(how.stuff, "far"), block, block.half, [0, 0, 0], 1, 0);
    } else {
      stairs(site.stock(how.stuff, "near"), block, how.rise ?? 0.19);
      timber(site.stock(how.stuff, "far"), block, block.half, [0, 0, 0], 1, 0);
    }
  }
}

/** A beam with the size `half`, moved by `shift` in the block's own directions. */
export function timber(
  stock: Stock,
  { at, turn }: Pick<Block, "at" | "turn">,
  half: V3,
  shift: V3,
  repeat: number,
  bevel = 0.012,
): void {
  const [w, h, d] = half;
  const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  const along = [0, 0, 0];
  along[long] = half[long]!;
  const end = along as unknown as V3;
  const middle = add(at, turn(shift));
  const up = turn(long === 1 ? [1, 0, 0] : [0, 1, 0]);
  const [wide, high] = long === 0 ? [d, h] : long === 1 ? [d, w] : [w, h];
  stock
    .stand([0, 0, 0], 0)
    .beam(
      add(middle, scale(turn(end), -1)),
      add(middle, turn(end)),
      2 * wide,
      2 * high,
      repeat,
      bevel,
      up,
    );
}

function boards(stock: Stock, block: Block, wide: number): void {
  const [w, h, d] = block.half;
  // The thinnest side is the thickness; the boards run along the longest.
  const order = [0, 1, 2].toSorted((a, b) => block.half[a]! - block.half[b]!);
  const [thin, across, long] = order as [number, number, number];
  const count = Math.max(1, Math.round((2 * block.half[across]!) / wide));
  const each = (2 * block.half[across]!) / count;
  for (let i = 0; i < count; i++) {
    const half = [w, h, d];
    half[across] = each / 2 - 0.004;
    half[long]! -= 0.05 * luck(block.index, i);
    half[thin]! -= 0.006 * luck(block.index, i, 2);
    const shift = [0, 0, 0];
    shift[across] = -block.half[across]! + each * (i + 0.5);
    timber(stock, block, half as unknown as V3, shift as unknown as V3, 1, 0.008);
  }
}

/** Steps whose noses lie on the upper side of the tilted slab, each a block that reaches down to its lower side. */
function stairs(stock: Stock, block: Block, rise: number): void {
  const { at, half, turn, index } = block;
  const ahead = turn([0, 0, -1]);
  const climb = 2 * half[2] * ahead[1];
  if (Math.abs(climb) < rise) {
    timber(stock, block, half, [0, 0, 0], 1);
    return;
  }
  const count = Math.round(Math.abs(climb) / rise);
  const up = climb > 0 ? ahead : scale(ahead, -1);
  const flat = unit([up[0], 0, up[2]]);
  const side: V3 = [-flat[2], 0, flat[0]];
  const run = (2 * half[2] * Math.hypot(up[0], up[2])) / count;
  const step = Math.abs(climb) / count;
  const start = add(add(at, scale(up, -half[2])), turn([0, half[1], 0]));
  const yaw: Pick<Block, "at" | "turn"> = {
    at: [0, 0, 0],
    turn: (v) => add(add(scale(side, v[0]), [0, v[1], 0]), scale(flat, v[2])),
  };
  const thick = Math.max(step * 1.5, 2 * half[1] * 0.8);
  for (let i = 0; i < count; i++) {
    // Trodden out in the middle: two halves would show, so each step only sinks and tilts a little.
    const trodden = 0.015 * luck(index, i);
    const top = start[1] + step * (i + 0.75) - trodden;
    const middle = add(start, scale(flat, run * (i + 0.5)));
    timber(
      stock,
      { ...yaw, at: [middle[0], top - thick / 2, middle[2]] },
      [half[0], thick / 2, run * 0.5 + 0.03],
      [0, 0, 0],
      1.6,
      0.02,
    );
  }
}
