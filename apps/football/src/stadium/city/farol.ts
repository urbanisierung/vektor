/**
 * Lisbon. White and pastel houses climb their hills under tiled roofs, a castle on the highest; the red suspension bridge over
 * the river, a statue with open arms on its pillar on the other shore, and the lighthouse on the quay.
 */
import { arch, circle, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, glow, type Kit, sheet } from "../kit";
import type { City } from "./index";
import {
  ASPHALT,
  AUTUMN,
  between,
  CARS,
  dry,
  glassTower,
  ground,
  hill,
  type Hill,
  horizon,
  PANE,
  random,
  RED,
  ring,
  sailboat,
  ship,
  slope,
  type Style,
  suspension,
  terrace,
  town,
  tree,
} from "./town";

const WHITE = front([0.68, 0.65, 0.57]);
const BUTTER = front([0.66, 0.47, 0.17]);
const CORAL = front([0.6, 0.24, 0.16]);
const SKY = front([0.3, 0.44, 0.55]);
const APRICOT = front([0.68, 0.36, 0.17]);
const MINT = front([0.42, 0.53, 0.38]);
const TILE = sheet([0.38, 0.1, 0.04]);
const OLDTILE = sheet([0.27, 0.085, 0.04]);
const STACK = brick([0.55, 0.5, 0.42]);
const HOUSE: Style = {
  walls: [WHITE, WHITE, BUTTER, CORAL, SKY, APRICOT, MINT],
  roofs: [TILE, TILE, OLDTILE],
  roof: "hip",
  storeys: [3, 4],
  bays: [2, 4],
  chimney: STACK,
  pitch: 0.65,
};
const LOW: Style = { ...HOUSE, storeys: [2, 3] };

const RAMPART = floodlit(concrete([0.45, 0.34, 0.2]), [1.2, 0.82, 0.4]);
const MARBLE = floodlit(concrete([0.66, 0.62, 0.54]), [1, 0.85, 0.62]);
const RED_STRIPE = concrete([0.45, 0.02, 0.012]);
const SHORE = 540;
const CASTLE: Hill = [-260, -500, 260, 230, 58];
const WEST: Hill = [-520, 40, 300, 330, 44];
const BACK: Hill = [-190, 480, 300, 240, 34];
const SOUTH: Hill = [800, -620, 250, 520, 46];
const hills = [CASTLE, WEST, BACK, SOUTH].map((h) => slope(...h));
const up = (x: number, z: number): number => Math.max(...hills.map((h) => h(x, z)));

/** Curtain walls with merlons and square towers round the top of a hill. */
function castle(kit: Kit): void {
  const [x, z] = [CASTLE[0], CASTLE[1]];
  const y = CASTLE[4] - 1;
  const stone = kit.of(RAMPART);
  const corners = circle(x, z, 62, 8, 0.2);
  for (let i = 0; i < corners.length; i++) {
    const [a, b] = [corners[i]!, corners[(i + 1) % corners.length]!];
    const mid: V3 = [(a[0] + b[0]) / 2, y + 5, (a[1] + b[1]) / 2];
    stone.bar([a[0], y + 5, a[1]], [b[0], y + 5, b[1]], 3, 14, true);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!kit.lean)
      for (let t = 2; t < long - 1; t += 3.4)
        stone.box(
          [a[0] + ((b[0] - a[0]) * t) / long, y + 13, a[1] + ((b[1] - a[1]) * t) / long],
          [1.6, 2, 1.6],
          false,
        );
    kit.of(PANE).box([mid[0], mid[1] + 1, mid[2]], [0.5, 1.6, 0.5]);
  }
  for (const [px, pz] of corners) {
    stone.walls(rect(px, pz, 10, 10), { from: y - 8, to: y + 19 });
    for (const sx of [-1, 0, 1])
      for (const sz of [-1, 0, 1])
        if (!kit.lean && (sx || sz))
          stone.box([px + sx * 4.2, y + 20, pz + sz * 4.2], [1.6, 2, 1.6], false);
  }
  // The keep, with its flag.
  stone.walls(rect(x, z - 10, 20, 20), { from: y - 3, to: y + 30 });
  stone.bar([x, y + 30, z - 10], [x, y + 40, z - 10], 0.4);
  kit.of(CARS[2]!).box([x + 3, y + 38, z - 10], [6, 3.6, 0.2]);
  const rand = random(71);
  for (let i = 0; i < (kit.lean ? 8 : 40); i++) {
    const a = rand() * Math.PI * 2;
    const [px, pz] = [
      x + Math.cos(a) * between(rand, 70, 100),
      z + Math.sin(a) * between(rand, 70, 92),
    ];
    tree(
      kit,
      rand,
      [px, pz],
      between(rand, 9, 13),
      i % 3 ? "pine" : "round",
      AUTUMN,
      up(px, pz) - 1,
    );
  }
}

/** A white church with two towers and a dome, lower on the hill. */
function church(kit: Kit, x: number, z: number): void {
  const y = up(x, z) - 1;
  const stone = kit.of(MARBLE);
  stone.walls(rect(x, z, 30, 40), { from: y - 6, to: y + 20 });
  for (const side of [-1, 1]) {
    stone.walls(rect(x + side * 12, z + 18, 8, 8), { from: y, to: y + 34 });
    kit.of(OLDTILE).lathe(
      [x + side * 12, y + 34, z + 18],
      [
        [0, 4.8],
        [3, 4],
        [6, 1.2],
        [9, 0.2],
      ],
      8,
    );
  }
  stone.walls(circle(x, z - 8, 9, 12), { from: y + 20, to: y + 32 });
  stone.lathe(
    [x, y + 32, z - 8],
    [
      [0, 9.5],
      [5, 8],
      [9, 4],
      [10, 0.3],
    ],
    12,
  );
  for (const o of [-6, 0, 6])
    kit.of(PANE).facing(
      arch(x + o, y + 6, 2.6, y + 11, y + 13, 3).map(([a, h]): V3 => [a, h, z + 20.05]),
      [0, 0, 1],
    );
}

function statue(kit: Kit, x: number, z: number): void {
  const stone = kit.of(MARBLE);
  // Four legs of a tall portal carry the figure, whose arms reach wide.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      stone.walls(rect(x + sx * 8, z + sz * 8, 5, 5), {
        from: 0,
        to: 72,
        into: rect(x + sx * 5, z + sz * 5, 3.6, 3.6),
      });
  stone.box([x, 73, z], [16, 4, 16]);
  stone.walls(rect(x, z, 7, 6), { from: 75, to: 96, into: rect(x, z, 4.6, 4) });
  stone.box([x, 92, z], [2.6, 2.4, 24]);
  stone.walls(circle(x, z, 2, 8), { from: 96, to: 100.5, into: circle(x, z, 1.4, 8) });
  kit.of(RED).lamp([x, 102, z], 0.6);
}

/** White with a red band, a gallery and a lamp that turns nowhere but burns. */
function lighthouse(kit: Kit, x: number, z: number): void {
  const sides = kit.lean ? 8 : 18;
  kit.of(RAMPART).walls(circle(x, z, 6.5, sides), { from: -3, to: 1.2 });
  const stone = kit.of(MARBLE);
  stone.lathe(
    [x, 1.2, z],
    [
      [0, 4],
      [9.8, 3.33],
    ],
    sides,
  );
  kit.of(RED_STRIPE).lathe(
    [x, 11, z],
    [
      [0, 3.33],
      [6, 2.93],
    ],
    sides,
  );
  stone.lathe(
    [x, 17, z],
    [
      [0, 2.93],
      [8, 2.4],
    ],
    sides,
  );
  stone.walls(circle(x, z, 3.6, sides), { from: 25, to: 25.6, bottom: true });
  const rail = kit.of(CARS[0]!);
  for (const [px, pz] of circle(x, z, 3.4, kit.lean ? 6 : 16))
    rail.bar([px, 25.6, pz], [px, 26.8, pz], 0.12);
  kit.of(glow([0.5, 0.55, 0.5], [9, 7.5, 4])).walls(circle(x, z, 1.7, 8), { from: 25.6, to: 28.4 });
  kit.of(RED_STRIPE).lathe(
    [x, 28.4, z],
    [
      [0, 2.3],
      [1, 1.8],
      [2, 0.2],
    ],
    sides,
  );
}

export const farol: City = {
  build(kit) {
    ground(kit, ASPHALT, { shore: SHORE });
    ring(kit, 72, AUTUMN, (x) => x < 82);
    const earth = concrete([0.19, 0.15, 0.08]);
    for (const h of [CASTLE, WEST, BACK, SOUTH]) hill(kit, random(73), earth, ...h, 0);
    const rand = random(74);
    const detail = kit.lean ? 0 : 2;
    terrace(kit, rand, [83, -400], [83, -135], 11, HOUSE, detail);
    terrace(kit, rand, [83, 135], [83, 400], 11, HOUSE, kit.lean ? 0 : 1);
    town(kit, {
      seed: 75,
      angle: 0.24,
      block: [52, 40],
      street: 9,
      depth: 10,
      near: 245,
      mid: 500,
      far: 1400,
      trees: AUTUMN,
      up,
      keep: (x, z, r) =>
        dry(SHORE)(x, z, r) &&
        !(x > 66 - r && x < 100) &&
        Math.hypot(x - CASTLE[0], z - CASTLE[1]) > 105 + r &&
        Math.hypot(x + 165, z + 300) > 30 + r &&
        Math.hypot(x - 640, z + 230) > 30 + r &&
        !(Math.abs(z + 455) < 18 + r && x > -20),
      style: (x, z, pick) => (up(x, z) > 3 || pick() < 0.3 ? LOW : HOUSE),
    });
    castle(kit);
    church(kit, -165, -300);
    suspension(kit, {
      from: [-20, -455],
      to: [700, -455],
      towers: [0.28, 0.72],
      deck: 34,
      top: 128,
      wide: 15,
      tower: floodlit(concrete([0.5, 0.045, 0.02]), [1.4, 0.4, 0.2]),
      cable: [0.45, 0.035, 0.015],
    });
    statue(kit, 650, -240);
    lighthouse(kit, 112, -70);
    ship(kit, [260, -170], 2.2, 40, CARS[2]!, WHITE);
    ship(kit, [390, 130], 1.4, 52, CARS[0]!, WHITE);
    for (let i = 0; i < (kit.lean ? 4 : 9); i++)
      sailboat(kit, [111, 75 + i * 22], Math.PI / 2, 9, 12);
    sailboat(kit, [210, -300], 0.4, 14, 17);
    terrace(kit, rand, [556, 420], [556, -420], 13, LOW, kit.lean ? 0 : 1);
    glassTower(kit, [660, 90], 26, 26, 66, [0.42, 0.46, 0.5]);
    glassTower(kit, [720, -620], 30, 24, 80, [0.45, 0.42, 0.36], { yaw: 0.4 });
    horizon(kit, 76, 90, (x) => x < 0 || x > SHORE);
  },
};
