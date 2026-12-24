/**
 * Prague. Red roofs climb the far bank up to the castle with the cathedral in its middle; on the river a stone bridge with its
 * dark tower, and near the ground a tower with an astronomical clock.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, glow, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  archBridge,
  ASPHALT,
  AUTUMN,
  between,
  CARS,
  closeRows,
  ground,
  hill,
  horizon,
  PANE,
  random,
  RED,
  ring,
  ship,
  slope,
  type Style,
  town,
  tree,
} from "./town";

const CREAM = front([0.62, 0.52, 0.32]);
const OCHRE = front([0.55, 0.33, 0.1]);
const PINK = front([0.56, 0.3, 0.23]);
const MINT = front([0.34, 0.42, 0.29]);
const WHITE = front([0.64, 0.6, 0.52]);
const RED_TILE = sheet([0.36, 0.085, 0.035]);
const BROWN_TILE = sheet([0.25, 0.075, 0.035]);
const STACK = brick([0.35, 0.14, 0.07]);
const HOUSE: Style = {
  walls: [CREAM, OCHRE, PINK, MINT, WHITE, CREAM],
  roofs: [RED_TILE, RED_TILE, BROWN_TILE],
  roof: "gable",
  storeys: [3, 4],
  bays: [3, 4],
  chimney: STACK,
  pitch: 1.05,
};
const HILLSIDE: Style = { ...HOUSE, storeys: [2, 3], roof: "hip", pitch: 0.95 };

const PALACE = floodlit(front([0.62, 0.52, 0.34]), [0.55, 0.45, 0.28]);
const GOTHIC = floodlit(concrete([0.17, 0.15, 0.13]), [1.6, 1.15, 0.6]);
const SANDSTONE = floodlit(concrete([0.4, 0.31, 0.18]), [1, 0.7, 0.35]);
const BLACK = floodlit(sheet([0.035, 0.045, 0.05]), [0.25, 0.3, 0.35]);
const PATINA = floodlit(sheet([0.09, 0.22, 0.18]), [0.4, 0.7, 0.55]);
const GOLD = floodlit(paint([0.62, 0.42, 0.08], 0.3, 0.9), [1.6, 1.05, 0.35]);
const BLUE = glow([0.02, 0.07, 0.28], [0.15, 0.5, 2]);

const BED: P2 = [-305, -245];
const HILL = [-70, -640, 520, 325, 52] as const;
const up = slope(...HILL);

/** A steep pyramid with four little ones at its corners, on top of an old tower. */
function spiredRoof(kit: Kit, x: number, z: number, y: number, w: number, high: number): void {
  const slate = kit.of(BLACK);
  slate.walls(rect(x, z, w, w), { from: y, to: y + high, into: rect(x, z, 0.3, 0.3), top: false });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [cx, cz] = [x + (sx * w) / 2, z + (sz * w) / 2];
      const eight = circle(cx, cz, w * 0.13, kit.lean ? 4 : 8);
      kit.of(GOTHIC).walls(eight, { from: y - 3, to: y + 2, bottom: true, top: false });
      slate.walls(eight, {
        from: y + 2,
        to: y + high * 0.55,
        into: circle(cx, cz, 0.1, eight.length),
        top: false,
      });
    }
  kit.of(GOLD).bar([x, y + high - 1, z], [x, y + high + 3, z], 0.35, 0.35, true);
}

function castle(kit: Kit): void {
  const y = HILL[4] - 1;
  const z = HILL[1] + 40;
  const rand = random(41);
  // The long wings of the palace.
  const wings: readonly [number, number, number, number, number][] = [
    [-185, z + 12, 110, 24, 21],
    [-70, z + 20, 120, 20, 17.5],
    [45, z + 10, 110, 24, 21],
    [-225, z - 40, 26, 90, 17.5],
    [90, z - 40, 26, 90, 17.5],
  ];
  for (const [x, wz, w, d, high] of wings) {
    kit.of(PALACE).walls(rect(x, wz, w, d), { from: y - 14, to: y + high, top: false });
    kit.of(RED_TILE).walls(rect(x, wz, w + 1, d + 1), {
      from: y + high,
      to: y + high + 7,
      into: rect(x, wz, Math.max(1, w - d), Math.max(1, d - w)),
    });
  }
  // The cathedral stands behind, far higher than all of it.
  const [cx, cz] = [-60, z - 40];
  const stone = kit.of(GOTHIC);
  stone.walls(rect(cx, cz, 110, 26), { from: y, to: y + 40, top: false });
  const roof = kit.of(BLACK);
  for (const side of [-1, 1])
    roof.facing(
      [
        [cx - 55, y + 40, cz + side * 13.5],
        [cx + 55, y + 40, cz + side * 13.5],
        [cx + 55, y + 56, cz],
        [cx - 55, y + 56, cz],
      ],
      [0, 1, side],
    );
  for (const side of [-1, 1])
    stone.facing(
      [
        [cx + side * 55, y + 40, cz - 13],
        [cx + side * 55, y + 40, cz + 13],
        [cx + side * 55, y + 56, cz],
      ],
      [side, 0, 0],
    );
  for (let x = cx - 48; x <= cx + 48; x += kit.lean ? 32 : 12)
    for (const side of [-1, 1]) {
      stone.walls(rect(x, cz + side * 19, 2, 7), { from: y, to: y + 26 });
      stone.walls(rect(x, cz + side * 22, 2.4, 2.4), {
        from: y + 26,
        to: y + 38,
        into: rect(x, cz + side * 22, 0.1, 0.1),
        top: false,
      });
      stone.bar([x, y + 24, cz + side * 21], [x, y + 37, cz + side * 13], 1, 1.4);
      if (!kit.lean)
        kit.of(PANE).facing(
          arch(x + 6, y + 20, 5, y + 32, y + 37, 3).map(([a, h]): V3 => [a, h, cz + side * 13.1]),
          [0, 0, side],
        );
    }
  // Two needles at the west end.
  for (const side of [-1, 1]) {
    const [tx, tz] = [cx - 56, cz + side * 10];
    stone.walls(rect(tx, tz, 11, 11), { from: y, to: y + 58 });
    stone.walls(circle(tx, tz, 5.5, 8), { from: y + 58, to: y + 66 });
    stone.walls(circle(tx, tz, 5.5, 8), {
      from: y + 66,
      to: y + 92,
      into: circle(tx, tz, 0.2, 8),
      top: false,
    });
  }
  // The great south tower with its green cap and lanterns.
  const [tx, tz] = [cx + 14, cz + 24];
  stone.walls(rect(tx, tz, 17, 17), { from: y, to: y + 62 });
  stone.walls(rect(tx, tz, 18.5, 18.5), { from: y + 60, to: y + 63, bottom: true });
  for (const [o, p] of [
    [0, 8.6],
    [8.6, 0],
    [-8.6, 0],
  ] as const)
    kit.of(PANE).facing(
      arch(0, y + 42, 4, y + 52, y + 56, 3).map(([a, h]): V3 => [
        tx + o + (p ? a : 0),
        h,
        tz + p + (p ? 0 : -a * Math.sign(o)),
      ]),
      [Math.sign(o), 0, Math.sign(p)],
    );
  kit.of(PATINA).lathe(
    [tx, y + 63, tz],
    [
      [0, 10],
      [4, 9.6],
      [9, 6],
      [11, 3],
      [13, 3.2],
      [17, 4.4],
      [21, 2.4],
      [23, 1],
      [28, 1.6],
      [33, 0.2],
    ],
    kit.lean ? 8 : 16,
  );
  kit.of(GOLD).bar([tx, y + 95, tz], [tx, y + 101, tz], 0.5, 0.5, true);
  kit.of(RED).lamp([tx, y + 102, tz], 0.6);
  // A small older church with two white towers beside them, and the gardens below the walls.
  for (const side of [-1, 1]) {
    const x = 40 + side * 7;
    kit.of(SANDSTONE).walls(rect(x, cz, 7, 7), { from: y, to: y + 34 });
    kit.of(BLACK).walls(rect(x, cz, 7.4, 7.4), {
      from: y + 34,
      to: y + 52,
      into: rect(x, cz, 0.2, 0.2),
      top: false,
    });
  }
  for (let i = 0; i < (kit.lean ? 12 : 60); i++) {
    const [x, wz] = [between(rand, -240, 120), between(rand, z + 30, z + 75)];
    tree(kit, rand, [x, wz], between(rand, 9, 15), "round", AUTUMN, up(x, wz) - 1);
  }
}

/** The square tower at the end of the bridge, with its gate and its wedge of a roof. */
function bridgeTower(kit: Kit, x: number, z: number): void {
  const stone = kit.of(GOTHIC);
  const gate = arch(0, 0, 7, 9, 14, kit.lean ? 2 : 6);
  // Two walls pierced by the gate, and the sides between them.
  for (const side of [-1, 1])
    stone.plate(
      [
        [-7, 0],
        [7, 0],
        [7, 18],
        [-7, 18],
      ],
      [gate],
      [x, 0, z + side * 5.5],
      [1, 0, 0],
      [0, 1, 0],
      1,
    );
  for (const side of [-1, 1]) stone.box([x + side * 6.5, 9, z], [1, 18, 10]);
  stone.walls(rect(x, z, 14, 12), { from: 18, to: 38, bottom: true });
  for (const y of [18, 26, 37])
    stone.walls(rect(x, z, 15, 13), { from: y, to: y + 1, bottom: true });
  for (const o of [-3.5, 0, 3.5])
    for (const side of [-1, 1])
      kit.of(PANE).facing(
        arch(x + o, 29, 2, 33, 35, 3).map(([a, h]): V3 => [a, h, z + side * 6.05]),
        [0, 0, side],
      );
  spiredRoof(kit, x, z, 38, 13, 24);
}

/** A slim town hall tower: the two dials of the clock face the ground. */
function clockTower(kit: Kit, x: number, z: number): void {
  const stone = kit.of(SANDSTONE);
  stone.walls(rect(x, z, 13, 13), { from: 0, to: 46 });
  stone.walls(rect(x, z, 14.4, 14.4), { from: 44, to: 46.4, bottom: true });
  const face = z + 6.6;
  const disc = (y: number, r: number, o: number): V3[] =>
    circle(x, y, r, kit.lean ? 12 : 28).map(([a, b]): V3 => [a, b, face + o]);
  for (const [y, r] of [
    [27, 4.6],
    [16, 4.2],
  ] as const) {
    kit.of(GOLD).facing(disc(y, r + 0.6, 0.05), [0, 0, 1]);
    if (y < 20) {
      // The calendar below: rings of painted medallions round the town's shield.
      for (const [part, stuff, out] of [
        [0.86, SANDSTONE, 0.1],
        [0.58, GOLD, 0.15],
        [0.48, BLUE, 0.2],
      ] as const)
        kit.of(stuff).facing(disc(y, r * part, out), [0, 0, 1]);
      for (let i = 0; i < 12; i++) {
        const [a, b] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
        kit.of(GOLD).facing(
          disc(y + b * r * 0.72, r * 0.11, 0.2).map(([px, py, pz]) => [px + a * r * 0.72, py, pz]),
          [0, 0, 1],
        );
      }
      continue;
    }
    kit.of(BLUE).facing(disc(y, r, 0.1), [0, 0, 1]);
    // The ring of the zodiac, off centre, and the hands.
    const n = kit.lean ? 10 : 24;
    const zodiac = circle(x + 0.8, y + 0.6, r * 0.62, n);
    for (let i = 0; i < n; i++) {
      const [a, b] = [zodiac[i]!, zodiac[(i + 1) % n]!];
      kit.of(GOLD).bar([a[0], a[1], face + 0.2], [b[0], b[1], face + 0.2], 0.35, 0.2);
    }
    for (let i = 0; i < 12; i++) {
      const [a, b] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
      kit
        .of(GOLD)
        .bar(
          [x + a * r * 0.82, y + b * r * 0.82, face + 0.2],
          [x + a * r * 0.96, y + b * r * 0.96, face + 0.2],
          0.2,
          0.15,
        );
    }
    kit.of(GOLD).bar([x, y, face + 0.35], [x - r * 0.7, y + r * 0.45, face + 0.35], 0.3, 0.2, true);
  }
  // The gallery and the roof.
  stone.walls(rect(x, z, 11, 11), { from: 46, to: 52 });
  spiredRoof(kit, x, z, 52, 12, 20);
}

function bridge(kit: Kit, x: number): void {
  archBridge(kit, GOTHIC, [x, BED[1] + 6], [x, BED[0] - 6], 5.5, 10, kit.lean ? 3 : 5);
  // Statues on the parapets, over every pier.
  if (!kit.lean)
    for (let z = BED[0] + 8; z < BED[1] - 4; z += 11)
      for (const side of [-1, 1]) {
        const at = x + side * 5.2;
        const s = kit.of(CARS[0]!);
        s.box([at, 7, z], [1, 1.4, 1], false);
        s.walls(rect(at, z, 0.9, 0.7), { from: 7.7, to: 9.8, into: rect(at, z, 0.4, 0.4) });
        s.box([at, 10.1, z], [0.45, 0.55, 0.45]);
      }
  bridgeTower(kit, x, BED[1] + 14);
}

export const orloj: City = {
  build(kit) {
    ground(kit, ASPHALT, { bed: BED });
    closeRows(kit, 42, HOUSE, "far left right near");
    ring(kit, 43, AUTUMN);
    hill(kit, random(44), concrete([0.12, 0.13, 0.055]), ...HILL, 0);
    town(kit, {
      seed: 45,
      angle: -0.2,
      block: [56, 40],
      street: 10,
      depth: 10,
      near: 240,
      mid: 540,
      far: 1100,
      trees: AUTUMN,
      up,
      keep: (x, z, r) =>
        !(z > BED[0] - 12 - r && z < BED[1] + 12 + r) &&
        !(x > -255 - r && x < 125 + r && z > -720 - r && z < -515 + r) &&
        !(Math.abs(x - 40) < 14 + r && z > -245 && z < -205) &&
        Math.hypot(x - 105, z + 195) > 24 + r,
      style: (x, z, rand) => (up(x, z) > 3 || rand() < 0.25 ? HILLSIDE : HOUSE),
    });
    castle(kit);
    bridge(kit, 40);
    archBridge(kit, SANDSTONE, [-220, BED[1] + 6], [-220, BED[0] - 6], 5, 12, kit.lean ? 3 : 6);
    clockTower(kit, 105, -195);
    ship(kit, [-90, -275], 0, 30, CARS[2]!, WHITE);
    // Church towers here and there with their green onions.
    for (const [x, z, high] of [
      [300, -200, 30],
      [260, -420, 36],
      [-330, -150, 28],
      [-300, 250, 32],
      [350, 180, 30],
    ] as const) {
      const base = up(x, z);
      kit.of(WHITE).walls(rect(x, z, 9, 9), { from: base - 3, to: base + high });
      kit.of(PATINA).lathe(
        [x, base + high, z],
        [
          [0, 5.5],
          [3, 6],
          [6, 3],
          [8, 1.4],
          [10, 2.4],
          [12, 1],
          [18, 0.1],
        ],
        kit.lean ? 8 : 12,
      );
    }
    horizon(kit, 46, 80);
  },
};
