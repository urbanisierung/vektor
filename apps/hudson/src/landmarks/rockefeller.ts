/**
 * Rockefeller Center, 1933. 30 Rockefeller Plaza: a thin slab of limestone 260 m high with stepped narrow ends and the terrace on top,
 * floodlit at night; to the east the great Christmas tree, the sunken skating rink with the golden Prometheus, and the Channel Gardens.
 */
import type { Kit, Model } from "./kit/model";
import { piers } from "./kit/piers";
import { circle, type Outline, type P2, rank, rect, type V3 } from "./kit/shape";

/** The slab (front and rear at -17 and 14) with the narrower bay that leads at both ends. */
const slab = (x0: number, x1: number, s0: number, s1: number): P2[] => [
  [x0, -17],
  [x1, -17],
  [x1, -11],
  [s1, -11],
  [s1, 8],
  [x1, 8],
  [x1, 14],
  [x0, 14],
  [x0, 8],
  [s0, 8],
  [s0, -11],
  [x0, -11],
];
/** The low wings around it, reaching east to `x1`. */
const wings = (x1: number): P2[] => [
  [-57, -26],
  [x1, -26],
  [x1, -17],
  [-3, -17],
  [-3, -11],
  [-20.4, -11],
  [-20.4, 8],
  [-3, 8],
  [-3, 14],
  [x1, 14],
  [x1, 22],
  [-57, 22],
];

/** From, to, outline. */
type Tier = readonly [number, number, Outline];
const TOWER: readonly Tier[] = [
  [10, 125, slab(-3, 70.6, -20.4, 79.9)],
  [125, 133, slab(-3, 64.8, -20.4, 79.9)],
  [133, 175, slab(-3, 64.8, -20.4, 77.6)],
  [175, 190, slab(-3, 57.8, -20.4, 77.6)],
  [190, 220, slab(-3, 57.8, -20.4, 75.3)],
  [220, 235, slab(-3, 49.5, -20.4, 75.3)],
  [235, 245, slab(-3, 49.5, -20.4, 70.5)],
  [245, 260, rect(35.3, -1.5, 70.4, 19)],
];
const LOW: readonly Tier[] = [
  [-3, 10, rect(8.5, -2, 143, 58)],
  [10, 20, wings(64.8)],
  [20, 40, wings(40.7)],
  [40, 43, wings(15)],
  [-3, 70, rect(-70, -1.5, 25.8, 47)],
];

function building(kit: Kit): void {
  for (const [from, to, outline] of [...LOW, ...TOWER]) {
    kit.both("deco").walls(outline, { from, to, top: false });
    kit.both("roof").flat(outline, to);
    const strips = { from: Math.max(from, 0) + 0.3, to: to + 1.2, proud: 0.25 };
    piers(kit.near("floodStone"), outline, { ...strips, every: 2, wide: 0.75 });
    piers(kit.far("floodStone"), outline, { ...strips, every: 10, wide: 3 });
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      kit.near("floodStone").bar([a[0], to, a[1]], [b[0], to, b[1]], 0.5, 1, true);
    });
  }
  // The terrace on top: screens of glass, and the house in the middle.
  for (const [y, outline] of [
    [260, rect(35.3, -1.5, 68, 17)],
    [245, slab(-1.5, 48, -19, 69)],
  ] as const)
    kit.near("glass").walls(outline, { from: y, to: y + 2.6, top: false });
  kit.both("floodStone").walls(rect(30, -1.5, 34, 10), { from: 260, to: 265 });
  for (const x of [1, 69.5]) kit.both("lineLampRed").lamp([x, 263, -1.5], 0.35);
  // The entrance.
  kit.near("glass").box([80.1, 5, -1.5], [0.4, 9, 13]);
  kit.near("gold").box([80.6, 10, -1.5], [1.2, 0.7, 15]);
}

type Plaza = Pick<Kit, "near" | "far" | "both">;
/** The terrain rises towards Fifth Avenue: what lies on the plaza stands this much higher. */
const LIFT = 1.9;
const lifted = (kit: Kit): Plaza => ({
  near: (stuff) => kit.near(stuff).place([0, LIFT, 0]),
  far: (stuff) => kit.far(stuff).place([0, LIFT, 0]),
  both: (stuff) => kit.both(stuff).place([0, LIFT, 0]),
});

const TREE = { x: 88.5, z: -1.5, foot: 0.5, high: 27, r: 7.2 };

function tree(kit: Plaza): void {
  const at: V3 = [TREE.x, TREE.foot, TREE.z];
  const tiers = 9;
  const step = (TREE.high - 2) / tiers;
  for (let i = 0; i < tiers; i++) {
    const r = TREE.r * (1 - i / (tiers + 0.7));
    const y = 1.6 + i * step;
    kit.near("lawn").lathe(
      at,
      [
        [y + 0.5, 0],
        [y, r],
        [y + step * 1.5, r * 0.3],
      ],
      16,
    );
  }
  kit.far("lawn").lathe(
    at,
    [
      [1.5, TREE.r],
      [TREE.high + 1, 0],
    ],
    8,
  );
  const colours = [
    "lineLampRed",
    "lineLampWarm",
    "lineLampBlue",
    "lineLampGreen",
    "lineLamp",
  ] as const;
  // A spiral from the lowest boughs to the top, evenly over the cone.
  const lamps = 395;
  for (let i = 0; i < lamps; i++) {
    const up = 1 - Math.sqrt(1 - (i + 0.5) / lamps);
    const y = 1.8 + up * (TREE.high - 2.5);
    const r = TREE.r * (1 - up) * 0.93 + 0.35;
    const a = i * 2.39996;
    const p: V3 = [TREE.x + Math.cos(a) * r, TREE.foot + y, TREE.z + Math.sin(a) * r];
    kit.near(colours[i % 5]!).lamp(p, 0.18, rank(i, 1.6));
    if (i % 14 === 0) kit.far("lineLampWarm").lamp(p, 0.4, 8);
  }
  const top = TREE.foot + TREE.high + 1.8;
  const star = Array.from({ length: 10 }, (_, i): P2 => {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.6 : 1.7;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  kit.both("gold").plate(star, [], [TREE.x, top, TREE.z], [0, 0, -1], [0, 1, 0], 0.3);
  kit.both("lineLamp").lamp([TREE.x + 0.4, top, TREE.z], 0.5);
}

function rink(kit: Plaza): void {
  const paving = kit.both("granite");
  paving.walls(rect(108, 0, 56, 58), { from: -3, to: 0.5 });
  paving.walls(rect(166, -1.5, 59.8, 17), { from: -3, to: 0.45 });
  // The wall around the sunken plaza, and the ice.
  for (const [x, z, w, d] of [
    [97.6, -0.5, 2.4, 44],
    [125, -0.5, 1.4, 44],
    [111.6, -23.2, 28.2, 1.4],
    [111.6, 22.2, 28.2, 1.4],
  ] as const)
    kit.both("granite").walls(rect(x, z, w, d), { from: 0.5, to: 3.2 });
  kit.both("white").walls(rect(111.6, -0.5, 24, 38), { from: 0.5, to: 0.9 });
  // Flags on poles around it.
  for (let i = 0; i < 17; i++) {
    const t = -22 + i * 2.7;
    for (const [x, z] of [
      [125, t],
      [99 + i * 1.6, -23.2],
      [99 + i * 1.6, 22.2],
    ] as const) {
      kit.near("white").box([x, 6, z], [0.14, 5.6, 0.14]);
      kit.near("white").box([x, 8.1, z + 0.55], [0.06, 0.9, 1]);
    }
  }
  // Lights round the ice.
  for (let i = 0; i <= 12; i++)
    for (const [x, z] of [
      [99.2 + i * 2.06, -22.2],
      [99.2 + i * 2.06, 21.2],
      [124, -22 + i * 3.6],
    ] as const)
      kit.near("lineLamp").lamp([x, 3.6, z], 0.3);
  // Prometheus: a golden figure lying in a ring, his flame held high, facing east.
  const gold = kit.both("gold");
  const hoop = Array.from({ length: 25 }, (_, i): V3 => {
    const a = (i / 24) * Math.PI * 2;
    return [99.6 + Math.cos(a) * 0.9, 4.4 + Math.sin(a) * 2.6, -0.5 + Math.cos(a) * 3];
  });
  gold.pipe(hoop, 0.28, 6);
  gold.pipe(
    [
      [100.2, 3.4, 3.2],
      [100.4, 4.3, 1.8],
      [100.6, 3.8, 0.4],
      [100.6, 4.4, -0.8],
      [100.6, 5.5, -1.5],
    ],
    0.5,
    7,
  );
  gold.lathe(
    [100.6, 6, -1.8],
    [
      [-0.55, 0],
      [-0.3, 0.45],
      [0.2, 0.45],
      [0.5, 0],
    ],
    8,
  );
  gold.pipe(
    [
      [100.6, 5, -1.3],
      [100.9, 5.7, -2.8],
      [101, 6.9, -3],
    ],
    0.22,
  );
  kit.both("lineLampWarm").lamp([101, 7.4, -3], 0.5);
  for (let i = -3; i <= 3; i++) kit.near("lineLamp").lamp([99.3, 1.4, i * 2.4], 0.2);
}

function gardens(kit: Plaza): void {
  // Pools between beds of green, and the angels with their long trumpets.
  for (let i = 0; i < 6; i++) {
    const x = 142 + i * 9.6;
    kit.near("granite").box([x, 0.7, -1.5], [7.4, 0.6, 4.4]);
    kit.near("glass").box([x, 1.05, -1.5], [6.6, 0.2, 3.6]);
    for (const z of [-7, 4]) {
      kit.both("lawn").box([x, 0.8, z], [7.4, 0.8, 2.2]);
      for (let j = 0; j < 7; j++)
        kit.near("lineLampWarm").lamp([x - 3 + j, 1.4, z + ((j % 2) - 0.5)], 0.1);
    }
    for (const z of [-4.3, 1.3]) {
      const angel: V3 = [x + 4.8, 0.45, z];
      kit.near("white").lathe(
        angel,
        [
          [0, 0.8],
          [2.2, 0.25],
          [2.6, 0.3],
          [3, 0],
        ],
        8,
      );
      kit.near("white").plate(
        [
          [0, 1.4],
          [1.3, 3.4],
          [0.2, 2.6],
          [-0.2, 2.6],
          [-1.3, 3.4],
        ],
        [],
        [angel[0] + 0.3, angel[1], z],
        [0, 0, -1],
        [0, 1, 0],
        0.1,
      );
      kit.near("gold").bar([angel[0], 2.9, z], [angel[0] - 1.9, 4.1, z], 0.12, 0.12, true);
      kit.near("lineLamp").lamp([angel[0], 2.4, z], 0.25);
    }
  }
  for (const p of circle(TREE.x, TREE.z, 8.2, 24))
    kit.near("lineLampWarm").lamp([p[0], 1, p[1]], 0.12);
}

export const rockefeller: Model = {
  id: "rockefeller",
  marks: [25],
  at: [-813.8, 19.2, -3235.9],
  bearing: 29,
  build(kit) {
    building(kit);
    const plaza = lifted(kit);
    tree(plaza);
    rink(plaza);
    gardens(plaza);
  },
};
