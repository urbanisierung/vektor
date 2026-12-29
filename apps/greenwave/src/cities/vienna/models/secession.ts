/** The Secession, Joseph Olbrich 1898: white blocks 9.5 m high, four pylons of 16.5 m and between them the ball of gilded laurel, 9 m across. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { opening } from "@vektor/hudson/landmarks/parts";

/** The axis of the front and the middle of the dome. */
const [X, Z] = [-0.45, -10.2];
/** The front of the entrance block and of the wings beside it. */
const [PORCH, FRONT] = [-17.45, -16.6];
/** The ball: its middle and radii. */
const [BALL, R, UP] = [17.9, 4.6, 4.2];

/** Numbers that look like chance but are the same every time. */
const chance = (i: number): number => {
  const v = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A leaf at `p` on a surface facing `n`, `long` towards `along`: gilded outside, duller inside. */
function leaf(kit: Kit, p: V3, n: V3, along: V3, long: number, i: number, both = true): void {
  const side: V3 = [
    n[1] * along[2] - n[2] * along[1],
    n[2] * along[0] - n[0] * along[2],
    n[0] * along[1] - n[1] * along[0],
  ];
  const wide = (long * 0.3) / (Math.hypot(...side) || 1);
  const l = long / 2 / (Math.hypot(...along) || 1);
  const at = (a: number, b: number): V3 => [
    p[0] + along[0] * a + side[0] * b,
    p[1] + along[1] * a + side[1] * b,
    p[2] + along[2] * a + side[2] * b,
  ];
  const points = [at(-l, 0), at(0, -wide), at(l, 0), at(0, wide)];
  kit.near(chance(i + 33) < 0.6 ? "floodGold" : "gold").facing(points, n);
  if (both) kit.near("gold").facing(points, [-n[0], -n[1], -n[2]]);
}

/** Foliage flat on a wall facing -z: an ellipse full of leaves. */
function foliage(kit: Kit, [x, y, z]: V3, w: number, h: number, count: number, seed: number): void {
  for (let i = 0; i < count; i++) {
    const [a, r] = [chance(seed + i) * Math.PI * 2, Math.sqrt(chance(seed + i + 500))];
    const turn = chance(seed + i + 900) * Math.PI;
    leaf(
      kit,
      [x + Math.cos(a) * r * w, y + Math.sin(a) * r * h, z - (i % 3) * 0.025],
      [0, 0, -1],
      [Math.cos(turn), Math.sin(turn), 0],
      0.42,
      i,
      false,
    );
  }
}

/** A point of the ball: `a` around, `h` from -1 below to 1 on top. */
const on = (a: number, h: number, out = 1): V3 => {
  const flat = Math.sqrt(1 - h * h) * R * out;
  return [X + Math.cos(a) * flat, BALL + h * UP * out, Z + Math.sin(a) * flat];
};

/** The ball: leaves all over, on fine gilded ribs, with berries among them. */
function laurel(kit: Kit): void {
  const count = 820;
  for (let i = 0; i < count; i++) {
    const h = 1 - (2 * (i + 0.5)) / count;
    if (h < -0.86) continue;
    const a = i * 2.39996;
    const p = on(a, h, 0.96 + chance(i) * 0.09);
    const n: V3 = [Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h)];
    const turn = chance(i + 77) * Math.PI * 2;
    // Some direction in the surface.
    const u: V3 = [-Math.sin(a), 0, Math.cos(a)];
    const v: V3 = [-Math.cos(a) * h, Math.sqrt(1 - h * h), -Math.sin(a) * h];
    const along: V3 = [0, 1, 2].map(
      (k) => u[k]! * Math.cos(turn) + v[k]! * Math.sin(turn),
    ) as unknown as V3;
    leaf(kit, p, n, along, 0.72 + chance(i + 7) * 0.25, i);
    if (i % 9 === 0) kit.near("floodGold").box(on(a + 0.09, h, 1), [0.14, 0.14, 0.14]);
  }
  const ribs = kit.near("floodGold");
  for (let m = 0; m < 12; m++) {
    const a = (m / 12) * Math.PI * 2;
    ribs.bars(
      Array.from({ length: 11 }, (_, k) => on(a, -0.9 + k * 0.188, 0.95)),
      0.09,
    );
  }
  for (const h of [-0.62, -0.1, 0.45, 0.83])
    ribs.bars(
      Array.from({ length: 25 }, (_, k) => on((k / 24) * Math.PI * 2, h, 0.95)),
      0.08,
    );
}

/** A white block with its overhanging cornice and two fine golden lines under it. */
function block(
  kit: Kit,
  [x, z]: P2,
  [w, d]: P2,
  high: number,
  stuff: "floodCream" | "floodStone" | "floodStoneMid",
  gilt = true,
): void {
  kit.both(stuff).walls(rect(x, z, w, d), { from: 0, to: high });
  kit.near("floodStone").walls(rect(x, z, w + 0.25, d + 0.25), { from: 0, to: 0.9 });
  const top = kit.near("floodCream");
  top.walls(rect(x, z, w + 0.7, d + 0.7), { from: high - 0.45, to: high - 0.1, bottom: true });
  top.walls(rect(x, z, w + 0.2, d + 0.2), { from: high - 0.1, to: high + 0.25 });
  if (!gilt) return;
  for (const [y, t] of [
    [high - 0.75, 0.1],
    [high - 1.05, 0.05],
  ] as const)
    kit.near("floodGold").walls(rect(x, z, w + 0.08, d + 0.08), { from: y, to: y + t, top: false });
}

export const secession: Model = {
  id: "secession",
  marks: [1],
  at: [1022, 15.6, 278],
  bearing: 136.8,
  far: 800,
  build(kit) {
    const gold = kit.near("floodGold");
    const pale = kit.near("floodCream");
    // The hall behind, its side aisles and the low rooms at the back, under roofs of glass.
    block(kit, [-0.4, 5.5], [21, 27], 10, "floodStoneMid", false);
    block(kit, [-12, 2], [6.8, 20], 8.3, "floodStone", false);
    block(kit, [11, 2.5], [7.2, 20.4], 8.3, "floodStone", false);
    block(kit, [-0.6, 14.6], [13.6, 5], 5.8, "floodStoneMid", false);
    for (const x of [-11.6, 10.4, -0.4])
      block(kit, [x, 2.4], [x === -0.4 ? 7 : 3.6, 12], x === -0.4 ? 11 : 9, "floodStoneMid", false);
    kit.near("roomWarm").box([-0.4, 11.15, 2.4], [4.6, 0.1, 9]);
    // Slim pilasters along the hall's sides.
    for (const x of [-15.45, 14.65])
      for (let z = -6; z <= 11; z += 3.4) pale.box([x, 3.9, z], [0.3, 7.6, 0.55]);

    // The wings of the front, one to each side of the door.
    for (const side of [-1, 1]) {
      const x = X + side * 8.7;
      block(kit, [x, (FRONT - 8) / 2], [8.2, -8 - FRONT], 9.5, "floodCream");
      // Three golden stems that hang from the cornice, at the outer corner.
      for (let k = 0; k < 3; k++) {
        const u = X + side * (11.2 + k * 0.45);
        gold.box([u, 6.6 - k * 0.25, FRONT - 0.06], [0.07, 4 - k * 0.5, 0.06]);
        gold.box([u, 4.45, FRONT - 0.08], [0.2, 0.2, 0.08]);
      }
      // A tree of laurel beside the porch: its stem and its crown under the cornice.
      const t = X + side * 5.75;
      for (const d of [-0.28, 0, 0.28]) gold.box([t + d, 3.6, FRONT - 0.05], [0.07, 6, 0.06]);
      foliage(kit, [t + side * 0.3, 7.4, FRONT - 0.08], 1.25, 1.35, 130, side * 40 + 100);
      // A tall panel framed in the white.
      const c = X + side * 8.6;
      kit.near("floodStone").box([c, 4.6, FRONT - 0.03], [2.6, 4.6, 0.06]);
      kit.near("floodCream").box([c, 4.6, FRONT - 0.08], [2.1, 4.1, 0.06]);
      // The great tubs on their turtles.
      const tub: V3 = [X + side * 5.3, 0, -18.4];
      kit.near("floodStoneMid").box([tub[0], 0.3, tub[2]], [1.5, 0.6, 1.5]);
      kit.near("floodCopperDim").lathe(
        [tub[0], 0.6, tub[2]],
        [
          [0, 0.45],
          [0.25, 0.75],
          [0.85, 1.05],
          [1, 1],
        ],
        12,
      );
      gold.lathe(
        [tub[0], 1.45, tub[2]],
        [
          [0, 1.08],
          [0.1, 1.08],
        ],
        12,
      );
      kit.near("foliageOlive").lathe(
        [tub[0], 1.6, tub[2]],
        [
          [0, 0.85],
          [0.5, 0.7],
          [1, 0],
        ],
        10,
      );
    }

    // The entrance: a deep porch with a round head, bronze doors at its end.
    const porch = kit.both("floodCream");
    const depth = FRONT + 1.4 - PORCH;
    porch.plate(
      [
        [X - 4.75, 0],
        [X + 4.75, 0],
        [X + 4.75, 12.2],
        [X - 4.75, 12.2],
      ],
      [opening(X, 1.2, 4.4, 8.4, 10)],
      [0, 0, PORCH + depth / 2],
      [1, 0, 0],
      [0, 1, 0],
      depth,
    );
    block(kit, [X, -11.6], [9.5, 7.6], 13, "floodCream", false);
    const back = FRONT + 1.35;
    kit.near("roomWarm").box([X, 4.3, back], [4.4, 6.2, 0.05]);
    for (const side of [-1, 1]) {
      kit.near("bronze").box([X + side * 0.75, 3.1, back - 0.1], [1.4, 3.8, 0.12]);
      for (const y of [2.2, 3.6, 4.6]) gold.box([X + side * 0.75, y, back - 0.18], [1, 0.06, 0.04]);
      kit.near("lampWarm").box([X + side * 1.85, 5.2, back - 0.15], [0.22, 0.4, 0.22]);
    }
    pale.box([X, 5.35, back - 0.15], [4.4, 0.35, 0.2]);
    // The three masks over the door.
    for (const x of [-1.15, 0, 1.15]) {
      gold.lathe(
        [X + x, 5.9, back - 0.2],
        [
          [0, 0],
          [0.2, 0.28],
          [0.55, 0.34],
          [0.85, 0.22],
          [0.95, 0],
        ],
        8,
      );
      foliage(kit, [X + x, 6.6, back - 0.3], 0.5, 0.3, 14, x * 30 + 300);
    }
    // The frame of the porch in gold, and foliage over it where the words are.
    const rim = opening(X, 1.2, 4.75, 8.6, 12);
    gold.bars(
      rim.map(([x, y]): V3 => [x, y, PORCH - 0.05]),
      0.12,
    );
    foliage(kit, [X - 3.55, 8.9, PORCH - 0.05], 1, 1.7, 110, 700);
    foliage(kit, [X + 3.55, 8.9, PORCH - 0.05], 1, 1.7, 110, 900);
    foliage(kit, [X, 10, PORCH - 0.05], 2.3, 0.55, 110, 1100);
    for (const side of [-1, 1])
      for (let k = 0; k < 3; k++)
        gold.box([X + side * (2.9 + k * 0.35), 4.3, PORCH - 0.05], [0.06, 6, 0.06]);
    pale.walls(rect(X, PORCH + 0.4, 10.2, 1.4), { from: 11.5, to: 11.95, bottom: true });
    gold.box([X, 11.25, PORCH - 0.03], [9.4, 0.1, 0.05]);
    gold.box([X, 10.9, PORCH - 0.03], [9.4, 0.05, 0.05]);
    // The steps up to the door.
    for (let k = 0; k < 6; k++)
      kit
        .near(k % 2 ? "floodStone" : "floodStoneMid")
        .box([X, 0.1 + k * 0.1, PORCH - 1.9 + k * 0.32], [6.6 - k * 0.2, 0.2 + k * 0.2, 0.36]);
    kit.near("floodStone").box([X, 0.6, (PORCH + back) / 2], [4.4, 1.2, back - PORCH]);

    // The four pylons, tapering, with their caps and hanging lines.
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const [x, z] = [X + sx * 4.1, Z + sz * 4];
        kit.both("floodCream").walls(rect(x, z, 2.4, 2.4), {
          from: 11,
          to: 16,
          into: rect(x, z, 2, 2),
        });
        pale.walls(rect(x, z, 2.55, 2.55), { from: 16, to: 16.5, bottom: true });
        gold.walls(rect(x, z, 2.35, 2.35), { from: 15.6, to: 15.72, top: false });
        for (const d of [-0.35, 0, 0.35]) gold.box([x + d, 14.2, z + sz * 1.17], [0.07, 2, 0.05]);
      }
    // The drum in which the ball sits, gilded at its edge.
    const drum: P2[] = [
      [13, 3.9],
      [13.8, 3.6],
      [14.2, 2.9],
      [14.7, 2.6],
    ];
    kit.both("floodStone").lathe([X, 0, Z], drum, 24);
    gold.lathe(
      [X, 0, Z],
      [
        [13.7, 3.75],
        [13.95, 3.6],
      ],
      24,
    );
    laurel(kit);

    const far = kit.far("floodGold");
    far.lathe(
      [X, BALL, Z],
      [
        [-UP, 0.6],
        [-UP * 0.6, R * 0.78],
        [0, R * 0.95],
        [UP * 0.6, R * 0.76],
        [UP, 0],
      ],
      10,
    );
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        kit.far("floodCream").box([X + sx * 4.1, 14.5, Z + sz * 4], [2.2, 4, 2.2], false);
  },
};
