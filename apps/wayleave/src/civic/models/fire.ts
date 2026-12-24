/** The old fire house with its hose tower, and the long hall of the fire station. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving } from "../kit/model";
import {
  bench,
  bicycles,
  bush,
  circle,
  chimney,
  clutter,
  door,
  figure,
  flag,
  gate,
  hedge,
  lampPost,
  mast,
  pitched,
  railing,
  rect,
  type Spot,
  vehicle,
} from "../kit/parts";
import { sign } from "../kit/signs";
import { band, darkness, pane } from "./care-parts";

/** Middles of the two arched doors, their width, where the arch springs and ends; the wall they are in. */
const DOORS = [-5.1, 2.9] as const;
const ARCH = { wide: 4, spring: 2.9, top: 4.7 };
const FRONT = -6;
/** The hose tower, and the tree with the cat. */
const TOWER = { x: 10.4, z: -3, wide: 4.2, high: 15.6 };
const TREE: V3 = [-12.6, 0, -8];

/** A red door under its arch, that goes up into it when an engine leaves. */
const archGate = (x: number): Moving => ({
  build(kit) {
    const z = FRONT + 0.34;
    const outline = arch(x, 0, ARCH.wide + 0.1, ARCH.spring, ARCH.top + 0.05, 12);
    kit.near("steelRed").plate(outline, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.1);
    kit.far("steelRed").box([x, 2.1, FRONT - 0.06], [ARCH.wide, 4.2, 0.1], false);
    // The fan light, the boards and the hinges.
    for (const side of [-1, 1]) {
      kit.near("glassWarm").box([x + side * 0.95, 2.75, z - 0.07], [1.25, 0.8, 0.03]);
      kit.fine("white").box([x + side * 0.95, 2.75, z - 0.09], [0.06, 0.8, 0.02]);
      kit.fine("white").box([x + side * 0.95, 2.75, z - 0.09], [1.25, 0.06, 0.02]);
      for (const y of [0.55, 1.75])
        kit.fine("black").box([x + side * 1.4, y, z - 0.07], [1, 0.08, 0.03]);
      kit.fine("gold").box([x + side * 0.16, 1.4, z - 0.09], [0.07, 0.3, 0.07]);
    }
    kit.near("black").box([x, 2.3, z - 0.06], [0.07, 4.6, 0.02]);
    for (let i = -3; i <= 3; i++)
      if (i) kit.fine("red").box([x + i * 0.5, 1.15, z - 0.06], [0.04, 2.2, 0.02]);
  },
  move(m, now) {
    const s = 1 - 0.93 * now.open;
    m[5] = s;
    m[13] = ARCH.top * (1 - s);
  },
});

export const fireHouse: Model = {
  item: "fire-house",
  high: 20.6,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(-0.5, -11, 18.6, 10) },
    { kind: "paved", ring: rect(10.5, -10.5, 4.6, 11) },
    { kind: "paved", ring: rect(2, 10.5, 22, 9) },
    { kind: "sand", ring: rect(-10, 9.5, 8, 9) },
  ],
  trees: [
    [-13, 13.4],
    [13.4, 6],
    [13, 13.6],
    [-13.6, 1.5],
  ],
  build(kit) {
    oldHouse(kit);
    hoseTower(kit);
    frontYard(kit);
    catRescue(kit);
    drillYard(kit);
  },
  moving: [archGate(DOORS[0]), archGate(DOORS[1]), flag([13.8, 8.8, -13.6], "red", "white")],
  lamps: [
    { at: [-1.1, 4.2, -9], range: 16, color: [32, 20, 11] },
    { at: [10.4, 3, -7.4], range: 10, color: [22, 16, 10] },
  ],
  gates: DOORS.map((x) => ({ at: [x, FRONT] as P2, way: [0, -1] as P2 })),
};

/** Red brick under a steep roof with stepped gables; the ground floor belongs to the engines. */
function oldHouse(kit: Kit): void {
  const [x0, x1, z0, z1] = [-9.1, 6.9, FRONT, 6];
  const mid = (x0 + x1) / 2;
  const wide = x1 - x0;
  const storey = 5.3;
  const eaves = 9.2;
  // Ground floor: the front with its two arches, three plain walls with round-headed windows.
  const holes = DOORS.map((x) => arch(x - mid, 0.001, ARCH.wide, ARCH.spring, ARCH.top, 12));
  const front: P2[] = [
    [-wide / 2, 0],
    [wide / 2, 0],
    [wide / 2, storey],
    [-wide / 2, storey],
  ];
  kit.near("brick").plate(front, holes, [mid, 0, z0 + 0.2], [1, 0, 0], [0, 1, 0], 0.4);
  kit
    .near("brick")
    .box([x0 + 0.2, storey / 2, (z0 + z1) / 2 + 0.2], [0.4, storey, z1 - z0 - 0.4], false);
  kit
    .near("brick")
    .box([x1 - 0.2, storey / 2, (z0 + z1) / 2 + 0.2], [0.4, storey, z1 - z0 - 0.4], false);
  kit.near("brick").box([mid, storey / 2, z1 - 0.2], [wide - 0.8, storey, 0.4], false);
  for (const z of [-2, 2]) {
    pane(kit, { at: [x0, 1.3, z], yaw: Math.PI / 2 }, 1.4, 2.2, { round: true });
    pane(kit, { at: [x1, 1.3, z], yaw: -Math.PI / 2 }, 1.4, 2.2, { round: true });
  }
  for (const x of [-6, -1, 4])
    pane(kit, { at: [x, 1.3, z1], yaw: Math.PI }, 1.4, 2.2, { round: true });
  darkness(kit, [x0 + 0.42, x1 - 0.42], [z0 + 0.42, 3.4], 4.95, 2);
  for (const x of DOORS) oldEngine(kit, { at: [x, 0.08, -1.7] });
  // The arches in stone, a keystone in each, and feet for the piers.
  for (const x of DOORS) {
    const ring = arch(x, 0, ARCH.wide + 0.3, ARCH.spring, ARCH.top + 0.16, 12)
      .slice(1)
      .map(([a, b]): V3 => [a, b, z0 - 0.04]);
    kit.near("stone").bars(ring, 0.34, 0.34);
    kit.near("stone").box([x, ARCH.top + 0.28, z0 - 0.08], [0.55, 0.8, 0.3]);
    for (const side of [-1, 1]) {
      const at = x + side * (ARCH.wide / 2 + 0.2);
      kit.near("stone").box([at, ARCH.spring, z0 - 0.04], [0.7, 0.3, 0.3]);
      kit.near("stoneGrey").box([at, 0.45, z0 - 0.05], [0.6, 0.9, 0.3]);
      kit.near("lampWarm").box([x + side * 2.55, 3.7, z0 - 0.3], [0.28, 0.42, 0.28]);
      kit.near("steelDark").box([x + side * 2.55, 3.97, z0 - 0.3], [0.4, 0.1, 0.4]);
      kit.fine("steelDark").box([x + side * 2.55, 3.45, z0 - 0.15], [0.06, 0.06, 0.34]);
    }
  }
  const outline = rect(mid, (z0 + z1) / 2, wide, z1 - z0);
  band(kit, outline, storey, storey + 0.35, "stone", 0.16);
  kit.near("brickFront").walls(outline, { from: storey + 0.35, to: eaves - 0.5, top: false });
  kit.far("brick").walls(outline, { from: 0, to: storey, top: false });
  kit.far("brickFront").walls(outline, { from: storey, to: eaves, top: false });
  band(kit, outline, eaves - 0.55, eaves - 0.1, "teal", 0.09);
  kit.near("stoneGrey").walls(rect(mid, 0, wide + 0.2, 0.2), { from: 0, to: 0.1, top: false });
  pitched(kit, [mid, 0, wide, z1 - z0], { from: eaves, high: 5.6, roof: "tiles", over: 0.25 });
  // Stepped gables stand proud of the roof at both ends.
  for (const x of [x0 + 0.1, x1 - 0.1])
    for (let i = 0; i < 5; i++) {
      const deep = 12.6 - i * 2.5;
      const y = eaves - 0.1 + i * 1.3;
      kit.near("brick").box([x, y + 0.65, 0], [0.55, 1.3, deep]);
      kit.near("stone").box([x, y + 1.38, 0], [0.75, 0.16, deep + 0.2]);
      if (i === 4)
        kit.near("stone").lathe(
          [x, y + 1.45, 0],
          [
            [0, 0.3],
            [0.5, 0.2],
            [0.9, 0.02],
          ],
          8,
        );
    }
  for (const x of [x0 + 0.1, x1 - 0.1])
    kit.far("brick").facing(
      [
        [x, eaves, -6.3],
        [x, eaves, 6.3],
        [x, eaves + 6.3, 0],
      ],
      [Math.sign(x - mid), 0, 0],
    );
  // The middle gable with the name.
  kit.near("brick").box([mid, eaves + 1.2, z0 + 0.5], [5.6, 2.6, 1.2]);
  kit.far("brick").box([mid, eaves + 1.2, z0 + 0.5], [5.6, 2.6, 1.2], false);
  pitched(kit, [mid, z0 + 2.4, 5.6, 4.8 + 0.2], {
    from: eaves + 2.5,
    high: 2.2,
    roof: "tiles",
    over: 0.2,
  });
  for (const side of [-1, 1])
    kit
      .near("stone")
      .bar([mid + side * 3, eaves + 2.45, z0 - 0.2], [mid, eaves + 4.85, z0 - 0.2], 0.3, 0.3, true);
  kit.near("brick").facing(
    [
      [mid - 2.8, eaves + 2.5, z0 - 0.11],
      [mid + 2.8, eaves + 2.5, z0 - 0.11],
      [mid, eaves + 4.7, z0 - 0.11],
    ],
    [0, 0, -1],
  );
  sign(kit.near("sign"), "fire-station", [mid, eaves + 1.3, z0 - 0.19], 4.8, 1.2);
  kit.near("stone").box([mid, eaves + 1.3, z0 - 0.12], [5.1, 1.45, 0.1]);
  const clock = Array.from({ length: 14 }, (_, i): V3 => {
    const a = (i / 14) * Math.PI * 2;
    return [mid + Math.cos(a) * 0.55, eaves + 3.4 + Math.sin(a) * 0.55, z0 - 0.16];
  });
  kit.near("glassWarm").facing(clock, [0, 0, -1]);
  kit.near("stone").bars([...clock, clock[0]!], 0.14, 0.14);
  chimney(kit, [3.8, 9, 3.2], 7.4, 0.45);
}

/** Square and tall, so that wet hoses hang straight; a bell roof of copper on top. */
function hoseTower(kit: Kit): void {
  const { x, z, wide, high } = TOWER;
  const outline = rect(x, z, wide, wide);
  kit.near("stoneGrey").walls(rect(x, z, wide + 0.3, wide + 0.3), { from: 0, to: 0.9 });
  kit.near("brick").walls(outline, { from: 0.9, to: high, top: false });
  kit.far("brick").walls(outline, { from: 0, to: high, top: false });
  for (const y of [5.3, 10.4]) band(kit, outline, y, y + 0.3, "stone", 0.14);
  band(kit, outline, 8.65, 9.1, "teal", 0.07);
  for (let side = 0; side < 4; side++)
    kit.at([x, 0, z], (side * Math.PI) / 2, (k) => {
      const face = -wide / 2;
      pane(k, { at: [0, 6.3, face] }, 0.7, 1.5, { round: true });
      // The loft: two arched openings with louvres.
      for (const dx of [-0.75, 0.75]) {
        const hole = arch(dx, 11.6, 1.05, 13.4, 14, 8).map(([a, b]): V3 => [a, b, face - 0.02]);
        k.near("black").facing(hole, [0, 0, -1]);
        k.near("stone").bars(hole.slice(1), 0.16, 0.16);
        for (let y = 11.9; y < 13.4; y += 0.45)
          k.fine("woodGrey").box([dx, y, face - 0.08], [1, 0.1, 0.14]);
      }
      k.near("stone").box([0, 11.45, face - 0.12], [3, 0.2, 0.3]);
    });
  band(kit, outline, high, high + 0.45, "stone", 0.35);
  const bell: readonly P2[] = [
    [0, 3.1],
    [0.35, 2.7],
    [1.2, 2.25],
    [2.2, 1.95],
    [2.9, 1.3],
    [3.3, 0.55],
    [4.1, 0.14],
  ];
  kit.near("copper").lathe([x, high + 0.45, z], bell, 8);
  kit.far("copper").lathe(
    [x, high + 0.45, z],
    [
      [0, 3],
      [2.2, 1.8],
      [4.1, 0],
    ],
    8,
  );
  kit.near("gold").lathe(
    [x, high + 4.5, z],
    [
      [0, 0.02],
      [0.2, 0.22],
      [0.42, 0.03],
      [0.9, 0.01],
    ],
    8,
  );
  // A hose to dry, over an arm at the loft.
  kit.near("steelDark").box([x, 14.6, z - wide / 2 - 0.45], [0.12, 0.12, 0.9]);
  for (const dx of [-0.2, 0.2])
    kit
      .near("sand")
      .bar(
        [x + dx, 14.6, z - wide / 2 - 0.75],
        [x + dx * 1.6, dx > 0 ? 6.6 : 8.4, z - wide / 2 - 0.45],
        0.14,
        0.08,
        true,
      );
  door(kit, { at: [x, 0, z - wide / 2] }, { wide: 1.2, high: 2.3, steps: 1, leaf: "steelRed" });
}

/** An engine of the old kind: open seats, brass, a wooden ladder; nose to the street. */
function oldEngine(kit: Kit, { at, yaw = 0 }: Spot): void {
  kit.at(at, yaw, (k) => {
    k.near("red").box([0, 1.15, -2.4], [1.7, 1, 1.5]);
    k.near("red").box([0, 1.25, 0.8], [2.2, 1.3, 3.6]);
    k.near("red").box([0, 0.75, -0.9], [2.1, 0.3, 1.4]);
    k.near("chrome").box([0, 1.15, -3.19], [1, 0.9, 0.08]);
    k.near("chrome").box([0, 0.55, -3.3], [2.1, 0.18, 0.18]);
    for (const x of [-0.7, 0.7]) k.near("lampWarm").box([x, 1.35, -3.24], [0.28, 0.28, 0.08]);
    k.near("glass").box([0, 2.15, -1.55], [2, 0.7, 0.06]);
    k.near("black").box([0, 1.9, -0.85], [2, 0.5, 0.5]);
    for (const x of [-1.07, 1.07]) {
      for (const z of [-2.3, 1.6])
        k.near("rubber").pipe(
          [
            [x - 0.14, 0.55, z],
            [x + 0.14, 0.55, z],
          ],
          0.55,
          10,
        );
      for (const z of [-2.3, 1.6]) k.near("gold").box([x * 1.14, 0.55, z], [0.05, 0.3, 0.3]);
      k.near("gold").box([x * 1.04, 1.45, 0.8], [0.04, 0.1, 3.4]);
      k.fine("lineYellow").line(
        [
          [x, 1.95, -0.3],
          [x, 2.6, -0.1],
          [x, 2.6, 2.4],
          [x, 1.95, 2.5],
        ],
        0.04,
      );
    }
    k.near("bronze").lathe(
      [0, 1.95, -2.2],
      [
        [0, 0.3],
        [0.2, 0.2],
        [0.45, 0.14],
        [0.55, 0.02],
      ],
      10,
    );
    for (const x of [-0.45, 0.45]) k.near("wood").box([x, 2.65, 0.8], [0.1, 0.1, 4.2]);
    for (let i = 0; i < 10; i++) k.fine("wood").box([0, 2.65, -1.2 + i * 0.44], [0.9, 0.05, 0.08]);
  });
}

/** Doors to the street, the helmets on their pegs, a hydrant, and the mast. */
function frontYard(kit: Kit): void {
  // Painted where nobody shall stand.
  for (const x of DOORS)
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1])
        kit
          .near("yellow")
          .bar(
            [x + side * 1.9, 0.06, -7 - i * 1.5],
            [x + side * 1.9, 0.06, -7.9 - i * 1.5],
            0.18,
            0.04,
            true,
          );
  mast(kit, [13.8, 0, -13.6], 9);
  lampPost(kit, [-9.6, 0, -15], 3.8);
  bench(kit, { at: [-10.6, 0, 0.5], yaw: Math.PI / 2 });
  const rack = TOWER.z - TOWER.wide / 2 - 0.2;
  kit.near("wood").box([13.9, 1.7, rack + 0.1], [0.3, 0.2, 0.1]);
  // Helmets in a line, all the same way but one.
  kit.near("wood").box([13.2, 1.55, -8.6], [3.2, 0.16, 0.14]);
  for (const x of [11.7, 14.7]) kit.near("wood").box([x, 0.8, -8.6], [0.12, 1.6, 0.12], false);
  for (let i = 0; i < 6; i++) {
    const x = 11.95 + i * 0.5;
    const tip = i === 4 ? 0.12 : 0;
    kit.near(i === 0 ? "white" : "yellow").lathe(
      [x, 1.63 + tip, -8.6],
      [
        [0, 0.21],
        [0.07, 0.2],
        [0.18, 0.16],
        [0.27, 0.02],
      ],
      10,
    );
    kit.fine("chrome").box([x, 1.82 + tip, -8.6], [0.05, 0.14, 0.36]);
    kit.fine("black").box([x, 0.14, -8.6 - (i % 2) * 0.06], [0.14, 0.28, 0.3], false);
  }
  const hydrant: V3 = [7.6, 0, -14.6];
  kit.near("red").lathe(
    hydrant,
    [
      [0, 0.22],
      [0.7, 0.18],
      [0.85, 0.24],
      [1.02, 0.04],
    ],
    10,
  );
  kit.near("red").box([hydrant[0], 0.55, hydrant[2]], [0.62, 0.18, 0.18]);
}

/** A cat, a tree, a ladder and two who have done this before. */
function catRescue(kit: Kit): void {
  const [x, , z] = TREE;
  bush(kit, TREE, 1.9, 2.7);
  kit.near("woodGrey").lathe(
    [x, 0, z],
    [
      [0, 0.34],
      [0.6, 0.2],
      [3.4, 0.14],
    ],
    7,
  );
  kit.near("woodGrey").bar([x, 2.6, z - 0.1], [x + 1.1, 3.35, z - 2.3], 0.22, 0.22, true);
  const [cx, cy, cz] = [x + 1.06, 3.48, z - 2.15];
  kit.fine("black").box([cx, cy + 0.2, cz], [0.32, 0.34, 0.5]);
  kit.fine("black").box([cx, cy + 0.52, cz - 0.24], [0.32, 0.3, 0.28]);
  for (const dx of [-0.11, 0.11]) {
    kit.fine("black").box([cx + dx, cy + 0.72, cz - 0.24], [0.08, 0.14, 0.06]);
    kit.fine("lineLampGreen").lamp([cx + dx * 0.7, cy + 0.55, cz - 0.39], 0.035);
  }
  kit.fine("lineDark").line(
    [
      [cx, cy + 0.1, cz + 0.24],
      [cx + 0.15, cy - 0.2, cz + 0.4],
      [cx + 0.1, cy - 0.55, cz + 0.35],
    ],
    0.05,
  );
  // The ladder stops a little short.
  const foot: V3 = [x + 3.6, 0, z - 3.4];
  const head: V3 = [x + 1.7, 3.5, z - 2.5];
  const rail = (side: number, t: number): V3 => [
    foot[0] + (head[0] - foot[0]) * t + side * 0.14,
    foot[1] + (head[1] - foot[1]) * t,
    foot[2] + (head[2] - foot[2]) * t + side * 0.28,
  ];
  for (const side of [-1, 1]) kit.near("lineYellow").line([rail(side, 0), rail(side, 1.08)], 0.05);
  for (let i = 1; i < 12; i++)
    kit.fine("lineYellow").line([rail(-1, i / 12), rail(1, i / 12)], 0.03);
  figure(kit, { at: [x + 4.1, 0, z - 3.6], yaw: -1.1 }, "steelDark", "steelDark");
  figure(kit, { at: [x + 2.2, 1.95, z - 2.85], yaw: -1.1 }, "steelDark", "steelDark");
  for (const [px, py, pz] of [
    [x + 4.1, 1.66, z - 3.6],
    [x + 2.2, 3.61, z - 2.85],
  ] as const)
    kit.fine("yellow").lathe(
      [px, py, pz],
      [
        [0, 0.16],
        [0.08, 0.14],
        [0.17, 0.02],
      ],
      8,
    );
}

/** Behind: a wall to practise on, hoses rolled up, the hedge around. */
function drillYard(kit: Kit): void {
  kit.near("brickPale").box([-10, 2.6, 13.4], [6, 5.2, 0.4], false);
  kit.far("brickPale").box([-10, 2.6, 13.4], [6, 5.2, 0.4], false);
  kit.near("stone").box([-10, 5.28, 13.4], [6.2, 0.16, 0.6]);
  for (const x of [-11.6, -8.4])
    for (const y of [1.2, 3.3]) kit.near("black").box([x, y + 0.5, 13.17], [1, 1.2, 0.06]);
  for (const side of [-0.3, 0.3])
    kit.near("lineRed").line(
      [
        [-10 + side, 0, 11.6],
        [-10 + side, 5.4, 13.1],
      ],
      0.05,
    );
  for (let i = 1; i < 14; i++)
    kit.fine("lineRed").line(
      [
        [-10.3, i * 0.385, 11.6 + i * 0.107],
        [-9.7, i * 0.385, 11.6 + i * 0.107],
      ],
      0.03,
    );
  for (let i = 0; i < 5; i++) {
    const x = -3 + i * 1.3;
    for (const r of [0.45, 0.3, 0.15])
      kit.near(i % 2 ? "red" : "sand").lathe(
        [x, 0.05, 12],
        [
          [0, r],
          [0.14, r],
          [0.14, r - 0.09],
        ],
        12,
      );
  }
  vehicle(kit, { at: [8.5, 0, 10.4], yaw: Math.PI / 2 }, "red", "car", "lampBlue");
  figure(kit, { at: [-6.5, 0, 10], yaw: 2 }, "steelDark", "steelDark");
  hedge(kit, [-15.2, -4], [-15.2, 15.2], 1.1);
  hedge(kit, [-15.2, 15.2], [15.2, 15.2], 1.1);
  hedge(kit, [15.2, 15.2], [15.2, -4], 1.1);
}

// The fire station: five gates in a hall of timber and red steel, the offices beside it, the drill tower behind.

/** Middles of the five bays, and the face they open in. */
const BAYS = [-8, -2.2, 3.6, 9.4, 15.2] as const;
const FACE = -2.5;
const GATE = { wide: 4.8, high: 4.6 };
const HALL = { x0: -11.4, x1: 18.6, z1: 12, high: 7.4 };
const DRILL = { x: 23.8, z: 13.4, wide: 4.6, high: 21 };
const GRILL: V3 = [23.6, 0, -7.4];

export const fireStation: Model = {
  item: "fire-station",
  high: 22.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(3.6, -11.2, 32, 17.4) },
    { kind: "paved", ring: rect(23.6, -1, 8.8, 37) },
    { kind: "paved", ring: rect(-18.5, -8, 6, 11) },
    { kind: "parking", ring: rect(1, 16, 36, 7) },
  ],
  trees: [
    [-25.5, -15],
    [-25.5, -8],
    [-25.5, 16],
    [-18, 16],
  ],
  build(kit) {
    hall(kit);
    offices(kit);
    drillTower(kit);
    barbecue(kit);
    forecourt(kit);
  },
  moving: [
    ...BAYS.map((x) => gate([x, 0, FACE + 0.12], GATE.wide, GATE.high, "steelRed")),
    flag([-20, 9.9, -15.5], "red", "white"),
  ],
  smoke: [{ at: [GRILL[0], 1.25, GRILL[2]], kind: "smoke", rate: 2.5, up: 1.1 }],
  lamps: [
    { at: [-2, 5.2, -6], range: 18, color: [34, 30, 24] },
    { at: [10, 5.2, -6], range: 18, color: [34, 30, 24] },
    { at: [-18.5, 3.2, -6], range: 12, color: [24, 18, 11] },
    { at: [23.6, 2.6, -7], range: 8, color: [20, 8, 3] },
  ],
  gates: BAYS.map((x) => ({ at: [x, FACE] as P2, way: [0, -1] as P2 })),
};

function hall(kit: Kit): void {
  const { x0, x1, z1, high } = HALL;
  const mid = (x0 + x1) / 2;
  const deep = z1 - FACE;
  const zm = (FACE + z1) / 2;
  darkness(kit, [x0 + 0.36, x1 - 0.36], [FACE + 0.3, 9.2], GATE.high + 0.1, 5);
  BAYS.forEach((x, i) => {
    if (i === 4) ladderEngine(kit, { at: [x, 0.08, 2.4] });
    else engine(kit, { at: [x, 0.08, 2.4] });
  });
  // Piers of concrete between the gates, striped at the foot.
  for (let i = 0; i <= 5; i++) {
    const x = BAYS[0] - 2.9 + i * 5.8;
    const wide = i === 0 || i === 5 ? 1.2 : 1;
    kit.near("concrete").box([x, GATE.high / 2, FACE], [wide, GATE.high, 0.7], false);
    for (let k = 0; k < 3; k++)
      kit.fine(k % 2 ? "black" : "yellow").box([x, 0.18 + k * 0.3, FACE - 0.37], [wide, 0.3, 0.04]);
    if (i < 5) {
      kit.near("lampWarm").box([x + 2.9, GATE.high - 0.08, FACE - 0.25], [1.2, 0.1, 0.2]);
      // The number of the bay, in dots that all can count.
      for (let k = 0; k <= i; k++)
        kit
          .fine("white")
          .box([x + 2.9 + (k - i / 2) * 0.35, GATE.high + 0.34, FACE - 0.38], [0.2, 0.3, 0.04]);
    }
  }
  // From far one wall behind the gates stands for all the piers.
  kit.far("concrete").box([mid, GATE.high / 2, FACE + 0.4], [x1 - x0, GATE.high, 0.2], false);
  kit.near("concrete").box([mid, GATE.high + 0.35, FACE], [x1 - x0, 0.7, 0.66]);
  kit.far("concrete").box([mid, GATE.high + 0.35, FACE], [x1 - x0, 0.7, 0.66], false);
  // A long window above the gates, lit all night.
  kit.near("glassWarm").box([mid, 5.95, FACE + 0.12], [x1 - x0 - 0.4, 1.3, 0.1]);
  kit.far("glass").box([mid, 6, FACE + 0.1], [x1 - x0 - 0.4, 1.4, 0.1], false);
  for (let x = x0 + 0.3; x < x1; x += 0.98)
    kit.near("wood").box([x, 5.95, FACE - 0.02], [0.12, 1.3, 0.26], false);
  kit.near("concrete").box([mid, 6.95, FACE], [x1 - x0, 0.9, 0.66]);
  // Sides and back: timber above a concrete foot, with windows and pilasters.
  for (const [x, z, w, d] of [
    [x0 + 0.15, zm, 0.3, deep],
    [x1 - 0.15, zm, 0.3, deep],
    [mid, z1 - 0.15, x1 - x0, 0.3],
  ] as const) {
    kit.near("concrete").box([x, 0.6, z], [w + 0.08, 1.2, d + 0.08], false);
    kit.near("wood").box([x, (high + 1.2) / 2, z], [w, high - 1.2, d], false);
    kit.far("wood").box([x, high / 2, z], [w, high, d], false);
  }
  for (let z = 0; z < 12; z += 3.6)
    pane(kit, { at: [x1, 2, z + 0.4], yaw: -Math.PI / 2 }, 1.8, 2.6, {
      trim: "steelDark",
      glass: "glassWarm",
    });
  for (let i = 0; i < 6; i++) {
    const x = x0 + 2.5 + i * 5;
    pane(kit, { at: [x, 2.2, z1], yaw: Math.PI }, 2.4, 2.2, { trim: "steelDark" });
    kit.near("concrete").box([x + 2.5, high / 2, z1 + 0.05], [0.4, high, 0.3], false);
  }
  // The roof: far out over the gates on a timber soffit, planted, with panels.
  const roof = rect(mid, (FACE - 2.4 + z1 + 0.5) / 2, x1 - x0 + 0.8, z1 + 0.5 - FACE + 2.4);
  kit.near("wood").walls(roof, { from: high, to: high + 0.25, top: false, bottom: true });
  kit.near("teal").walls(roof, { from: high + 0.25, to: high + 0.75, top: false });
  kit.far("teal").walls(roof, { from: high, to: high + 0.75, top: false });
  kit.far("wood").flat(roof, high, false);
  kit.both("grass").flat(roof, high + 0.7);
  for (let i = 0; i < 9; i++) {
    const x = x0 + 2.6 + i * 3.1;
    for (const z of [1.5, 6.5]) {
      kit.near("steelBlue").bar([x, high + 0.9, z], [x, high + 1.8, z + 2.2], 2.7, 0.08, true);
      kit.fine("chrome").bar([x, high + 0.95, z], [x, high + 1.85, z + 2.2], 0.05, 0.05);
      kit.fine("steelDark").box([x, high + 1.2, z + 1.8], [2.4, 1, 0.08]);
    }
  }
  sign(kit.near("sign"), "fire-station", [mid, high + 1.45, FACE - 2.3], 9, 2.25);
  kit.near("red").box([mid, high + 1.45, FACE - 2.2], [9.4, 2.5, 0.14]);
  kit.far("red").box([mid, high + 1.45, FACE - 2.2], [9.4, 2.5, 0.14], false);
  // The siren.
  kit.near("steelDark").box([x1 - 2, high + 1.6, 9.5], [0.16, 2, 0.16], false);
  for (const side of [-1, 1])
    kit
      .near("red")
      .bar([x1 - 2, high + 2.5, 9.5], [x1 - 2 + side * 0.9, high + 2.5, 9.5], 0.55, 0.55, true);
}

/** A red engine of today: cab, lockers with shutters, a ladder on the roof. Nose to -z. */
function engine(kit: Kit, { at, yaw = 0 }: Spot, ladder = true): void {
  kit.at(at, yaw, (k) => {
    k.near("red").box([0, 1.95, -2.85], [2.5, 2.3, 1.9]);
    k.near("glass").box([0, 2.45, -3.81], [2.3, 0.95, 0.04]);
    for (const x of [-1.26, 1.26]) {
      k.near("glass").box([x, 2.45, -2.9], [0.03, 0.85, 1.4]);
      k.near("sheetWhite").box([x, 1.75, 1.05], [0.04, 1.55, 5.2]);
      k.near("white").box([x * 1.015, 0.92, 0], [0.03, 0.18, 7.5]);
      for (let z = -0.6; z < 3.6; z += 1.35)
        k.fine("steelDark").box([x * 1.02, 1.75, z], [0.03, 1.55, 0.06]);
      for (const z of [-2.6, 1.3, 2.7]) {
        k.near("rubber").pipe(
          [
            [x - 0.16, 0.55, z],
            [x + 0.16, 0.55, z],
          ],
          0.55,
          10,
        );
        k.fine("chrome").box([x * 1.14, 0.55, z], [0.04, 0.34, 0.34]);
      }
      k.near("lampBlue").box([x * 0.75, 3.22, -3.5], [0.45, 0.2, 0.3]);
      k.near("lampWarm").box([x * 0.7, 1.15, -3.82], [0.36, 0.24, 0.06]);
    }
    k.near("red").box([0, 1.75, 1.05], [2.46, 1.9, 5.3]);
    k.near("steelDark").box([0, 0.72, 0], [2.3, 0.35, 7.5]);
    k.near("chrome").box([0, 0.75, -3.9], [2.55, 0.3, 0.24]);
    k.near("black").box([0, 1.45, -3.82], [1.2, 0.5, 0.04]);
    k.fine("white").box([0, 1.88, -3.82], [2.4, 0.14, 0.03]);
    if (ladder) {
      for (const x of [-0.45, 0.45]) k.near("chrome").box([x, 3.0, 0.7], [0.09, 0.12, 5.8]);
      for (let z = -2; z < 3.6; z += 0.45) k.fine("chrome").box([0, 3.0, z], [0.9, 0.05, 0.07]);
    }
  });
}
/** The one with the long ladder, folded flat on its turntable. */
function ladderEngine(kit: Kit, spot: Spot): void {
  engine(kit, spot, false);
  kit.at(spot.at, spot.yaw ?? 0, (k) => {
    k.near("steelDark").lathe(
      [0, 2.7, 1.8],
      [
        [0, 0.95],
        [0.4, 0.95],
        [0.4, 0.05],
      ],
      12,
    );
    k.near("chrome").bar([0, 3.35, 2.2], [0, 3.7, -3.9], 0.85, 0.3, true);
    k.near("steelDark").bar([0, 3.5, 1], [0, 3.76, -3.6], 0.9, 0.06);
    k.near("red").box([0, 3.75, -4.0], [1.3, 0.7, 0.5]);
  });
}

/** Two floors of glass and timber beside the hall, with a red door. */
function offices(kit: Kit): void {
  const [x, z, w, d, high] = [-18.7, 4.2, 14.2, 13.4, 8.2];
  const outline = rect(x, z, w, d);
  kit.near("stoneGrey").walls(rect(x, z, w + 0.2, d + 0.2), { from: 0, to: 0.35 });
  kit.near("glassFront").walls(outline, { from: 0.35, to: high, top: false });
  kit.far("glassFront").walls(outline, { from: 0, to: high, top: false });
  kit.both("gravel").flat(outline, high);
  band(kit, outline, high - 0.1, high + 0.55, "teal", 0.2);
  band(kit, outline, 4.15, 4.4, "wood", 0.14);
  // Fins of timber against the afternoon.
  for (let i = 0; i <= 10; i++)
    kit
      .near("wood")
      .box([x - w / 2 + 0.2 + i * 1.38, 6.2, z - d / 2 - 0.3], [0.14, 3.7, 0.5], false);
  for (let i = 0; i <= 8; i++)
    kit
      .near("wood")
      .box([x - w / 2 - 0.3, 6.2, z - d / 2 + 0.3 + i * 1.6], [0.5, 3.7, 0.14], false);
  door(kit, { at: [-18.5, 0, z - d / 2] }, { wide: 2.2, leaf: "glassWarm", trim: "steelRed" });
  kit.near("red").box([-18.5, 3.75, z - d / 2 - 0.9], [4, 0.22, 1.9]);
  clutter(kit, [x, z + 1, 12, 9], high, 6, 5);
  // A mast with its ears, and the ladder up to the roof.
  kit.near("lineRed").line(
    [
      [x - 4, high, z + 3],
      [x - 4, high + 6, z + 3],
    ],
    0.09,
  );
  kit.far("lineRed").line(
    [
      [x - 4, high, z + 3],
      [x - 4, high + 6, z + 3],
    ],
    0.09,
  );
  for (const y of [4, 5, 5.8]) kit.near("white").box([x - 4, high + y, z + 3], [0.9, 0.3, 0.12]);
  kit.near("lineLampRed").lamp([x - 4, high + 6.1, z + 3], 0.16);
}

/** Bare concrete with black holes for windows, a platform on top, ladders from sill to sill. */
function drillTower(kit: Kit): void {
  const { x, z, wide, high } = DRILL;
  const outline = rect(x, z, wide, wide);
  kit.both("concrete").walls(outline, { from: 0, to: high, top: true });
  const step = 3.4;
  for (let i = 0; i < 6; i++) {
    const y = 0.9 + i * step;
    if (i) band(kit, outline, y - 1.05, y - 0.85, "concreteDark", 0.14);
    for (const dx of [-1.05, 1.05]) {
      kit.near("black").box([x + dx, y + 0.85, z - wide / 2 - 0.02], [1.1, 1.7, 0.06]);
      kit.near("concreteDark").box([x + dx, y - 0.06, z - wide / 2 - 0.12], [1.35, 0.12, 0.3]);
    }
    kit.near("black").box([x - wide / 2 - 0.02, y + 0.85, z], [0.06, 1.7, 1.2]);
  }
  for (const dx of [-1.05, 1.05])
    kit.far("black").box([x + dx, 10.2, z - wide / 2 - 0.04], [1.1, 18.6, 0.06], false);
  band(kit, outline, high - 1.1, high - 0.6, "teal", 0.08);
  railing(
    kit,
    [...outline, outline[0]!].map(([a, b]): V3 => [a, high, b]),
    1.1,
    "lineGrey",
    1.2,
  );
  kit.near("steelRed").box([x, high + 0.75, z + 0.8], [1.6, 1.5, 1.6], false);
  // Ladders hooked from window to window, zig and zag.
  const front = z - wide / 2 - 0.3;
  for (let i = 0; i < 4; i++) {
    const at = x + (i % 2 ? 1.05 : -1.05);
    const y = i * step;
    for (const side of [-0.25, 0.25])
      kit.near("lineYellow").line(
        [
          [at + side, y + 0.1, front - 0.25],
          [at + side, y + 4.3, front],
        ],
        0.045,
      );
    for (let k = 1; k < 11; k++) {
      const t = k / 11;
      kit.fine("lineYellow").line(
        [
          [at - 0.25, y + 0.1 + t * 4.2, front - 0.25 * (1 - t)],
          [at + 0.25, y + 0.1 + t * 4.2, front - 0.25 * (1 - t)],
        ],
        0.028,
      );
    }
  }
  // A rope, and a dummy that has been rescued very often.
  kit.near("lineWhite").line(
    [
      [x + 2, high, front],
      [x + 2, 8, front - 0.2],
    ],
    0.035,
  );
  kit.fine("orange").box([x + 2, 7.4, front - 0.2], [0.45, 0.8, 0.28]);
  kit.fine("plaster").box([x + 2, 8, front - 0.2], [0.26, 0.28, 0.24]);
  for (const side of [-0.13, 0.13])
    kit.fine("blue").box([x + 2 + side, 6.65, front - 0.2], [0.18, 0.75, 0.2]);
}

/** Off duty, more or less: sausages on the fire and the extinguisher within reach. */
function barbecue(kit: Kit): void {
  const [x, , z] = GRILL;
  kit.near("black").bar([x - 0.75, 0.95, z], [x + 0.75, 0.95, z], 0.75, 0.3, true);
  for (const dx of [-0.6, 0.6])
    for (const dz of [-0.28, 0.28])
      kit.fine("steelDark").box([x + dx, 0.42, z + dz], [0.07, 0.85, 0.07]);
  kit.near("fire").box([x, 1.11, z], [1.3, 0.03, 0.55]);
  for (let i = 0; i < 6; i++) {
    kit.fine("rust").box([x - 0.5 + i * 0.2, 1.16, z + (i % 2) * 0.05], [0.09, 0.08, 0.34]);
  }
  for (let i = 0; i < 8; i++)
    kit.fine("lineDark").line(
      [
        [x - 0.68 + i * 0.195, 1.14, z - 0.36],
        [x - 0.68 + i * 0.195, 1.14, z + 0.36],
      ],
      0.012,
    );
  figure(kit, { at: [x, 0, z + 0.75] }, "white", "steelDark");
  kit.fine("white").lathe(
    [x, 1.7, z + 0.75],
    [
      [0, 0.11],
      [0.2, 0.1],
      [0.3, 0.2],
      [0.45, 0.12],
      [0.48, 0.01],
    ],
    10,
  );
  // The extinguisher.
  const red: V3 = [x + 1.6, 0, z - 0.2];
  kit.near("red").lathe(
    red,
    [
      [0, 0.2],
      [0.85, 0.2],
      [1, 0.08],
      [1.08, 0.06],
    ],
    10,
  );
  kit.fine("black").box([red[0], 1.13, red[2]], [0.3, 0.07, 0.07]);
  kit.fine("lineDark").line(
    [
      [red[0], 1.08, red[2]],
      [red[0] - 0.3, 0.9, red[2] - 0.12],
      [red[0] - 0.25, 0.45, red[2] - 0.18],
    ],
    0.03,
  );
  kit.fine("white").box([red[0], 0.55, red[2] - 0.2], [0.22, 0.26, 0.02]);
  // A table, two benches and a parasol in the brigade's colour.
  kit.near("wood").box([x + 0.3, 0.78, z - 3.4], [2.4, 0.08, 1]);
  for (const dz of [-0.8, 0.8])
    kit.near("wood").box([x + 0.3, 0.45, z - 3.4 + dz], [2.4, 0.07, 0.35]);
  for (const dx of [-0.8, 1.4])
    kit.fine("steelDark").box([x + dx, 0.38, z - 3.4], [0.08, 0.76, 1.7]);
  kit.near("lineWhite").line(
    [
      [x + 0.3, 0, z - 3.4],
      [x + 0.3, 2.5, z - 3.4],
    ],
    0.04,
  );
  kit.near("red").lathe(
    [x + 0.3, 2.2, z - 3.4],
    [
      [0, 1.7],
      [0.55, 0.05],
    ],
    10,
  );
  kit.near("red").lathe(
    [x + 0.3, 2.19, z - 3.4],
    [
      [0.54, 0.05],
      [0, 1.69],
    ],
    10,
  );
  figure(kit, { at: [x - 1.2, 0, z - 3.4], yaw: -1.57 }, "steelDark", "steelDark");
}

function forecourt(kit: Kit): void {
  for (let i = 0; i <= 5; i++) {
    const x = BAYS[0] - 2.9 + i * 5.8;
    kit.near("yellow").box([x, 0.07, -11.4], [0.16, 0.04, 15]);
  }
  kit.near("red").box([3.6, 0.07, -19.4], [30, 0.04, 0.4]);
  mast(kit, [-20, 0, -15.5], 10);
  hedge(kit, [-27, -18.8], [-21.8, -18.8], 1);
  hedge(kit, [-27.2, -19], [-27.2, 19.2], 1.1);
  hedge(kit, [-27.2, 19.2], [27.4, 19.2], 1.1);
  hedge(kit, [27.4, 19.2], [27.4, -12], 1.1);
  bicycles(kit, { at: [-24, 0, -4.6] }, 5);
  for (const x of [-12, -6, 0, 9])
    vehicle(kit, { at: [x, 0, 16], yaw: Math.PI }, x === 0 ? "red" : "steelDark");
  // One engine out in the yard to be washed, and the hose that does it.
  engine(kit, { at: [23.8, 0, 3.4] });
  kit.fine("lineYellow").line(
    [
      [20, 0.08, 9],
      [21.4, 0.08, 5],
      [20.6, 0.08, 1],
      [22, 0.08, -0.6],
      [21.8, 1, -0.4],
    ],
    0.05,
  );
  figure(kit, { at: [22.2, 0, -0.2], yaw: 3.6 }, "steelDark", "steelDark");
  kit.near("water").flat(circle(23.4, 0, 1.6, 14), 0.06);
}

export const fireModels: readonly Model[] = [fireHouse, fireStation];
