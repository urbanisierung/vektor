/** The stepped well: old masonry, a rim, flagstones around it, the bell of Midnight, dry mud at the bottom. */
import { add, scale, type V3 } from "@vektor/shell";
import { type Block, luck, noise, timber } from "../kit/ruin";
import { along, type Ctx, courses, limb, quad, rod, stone, tri, turned, UP } from "./shapes";

/** As `PITS` in map.rs; `R` as in burn.rs. */
const PIT = { x: 632, z: 401, top: 90, deep: 72 } as const;
const R = 7.9;
/** Half the length of a side that is seen: beyond it the neighbour stands in front. */
const HALF = R * Math.tan(Math.PI / 12);
const FLOOR = PIT.deep + 0.1;
const TOP = PIT.top + 0.35;
const WATER = FLOOR + 12;

/** Along, up, and out of the block's face towards the middle of the well. */
const axes = (b: Block): [V3, V3, V3] => [b.turn([1, 0, 0]), UP, b.turn([0, 0, 1])];

export function lining(ctx: Ctx, walls: readonly Block[]): void {
  walls.forEach((block, i) => {
    const [u, , n] = axes(block);
    const face = add(block.at, scale(n, block.half[2]));
    const foot: V3 = [face[0], FLOOR, face[2]];
    const stones = ctx.stock("burnStone");
    // Behind the joints.
    const back = (a: number, y: number): V3 => along(foot, u, a, UP, y, n, -0.06);
    const high = TOP - 0.06 - FLOOR;
    quad(stones, back(-HALF, 0), back(HALF, 0), back(HALF, high), back(-HALF, high));
    // Mud has stood here: the lowest courses are red from it.
    const mud = ctx.stock("burnRed");
    // The line where water stood for years: dark, with a paler crust under it.
    const wet = ctx.stock("burnMetal", "both");
    const crust = ctx.stock("burnWood");
    courses(stones, [face[0], FLOOR + high / 2, face[2]], axes(block), 2 * HALF, high, {
      course: 0.46,
      long: 0.85,
      out: 0.13,
      seed: i * 101,
      other: (at) => {
        const under = WATER + 0.12 * noise(scale(at, 0.8)) - at[1];
        if (under > 0 && under < 0.6) return wet;
        if (under >= 0.6 && under < 1.5) return crust;
        return at[1] < FLOOR + 0.6 + 0.9 * noise(scale(at, 0.45)) ? mud : stones;
      },
    });
    paving(ctx, block, i);
  });
}

/** Flagstones on top of the wall, from the rim out to the ground. */
function paving(ctx: Ctx, block: Block, side: number): void {
  const [u, , n] = axes(block);
  const middle: V3 = [PIT.x, TOP, PIT.z];
  const out = scale(n, -1);
  const from = side === 1 ? R : R + 0.9;
  const to = R + 4.9;
  const t = Math.tan(Math.PI / 12);
  const at = (d: number, a: number, y = 0): V3 => along(middle, out, d, u, a, UP, y);
  const slabs = ctx.stock("burnSlab");
  // Dust in the joints.
  quad(
    ctx.stock("burnRed"),
    at(from, -from * t, -0.04),
    at(from, from * t, -0.04),
    at(to, to * t, -0.04),
    at(to, -to * t, -0.04),
  );
  const rows = Math.round((to - from) / 1.6);
  const deep = (to - from) / rows;
  for (let r = 0; r < rows; r++) {
    const near = from + r * deep + 0.012;
    const far = from + (r + 1) * deep - 0.012;
    const count = Math.max(1, Math.round((2 * near * t) / 1.9));
    // Cuts across the row, as parts of its width, the same for both edges of a joint.
    const cut = (k: number): number =>
      (2 * k) / count - 1 + (k % count ? (0.7 * (luck(side, r, k) - 0.5)) / count : 0);
    for (let k = 0; k < count; k++) {
      const high = 0.008 * luck(side, k, r);
      const corners = (pull: number, y: number): [V3, V3, V3, V3] => {
        const [a, b] = [cut(k), cut(k + 1)];
        return [
          at(near + pull, a * near * t + 0.012 + pull, y),
          at(near + pull, b * near * t - 0.012 - pull, y),
          at(far - pull, b * far * t - 0.012 - pull, y),
          at(far - pull, a * far * t + 0.012 + pull, y),
        ];
      };
      const [foot, head] = [corners(0, -0.04), corners(0.025, high)];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        quad(slabs, foot[i]!, foot[j]!, head[j]!, head[i]!);
      }
      quad(slabs, head[0], head[1], head[2], head[3]);
    }
  }
  // Red dust blown against the rim, and a little lying further out.
  for (let i = 0; i < 4; i++) {
    const d = i < 3 ? from + 0.08 : from + 1 + (to - from - 1.6) * luck(side, i, 33);
    const a = (luck(side, i, 34) * 2 - 1) * d * t * 0.8;
    const size = 0.35 + 0.5 * luck(side, i, 35);
    drift(ctx, at(d, a, 0), u, out, [size * 1.5, size * (i < 3 ? 0.3 : 0.5)], side * 7 + i);
  }
  // The outer edge, down to the ground.
  const stones = ctx.stock("burnStone");
  const edge = at(to, 0, -0.45);
  courses(stones, edge, [scale(u, -1), UP, out], 2 * to * t, 0.85, {
    course: 0.42,
    long: 0.9,
    out: 0.06,
    seed: side * 17 + 3,
  });
  const far = ctx.stock("burnStone", "far");
  quad(far, at(from, -from * t), at(from, from * t), at(to, to * t), at(to, -to * t));
}

/** A thin ragged heap of sand, its edge lying just under what it covers. */
function drift(
  ctx: Ctx,
  at: V3,
  u: V3,
  v: V3,
  [a, b]: readonly [number, number],
  seed: number,
): void {
  const sand = ctx.stock("burnRed");
  const ring = Array.from({ length: 16 }, (_, i): V3 => {
    const turn = (i / 16) * Math.PI * 2;
    const r = 0.6 + 0.5 * luck(seed, i);
    const p = along(at, u, Math.cos(turn) * a * r, v, Math.sin(turn) * b * r, UP, 0);
    return [p[0], at[1] - 0.004, p[2]];
  });
  const middle: V3 = [at[0], at[1] + 0.035 + 0.03 * luck(seed, 17), at[2]];
  const flip = u[2] * v[0] - u[0] * v[2] < 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    tri(sand, middle, flip ? q : p, flip ? p : q);
  });
}

/** The lip around the shaft: two courses of wedge-shaped stones, mitred where the sides meet. */
export function rim(ctx: Ctx, blocks: readonly Block[]): void {
  const t = Math.tan(Math.PI / 12);
  const stones = ctx.stock("burnStone");
  for (const block of blocks) {
    const [u, , n] = axes(block);
    const [, h] = block.half;
    const out = scale(n, -1);
    const middle: V3 = [PIT.x, block.at[1], PIT.z];
    for (const [course, low, high, near, far] of [
      [0, -h, 0, R + 0.03, R + 0.86],
      [1, 0, h, R, R + 0.9],
    ] as const) {
      // Along the side as parts of its half width, which grows outwards.
      for (let a = -1, i = 0; a < 0.99; i++) {
        let next = a + 0.3 + 0.25 * luck(block.index, course, i);
        if (1 - next < 0.18) next = 1;
        const sink = 0.035 * luck(block.index, i, course + 3);
        const at = (s: number, d: number, y: number, pull = 0): V3 => {
          const wide = d * t;
          return along(
            middle,
            out,
            d,
            u,
            s * wide + (s === a ? 0.012 + pull : -0.012 - pull),
            UP,
            y,
          );
        };
        const ring = (y: number, pull: number): V3[] => [
          at(a, near + pull, y, pull),
          at(next, near + pull, y, pull),
          at(next, far - pull, y, pull),
          at(a, far - pull, y, pull),
        ];
        const [foot, edge, top] = [
          ring(low, 0),
          ring(high - sink - 0.05, 0),
          ring(high - sink, 0.05),
        ];
        for (let k = 0; k < 4; k++) {
          const j = (k + 1) % 4;
          quad(stones, foot[k]!, foot[j]!, edge[j]!, edge[k]!);
          quad(stones, edge[k]!, edge[j]!, top[j]!, top[k]!);
        }
        quad(stones, top[0]!, top[1]!, top[2]!, top[3]!);
        a = next;
      }
    }
    timber(ctx.stock("burnStone", "far"), block, [R * t, h, block.half[2]], [0, 0, 0], 1, 0);
  }
}

/** Height of a flight's upper side above or below the point, if the point lies over it. */
function over(b: Block, x: number, z: number): number | undefined {
  const [across, up, long] = [b.turn([1, 0, 0]), b.turn(UP), b.turn([0, 0, 1])];
  const [dx, dz] = [x - b.at[0], z - b.at[2]];
  const y = (b.half[1] - dx * up[0] - dz * up[2]) / up[1];
  const d: V3 = [dx, y, dz];
  const inside = (axis: V3, half: number): boolean =>
    Math.abs(d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2]) <= half;
  return inside(across, b.half[0]) && inside(long, b.half[2]) ? b.at[1] + y : undefined;
}

/**
 * The stair as one spiral of wedge-shaped steps. The simulation's flights overlap: each step lies on the highest of
 * those of its own turn, which is where she stands.
 */
export function stairs(ctx: Ctx, blocks: readonly Block[]): void {
  const stones = ctx.stock("burnRed");
  const sloped = blocks.filter((b) => Math.abs(b.turn([0, 0, 1])[1]) > 0.05);
  for (const b of blocks) if (!sloped.includes(b)) timber(stones, b, b.half, [0, 0, 0], 1, 0.05);
  // Sides walked from the top.
  const flights = sloped.map((b) => ({
    b,
    n: Math.round((PIT.top + 0.875 - b.at[1] - b.half[1]) / 1.05),
  }));
  const each = Math.PI / 6 / 8;
  const last = Math.max(...flights.map((f) => f.n));
  for (let k = 0; k < (last + 1) * 8; k++) {
    const turns = (k + 0.5) / 8;
    const at = (part: number, r: number, y: number): V3 => {
      const a = (k + part) * each;
      return [PIT.x - Math.sin(a) * r, y, PIT.z - Math.cos(a) * r];
    };
    const middle = at(0.5, R - 1, 0);
    let top: number | undefined;
    for (const { b, n } of flights) {
      if (Math.abs(n - turns) > 1.5) continue;
      const y = over(b, middle[0], middle[2]);
      if (y !== undefined && (top === undefined || y > top)) top = y;
    }
    if (top === undefined) continue;
    top -= 0.015 * luck(k, 3);
    const low = top - 0.34 - 0.08 * luck(k, 4);
    const inner = R - 2 + 0.09 * luck(k, 5);
    const outer = R + 0.02;
    const ring = (y: number, pull: number): [V3, V3, V3, V3] => [
      at(0.01, inner + pull, y),
      at(0.99, inner + pull, y),
      at(0.99, outer, y),
      at(0.01, outer, y),
    ];
    const [foot, edge, tread] = [ring(low, 0.04), ring(top - 0.04, 0), ring(top, 0.04)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(stones, foot[i]!, foot[j]!, edge[j]!, edge[i]!);
      quad(stones, edge[i]!, edge[j]!, tread[j]!, tread[i]!);
    }
    quad(stones, tread[0], tread[1], tread[2], tread[3]);
    quad(stones, foot[3], foot[2], foot[1], foot[0]);
    if (k % 4) continue;
    ctx
      .stock("burnStone")
      .beam(at(0.5, outer, low - 0.14), at(0.5, outer - 1.1, low - 0.07), 0.3, 0.26, 1, 0.07);
  }
}

/** A niche of squared stones; in it the bell on its beam. */
export function belfry(ctx: Ctx, blocks: readonly Block[]): void {
  const stones = ctx.stock("burnStone");
  for (const b of blocks) {
    const [w, h, d] = b.half;
    const [x, y, z] = [b.turn([1, 0, 0]), b.turn([0, 1, 0]), b.turn([0, 0, 1])];
    timber(stones, b, [w - 0.04, h - 0.04, d - 0.04], [0, 0, 0], 1, 0);
    const lay = { course: 0.55, long: 0.75, out: 0.05, seed: b.index };
    const face = (n: V3, u: V3, v: V3, deep: number, wide: number, high: number): void =>
      courses(stones, add(b.at, scale(n, deep - 0.02)), [u, v, n], wide, high, lay);
    face(z, x, y, d, 2 * w, 2 * h);
    face(x, scale(z, -1), y, w, 2 * d, 2 * h);
    face(scale(x, -1), z, y, w, 2 * d, 2 * h);
    face(scale(y, -1), x, z, h, 2 * w, 2 * d);
    face(y, x, scale(z, -1), h, 2 * w, 2 * d);
  }
  const lintel = blocks.reduce((a, b) => (b.at[1] > a.at[1] ? b : a));
  const x = lintel.turn([1, 0, 0]);
  const hang = add(lintel.at, lintel.turn([0, -2.3, -0.5]));
  const wood = ctx.stock("burnWood");
  wood.beam(add(hang, scale(x, -2.7)), add(hang, scale(x, 2.7)), 0.3, 0.34, 1, 0.04);
  bell(ctx, add(hang, [0, -1.5, 0]));
  const metal = ctx.stock("burnMetal", "both");
  for (const s of [-0.16, 0.16])
    rod(
      metal,
      add(hang, add(scale(x, s), [0, 0.2, 0])),
      add(hang, add(scale(x, s), [0, -0.34, 0])),
      0.07,
    );
}

/** A bronze bell 1.2 m high, its lip at `at`. */
function bell(ctx: Ctx, at: V3): void {
  const metal = ctx.stock("burnMetal", "both");
  const outside: readonly (readonly [number, number])[] = [
    [0, 0.6],
    [0.04, 0.66],
    [0.1, 0.64],
    [0.2, 0.55],
    [0.36, 0.47],
    [0.6, 0.41],
    [0.86, 0.37],
    [1, 0.33],
    [1.1, 0.23],
    [1.15, 0.12],
    [1.16, 0.001],
  ];
  metal.lathe(at, outside, 28, 1);
  metal.lathe(
    at,
    outside.toReversed().map(([y, r]) => [y * 0.94, r * 0.88] as const),
    28,
    1,
  );
  // Its mouth, two bands and the clapper.
  metal.lathe(
    at,
    [
      [0, 0.53],
      [0, 0.6],
    ],
    28,
    1,
  );
  for (const [y, r] of [
    [0.22, 0.56],
    [0.9, 0.38],
  ] as const)
    metal.lathe(
      at,
      [
        [y - 0.03, r - 0.02],
        [y, r + 0.025],
        [y + 0.03, r - 0.02],
      ],
      28,
      1,
    );
  rod(metal, add(at, [0, 1.05, 0]), add(at, [0.04, 0.06, 0]), 0.04);
  turned(
    metal,
    add(at, [0.04, -0.04, 0]),
    [
      [0, 0.001],
      [0.03, 0.08],
      [0.1, 0.09],
      [0.17, 0.001],
    ],
    10,
  );
  turned(
    metal,
    add(at, [0, 1.16, 0]),
    [
      [0, 0.14],
      [0.1, 0.1],
      [0.18, 0.001],
    ],
    10,
  );
}

/** Mud that dried and broke into plates, their edges curled; a dead branch and what fell in. */
export function driedMud(ctx: Ctx): void {
  const dark = ctx.stock("burnWood");
  const plates = ctx.stock("burnLinen", "both");
  const ring = (i: number, r: number, y: number): V3 => {
    const a = (i / 24) * Math.PI * 2;
    return [PIT.x + Math.sin(a) * r, y, PIT.z + Math.cos(a) * r];
  };
  for (let i = 0; i < 24; i++)
    tri(
      dark,
      [PIT.x, FLOOR + 0.01, PIT.z],
      ring(i, R + 0.2, FLOOR + 0.01),
      ring(i + 1, R + 0.2, FLOOR + 0.01),
    );
  const cell = 0.74;
  const n = Math.ceil(R / cell);
  const corner = (i: number, j: number): [number, number] => [
    PIT.x + (i + 0.95 * (luck(i, j, 5) - 0.5)) * cell,
    PIT.z + (j + 0.95 * (luck(i, j, 6) - 0.5)) * cell,
  ];
  for (let i = -n; i < n; i++)
    for (let j = -n; j < n; j++) {
      const c = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)];
      const mid = [0, 1].map((k) => c.reduce((s, p) => s + p[k]!, 0) / 4) as [number, number];
      if (Math.hypot(mid[0] - PIT.x, mid[1] - PIT.z) > R - 0.2) continue;
      const lift = 0.025 + 0.02 * luck(i, j, 7);
      const points = c.map(([x, z], k): V3 => [
        x + (mid[0] - x) * 0.07,
        FLOOR + lift + 0.035 * luck(i + k, j, 8),
        z + (mid[1] - z) * 0.07,
      ]);
      const heart: V3 = [mid[0], FLOOR + lift, mid[1]];
      points.forEach((p, k) => tri(plates, heart, p, points[(k + 1) % 4]!));
    }
  for (let i = 0; i < 12; i++) {
    const a = luck(i, 66) * Math.PI * 2;
    const r = (R - 1.2) * (i < 8 ? 1 : luck(i, 67));
    const c: V3 = [PIT.x + Math.sin(a) * r, FLOOR + 0.07, PIT.z + Math.cos(a) * r];
    drift(ctx, c, [Math.cos(a), 0, -Math.sin(a)], [Math.sin(a), 0, Math.cos(a)], [1.5, 0.8], i);
  }
  limb(
    dark,
    [
      [PIT.x - 3, FLOOR + 0.1, PIT.z + 2],
      [PIT.x - 2.2, FLOOR + 0.14, PIT.z + 2.5],
      [PIT.x - 1.3, FLOOR + 0.08, PIT.z + 2.4],
      [PIT.x - 0.6, FLOOR + 0.2, PIT.z + 2.9],
    ],
    [0.09, 0.07, 0.05, 0.02],
    7,
    0.4,
  );
  const stones = ctx.stock("burnStone");
  for (let i = 0; i < 26; i++) {
    const a = luck(i, 61) * Math.PI * 2;
    const r = R - 0.3 - 1.4 * luck(i, 62) ** 2;
    const c: V3 = [PIT.x + Math.sin(a) * r, FLOOR + 0.06, PIT.z + Math.cos(a) * r];
    const s = 0.08 + 0.14 * luck(i, 63);
    stone(stones, c, [[1, 0, 0], [0, 0, -1], UP], [s, s * 0.8], s * 0.7, i);
  }
}
