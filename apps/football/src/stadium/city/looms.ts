/**
 * Manchester. Cotton mills of red brick, six storeys of windows each, with their tall round chimneys; low terraces between
 * them, a canal under a viaduct, and one tall slab of glass that overhangs its foot.
 */
import { type P2, rect } from "@vektor/shell/shape";
import { brick, concrete, curtain, floodlit, front, type Kit, paint, sheet, steel } from "../kit";
import type { City } from "./index";
import {
  archBridge,
  ASPHALT,
  AUTUMN,
  CARS,
  closeRows,
  glassTower,
  ground,
  horizon,
  lamppost,
  PANE,
  RED,
  ring,
  ship,
  STOREY,
  type Style,
  town,
} from "./town";

const BRICK_RED = front([0.34, 0.09, 0.045]);
const BRICK_DARK = front([0.2, 0.065, 0.04]);
const BRICK_PALE = front([0.42, 0.18, 0.09]);
const SLATE = sheet([0.055, 0.065, 0.082]);
const STACK = brick([0.27, 0.075, 0.04]);
const SOOT = brick([0.14, 0.05, 0.035]);
const SILL = concrete([0.45, 0.38, 0.28]);
const TERRACE: Style = {
  walls: [BRICK_RED, BRICK_RED, BRICK_DARK, BRICK_PALE],
  roofs: [SLATE],
  roof: "gable",
  storeys: [2, 2],
  bays: [2, 2],
  chimney: STACK,
  pitch: 0.7,
};
const WAREHOUSE: Style = {
  walls: [BRICK_RED, BRICK_DARK, BRICK_PALE],
  roofs: [SLATE],
  roof: "flat",
  storeys: [4, 6],
  bays: [6, 10],
};

const BED: P2 = [-278, -256];
const VIADUCT = -232;

/** A mill: `w` along x before the turn, six storeys, piers between the windows, a stair tower, sometimes its own chimney. */
function mill(
  kit: Kit,
  [x, z]: P2,
  yaw: number,
  w: number,
  d: number,
  wall = BRICK_RED,
  chimney = 0,
): void {
  const high = 6 * STOREY;
  const put = (stuff: Parameters<Kit["of"]>[0]) => kit.of(stuff).place([x, 0, z], yaw);
  put(wall).walls(rect(0, 0, w, d), { from: -0.05, to: high, top: false });
  put(SLATE).flat(rect(0, 0, w, d), high);
  put(SILL).walls(rect(0, 0, w + 0.8, d + 0.8), { from: high - 0.3, to: high + 1.1, top: false });
  put(SILL).walls(rect(0, 0, w + 0.3, d + 0.3), { from: STOREY, to: STOREY + 0.35, top: false });
  const piers = put(STACK);
  for (let o = -w / 2; o <= w / 2 + 0.1; o += w / Math.round(w / (kit.lean ? 24 : 10.8)))
    for (const side of [-1, 1])
      piers.box([o, (high + 1.4) / 2, side * (d / 2)], [0.9, high + 1.4, 0.6]);
  // The stair tower with its water tank under a little roof.
  put(wall).walls(rect(-w / 2 + 5, d / 2 - 4, 9, 9), { from: high, to: high + 7, top: false });
  put(SLATE).walls(rect(-w / 2 + 5, d / 2 - 4, 10, 10), {
    from: high + 7,
    to: high + 10,
    into: rect(-w / 2 + 5, d / 2 - 4, 0.3, 0.3),
  });
  // Saw teeth of glass to the north.
  if (!kit.lean)
    for (let o = -w / 2 + 14; o < w / 2 - 6; o += 8) {
      put(SLATE).facing(
        [
          [o, high, -d / 2 + 1],
          [o, high, d / 2 - 1],
          [o + 5, high + 3, d / 2 - 1],
          [o + 5, high + 3, -d / 2 + 1],
        ],
        [-1, 1, 0],
      );
      put(PANE).facing(
        [
          [o + 5, high + 3, -d / 2 + 1],
          [o + 5, high + 3, d / 2 - 1],
          [o + 6, high, d / 2 - 1],
          [o + 6, high, -d / 2 + 1],
        ],
        [1, 0.3, 0],
      );
    }
  for (const stuff of [wall, SLATE, SILL, STACK, PANE]) kit.of(stuff).place();
  if (chimney) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const o = w / 2 + 6;
    stack(kit, x + c * o, z - s * o, chimney);
  }
}

/** A round chimney that narrows, with its crown of brick. */
function stack(kit: Kit, x: number, z: number, high: number): void {
  const sides = kit.lean ? 7 : 14;
  kit.of(STACK).walls(rect(x, z, 7, 7), { from: -0.05, to: 9 });
  kit.of(STACK).lathe(
    [x, 9, z],
    [
      [0, 3],
      [high - 9, 1.9],
    ],
    sides,
  );
  for (const [y, r] of [
    [high * 0.82, 2.4],
    [high - 1.6, 2.6],
  ] as const)
    kit.of(SOOT).lathe(
      [x, y, z],
      [
        [0, r - 0.6],
        [0.4, r],
        [1.6, r],
        [2, r - 0.7],
      ],
      sides,
    );
  kit.of(RED).lamp([x, high + 1, z], 0.45);
}

function viaduct(kit: Kit): void {
  for (const [a, b] of [
    [-480, -160],
    [-160, 160],
    [160, 480],
  ] as const)
    archBridge(kit, STACK, [a, VIADUCT], [b, VIADUCT], 12, 9, kit.lean ? 8 : 18, -0.5);
  const green = paint([0.03, 0.14, 0.09], 0.35, 0.2);
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 19.6;
    kit.of(green).box([x, 14.6, VIADUCT], [19, 3, 2.9], false);
    kit.of(PANE).box([x, 15.1, VIADUCT], [17.6, 1, 2.96], false);
    kit.of(SLATE).box([x, 16.3, VIADUCT], [19, 0.4, 2.5], false);
  }
}

/** The tall slab: a narrow foot, and above a fifth of its height it reaches out to one side. */
function slab(kit: Kit, x: number, z: number): void {
  const glass = kit.of(curtain([0.34, 0.47, 0.58]));
  glass.walls(rect(x, z, 38, 15), { from: 0, to: 44 });
  glass.walls(rect(x, z + 2.6, 38, 20), { from: 44, to: 168, bottom: true });
  const metal = kit.of(floodlit(steel([0.45, 0.48, 0.52]), [0.3, 0.35, 0.5]));
  metal.box([x, 45, z + 2.6], [39, 2, 21]);
  for (let o = -18; o <= 18; o += kit.lean ? 18 : 4.5)
    metal.box([x + o, 173, z + 12], [0.4, 10, 1]);
  metal.box([x, 169, z + 2.6], [39, 2, 21]);
  for (const side of [-1, 1]) kit.of(RED).lamp([x + side * 19, 179, z + 12], 0.7);
}

export const looms: City = {
  build(kit) {
    ground(kit, ASPHALT, { bed: BED });
    closeRows(kit, 52, TERRACE, "far left right near");
    ring(kit, 53, AUTUMN);
    // Where, turn, length, depth, colour, chimney.
    const mills: readonly [P2, number, number, number, typeof BRICK_RED, number][] = [
      [[-150, -300], 0, 76, 24, BRICK_RED, 74],
      [[30, -302], 0, 62, 24, BRICK_DARK, 0],
      [[185, -300], 0, 70, 24, BRICK_PALE, 66],
      [[-85, -205], 0, 70, 22, BRICK_PALE, 58],
      [[120, -200], 0, 54, 22, BRICK_RED, 0],
      [[-245, -120], Math.PI / 2, 80, 24, BRICK_DARK, 80],
      [[250, -60], Math.PI / 2, 70, 24, BRICK_RED, 62],
      [[-260, 130], 1.9, 60, 22, BRICK_RED, 56],
      [[190, 240], -0.5, 66, 22, BRICK_DARK, 68],
    ];
    for (const [at, yaw, w, d, wall, chimney] of mills) mill(kit, at, yaw, w, d, wall, chimney);
    town(kit, {
      seed: 54,
      angle: 0.06,
      block: [68, 42],
      street: 12,
      depth: 8,
      near: 250,
      mid: 500,
      far: 1150,
      trees: AUTUMN,
      parks: 0.05,
      keep: (x, z, r) =>
        !(z > BED[0] - 12 - r && z < BED[1] + 12 + r) &&
        Math.abs(z - VIADUCT) > 10 + r &&
        Math.hypot(x + 330, z + 520) > 40 + r &&
        mills.every(([[mx, mz], yaw, w, d]) => {
          const c = Math.cos(yaw);
          const s = Math.sin(yaw);
          const u = (x - mx) * c - (z - mz) * s;
          const v = (x - mx) * s + (z - mz) * c;
          return Math.abs(u) > w / 2 + 12 + r || Math.abs(v) > d / 2 + 4 + r;
        }),
      style: (x, z, rand) =>
        rand() < (Math.hypot(x, z) > 420 ? 0.45 : 0.12) ? WAREHOUSE : TERRACE,
    });
    viaduct(kit);
    slab(kit, -330, -520);
    for (const [x, z, high] of [
      [-90, -560, 70],
      [210, -640, 62],
      [-520, -260, 66],
      [460, -380, 75],
      [520, 120, 60],
      [-470, 330, 64],
    ] as const)
      stack(kit, x, z, high);
    // A town hall with its clock tower behind the mills.
    const stone = floodlit(concrete([0.34, 0.27, 0.17]), [1.1, 0.75, 0.38]);
    kit.of(stone).walls(rect(120, -520, 70, 36), { from: 0, to: 24 });
    kit.of(stone).walls(rect(120, -505, 14, 14), { from: 0, to: 62 });
    kit.of(SLATE).walls(rect(120, -505, 15, 15), {
      from: 62,
      to: 86,
      into: rect(120, -505, 0.3, 0.3),
    });
    for (const x of [88, 152])
      kit.of(SLATE).walls(rect(x, -520, 8, 36), { from: 24, to: 34, into: rect(x, -520, 0.2, 26) });
    glassTower(kit, [380, -600], 28, 28, 92, [0.45, 0.42, 0.36], { yaw: 0.3 });
    glassTower(kit, [-420, -640], 30, 24, 110, [0.34, 0.47, 0.58], { yaw: -0.2 });
    for (let x = -300; x <= 300; x += kit.lean ? 80 : 26) lamppost(kit, [x, BED[1] + 4], 5);
    // Narrowboats.
    for (const [x, o] of [
      [-60, 0],
      [-35, 0],
      [95, 1],
    ] as const)
      ship(kit, [x, -272 + o * 10], 0, 15, CARS[x < 0 ? 0 : 2]!, BRICK_PALE);
    horizon(kit, 55, 110, (_, z) => z < 600);
  },
};
