/** The camp: the mine under its rock, terraces, Pim's school, awnings, and what the people left lying. */
import { add, scale, unit, type V3 } from "@vektor/shell";
import { type Block, luck, noise, timber } from "../kit/ruin";
import type { Stock } from "../kit/stock";
import {
  along,
  type Ctx,
  courses,
  leaf,
  limb,
  patch,
  quad,
  rock,
  rod,
  rope,
  sheet,
  stone,
  tri,
  turned,
  UP,
} from "./shapes";

/** Middle of the place, as in map.rs. */
const X = 620;
const Z = 380;

const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/**
 * The skin of a box of rock: points pushed by where they are, so that faces meet, and broken into flat facets.
 * `skip` leaves out a hole.
 */
function crag(
  ctx: Ctx,
  level: "near" | "far",
  min: V3,
  max: V3,
  cell: number,
  warp: (p: V3) => V3,
  skip: (p: V3) => boolean,
): void {
  const stock = ctx.stock("burnRed", level);
  for (let axis = 0; axis < 3; axis++)
    for (const end of [0, 1]) {
      // Nobody sees it from below.
      if (axis === 1 && end === 0) continue;
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      const n = Math.ceil((max[a]! - min[a]!) / cell);
      const m = Math.ceil((max[b]! - min[b]!) / cell);
      const flat = (i: number, j: number): V3 => {
        const p = [0, 0, 0];
        p[axis] = end ? max[axis]! : min[axis]!;
        p[a] = min[a]! + ((max[a]! - min[a]!) * i) / n;
        p[b] = min[b]! + ((max[b]! - min[b]!) * j) / m;
        return p as unknown as V3;
      };
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          if (skip(flat(i + 0.5, j + 0.5))) continue;
          const c = [flat(i, j), flat(i + 1, j), flat(i + 1, j + 1), flat(i, j + 1)].map(warp);
          if (!end) c.reverse();
          const [p, q, r, s] = c as [V3, V3, V3, V3];
          tri(stock, p, q, r);
          tri(stock, p, r, s);
        }
    }
}

/** A point of the tunnel, pushed into its rock. */
const rough = (p: V3, n: V3): V3 => add(p, scale(n, -0.2 * Math.abs(noise(scale(p, 1.4)))));

/** Where the mouth of the mine lies: west face, floor and the two sides of the gap. */
export function mouthOf(ctx: Ctx): { x: number; y: number; z: number } {
  return { x: X + 33, y: ctx.ground(X + 31, Z - 4), z: Z - 4 };
}

export function mine(ctx: Ctx, props: readonly Block[]): void {
  const { x, y, z } = mouthOf(ctx);
  const min: V3 = [x, y - 1, z - 6];
  const max: V3 = [x + 9, y + 9, z + 6];
  const warp = (p: V3): V3 => {
    const inward: V3 = [0, 1, 2].map((k) =>
      k === 1 ? 0 : p[k]! - min[k]! < 0.01 ? 1 : max[k]! - p[k]! < 0.01 ? -1 : 0,
    ) as unknown as V3;
    // Nothing moves next to the mouth, where the timbers stand.
    const beside = Math.hypot(Math.max(0, Math.abs(p[2] - z) - 2), Math.max(0, p[1] - y - 3.6));
    const free = p[0] - x < 0.6 ? clamp(beside / 1.2) : 1;
    const high = clamp((p[1] - y - 2.4) / 6);
    const bed = noise([p[0] * 0.12, p[1] * 1.15 + 0.4 * noise(scale(p, 0.2)), p[2] * 0.12]);
    const rib = Math.abs(noise([p[0] * 0.55, p[1] * 0.14, p[2] * 0.55]));
    const fine = noise(scale(p, 1.6));
    const broke = 0.5 * Math.max(0, bed) + 0.9 * (1 - rib) ** 3 + 0.42 * fine;
    // Never far out in front of the solid, where she walks.
    const push = free * (Math.max(-0.2, broke + 0.3 * noise(scale(p, 0.75))) + 3.4 * high ** 1.7);
    const lift =
      max[1] - p[1] < 0.01
        ? clamp((p[0] - x) / 4) * (1.6 + 2.2 * noise([p[0] * 0.28, 0, p[2] * 0.28])) - 0.3
        : 0.14 * fine * free;
    const l = Math.hypot(inward[0], inward[2]) || 1;
    return [
      p[0] + (inward[0] / l) * push + 0.12 * noise(scale(p, 2.3)) * free,
      p[1] + lift,
      p[2] + (inward[2] / l) * push + 0.12 * noise(scale(p, 2.1)) * free,
    ];
  };
  const gap = (p: V3): boolean => p[0] < x + 0.01 && Math.abs(p[2] - z) < 2 && p[1] < y + 3.6;
  crag(ctx, "near", min, max, 0.34, warp, gap);
  crag(ctx, "far", min, max, 1.6, warp, gap);

  // The tunnel: walls, roof, floor and the end, all a little uneven.
  const red = ctx.stock("burnRed");
  const inside = (o: V3, u: V3, v: V3, n: V3, wide: number, high: number): void => {
    const [w, h] = [Math.ceil(wide / 0.45), Math.ceil(high / 0.45)];
    const at = (i: number, j: number): V3 =>
      rough(along(o, u, (wide * i) / w, v, (high * j) / h, n, 0), n);
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        tri(red, at(i, j), at(i + 1, j), at(i + 1, j + 1));
        tri(red, at(i, j), at(i + 1, j + 1), at(i, j + 1));
      }
  };
  inside([x, y, z - 2], [1, 0, 0], UP, [0, 0, 1], 8, 3.6);
  inside([x + 8, y, z + 2], [-1, 0, 0], UP, [0, 0, -1], 8, 3.6);
  inside([x, y + 3.6, z - 2], [1, 0, 0], [0, 0, 1], [0, -1, 0], 8, 4);
  inside([x + 8, y, z - 2], [0, 0, 1], UP, [-1, 0, 0], 4, 3.6);
  quad(
    red,
    [x - 0.5, y + 0.1, z + 2],
    [x + 8, y + 0.1, z + 2],
    [x + 8, y + 0.1, z - 2],
    [x - 0.5, y + 0.1, z - 2],
  );

  // Broken blocks on top and at the foot, so that no edge is a ruler's.
  for (let i = 0; i < 22; i++) {
    const s = 0.5 + 1.1 * luck(i, 71);
    const at: V3 = [
      x + 2.5 + 6 * luck(i, 72),
      y + 8.6 + 1.2 * luck(i, 73),
      z - 5.5 + 11 * luck(i, 74),
    ];
    rock(red, at, [s, s * 0.8, s], i + 3, 6, luck(i, 75) * 6);
  }
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const s = 0.35 + 0.8 * luck(i, 81);
    const px = x + s + (8.5 - s) * luck(i, 82);
    const pz = z + side * (6.2 - s * 0.75);
    rock(red, [px, y + s * 0.3, pz], [s, s * 0.8, s * 0.7], i + 40, 6, luck(i, 84) * 6);
  }

  // Rough timbers: a post is its solid, a little crooked; wedges, lagging under the roof.
  const wood = ctx.stock("burnWood");
  for (const b of props) {
    const [w, h, d] = b.half;
    if (h > 1) {
      const foot: V3 = [b.at[0], b.at[1] - h, b.at[2]];
      const head: V3 = [b.at[0], b.at[1] + h, b.at[2]];
      wood.beam(foot, head, 2 * d, 2 * w, 1, 0.07, [1, 0, 0]);
      timber(wood, b, [0.24, 0.07, 0.24], [0, h - 0.05, 0], 1);
    } else {
      timber(wood, b, [w, h, d + 0.1], [0, 0, 0], 1, 0.06);
      timber(ctx.stock("burnWood", "far"), b, b.half, [0, 0, 0], 1, 0);
    }
  }
  for (let i = 0; i < 12; i++) {
    const pz = z - 1.95 + i * 0.355;
    wood.beam(
      [x - 0.55 - 0.15 * luck(i, 91), y + 3.62, pz],
      [x + 6, y + 3.6, pz],
      0.3,
      0.07,
      1,
      0.01,
    );
  }
  for (const s of [-1, 1]) {
    rod(wood, [x - 0.4, y + 2.4, z + s * 1.6], [x - 0.4, y + 3.3, z + s * 0.8], 0.14);
    wood.beam(
      [x - 0.62, y + 3.75, z + s * 2.35],
      [x - 0.62, y + 0.1, z + s * 2.3],
      0.08,
      0.16,
      1,
      0.01,
    );
  }
  headframe(ctx, [x + 4.6, y + 9, z - 0.5]);
  rails(ctx);
  tools(ctx);
}

/** A winding frame on top of the rock, what one sees of the camp from the far side of the valley. */
function headframe(ctx: Ctx, at: V3): void {
  for (const level of ["near", "far"] as const) {
    const wood = ctx.stock("burnWood", level);
    const top: V3 = [at[0], at[1] + 5.6, at[2]];
    for (const x of [-1.6, 1.6])
      for (const z of [-1.4, 1.4])
        wood.beam(
          [at[0] + x, at[1] - 0.5, at[2] + z],
          [top[0] + x * 0.2, top[1], top[2] + z * 0.35],
          0.26,
          0.26,
          1,
          0.03,
        );
    wood.beam([top[0] - 0.6, top[1], top[2]], [top[0] + 0.6, top[1], top[2]], 0.24, 0.3, 1, 0.02);
    if (level === "far") continue;
    for (const y of [1.6, 3.4]) {
      const k = 1 - (y / 5.6) * 0.75;
      for (const z of [-1, 1])
        rod(
          wood,
          [at[0] - 1.6 * k, at[1] + y, at[2] + 1.3 * k * z],
          [at[0] + 1.6 * k, at[1] + y, at[2] + 1.3 * k * z],
          0.14,
        );
      for (const x of [-1, 1])
        rod(
          wood,
          [at[0] + 1.55 * k * x, at[1] + y, at[2] - 1.3 * k],
          [at[0] + 1.55 * k * x, at[1] + y, at[2] + 1.3 * k],
          0.14,
        );
    }
  }
  const metal = ctx.stock("burnMetal", "both");
  const hub: V3 = [at[0], at[1] + 6.1, at[2]];
  const on = (a: number, r: number): V3 => [
    hub[0] + Math.sin(a) * r,
    hub[1] + Math.cos(a) * r,
    hub[2],
  ];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    metal.beam(on(a, 0.95), on(a + Math.PI / 9, 0.95), 0.12, 0.09, 1, 0);
    if (i % 3 === 0) rod(metal, hub, on(a, 0.93), 0.06);
  }
  rod(metal, on(Math.PI / 2, 0.97), [hub[0] + 0.98, at[1] + 1.2, hub[2]], 0.035);
}

/** Rails on sleepers out of the mouth towards the heap, bent where the ground is. */
function rails(ctx: Ctx): void {
  const { x, y, z } = mouthOf(ctx);
  const wood = ctx.stock("burnWood");
  const metal = ctx.stock("burnMetal", "both");
  const level = (px: number): number => (px > x - 0.6 ? y + 0.11 : ctx.ground(px, z) + 0.02);
  const step = 0.62;
  let last: number | undefined;
  for (let i = 0, px = X + 25; px < x + 7.6; i++, px += step) {
    const skew = 0.07 * (luck(i, 95) - 0.5);
    wood.beam(
      [px - skew, level(px), z - 0.75],
      [px + skew, level(px), z + 0.75],
      0.2,
      0.09,
      1,
      0.015,
    );
    if (last !== undefined)
      for (const s of [-0.45, 0.45])
        metal.beam(
          [last, level(last) + 0.085, z + s],
          [px, level(px) + 0.085, z + s],
          0.06,
          0.08,
          1,
          0,
        );
    last = px;
  }
  const red = ctx.stock("burnRed");
  for (let i = 0; i < 60; i++) {
    const r = Math.sqrt(luck(i, 96)) * 1.6;
    const a = luck(i, 97) * Math.PI * 2;
    const [px, pz] = [X + 24 + Math.sin(a) * r, z + Math.cos(a) * r];
    const s = 0.1 + 0.2 * (1 - r / 1.7) * luck(i, 98);
    rock(red, [px, ctx.ground(px, pz) + (1.6 - r) * 0.18, pz], [s, s * 0.8, s], i, 2, a);
  }
}

/** Picks and shovels leaning beside the mouth, hats on pegs, a cold fire with its pot. */
function tools(ctx: Ctx): void {
  const { x, y, z } = mouthOf(ctx);
  const wood = ctx.stock("burnWood");
  const metal = ctx.stock("burnMetal", "both");
  [2.6, 3.05, 3.5, -2.7, -3.2].forEach((dz, i) => {
    const foot: V3 = [x - 0.28, ctx.ground(x - 0.3, z + dz) + 0.04, z + dz];
    const head: V3 = [
      x - 0.05,
      foot[1] + 1.15 + 0.2 * luck(i, 99),
      z + dz + 0.14 * (luck(i, 100) - 0.5),
    ];
    limb(wood, [foot, head], [0.028, 0.024], 6);
    if (i % 2 === 0) {
      // A pick: a curved iron across the head.
      const p = (s: number): V3 => [head[0] - 0.02, head[1] - 0.09 * s * s, head[2] + 0.3 * s];
      for (const s of [-1, -0.5, 0, 0.5]) rod(metal, p(s), p(s + 0.5), 0.05 - 0.02 * Math.abs(s));
    } else {
      metal
        .stand([0, 0, 0], 0)
        .box([foot[0], foot[1] + 0.15, foot[2]], [0.035, 0.3, 0.24], 1, 0.015);
    }
  });
  for (const [dz, up] of [
    [-2.55, 2.2],
    [2.7, 2.05],
    [3.3, 2.25],
  ] as const) {
    const at: V3 = [x - 0.14, y + up, z + dz];
    rod(wood, [x + 0.3, at[1] + 0.05, at[2]], [x - 0.22, at[1] + 0.1, at[2]], 0.04);
    hat(ctx, at, 0.2);
  }
  const [fx, fz] = [X + 28.5, Z - 10.5];
  const fy = ctx.ground(fx, fz);
  const stones = ctx.stock("burnStone");
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    rock(
      stones,
      [fx + Math.sin(a) * 0.6, fy + 0.07, fz + Math.cos(a) * 0.6],
      [0.16, 0.11, 0.13],
      i,
      3,
      a,
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    rod(
      wood,
      [fx + Math.sin(a) * 0.35, fy + 0.04, fz + Math.cos(a) * 0.35],
      [fx - Math.sin(a) * 0.1, fy + 0.14, fz - Math.cos(a) * 0.1],
      0.08,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    rod(wood, [fx + Math.sin(a) * 0.75, fy, fz + Math.cos(a) * 0.75], [fx, fy + 1.35, fz], 0.06);
  }
  rod(metal, [fx, fy + 1.3, fz], [fx, fy + 0.72, fz], 0.015);
  turned(
    metal,
    [fx, fy + 0.42, fz],
    [
      [0, 0.001],
      [0.03, 0.17],
      [0.14, 0.23],
      [0.26, 0.19],
      [0.3, 0.21],
    ],
    14,
    true,
  );
  // Two bedrolls: who digs, sleeps out here.
  const linen = ctx.stock("burnLinen", "both");
  for (const [bx, bz] of [
    [28.3, -13.2],
    [30.2, -12.4],
  ] as const) {
    const [px, pz] = [X + bx, Z + bz];
    const py = ctx.ground(px, pz);
    linen.stand([0, 0, 0], 0).box([px, py + 0.04, pz], [0.75, 0.07, 1.7], 1, 0.03);
    limb(
      linen,
      [
        [px - 0.38, py + 0.17, pz - 0.75],
        [px + 0.38, py + 0.17, pz - 0.75],
      ],
      [0.13, 0.13],
      10,
    );
  }
}

/** A straw hat seen on a peg or a stone. */
function hat(ctx: Ctx, at: V3, r: number): void {
  turned(
    ctx.stock("burnLinen", "both"),
    at,
    [
      [-0.025, r],
      [0.005, r * 0.95],
      [0.02, r * 0.55],
      [0.11, r * 0.45],
      [0.14, r * 0.001 + 0.001],
    ],
    14,
  );
  turned(
    ctx.stock("burnWood"),
    at,
    [
      [0.025, r * 0.56],
      [0.055, r * 0.53],
    ],
    14,
  );
}

/** The tubs are barrels of ore; the long one is a cart that tipped over. */
export function pithead(ctx: Ctx, things: readonly Block[]): void {
  const wood = ctx.stock("burnWood");
  const metal = ctx.stock("burnMetal", "both");
  const red = ctx.stock("burnRed");
  for (const b of things) {
    const [w, h, d] = b.half;
    const foot: V3 = [b.at[0], b.at[1] - h + 0.3, b.at[2]];
    const tall = 2 * h - 0.3;
    if (w < 1.2) {
      const r = Math.min(w, d + 0.2);
      const bulge = (y: number): number => r * (0.86 + 0.2 * Math.sin((y / tall) * Math.PI));
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const at = (t: number): V3 => [
          foot[0] + Math.sin(a) * bulge(t * tall),
          foot[1] + t * tall - (t === 1 ? 0.04 * luck(b.index, i) : 0),
          foot[2] + Math.cos(a) * bulge(t * tall),
        ];
        const n: V3 = [Math.sin(a), 0, Math.cos(a)];
        for (let k = 0; k < 4; k++)
          wood.beam(at(k / 4), at((k + 1) / 4), (r * 6.1) / 18, 0.05, 1, 0, n);
      }
      for (const t of [0.14, 0.86])
        turned(
          metal,
          foot,
          [
            [t * tall - 0.03, bulge(t * tall) + 0.035],
            [t * tall + 0.03, bulge(t * tall) + 0.035],
          ],
          24,
        );
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const rr = r * 0.65 * Math.sqrt(i / 14);
        rock(
          red,
          [
            foot[0] + Math.sin(a) * rr,
            foot[1] + tall - 0.15 + (0.7 - rr) * 0.15,
            foot[2] + Math.cos(a) * rr,
          ],
          [0.2, 0.15, 0.2],
          i + b.index,
          2,
          a,
        );
      }
      timber(ctx.stock("burnWood", "far"), b, b.half, [0, 0, 0], 1, 0);
      continue;
    }
    // On its side, the open top towards the camp, its ore run out.
    const low = foot[1];
    const p = (x: number, y: number, z: number): V3 => [b.at[0] + x, low + y, b.at[2] + z];
    const back = 0.55;
    const front = -0.45;
    for (let k = 0; k < 5; k++) {
      const y = 0.08 + k * 0.22;
      wood.beam(p(-w * 0.72, y, back), p(w * 0.72, y, back), 0.07, 0.21, 1, 0.012);
    }
    for (const y of [0.04, 1.1]) {
      for (let k = 0; k < 4; k++) {
        const z = back - 0.12 - k * 0.25;
        const half = w * (0.74 + k * 0.07);
        wood.beam(p(-half, y, z), p(half, y, z), 0.24, 0.07, 1, 0.012);
      }
    }
    for (const s of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const y = 0.08 + k * 0.22;
        wood.beam(p(s * w * 0.72, y, back), p(s * w * 0.98, y, front), 0.06, 0.21, 1, 0.012);
      }
    for (const s of [-0.5, 0.5]) {
      for (const [a, c] of [
        [p(s * w, 0.02, back + 0.05), p(s * w, 1.15, back + 0.05)],
        [p(s * w, 1.15, back + 0.05), p(s * w * 1.3, 1.15, front)],
      ])
        rod(metal, a!, c!, 0.07);
      // Its wheels in the air behind.
      for (const y of [0.3, 0.86]) {
        const hub = p(s * w, y, back + 0.22);
        for (let i = 0; i < 12; i++) {
          const at = (j: number): V3 => [
            hub[0] + Math.cos((j / 6) * Math.PI) * 0.25,
            hub[1] + Math.sin((j / 6) * Math.PI) * 0.25,
            hub[2],
          ];
          metal.beam(at(i), at(i + 1), 0.08, 0.06, 1, 0);
          if (i % 3 === 0) rod(metal, hub, at(i), 0.04);
        }
        rod(metal, p(s * w, y, back), hub, 0.07);
      }
    }
    for (let i = 0; i < 40; i++) {
      const t = luck(i, 111);
      const x = (luck(i, 112) - 0.5) * w * 1.9;
      const s = 0.07 + 0.16 * (1 - t) * luck(i, 113) + 0.03;
      rock(
        red,
        p(x, s * 0.4 - 0.02 + 0.2 * Math.max(0, 0.4 - t), 0.35 - t * 1.6),
        [s, s * 0.75, s],
        i,
        2,
        x * 7,
      );
    }
    timber(ctx.stock("burnWood", "far"), b, b.half, [0, 0, 0], 1, 0);
  }
}

/** Dry stone walls of red sandstone, earth behind them, and the stakes of dead vines. */
export function terraces(ctx: Ctx, blocks: readonly Block[]): void {
  const red = ctx.stock("burnRed");
  const wood = ctx.stock("burnWood");
  for (const b of blocks) {
    const [w, h, d] = b.half;
    const [cx, cy, cz] = b.at;
    const top = cy + h;
    const low =
      Math.min(ctx.ground(cx + w, cz - d), ctx.ground(cx + w, cz), ctx.ground(cx + w, cz + d)) -
      0.25;
    const bottom = Math.max(cy - h, low);
    const high = top - 0.1 - bottom;
    const pale = ctx.stock("burnStone");
    // Stones of two quarries, so that each one can be told from its neighbour.
    const lay = {
      course: 0.3,
      long: 0.5,
      out: 0.11,
      seed: b.index * 13,
      other: (at: V3): Stock => (luck(at[0] * 3, at[1] * 7, at[2] * 3) < 0.35 ? pale : red),
    };
    const faces: readonly [V3, V3, number, number][] = [
      [[1, 0, 0], [0, 0, -1], w, d],
      [[-1, 0, 0], [0, 0, 1], w, d],
      [[0, 0, 1], [1, 0, 0], d, w],
      [[0, 0, -1], [-1, 0, 0], d, w],
    ];
    for (const [n, u, deep, wide] of faces) {
      const mid: V3 = [cx + n[0] * (deep - 0.03), bottom + high / 2, cz + n[2] * (deep - 0.03)];
      courses(red, mid, [u, UP, n], 2 * wide - 0.04, high, lay);
      // Shade in the joints.
      const at = (a: number, y: number): V3 => along(mid, u, a * wide, UP, y, n, -0.09);
      quad(wood, at(-1, -high / 2), at(1, -high / 2), at(1, high / 2), at(-1, high / 2));
      // Flat cap stones along the edge.
      let t = -wide;
      for (let i = 0; t < wide - 0.05; i++) {
        let long = 0.4 + 0.5 * luck(b.index, i, n[0] + 3 * n[2]);
        if (wide - t - long < 0.3) long = wide - t;
        const c = along([cx, top - 0.04, cz], n, deep - 0.2, u, t + long / 2, UP, 0);
        stone(
          i % 3 === 1 ? pale : red,
          c,
          [u, scale(n, -1), UP],
          [long / 2 - 0.01, 0.23],
          0.08,
          i + b.index,
          0.09,
        );
        t += long;
      }
    }
    // Cracked earth in flat clods, strewn with chips and the tangle of what grew there.
    const [n, m] = [Math.ceil((2 * d) / 0.8), Math.ceil((2 * w) / 0.19)];
    const soil = patch(n, m, (a, c) => {
      const [px, pz] = [cx - w + 0.3 + a * (2 * w - 0.6), cz - d + 0.3 + c * (2 * d - 0.6)];
      // Furrows along the wall.
      const furrow = 0.13 * Math.abs(Math.sin((px * Math.PI) / 0.75));
      return [px, top - 0.14 + furrow + 0.04 * noise([px * 2.3, 0, pz * 2.3]), pz];
    });
    for (let r = 0; r < n; r++)
      for (let i = 0; i < m; i++) {
        const [p, q] = [soil[r]![i]!, soil[r]![i + 1]!];
        const [s, t] = [soil[r + 1]![i]!, soil[r + 1]![i + 1]!];
        tri(red, p, q, t);
        tri(red, p, t, s);
      }
    for (let i = 0; i < 16; i++) {
      const px = cx - w + 0.4 + (2 * w - 0.8) * luck(b.index, i, 124);
      const pz = cz - d + 0.4 + (2 * d - 0.8) * luck(b.index, i, 125);
      const s = 0.06 + 0.1 * luck(b.index, i, 126);
      stone(
        ctx.stock("burnStone"),
        [px, top - 0.05, pz],
        [[1, 0, 0], [0, 0, -1], UP],
        [s, s * 0.7],
        s * 0.6,
        i,
      );
      if (i % 3) continue;
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + i;
        const end: V3 = [
          px + Math.cos(a) * 0.3,
          top + 0.08 + 0.15 * luck(i, k),
          pz + Math.sin(a) * 0.3,
        ];
        limb(wood, [[px, top - 0.08, pz], end], [0.012, 0.002], 3);
      }
    }
    timber(ctx.stock("burnRed", "far"), b, b.half, [0, 0, 0], 1, 0);
    // Stakes in a row near the edge, a dead vine winding along them.
    let last: V3 | undefined;
    for (let i = 0, z = cz - d + 0.6; z < cz + d - 0.3; i++, z += 1.15) {
      const x = cx + w - 0.65;
      const lean = 0.14 * (luck(b.index, i, 121) - 0.5);
      const tall = 0.75 + 0.35 * luck(b.index, i, 122);
      const head: V3 = [x + lean, top + tall, z - lean];
      limb(wood, [[x, top - 0.1, z], head], [0.04, 0.028], 5);
      const knot: V3 = [x + lean * 0.7, top + tall * 0.7, z];
      if (last && luck(b.index, i, 123) > 0.25) {
        const sag: V3 = [
          (last[0] + knot[0]) / 2 + 0.1,
          (last[1] + knot[1]) / 2 - 0.2,
          (last[2] + knot[2]) / 2,
        ];
        limb(wood, [last, sag, knot], [0.022, 0.015, 0.02], 4, 0.6, i);
        limb(wood, [sag, [sag[0] + 0.15, sag[1] - 0.22, sag[2] + 0.1]], [0.012, 0.004], 3);
      }
      last = knot;
    }
  }
}

/** A pole with a little wobble, from the ground up. */
function pole(ctx: Ctx, x: number, z: number, from: number, to: number, seed: number): void {
  const wood = ctx.stock("burnWood");
  const bend = (t: number): V3 => [
    x + 0.04 * (luck(seed, t * 3) - 0.5),
    from + (to - from) * t,
    z + 0.04 * (luck(seed, t * 5) - 0.5),
  ];
  limb(wood, [0, 0.34, 0.67, 1].map(bend), [0.095, 0.085, 0.078, 0.07], 8, 0.25, seed);
  const far = ctx.stock("burnWood", "far");
  far.beam([x, from, z], [x, to, z], 0.18, 0.18, 1, 0);
}

/** A guy rope from the head of a post to a peg in the ground. */
function guy(ctx: Ctx, head: V3, x: number, z: number): void {
  const y = ctx.ground(x, z);
  rope(ctx.stock("burnLinen", "both"), head, [x, y + 0.2, z], 0.022, 0.05, 4);
  const d = unit([x - head[0], 0, z - head[2]]);
  rod(
    ctx.stock("burnWood"),
    [x - d[0] * 0.05, y - 0.05, z - d[2] * 0.05],
    [x + d[0] * 0.12, y + 0.3, z + d[2] * 0.12],
    0.07,
  );
}

export function awnings(ctx: Ctx, posts: readonly Block[]): void {
  const metal = ctx.stock("burnMetal", "both");
  const wood = ctx.stock("burnWood");
  const cord = ctx.stock("burnLinen", "both");
  // Two posts for each cloth, listed one after the other.
  for (let i = 0; i + 1 < posts.length; i += 2) {
    const pair = [posts[i]!, posts[i + 1]!] as const;
    const heads = pair.map((b): V3 => [b.at[0], b.at[1] + b.half[1], b.at[2]]);
    pair.forEach((b, k) => {
      pole(ctx, b.at[0], b.at[2], b.at[1] - b.half[1], b.at[1] + b.half[1], b.index);
      const s = k === 0 ? -1 : 1;
      guy(ctx, heads[k]!, b.at[0] + 0.4, b.at[2] + s * 1.5);
    });
    wood.beam(heads[0]!, heads[1]!, 0.1, 0.1, 1, 0.02);
    // The rail on which the cloth runs, to where it comes to shade the stone.
    const from = [6.4, -7, -6][i / 2]!;
    for (const h of heads) {
      const end: V3 = [h[0] - from, h[1] - 0.05, h[2]];
      rope(cord, h, end, 0.02, 0.12);
      guy(ctx, end, end[0] - Math.sign(from) * 2.4, end[2]);
    }
    // The crank: a drum with a handle on the nearer post.
    const b = pair[1];
    const hub: V3 = [b.at[0], b.at[1] - b.half[1] + 1.8, b.at[2] + 0.14];
    limb(
      wood,
      [
        [hub[0] - 0.22, hub[1], hub[2]],
        [hub[0] + 0.22, hub[1], hub[2]],
      ],
      [0.11, 0.11],
      10,
    );
    rod(metal, [hub[0] + 0.22, hub[1], hub[2]], [hub[0] + 0.3, hub[1], hub[2]], 0.05);
    rod(metal, [hub[0] + 0.3, hub[1], hub[2]], [hub[0] + 0.3, hub[1] - 0.24, hub[2]], 0.04);
    rod(wood, [hub[0] + 0.3, hub[1] - 0.24, hub[2]], [hub[0] + 0.46, hub[1] - 0.24, hub[2]], 0.05);
    rope(cord, hub, heads[1]!, 0.015, 0, 1);
  }
}

/** A clay jar; a broken one keeps its foot and drops its pieces. */
function jar(ctx: Ctx, at: V3, s: number, broken = false): void {
  const clay = ctx.stock("burnRed");
  const profile: readonly (readonly [number, number])[] = [
    [0, 0.001],
    [0, 0.13],
    [0.08, 0.2],
    [0.22, 0.235],
    [0.36, 0.2],
    [0.45, 0.09],
    [0.52, 0.075],
    [0.56, 0.11],
  ];
  const own = (broken ? profile.slice(0, 4) : profile).map(([y, r]) => [y * s, r * s] as const);
  turned(clay, at, own, 16, broken);
  if (!broken) {
    turned(
      ctx.stock("burnWood"),
      at,
      [
        [0.56 * s, 0.11 * s],
        [0.57 * s, 0.001],
      ],
      14,
    );
    return;
  }
  for (let i = 0; i < 9; i++) {
    const a = luck(i, 131) * Math.PI * 2;
    const r = 0.25 + 0.35 * luck(i, 132);
    const c: V3 = [at[0] + Math.sin(a) * r, at[1] + 0.03, at[2] + Math.cos(a) * r];
    const to = (b: number, l: number, y: number): V3 => [
      c[0] + Math.sin(a + b) * l,
      c[1] + y,
      c[2] + Math.cos(a + b) * l,
    ];
    tri(clay, to(0, 0.1, 0), to(2.2, 0.08, 0.04), to(4.1, 0.09, 0));
    tri(clay, to(0, 0.1, 0), to(4.1, 0.09, 0), to(2.2, 0.08, 0.04));
  }
}

/** Pim's school of how to sleep: a cloth on poles, benches, the board, hammocks, and what children bring. */
export function school(
  ctx: Ctx,
  posts: readonly Block[],
  cloths: readonly Block[],
  things: readonly Block[],
): void {
  for (const b of posts)
    pole(ctx, b.at[0], b.at[2], b.at[1] - b.half[1], b.at[1] + b.half[1], b.index);
  const cloth = cloths[0]!;
  const [hw, , hd] = cloth.half;
  const linen = ctx.stock("burnLinen", "both");
  const wood = ctx.stock("burnWood");
  const on = (a: number, b: number, drop: number): V3 =>
    add(cloth.at, cloth.turn([(a * 2 - 1) * hw, 0.04 - drop, (b * 2 - 1) * hd]));
  sheet(
    linen,
    patch(20, 32, (a, b) => {
      // Held at the poles, hanging through between them, with folds that run to the knots.
      const sag = Math.abs(Math.sin(a * hw * 2 * (Math.PI / 4) + (1 - hw / 4) * Math.PI)) * 0.34;
      const fold = 0.035 * Math.sin(a * 41 + b * 7) * Math.sin(b * Math.PI);
      return on(a, b, sag * (0.3 + 0.7 * Math.sin(b * Math.PI)) + fold);
    }),
  );
  // A torn and faded flap hangs from the low edge, a patch is sewn on.
  for (let i = 0; i < 26; i++) {
    if (luck(i, 142) < 0.45) continue;
    const [a, b] = [i / 26, (i + 0.4 + luck(i, 143)) / 26];
    const long = 0.08 + 0.55 * luck(i, 141) ** 2;
    const [p, q] = [on(a, 1, 0), on(b, 1, 0)];
    const tip: V3 = [(p[0] + q[0]) / 2 + 0.03, (p[1] + q[1]) / 2 - long, (p[2] + q[2]) / 2 + 0.04];
    tri(linen, p, tip, q);
    tri(linen, p, q, tip);
  }
  // School frame: the three lines of poles.
  const turn = (v: V3): V3 => {
    const t = cloth.turn([1, 0, 0]);
    const f: V3 = [-t[2], 0, t[0]];
    return [t[0] * v[0] + f[0] * v[2], v[1], t[2] * v[0] + f[2] * v[2]];
  };
  const floor = cloth.at[1] - 3.05;
  const origin: V3 = [cloth.at[0], floor, cloth.at[2]];
  const s = (x: number, y: number, z: number): V3 => add(origin, turn([x, y, z]));
  const top = things.filter((b) => b.half[0] >= 0.9);
  const desk = things.filter((b) => b.half[0] < 0.9);
  for (const b of top) {
    const [w, h, d] = b.half;
    for (const z of [-0.22, 0.22]) timber(wood, b, [w, 0.035, d * 0.42], [0, h - 0.035, z], 1);
    for (const x of [-w + 0.18, w - 0.18])
      for (const z of [-d + 0.14, d - 0.14])
        timber(wood, b, [0.045, h - 0.04, 0.045], [x, -0.04, z], 1);
    timber(wood, b, [w - 0.2, 0.025, 0.025], [0, -0.04, 0], 1);
  }
  for (const b of desk) {
    const [w, h, d] = b.half;
    timber(wood, b, [w, 0.035, d], [0, h - 0.035, 0], 1);
    for (const x of [-w + 0.08, w - 0.08])
      timber(wood, b, [0.045, h - 0.04, d - 0.05], [x, -0.04, 0], 1);
    // On the desk a jar with one dried flower, and a slate.
    const at = add(b.at, b.turn([0.32, h, 0.05]));
    turned(
      ctx.stock("burnRed"),
      at,
      [
        [0, 0.05],
        [0.07, 0.08],
        [0.15, 0.05],
        [0.19, 0.06],
      ],
      12,
      true,
    );
    const head: V3 = [at[0] + 0.06, at[1] + 0.46, at[2] + 0.02];
    limb(wood, [at, [at[0] + 0.01, at[1] + 0.3, at[2]], head], [0.006, 0.005, 0.004], 4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      leaf(ctx.stock("burnFruit", "both"), head, unit([Math.cos(a), -0.35, Math.sin(a)]), 0.075, i);
    }
    const slate = add(b.at, b.turn([-0.22, h + 0.012, 0]));
    ctx.stock("burnMetal", "both").stand(slate, 0.4).box([0, 0, 0], [0.34, 0.02, 0.24], 1, 0.005);
    ctx.stock("burnMetal", "both").stand([0, 0, 0], 0);
  }
  // The board behind the desk, with a moon, a bed and the count of nights.
  const board = (x: number, y: number): V3 => s(x, y, -2.93);
  for (let i = 0; i < 4; i++)
    wood.beam(
      board(-1.05, 1.12 + i * 0.27),
      board(1.05, 1.12 + i * 0.27),
      0.05,
      0.262,
      1.4,
      0.008,
      UP,
    );
  const chalk = (ax: number, ay: number, bx: number, by: number): void =>
    linen.beam(s(ax, ay, -2.897), s(bx, by, -2.897), 0.014, 0.014, 1, 0);
  for (let i = 0; i < 14; i++) {
    const [a, b] = [i * 0.33 + 0.6, (i + 1) * 0.33 + 0.6];
    chalk(
      -0.62 + Math.cos(a) * 0.22,
      1.66 + Math.sin(a) * 0.22,
      -0.62 + Math.cos(b) * 0.22,
      1.66 + Math.sin(b) * 0.22,
    );
    if (i < 8)
      chalk(
        -0.52 + Math.cos(a + 0.4) * 0.17,
        1.7 + Math.sin(a + 0.4) * 0.17,
        -0.52 + Math.cos(b + 0.4) * 0.17,
        1.7 + Math.sin(b + 0.4) * 0.17,
      );
  }
  for (const [ax, ay, bx, by] of [
    [-0.05, 1.45, 0.75, 1.45],
    [-0.05, 1.3, -0.05, 1.7],
    [0.75, 1.3, 0.75, 1.55],
    [0.05, 1.55, 0.25, 1.55],
    [0.25, 1.52, 0.65, 1.62],
  ] as const)
    chalk(ax, ay, bx, by);
  for (let i = 0; i < 12; i++) {
    const x = 0.05 + i * 0.07 + Math.floor(i / 5) * 0.08;
    chalk(x, 1.85, x + 0.015, 2.03);
  }
  // Hammocks between the poles.
  for (const [x, z] of [
    [-2, 3],
    [2, -3],
  ] as const) {
    sheet(
      linen,
      patch(6, 18, (a, b) => {
        const belly = 1 - (2 * a - 1) ** 2;
        const wide = 0.04 + 0.42 * Math.sqrt(belly);
        const across = b * 2 - 1;
        return s(
          x + (a * 2 - 1) * 1.55,
          1.35 - 0.6 * belly + 0.22 * across * across * belly,
          z + across * wide,
        );
      }),
    );
    for (const e of [-1, 1])
      rope(linen, s(x + e * 1.55, 1.35, z), s(x + e * 2, 1.75, z), 0.02, 0, 1);
  }
  // Sleeping mats in front of the board, each with a pillow.
  for (let i = 0; i < 4; i++) {
    const x = -2.6 + i * 1.7;
    sheet(
      linen,
      patch(6, 4, (a, b) =>
        s(x + (a - 0.5) * 0.7, 0.035 + 0.012 * luck(i, a * 9, b * 9), 0.5 + b * 1.5),
      ),
    );
    limb(
      linen,
      [s(x - 0.24, 0.1, 0.62), s(x, 0.12, 0.6), s(x + 0.24, 0.1, 0.62)],
      [0.07, 0.1, 0.07],
      8,
    );
  }
  // Small shoes in a line, taken off before lying down.
  for (let i = 0; i < 12; i++) {
    const x = -2.7 + Math.floor(i / 2) * 1.0 + (i % 2) * 0.13;
    const z = 2.35 + 0.03 * luck(i, 151);
    limb(
      wood,
      [s(x, 0.045, z), s(x, 0.05, z + 0.07), s(x, 0.035, z + 0.19)],
      [0.052, 0.05, 0.038],
      8,
    );
    turned(
      ctx.stock("burnWood"),
      s(x, 0.04, z),
      [
        [0, 0.05],
        [0.08, 0.044],
      ],
      8,
      true,
    );
  }
  // Washing on a line along the east side: small shirts, a cloth.
  const [la, lb] = [s(4.05, 2.25, -3), s(4.05, 2.25, 3)];
  rope(linen, la, lb, 0.015, 0.16, 10);
  [0.13, 0.3, 0.47, 0.66, 0.83].forEach((t, i) => {
    const wide = i === 2 ? 0.95 : 0.55;
    const long = i === 2 ? 0.95 : 0.6 + 0.15 * luck(i, 161);
    const sag = 0.16 * 4 * t * (1 - t);
    const zz = -3 + 6 * t;
    sheet(
      linen,
      patch(5, 6, (a, b) => {
        const waist = i === 2 ? 1 : b < 0.3 ? 1.35 : 0.85;
        const z = zz + (a - 0.5) * wide * waist;
        return s(
          4.05 + 0.09 * Math.sin(a * 9 + i) * b + 0.12 * b * luck(i, 162),
          2.25 - sag - b * long,
          z,
        );
      }).toReversed(),
    );
  });
  // Hats on pegs on the two front poles.
  for (const x of [-4, 0]) hat(ctx, s(x, 1.75, 3.16), 0.17);
  // Water for the class: a row of jars, one of them broken.
  for (let i = 0; i < 6; i++) {
    const p = s(-4.6 - 0.05 * luck(i, 171), 0, -2.2 + i * 0.62);
    jar(ctx, [p[0], ctx.ground(p[0], p[2]), p[2]], 0.85 + 0.3 * luck(i, 172), i === 3);
  }
}

/** The stone that wants shade, with the hat of the one who sits by it. */
export function shaded(ctx: Ctx, blocks: readonly Block[]): void {
  for (const b of blocks) {
    const [w, h, d] = b.half;
    rock(ctx.stock("burnStone"), b.at, [w * 1.05, h, d * 1.05], 7, 10);
    hat(ctx, [b.at[0] + 0.15, b.at[1] + h - 0.08, b.at[2]], 0.2);
    jar(ctx, [b.at[0] - w - 0.1, ctx.ground(b.at[0] - w - 0.1, b.at[2] + 0.4), b.at[2] + 0.4], 0.7);
  }
}

/** The stand of the first mirror. */
export function stand(ctx: Ctx, blocks: readonly Block[]): void {
  const metal = ctx.stock("burnMetal", "both");
  for (const b of blocks) {
    const [, h] = b.half;
    turned(
      metal,
      [b.at[0], b.at[1] - h, b.at[2]],
      [
        [0, 0.2],
        [0.06, 0.16],
        [0.12, 0.07],
        [0.9, 0.055],
        [1, 0.1],
        [1.1, 0.11],
        [1.11, 0.001],
      ],
      12,
    );
  }
}

/** Red pebbles everywhere, more of them where nobody walks. */
export function scree(ctx: Ctx): void {
  const red = ctx.stock("burnRed");
  for (let i = 0; i < 300; i++) {
    const x = X - 38 + 76 * luck(i, 181);
    const z = Z - 32 + 68 * luck(i, 182);
    if (Math.hypot(x - 632, z - 401) < 13.5) continue;
    const s = 0.04 + 0.2 * luck(i, 183) ** 3;
    rock(red, [x, ctx.ground(x, z) + s * 0.25, z], [s, s * 0.6, s * 0.8], i, 2, i);
  }
}
