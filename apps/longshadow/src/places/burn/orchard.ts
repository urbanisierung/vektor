/** The orchard: stumps and dead trunks in rows, and the one apple tree that somebody still waters. */
import { add, scale, unit, type V3 } from "@vektor/shell";
import { type Block, luck } from "../kit/ruin";
import { type Ctx, leaf, limb, rock, turned } from "./shapes";

export function orchard(ctx: Ctx, blocks: readonly Block[], crown: Block): void {
  for (const b of blocks) {
    const trunk = b.half[0] > 0.17;
    if (trunk) apple(ctx, b, crown);
    else dead(ctx, b);
  }
}

/** A grey trunk, broken off, some with arms left. */
function dead(ctx: Ctx, b: Block): void {
  const wood = ctx.stock("burnWood");
  const [x, y, z] = [b.at[0], b.at[1] + b.half[1] - 2.3, b.at[2]];
  const n = b.index;
  const bent = (k: number): number => (k === 0 ? 0 : (0.05 + 0.025 * k) * 2 * (luck(n, k) - 0.5));
  const tall = 1.5 + 0.8 * luck(n, 3);
  const path: V3[] = [0, 0.1, 0.4, 0.72, 1].map((t, k) => [
    x + bent(k),
    y - 0.1 + t * (tall + 0.1),
    z + bent(k + 7),
  ]);
  limb(wood, path, [0.3, 0.17, 0.15, 0.11, 0.07], 11, 0.7, n);
  limb(ctx.stock("burnWood", "far"), [path[0]!, path[4]!], [0.16, 0.1], 4);
  // Splinters where it broke.
  const top = path[4]!;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + n;
    limb(
      wood,
      [
        add(top, [Math.cos(a) * 0.05, -0.15, Math.sin(a) * 0.05]),
        add(top, [Math.cos(a) * 0.09, 0.08 + 0.25 * luck(n, i), Math.sin(a) * 0.09]),
      ],
      [0.035, 0.002],
      4,
    );
  }
  const arms = 2 + Math.floor(luck(n, 9) * 2.4);
  for (let i = 0; i < arms; i++) {
    const a = luck(n, i, 10) * Math.PI * 2;
    const from = path[i === 0 ? 4 : 3]!;
    const to = (r: number, up: number): V3 => add(from, [Math.cos(a) * r, up, Math.sin(a) * r]);
    const elbow = to(0.34, 0.4);
    limb(wood, [from, to(0.2, 0.18), elbow, to(0.5, 0.95)], [0.1, 0.07, 0.05, 0.01], 7, 0.4, n + i);
    limb(wood, [elbow, to(0.68, 0.62)], [0.025, 0.003], 4);
  }
}

/** A gnarled trunk that forks three times, leaves in clusters at the ends, a few apples. */
function apple(ctx: Ctx, b: Block, crown: Block): void {
  const wood = ctx.stock("burnWood");
  const leaves = ctx.stock("burnLeaf", "both");
  const fruit = ctx.stock("burnFruit", "both");
  const [x, y, z] = [b.at[0], b.at[1] - b.half[1] + 0.6, b.at[2]];
  const path: V3[] = [
    [x, y - 0.15, z],
    [x, y + 0.12, z],
    [x + 0.07, y + 0.55, z - 0.04],
    [x - 0.05, y + 1.05, z + 0.05],
    [x + 0.03, y + 1.6, z],
  ];
  limb(wood, path, [0.5, 0.31, 0.25, 0.22, 0.23], 18, 0.55, 3);
  limb(ctx.stock("burnWood", "far"), [path[0]!, path[4]!], [0.22, 0.18], 5);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + 0.4;
    limb(
      wood,
      [
        [x, y + 0.3, z],
        [x + Math.cos(a) * 0.3, y + 0.04, z + Math.sin(a) * 0.3],
        [x + Math.cos(a) * 0.7, y - 0.08, z + Math.sin(a) * 0.7],
      ],
      [0.13, 0.07, 0.02],
      7,
      0.4,
      i,
    );
  }
  const middle = crown.at;
  const [w, h, d] = crown.half;
  let ends = 0;
  let apples = 0;
  const grow = (from: V3, way: V3, long: number, r: number, depth: number, seed: number): void => {
    const jig = (k: number): number => luck(seed, k) - 0.5;
    const mid = add(add(from, scale(way, long * 0.5)), [
      jig(1) * long * 0.3,
      jig(2) * long * 0.2 + 0.04,
      jig(3) * long * 0.3,
    ]);
    const to = add(mid, scale(unit(add(way, [jig(4) * 0.5, 0.25, jig(5) * 0.5])), long * 0.55));
    limb(wood, [from, mid, to], [r, r * 0.82, r * 0.62], depth > 1 ? 9 : 5, 0.45, seed);
    if (depth > 0) {
      for (let i = 0; i < 2 + (depth > 2 ? 1 : 0); i++) {
        const a = seed * 2.4 + i * 2.6;
        const next = unit(add(way, [Math.cos(a) * 0.85, 0.25 * jig(6 + i), Math.sin(a) * 0.85]));
        grow(i === 1 ? mid : to, next, long * 0.74, r * 0.6, depth - 1, seed * 3 + i + 1);
      }
      if (depth > 1) return;
    }
    ends++;
    for (let i = 0; i < 85; i++) {
      const a = luck(seed, i, 20) * Math.PI * 2;
      const up = luck(seed, i, 21) * 2 - 1;
      const reach = 0.12 + 0.3 * Math.sqrt(luck(seed, i, 22));
      const at: V3 = [
        to[0] + Math.cos(a) * reach,
        to[1] + up * reach * 0.6,
        to[2] + Math.sin(a) * reach,
      ];
      const hang = unit([Math.cos(a + 1), luck(seed, i, 23) - 0.65, Math.sin(a + 1)]);
      leaf(leaves, at, hang, 0.11 + 0.06 * luck(seed, i, 24), seed + i);
    }
    if (ends % 3 === 0 && apples < 11) {
      apples++;
      sphere(fruit, [to[0] + 0.14, to[1] - 0.24, to[2] + 0.1], 0.06);
      limb(wood, [[to[0] + 0.14, to[1] - 0.14, to[2] + 0.1], to], [0.006, 0.01], 3);
    }
  };
  const top = path[4]!;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.6;
    const way = unit([Math.cos(a) * 0.85, 0.65, Math.sin(a) * 0.85]);
    grow(top, way, Math.min(w, d, h) * 0.72, 0.13, 3, 11 + i * 17);
  }
  // Keeps the crown about where the solid is.
  grow(top, [0.05, 1, 0.02], (middle[1] - top[1]) * 0.6, 0.11, 2, 97);
  // What fell, and a ring of stones that holds the water.
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9;
    sphere(
      fruit,
      [x + Math.cos(a) * (0.6 + 0.2 * i), ctx.ground(x, z) + 0.05, z + Math.sin(a) * 0.9],
      0.055,
    );
  }
  const stones = ctx.stock("burnStone");
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2;
    const [px, pz] = [x + Math.cos(a) * 1.15, z + Math.sin(a) * 1.15];
    rock(stones, [px, ctx.ground(px, pz) + 0.06, pz], [0.2, 0.13, 0.17], i + 5, 3, -a);
  }
}

function sphere(stock: ReturnType<Ctx["stock"]>, at: V3, r: number): void {
  turned(
    stock,
    at,
    [
      [-r * 0.85, 0.001],
      [-r * 0.75, r * 0.6],
      [0, r],
      [r * 0.65, r * 0.75],
      [r * 0.85, r * 0.3],
      [r * 0.7, 0.001],
    ],
    10,
  );
}
