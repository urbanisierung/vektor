/**
 * Milan. Ochre houses with green shutters along a canal with its little bridges; the cathedral's forest of white spires, the
 * tower that widens on struts at its top, and two towers that carry trees on their balconies.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  archBridge,
  between,
  CARS,
  closeRows,
  glassTower,
  GRASS,
  ground,
  horizon,
  lamppost,
  PANE,
  PAVEMENT,
  random,
  RED,
  ring,
  ship,
  type Style,
  terrace,
  town,
  tree,
  ASPHALT,
} from "./town";

const SHUTTER = paint([0.035, 0.095, 0.055], 0.7);
const OCHRE = front([0.55, 0.31, 0.08]);
const SIENNA = front([0.45, 0.17, 0.06]);
const SAND = front([0.57, 0.41, 0.2]);
const BLUSH = front([0.55, 0.27, 0.19]);
const PALE = front([0.6, 0.53, 0.37]);
const TILE = sheet([0.36, 0.11, 0.04]);
const OLDTILE = sheet([0.23, 0.085, 0.045]);
const STACK = brick([0.4, 0.2, 0.09]);
const CASA: Style = {
  walls: [OCHRE, SIENNA, SAND, OCHRE, BLUSH, PALE],
  roofs: [TILE, TILE, OLDTILE],
  roof: "hip",
  storeys: [3, 4],
  bays: [3, 5],
  chimney: STACK,
  pitch: 0.5,
};
const PALAZZO: Style = { ...CASA, walls: [PALE, SAND, PALE], storeys: [5, 6], bays: [5, 8] };
const CANAL_SIDE: Style = {
  ...CASA,
  roof: "gable",
  storeys: [3, 3],
  bays: [2, 4],
  shutters: SHUTTER,
  pitch: 0.55,
};

const MARBLE = floodlit(concrete([0.7, 0.64, 0.57]), [0.85, 0.76, 0.6]);
const GILT = floodlit(paint([0.62, 0.42, 0.08], 0.3, 0.9), [1.5, 1, 0.3]);
const VELASCA = concrete([0.45, 0.24, 0.17]);
const SLAB = concrete([0.5, 0.49, 0.45]);
const BED: P2 = [-268, -246];
const DUOMO: P2 = [-30, -520];

function needle(kit: Kit, x: number, y: number, z: number, high: number, w: number): void {
  const s = kit.of(MARBLE);
  s.walls(rect(x, z, w, w), { from: y, to: y + high * 0.4, top: false });
  s.walls(rect(x, z, w * 1.25, w * 1.25), {
    from: y + high * 0.4,
    to: y + high,
    into: rect(x, z, 0.08, 0.08),
    top: false,
  });
}

/** Nave and four aisles in steps under low roofs, the west front towards the ground, spires on every buttress. */
function cathedral(kit: Kit, x: number, z: number): void {
  const stone = kit.of(MARBLE);
  const roof = kit.of(floodlit(concrete([0.42, 0.41, 0.4]), [0.3, 0.3, 0.32]));
  const west = z + 62;
  const back = z - 62;
  const steps: readonly [number, number][] = [
    [33, 28],
    [22, 38],
    [11, 48],
  ];
  // The west front: one outline that steps up to the gable.
  const outline: P2[] = [
    [-33, 0],
    [33, 0],
    [33, 29],
    [22, 36],
    [22, 40],
    [11, 47],
    [11, 49],
    [0, 60],
    [-11, 49],
    [-11, 47],
    [-22, 40],
    [-22, 36],
    [-33, 29],
  ];
  const doors = [-27, -16, 0, 16, 27].map((o) =>
    arch(o, 0.2, o ? 4.4 : 6.6, o ? 8 : 11, o ? 11 : 15, kit.lean ? 2 : 4),
  );
  stone.plate(outline, doors, [x, 0, west], [1, 0, 0], [0, 1, 0], 2.4);
  kit.of(CARS[0]!).facing(
    [
      [x - 31, 0, west - 1],
      [x + 31, 0, west - 1],
      [x + 31, 16, west - 1],
      [x - 31, 16, west - 1],
    ],
    [0, 0, 1],
  );
  if (!kit.lean)
    for (const [o, y, w] of [
      [-27, 16, 3],
      [-16, 18, 3.4],
      [0, 20, 5.5],
      [16, 18, 3.4],
      [27, 16, 3],
      [0, 38, 3.6],
    ] as const)
      kit.of(PANE).facing(
        arch(x + o, y, w, y + w * 1.6, y + w * 2.3, 4).map(([a, h]): V3 => [a, h, west + 1.23]),
        [0, 0, 1],
      );
  // The six piers of the front, each with its spire.
  for (const [o, high] of [
    [-33, 29],
    [-22, 39],
    [-11, 49],
    [11, 49],
    [22, 39],
    [33, 29],
  ] as const) {
    stone.walls(rect(x + o, west + 1, 3, 2.6), { from: 0, to: high });
    needle(kit, x + o, high, west + 1, 17, 1.8);
  }
  needle(kit, x, 59, west, 9, 1);
  // The body in three heights, with a low roof on each.
  for (const [half, high] of steps) {
    stone.walls(rect(x, z - 1, half * 2, west - back - 2), { from: 0, to: high - 1, top: false });
    for (const side of [-1, 1])
      roof.facing(
        [
          [x + side * half, high - 1, back],
          [x + side * half, high - 1, west - 2],
          [x + side * (half - 11), high + 6, west - 2],
          [x + side * (half - 11), high + 6, back],
        ],
        [side, 1.5, 0],
      );
    for (let pz = west - 14; pz > back + 2; pz -= kit.lean ? 30 : 12.5)
      for (const side of [-1, 1]) {
        stone.walls(rect(x + side * (half + 0.6), pz, 2.6, 2), { from: 0, to: high + 2 });
        needle(kit, x + side * (half + 0.6), high + 2, pz, half > 30 ? 14 : 12, 1.3);
        if (half > 30 && !kit.lean)
          kit.of(PANE).facing(
            arch(0, 6, 4.4, 19, 23, 3).map(([a, y]): V3 => [
              x + side * (half + 0.05),
              y,
              pz - 6.2 - a * side,
            ]),
            [side, 0, 0],
          );
      }
  }
  // Transept, apse, and over the crossing the lantern with the tallest spire.
  stone.walls(rect(x, z - 28, 90, 24), { from: 0, to: 34 });
  for (const side of [-1, 1])
    for (const o of [-12, 12]) needle(kit, x + side * 44, 34, z - 28 + o, 16, 2);
  const sides = kit.lean ? 6 : 8;
  stone.walls(circle(x, back, 33, sides * 2), { from: 0, to: 30 });
  const cz = z - 28;
  stone.walls(circle(x, cz, 12, 8), { from: 40, to: 66 });
  stone.walls(circle(x, cz, 12, 8), { from: 66, to: 76, into: circle(x, cz, 5, 8) });
  for (const [px, pz] of circle(x, cz, 12.5, 8)) needle(kit, px, 60, pz, 20, 1.4);
  stone.walls(circle(x, cz, 4, sides), { from: 76, to: 90 });
  stone.walls(circle(x, cz, 3.2, sides), { from: 90, to: 110, into: circle(x, cz, 0.4, sides) });
  for (const [px, pz] of circle(x, cz, 6, 4, 0.7)) needle(kit, px, 72, pz, 26, 1.1);
  kit.of(GILT).lathe(
    [x, 109, cz],
    [
      [0, 0.3],
      [1.2, 1.1],
      [3.2, 0.7],
      [4.2, 0.5],
      [5, 0.1],
    ],
    6,
  );
  kit.of(PAVEMENT).flat(rect(x, west + 34, 110, 62), 0.1);
}

/** A shaft of offices, struts, and a wider head of flats on top of it. */
function widening(kit: Kit, x: number, z: number): void {
  const offices = kit.of(front([0.45, 0.25, 0.18]));
  offices.walls(rect(x, z, 26, 20), { from: 0, to: 66, bay: 1.9, storey: 3.5 });
  offices.walls(rect(x, z, 34, 27), { from: 73.5, to: 101, bay: 2.4, storey: 3.5 });
  const s = kit.of(VELASCA);
  s.walls(rect(x, z, 26, 20), { from: 66, to: 73.5, into: rect(x, z, 34, 27), top: false });
  for (const o of [-13.3, -4.5, 4.5, 13.3])
    for (const side of [-1, 1]) {
      s.bar([x + o, 56, z + side * 10.3], [x + o * 1.3, 75, z + side * 13.9], 1, 1.4);
      s.box([x + o, 33, z + side * 10.2], [0.9, 66, 0.7]);
      s.box([x + o * 1.3, 88, z + side * 13.7], [0.9, 26, 0.6]);
    }
  kit.of(TILE).walls(rect(x, z, 34, 27), { from: 101, to: 107, into: rect(x, z, 22, 14) });
  for (const o of [-7, 6]) s.box([x + o, 109, z], [4, 5, 4]);
  kit.of(RED).lamp([x + 6, 112.5, z], 0.6);
}

/** A tower of flats with balconies in a loose pattern and small trees on them. */
function vertical(kit: Kit, x: number, z: number, w: number, high: number, seed: number): void {
  const rand = random(seed);
  kit.of(front([0.09, 0.075, 0.065])).walls(rect(x, z, w, w), { from: 0, to: high });
  const slab = kit.of(SLAB);
  const faces = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ] as const;
  const leaves = [paint([0.04, 0.11, 0.025], 0.95), paint([0.13, 0.14, 0.03], 0.95)];
  const step = kit.lean ? 14 : 7;
  for (let y = 7; y < high - 2; y += step)
    for (const [nx, nz] of faces) {
      const o = between(rand, -w * 0.25, w * 0.25);
      const long = between(rand, w * 0.4, w * 0.7);
      const [px, pz] = [x + nx * (w / 2 + 1.2) + nz * o, z + nz * (w / 2 + 1.2) - nx * o];
      slab.box([px, y, pz], nx ? [2.6, 1, long] : [long, 1, 2.6], false);
      if (!kit.lean)
        for (const t of [-0.28, 0.3])
          if (rand() < 0.75)
            tree(
              kit,
              rand,
              [px + nz * t * long + nx * 0.4, pz - nx * t * long + nz * 0.4],
              between(rand, 3, 5),
              "round",
              leaves,
              y + 0.4,
            );
    }
  for (let i = 0; i < (kit.lean ? 2 : 7); i++)
    tree(
      kit,
      rand,
      [x + between(rand, -w / 2, w / 2), z + between(rand, -w / 2, w / 2)],
      between(rand, 4, 6),
      "round",
      leaves,
      high,
    );
}

function canal(kit: Kit): void {
  const [south, north] = [BED[1], BED[0]];
  const detail = kit.lean ? 0 : 2;
  const rand = random(31);
  // The houses on both banks look at the water.
  const open = (x: number): boolean => Math.hypot(x, south + 14) < 150;
  terrace(kit, rand, [330, south + 9], [-330, south + 9], 10, CANAL_SIDE, detail, open);
  terrace(kit, rand, [-330, north - 9], [330, north - 9], 10, CANAL_SIDE, detail);
  for (const x of [-190, -75, 40, 155, 250])
    archBridge(kit, brick([0.34, 0.14, 0.07]), [x, south + 5], [x, north - 5], 2.6, 5, 1, -2.4);
  for (let x = -300; x <= 300; x += kit.lean ? 90 : 30) {
    lamppost(kit, [x, south + 4], 5);
    lamppost(kit, [x + 15, north - 4], 5);
  }
  ship(kit, [-130, -252], 0, 16, CARS[0]!, SAND);
  ship(kit, [100, -262], 0, 13, CARS[2]!, PALE);
}

export const navigli: City = {
  build(kit) {
    ground(kit, ASPHALT, { bed: BED });
    closeRows(kit, 32, CANAL_SIDE, "far left right near");
    ring(kit, 33);
    canal(kit);
    town(kit, {
      seed: 34,
      angle: 0.42,
      block: [70, 52],
      street: 12,
      depth: 11,
      near: 290,
      mid: 520,
      far: 1150,
      parks: 0.06,
      keep: (x, z, r) =>
        !(z > BED[0] - 24 - r && z < BED[1] + 24 + r) &&
        !(Math.abs(x - DUOMO[0]) < 60 + r && z > DUOMO[1] - 100 - r && z < DUOMO[1] + 128 + r) &&
        Math.hypot(x - 250, z + 380) > 34 + r &&
        !(x > -345 - r && x < -225 + r && Math.abs(z + 385) < 45 + r),
      style: (x, z, rand) => (Math.hypot(x, z) > 380 && rand() < 0.5 ? PALAZZO : CASA),
    });
    cathedral(kit, ...DUOMO);
    widening(kit, 250, -380);
    kit.of(GRASS).flat(rect(-285, -385, 112, 80), 0.08);
    vertical(kit, -310, -395, 22, 108, 35);
    vertical(kit, -258, -372, 20, 76, 36);
    glassTower(kit, [-520, -640], 30, 30, 165, [0.36, 0.48, 0.58], { taper: 0.55, yaw: 0.5 });
    glassTower(kit, [-460, -690], 40, 22, 105, [0.36, 0.48, 0.58], { yaw: -0.3 });
    horizon(kit, 37, 150, (_, z) => z < -900);
  },
};
