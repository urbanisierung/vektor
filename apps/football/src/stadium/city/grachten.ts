/**
 * Amsterdam. Narrow houses of brick in all its colours, each with its own gable, along the canals and the quay; a tower with a
 * crown, a windmill on the far shore, ferries and cranes on the water.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  archBridge,
  ASPHALT,
  AUTUMN,
  between,
  CARS,
  crane,
  dry,
  glassTower,
  ground,
  horizon,
  lamppost,
  PANE,
  random,
  RED,
  ring,
  sailboat,
  ship,
  type Style,
  terrace,
  town,
  tree,
} from "./town";

/** Walls with windows, and the same colour for the gable over them. */
const COLOURS = [
  [0.3, 0.085, 0.04],
  [0.17, 0.055, 0.035],
  [0.075, 0.048, 0.04],
  [0.45, 0.24, 0.09],
  [0.6, 0.53, 0.38],
  [0.36, 0.14, 0.07],
] as const;
const RUST = brick(COLOURS[0]);
const PLUM = brick(COLOURS[1]);
const SAND = brick(COLOURS[3]);
const TILE = sheet([0.22, 0.06, 0.035]);
const SLATE = sheet([0.05, 0.055, 0.07]);
const STEPPED: Style = {
  walls: COLOURS.map((c) => front(c)),
  gables: [RUST, PLUM, PLUM, SAND, SAND, RUST],
  roofs: [TILE, SLATE, TILE],
  roof: "stepped",
  storeys: [3, 5],
  bays: [2, 3],
  pitch: 1.1,
};
const POINTED: Style = { ...STEPPED, roof: "front", chimney: PLUM };
const BLOCKS: Style = {
  walls: [front(COLOURS[0]), front(COLOURS[5]), front(COLOURS[4])],
  roofs: [SLATE],
  roof: "flat",
  storeys: [4, 7],
  bays: [6, 9],
};
const SHORE = 500;
const CANALS: readonly P2[] = [
  [-258, -228],
  [232, 262],
];

const BRICK = floodlit(brick([0.33, 0.13, 0.07]), [1.3, 0.8, 0.45]);
const WHITE = floodlit(concrete([0.62, 0.6, 0.53]), [1.1, 0.85, 0.55]);
const GOLD = floodlit(paint([0.62, 0.42, 0.08], 0.3, 0.9), [1.6, 1.05, 0.35]);
const BLUE = floodlit(paint([0.02, 0.08, 0.35], 0.35, 0.4), [0.3, 0.7, 2]);

const tooNear = (x: number, z: number): boolean => Math.hypot(x, z) < 152;

/** A church tower of brick and white stone that ends in an open lantern and an imperial crown. */
function westTower(kit: Kit, x: number, z: number): void {
  const eight = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
  kit.of(BRICK).walls(rect(x, z, 14, 14), { from: 0, to: 42 });
  for (const y of [14, 28, 41])
    kit.of(WHITE).walls(rect(x, z, 15.2, 15.2), { from: y, to: y + 1.2, bottom: true });
  for (const [r, from, to] of [
    [6, 42, 56],
    [4.4, 56, 68],
  ] as const) {
    kit.of(WHITE).walls(eight(r * 0.55), { from, to, top: false });
    for (const [px, pz] of eight(r))
      kit.of(WHITE).box([px, (from + to) / 2, pz], [1, to - from, 1]);
    kit.of(WHITE).walls(eight(r + 0.8), { from: to - 1.4, to, bottom: true });
  }
  kit.of(SLATE).walls(eight(3.6), { from: 68, to: 74, into: eight(1.6) });
  // The crown: eight gilt ribs that bend together over a blue cap.
  kit.of(BLUE).lathe(
    [x, 74, z],
    [
      [0, 2.6],
      [2, 3],
      [4, 2.4],
      [5.4, 0.3],
    ],
    12,
  );
  for (const [px, pz] of eight(1)) {
    const at = (r: number, y: number): V3 => [x + (px - x) * r, y, z + (pz - z) * r];
    kit.of(GOLD).bars([at(2.8, 74), at(4, 76.5), at(3, 79), at(0, 80.5)], 0.5);
  }
  kit.of(GOLD).walls(eight(3), { from: 73.6, to: 74.6 });
  kit.of(GOLD).bar([x, 80, z], [x, 85, z], 0.4, 0.4, true);
  kit.of(RED).lamp([x, 86, z], 0.5);
  // The church beside it.
  kit.of(BRICK).walls(rect(x - 34, z, 54, 24), { from: 0, to: 22, top: false });
  for (const side of [-1, 1])
    kit.of(SLATE).facing(
      [
        [x - 61, 22, z + side * 12.5],
        [x - 7, 22, z + side * 12.5],
        [x - 7, 34, z],
        [x - 61, 34, z],
      ],
      [0, 1, side],
    );
  kit.of(BRICK).facing(
    [
      [x - 61, 22, z - 12],
      [x - 61, 22, z + 12],
      [x - 61, 34, z],
    ],
    [-1, 0, 0],
  );
}

/** A smock mill: a tapered eight-sided body, a gallery, a turning cap and four lattice sails that face `yaw`. */
function windmill(kit: Kit, x: number, z: number, yaw: number, turn: number): void {
  const eight = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
  kit.of(BRICK).walls(eight(8), { from: 0, to: 9 });
  kit.of(PLUM).walls(eight(6.4), { from: 9, to: 24, into: eight(3.8) });
  kit.of(WHITE).walls(eight(9), { from: 9, to: 9.6, bottom: true });
  kit.of(SLATE).lathe(
    [x, 24, z],
    [
      [0, 4.4],
      [2.5, 4],
      [4.6, 0.2],
    ],
    8,
  );
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const at = (side: number, y: number, out: number): V3 => [
    x + c * side + s * out,
    y,
    z - s * side + c * out,
  ];
  const sail = kit.of(paint([0.6, 0.55, 0.42], 0.8));
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const put = (r: number, w: number): V3 => at(u * r - v * w, 25.5 + v * r + u * w, 5.2);
    sail.bar(put(0, 0), put(18, 0), 0.4);
    sail.bar(put(4, 2.6), put(18, 2.6), 0.2);
    for (let r = 4; r <= 18; r += kit.lean ? 7 : 2) sail.bar(put(r, 0), put(r, 2.6), 0.16);
  }
  kit.of(CARS[0]!).bar(at(0, 25.5, 3), at(0, 25.5, 5.6), 1);
}

export const grachten: City = {
  build(kit) {
    ground(kit, ASPHALT, { shore: SHORE, canals: CANALS });
    ring(kit, 62, AUTUMN, (x) => x < 82);
    const rand = random(63);
    const detail = kit.lean ? 0 : 2;
    // Houses along both banks of the canals, with elms on the water's edge.
    CANALS.forEach(([a, b], k) => {
      terrace(kit, rand, [80, a - 10], [-330, a - 10], 12, k ? STEPPED : POINTED, detail, tooNear);
      terrace(kit, rand, [-330, b + 10], [80, b + 10], 12, k ? POINTED : STEPPED, detail, tooNear);
      for (let x = -320; x <= 70; x += kit.lean ? 60 : 19)
        for (const z of [a - 4, b + 4])
          if (!tooNear(x, z)) {
            if (rand() < 0.6) tree(kit, rand, [x, z], between(rand, 7, 10), "round", AUTUMN);
            else lamppost(kit, [x, z], 4.5);
          }
      for (const x of [-230, -120, -10, 66])
        archBridge(kit, BRICK, [x, a - 3], [x, b + 3], 1.6, 5, 3, -2.6);
    });
    // The row that looks over the harbour.
    terrace(kit, rand, [82, -420], [82, -262], 14, STEPPED, detail);
    terrace(kit, rand, [82, -222], [82, -136], 14, POINTED, detail);
    terrace(kit, rand, [82, 136], [82, 224], 14, STEPPED, detail);
    town(kit, {
      seed: 64,
      angle: 0,
      block: [58, 46],
      street: 11,
      depth: 11,
      near: 280,
      mid: 500,
      far: 1150,
      trees: AUTUMN,
      keep: (x, z, r) =>
        dry(SHORE)(x, z, r) &&
        !(x < 90 && CANALS.some(([a, b]) => z > a - 24 - r && z < b + 24 + r)) &&
        !(x > 40 - r && x < 100 && Math.abs(z) < 430) &&
        !(x > 500 && x < 545 + r) &&
        !(Math.abs(x + 108) < 48 + r && Math.abs(z + 390) < 26 + r) &&
        Math.hypot(x - 545, z + 260) > 40 + r,
      style: (x, z, pick) =>
        Math.hypot(x, z) > 430 && pick() < 0.35 ? BLOCKS : pick() < 0.6 ? STEPPED : POINTED,
    });
    westTower(kit, -75, -390);
    windmill(kit, 540, -265, -1.2, 0.35);
    windmill(kit, 532, 140, -1.6, 0.8);
    for (const [x, z, yaw] of [
      [520, -540, 1],
      [525, -470, -0.4],
      [530, 330, 0.5],
    ] as const)
      crane(kit, [x, z], yaw - Math.PI / 2, 46, [0.55, 0.3, 0.02]);
    ship(kit, [250, -200], 2.6, 42, CARS[0]!, front(COLOURS[4]));
    ship(kit, [360, 110], 1.6, 34, CARS[2]!, front(COLOURS[4]));
    ship(kit, [190, -430], 0.1, 48, CARS[0]!, front(COLOURS[4]));
    for (let i = 0; i < (kit.lean ? 4 : 11); i++)
      sailboat(kit, [111, -150 - i * 25], Math.PI / 2, 15, 13);
    // The far bank has its own row of gables.
    terrace(kit, rand, [516, 420], [516, -90], 13, STEPPED, kit.lean ? 0 : 1);
    terrace(kit, rand, [516, -130], [516, -440], 13, POINTED, kit.lean ? 0 : 1);
    // The far shore: the pale fin of a museum of film, and offices.
    const fin = kit.of(WHITE);
    fin.walls(rect(560, -110, 50, 74), {
      from: 0,
      to: 12,
      into: rect(570, -104, 40, 60),
      top: false,
    });
    fin.walls(rect(570, -104, 40, 60), { from: 12, to: 34, into: rect(548, -130, 66, 30) });
    kit.of(PANE).walls(rect(570, -104, 40.4, 60.4), { from: 10, to: 12.5, top: false });
    glassTower(kit, [640, -250], 30, 24, 105, [0.4, 0.44, 0.46], { yaw: 0.3 });
    glassTower(kit, [720, 40], 34, 34, 78, [0.34, 0.47, 0.58]);
    glassTower(kit, [600, 260], 26, 26, 92, [0.48, 0.4, 0.3], { yaw: -0.4 });
    kit.of(WHITE).box([520, 2, 20], [10, 4, 40]);
    horizon(kit, 65, 35, (x) => x < 0 || x > SHORE);
  },
};
