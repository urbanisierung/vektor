/**
 * Copenhagen. Gabled houses in bright colours along the quays, the masts of wooden ships before them; a church spire with its
 * stair winding round the outside, wind turbines off shore and the container cranes of the port.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  ASPHALT,
  AUTUMN,
  between,
  CARS,
  crane,
  dry,
  glassTower,
  ground,
  horizon,
  PANE,
  random,
  RED,
  ring,
  sailboat,
  ship,
  type Style,
  terrace,
  town,
} from "./town";

const COLOURS = [
  [0.6, 0.11, 0.04],
  [0.68, 0.42, 0.06],
  [0.07, 0.2, 0.4],
  [0.68, 0.65, 0.57],
  [0.62, 0.2, 0.08],
  [0.2, 0.33, 0.2],
] as const;
const RUST = brick(COLOURS[0]);
const SAND = brick([0.5, 0.3, 0.1]);
const PLASTER = concrete([0.6, 0.57, 0.5]);
const TILE = sheet([0.3, 0.08, 0.04]);
const SLATE = sheet([0.05, 0.055, 0.07]);
const BRIGHT: Style = {
  walls: COLOURS.map((c) => front(c)),
  gables: [RUST, SAND, PLASTER, PLASTER, RUST, PLASTER],
  roofs: [TILE, TILE, SLATE],
  roof: "front",
  storeys: [3, 4],
  bays: [2, 3],
  chimney: RUST,
  pitch: 0.95,
};
const ALONG: Style = { ...BRIGHT, roof: "gable", bays: [3, 5] };
const BLOCKS: Style = {
  walls: [front(COLOURS[3]), front(COLOURS[0])],
  roofs: [SLATE],
  roof: "flat",
  storeys: [4, 6],
  bays: [6, 9],
};
const SHORE = 620;

const BRICK = floodlit(brick([0.3, 0.14, 0.07]), [1.3, 0.8, 0.45]);
const COPPER = floodlit(sheet([0.08, 0.2, 0.17]), [0.5, 0.9, 0.7]);
const GOLD = floodlit(paint([0.65, 0.45, 0.08], 0.3, 0.9), [1.8, 1.2, 0.35]);
const TURBINE = paint([0.7, 0.72, 0.72], 0.4);

const tooNear = (x: number, z: number): boolean => Math.hypot(x, z) < 152;

/** A tower of brick with a spire of green copper and gold that a stair winds round, a golden globe at its tip. */
function spiralChurch(kit: Kit, x: number, z: number): void {
  const eight = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
  kit.of(BRICK).walls(rect(x, z, 15, 15), { from: 0, to: 40 });
  kit.of(PLASTER).walls(rect(x, z, 16.4, 16.4), { from: 39, to: 40.6, bottom: true });
  for (const [r, from, to] of [
    [6.5, 40, 50],
    [5.2, 50, 58],
  ] as const) {
    kit.of(COPPER).walls(eight(r), { from, to });
    kit.of(GOLD).walls(eight(r + 0.5), { from: to - 0.8, to, bottom: true });
  }
  const [foot, top] = [58, 92];
  kit.of(SLATE).walls(eight(3.6), { from: foot, to: top, into: eight(0.6) });
  // Four turns of the stair, each a sloping ledge with its gilt rail.
  const steps = kit.lean ? 32 : 112;
  const at = (i: number, out: number): V3 => {
    const t = i / steps;
    const a = -t * Math.PI * 8;
    const r = 3.6 - 3 * t + out;
    return [x + Math.cos(a) * r, foot + (top - foot - 3) * t, z + Math.sin(a) * r];
  };
  for (let i = 0; i < steps; i++) {
    kit.of(COPPER).bar(at(i, 0.6), at(i + 1, 0.6), 1.5, 0.3);
    const [a, b] = [at(i, 1.3), at(i + 1, 1.3)];
    kit.of(GOLD).bar([a[0], a[1] + 1.1, a[2]], [b[0], b[1] + 1.1, b[2]], 0.18);
  }
  kit.of(GOLD).lathe(
    [x, top, z],
    [
      [0, 0.3],
      [0.6, 1.1],
      [1.6, 1.1],
      [2.2, 0.2],
    ],
    8,
  );
  kit.of(GOLD).bar([x, top + 2, z], [x, top + 6, z], 0.3, 0.3, true);
  kit.of(RED).lamp([x, top + 7, z], 0.5);
  kit.of(BRICK).walls(rect(x - 30, z, 46, 26), { from: 0, to: 20, top: false });
  kit
    .of(SLATE)
    .walls(rect(x - 30, z, 47, 27), { from: 20, to: 31, into: rect(x - 30, z, 30, 0.3) });
}

/** A turbine standing in the sea, its three blades at `turn`, facing the ground. */
function turbine(kit: Kit, x: number, z: number, turn: number): void {
  const s = kit.of(TURBINE);
  const sides = kit.lean ? 5 : 10;
  s.lathe(
    [x, -3, z],
    [
      [0, 2.8],
      [83, 1.5],
    ],
    sides,
  );
  const yaw = Math.atan2(-x, -z);
  const [sn, c] = [Math.sin(yaw), Math.cos(yaw)];
  const at = (side: number, y: number, out: number): V3 => [
    x + c * side + sn * out,
    y,
    z - sn * side + c * out,
  ];
  s.bar(at(0, 80, -3), at(0, 80, 3), 3.2, 3.2, true);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i * Math.PI * 2) / 3;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const put = (r: number, w: number): V3 => at(u * r - v * w, 80 + v * r + u * w, 3.6);
    const n: V3 = [sn, 0, c];
    s.facing(
      [put(1, -0.9), put(12, -2.4), put(40, -0.3), put(40, 0.2), put(10, 1.2), put(1, 0.9)],
      n,
    );
    s.facing(
      [put(1, -0.9), put(12, -2.4), put(40, -0.3), put(40, 0.2), put(10, 1.2), put(1, 0.9)],
      [-sn, 0, -c],
    );
  }
  kit.of(RED).lamp([x, 84, z], 1);
}

/** Stacks of containers on the far quay. */
function containers(kit: Kit): void {
  const rand = random(91);
  const colours = [CARS[2]!, CARS[1]!, RUST, SAND, PLASTER, COPPER];
  const count = kit.lean ? 30 : 160;
  for (let i = 0; i < count; i++) {
    const x = SHORE + 26 + Math.floor(rand() * 5) * 14;
    const z = -420 + Math.floor(rand() * 26) * 8.5;
    const high = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < (kit.lean ? 1 : high); k++)
      kit
        .of(colours[Math.floor(rand() * colours.length)]!)
        .box([x, 1.4 + k * 2.7 * (kit.lean ? high : 1), z], [12.2, 2.6, 2.5], false);
  }
}

export const havnen: City = {
  build(kit) {
    ground(kit, ASPHALT, { shore: SHORE, canals: [[-262, -228]] });
    ring(kit, 92, AUTUMN, (x) => x < 82);
    const rand = random(93);
    const detail = kit.lean ? 0 : 2;
    // The old haven: houses face the water from both sides, ships lie before them.
    terrace(kit, rand, [80, -272], [-330, -272], 12, BRIGHT, detail, tooNear);
    terrace(kit, rand, [-330, -218], [80, -218], 12, BRIGHT, detail, tooNear);
    terrace(kit, rand, [84, -216], [84, -136], 12, BRIGHT, detail);
    terrace(kit, rand, [84, -420], [84, -274], 12, ALONG, detail);
    terrace(kit, rand, [84, 136], [84, 330], 12, BRIGHT, kit.lean ? 0 : 1);
    for (let x = -250; x < 70; x += kit.lean ? 64 : 34) {
      sailboat(kit, [x, -255], between(rand, -0.05, 0.05), 19, between(rand, 18, 25));
      if (rand() < 0.7) sailboat(kit, [x + 15, -235], Math.PI, 12, between(rand, 12, 16));
    }
    town(kit, {
      seed: 94,
      angle: 0,
      block: [56, 44],
      street: 11,
      depth: 11,
      near: 235,
      mid: 500,
      far: 1350,
      trees: AUTUMN,
      keep: (x, z, r) =>
        dry(SHORE)(x, z, r) &&
        !(x < 90 && z > -288 - r && z < -202 + r) &&
        !(x > 62 - r && x < 100 && Math.abs(z) < 440) &&
        !(x > SHORE && x < SHORE + 100 && z < -170) &&
        !(Math.abs(x + 105) < 46 + r && Math.abs(z + 370) < 24 + r),
      style: (x, z, pick) =>
        Math.hypot(x, z) > 430 && pick() < 0.35 ? BLOCKS : pick() < 0.55 ? BRIGHT : ALONG,
    });
    spiralChurch(kit, -80, -370);
    for (let i = 0; i < 7; i++) turbine(kit, 440 + i * 12, -620 + i * 185, i * 0.7);
    for (const [z, yaw] of [
      [-380, 0],
      [-290, 0],
      [-190, 0],
    ] as const)
      crane(kit, [SHORE + 9, z], yaw - Math.PI / 2, 58, [0.08, 0.2, 0.42]);
    containers(kit);
    ship(kit, [280, -110], 1.7, 44, CARS[0]!, front(COLOURS[3]));
    ship(kit, [560, -320], 1.57, 120, CARS[2]!, front(COLOURS[3]));
    ship(kit, [190, 190], 1.2, 30, CARS[0]!, front(COLOURS[3]));
    for (let i = 0; i < (kit.lean ? 3 : 8); i++)
      sailboat(kit, [112, -150 - i * 30], Math.PI / 2, 16, 18);
    // Offices and old warehouses on the far side.
    terrace(kit, rand, [SHORE + 20, 440], [SHORE + 20, -60], 14, ALONG, kit.lean ? 0 : 1);
    for (const [x, z, high] of [
      [720, 60, 48],
      [760, 220, 60],
      [700, -520, 52],
      [820, -100, 76],
    ] as const)
      glassTower(kit, [x, z], 30, 22, high, [0.34, 0.47, 0.55], { yaw: z / 500 });
    kit.of(PLASTER).walls(rect(690, 340, 60, 40), { from: 0, to: 14 });
    kit.of(PANE).walls(rect(690, 340, 60.4, 40.4), { from: 5, to: 7, top: false });
    horizon(kit, 95, 25, (x) => x < 0 || x > SHORE);
  },
};
