/**
 * Istanbul. Mosques with their domes and needle minarets crown the hills; a suspension bridge strung with lamps crosses the
 * strait to the other continent, a round stone tower with a cone stands over the roofs, and ferries come and go.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, sheet } from "../kit";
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
  ship,
  slope,
  type Style,
  suspension,
  terrace,
  town,
  tree,
} from "./town";

const CREAM = front([0.6, 0.5, 0.33]);
const OCHRE = front([0.55, 0.32, 0.11]);
const TERRA = front([0.45, 0.16, 0.08]);
const WHITE = front([0.64, 0.6, 0.52]);
const BLUEGREY = front([0.3, 0.37, 0.43]);
const TILE = sheet([0.36, 0.095, 0.04]);
const OLDTILE = sheet([0.24, 0.075, 0.04]);
const HOUSE: Style = {
  walls: [CREAM, OCHRE, TERRA, WHITE, BLUEGREY, CREAM],
  roofs: [TILE, TILE, OLDTILE],
  roof: "hip",
  storeys: [3, 5],
  bays: [2, 4],
  chimney: brick([0.3, 0.13, 0.07]),
  pitch: 0.5,
};
const FLATS: Style = { ...HOUSE, roof: "flat", storeys: [4, 6] };

const STONE = floodlit(concrete([0.5, 0.43, 0.3]), [1.35, 0.95, 0.5]);
const LEAD = floodlit(sheet([0.14, 0.18, 0.22]), [0.45, 0.6, 0.8]);
const GOLD = floodlit(concrete([0.6, 0.4, 0.08]), [2, 1.3, 0.4]);
const GALATA = floodlit(concrete([0.34, 0.27, 0.18]), [1.2, 0.8, 0.4]);

const SHORE = 520;
const OLD: Hill = [-190, -600, 330, 250, 46];
const WEST: Hill = [-540, -150, 270, 330, 40];
const ASIA: Hill = [820, -150, 280, 520, 60];
const hills = [OLD, WEST, ASIA].map((h) => slope(...h));
const up = (x: number, z: number): number => Math.max(...hills.map((h) => h(x, z)));

/** A dome on its drum with a gilt finial. */
function dome(kit: Kit, x: number, y: number, z: number, r: number): void {
  const sides = kit.lean ? 7 : r > 9 ? 20 : 10;
  kit.of(STONE).walls(circle(x, z, r, sides), { from: y - r * 0.45, to: y, top: false });
  kit.of(LEAD).lathe(
    [x, y, z],
    [
      [0, r * 1.04],
      [r * 0.34, r * 0.94],
      [r * 0.6, r * 0.71],
      [r * 0.76, r * 0.42],
      [r * 0.82, r * 0.05],
    ],
    sides,
  );
  kit
    .of(GOLD)
    .bar([x, y + r * 0.8, z], [x, y + r * 1.15, z], Math.max(0.3, r * 0.04), undefined, true);
  if (!kit.lean && r > 9)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      kit.of(PANE).facing(
        arch(0, y - r * 0.36, r * 0.16, y - r * 0.18, y - r * 0.08, 2).map(([p, h]): V3 => [
          x + n[0] * r * 1.01 + n[2] * p,
          h,
          z + n[2] * r * 1.01 - n[0] * p,
        ]),
        n,
      );
    }
}

/** A needle with one or two balconies and a cone of lead. */
function minaret(kit: Kit, x: number, y: number, z: number, high: number): void {
  const sides = kit.lean ? 5 : 9;
  const stone = kit.of(STONE);
  stone.walls(circle(x, z, 2.2, sides), { from: y - 4, to: y + 8 });
  stone.walls(circle(x, z, 1.5, sides), { from: y + 8, to: y + high * 0.8, top: false });
  for (const f of kit.lean ? [0.7] : [0.52, 0.76]) {
    stone.lathe(
      [x, y + high * f, z],
      [
        [-1.6, 1.5],
        [0, 2.6],
        [1.2, 2.6],
        [1.2, 1.5],
      ],
      sides,
    );
    if (kit.lean) continue;
    kit.of(PANE).walls(circle(x, z, 2.65, sides), {
      from: y + high * f + 0.3,
      to: y + high * f + 0.7,
      top: false,
    });
  }
  kit.of(LEAD).walls(circle(x, z, 1.7, sides), {
    from: y + high * 0.8,
    to: y + high,
    into: circle(x, z, 0.08, sides),
    top: false,
  });
  kit.of(GOLD).bar([x, y + high - 0.5, z], [x, y + high + 2.5, z], 0.25, 0.25, true);
}

/** The prayer hall under a great dome with half domes falling away, a court before it, minarets at the corners. */
function mosque(kit: Kit, x: number, z: number, size: number, minarets: number): void {
  const y = up(x, z) - 1;
  const w = 40 * size;
  const stone = kit.of(STONE);
  stone.walls(rect(x, z, w, w), { from: y - 8, to: y + 18 * size });
  stone.walls(rect(x, z, w * 0.62, w * 0.62), { from: y + 18 * size, to: y + 25 * size });
  dome(kit, x, y + 30 * size, z, 12.5 * size);
  for (const [sx, sz] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ] as const)
    dome(kit, x + sx * 13 * size, y + 23 * size, z + sz * 13 * size, 7.5 * size);
  for (const sx of kit.lean ? [] : [-1, 1])
    for (const sz of [-1, 1])
      dome(kit, x + sx * 15 * size, y + 20 * size, z + sz * 15 * size, 4 * size);
  // The arcaded court towards the ground.
  const court = z + w / 2 + 12 * size;
  stone.walls(rect(x, court, w, 24 * size), { from: y - 8, to: y + 7 });
  for (let o = -w / 2 + 4; o < w / 2; o += 6) {
    if (!kit.lean) dome(kit, x + o, y + 7.6, court + 12 * size - 3, 2.4);
    kit.of(PANE).facing(
      arch(x + o, y + 1, 2.8, y + 3.6, y + 5.4, 2).map(([a, h]): V3 => [
        a,
        h,
        court + 12 * size + 0.05,
      ]),
      [0, 0, 1],
    );
  }
  const at: readonly P2[] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
    [-1, 2.15],
    [1, 2.15],
  ];
  for (const [sx, sz] of at.slice(0, minarets))
    minaret(kit, x + (sx * w) / 2, y, z + (sz * w) / 2, (sz > 1 ? 48 : 64) * size);
}

/** The round tower: thick walls, two galleries of arched windows and a cone of lead. */
function roundTower(kit: Kit, x: number, z: number): void {
  const sides = kit.lean ? 10 : 24;
  const stone = kit.of(GALATA);
  stone.lathe(
    [x, 0, z],
    [
      [0, 9.2],
      [34, 8.4],
      [36, 9.4],
      [37, 9.4],
      [37, 8.2],
      [45, 8.2],
      [46, 9.6],
      [47.5, 9.6],
      [47.5, 7],
      [52, 7],
    ],
    sides,
  );
  for (const [y, r, high] of [
    [39, 8.3, 4.6],
    [48, 7.1, 3],
    [27, 8.6, 3],
  ] as const)
    for (let i = 0; i < (kit.lean ? 6 : 14); i++) {
      const a = (i / (kit.lean ? 6 : 14)) * Math.PI * 2;
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      kit.of(PANE).facing(
        arch(0, y, 1.7, y + high * 0.65, y + high, 3).map(([p, h]): V3 => [
          x + n[0] * (r + 0.1) + n[2] * p,
          h,
          z + n[2] * (r + 0.1) - n[0] * p,
        ]),
        n,
      );
    }
  kit.of(LEAD).walls(circle(x, z, 8, sides), {
    from: 52,
    to: 66,
    into: circle(x, z, 0.3, sides),
    top: false,
  });
  kit.of(GOLD).bar([x, 65, z], [x, 70, z], 0.4, 0.4, true);
  kit.of(RED).lamp([x, 71, z], 0.5);
}

export const bogaz: City = {
  build(kit) {
    ground(kit, ASPHALT, { shore: SHORE });
    ring(kit, 82, AUTUMN, (x) => x < 82);
    const earth = concrete([0.075, 0.11, 0.035]);
    for (const h of [OLD, WEST, ASIA]) hill(kit, random(83), earth, ...h, 0);
    const rand = random(84);
    terrace(kit, rand, [83, -330], [83, -135], 11, HOUSE, kit.lean ? 0 : 2);
    terrace(kit, rand, [83, 135], [83, 380], 11, HOUSE, kit.lean ? 0 : 1);
    town(kit, {
      seed: 85,
      angle: -0.3,
      block: [50, 40],
      street: 9,
      depth: 10,
      near: 240,
      mid: 490,
      far: 1100,
      trees: AUTUMN,
      up,
      keep: (x, z, r) =>
        dry(SHORE)(x, z, r) &&
        !(x > 66 - r && x < 100) &&
        Math.hypot(x - OLD[0], z - OLD[1]) > 80 + r &&
        Math.hypot(x + 420, z + 190) > 45 + r &&
        Math.hypot(x - 700, z + 40) > 45 + r &&
        Math.hypot(x + 80, z + 265) > 16 + r &&
        !(Math.abs(z + 385) < 16 + r && x > -30),
      style: (_x, _z, pick) => (pick() < 0.25 ? FLATS : HOUSE),
    });
    mosque(kit, OLD[0], OLD[1], 1.5, 6);
    mosque(kit, -420, -190, 1, 4);
    mosque(kit, 700, -40, 0.9, 2);
    if (!kit.lean) mosque(kit, -50, -780, 0.8, 2);
    roundTower(kit, -80, -265);
    suspension(kit, {
      from: [-30, -385],
      to: [720, -385],
      towers: [0.24, 0.74],
      deck: 30,
      top: 110,
      wide: 17,
      tower: floodlit(concrete([0.45, 0.45, 0.44]), [0.5, 0.6, 1.2]),
      cable: [0.3, 0.3, 0.32],
    });
    ship(kit, [190, -200], 1.9, 46, CARS[0]!, WHITE);
    ship(kit, [330, 60], 1.3, 40, CARS[0]!, WHITE);
    ship(kit, [130, -290], 0.2, 34, CARS[2]!, WHITE);
    ship(kit, [420, -560], 1.7, 90, CARS[2]!, WHITE);
    for (let i = 0; i < (kit.lean ? 3 : 8); i++)
      ship(kit, [110, 110 + i * 24], Math.PI / 2, 13, CARS[i % 2 ? 0 : 2]!, CREAM);
    terrace(kit, rand, [536, 460], [536, -360], 12, HOUSE, kit.lean ? 0 : 1);
    for (let i = 0; i < (kit.lean ? 6 : 40); i++) {
      const [x, z] = [between(rand, 560, 760), between(rand, -520, 300)];
      tree(
        kit,
        rand,
        [x, z],
        between(rand, 10, 15),
        i % 2 ? "poplar" : "pine",
        AUTUMN,
        up(x, z) - 1,
      );
    }
    // The towers of the business quarter far behind.
    glassTower(kit, [-620, -650], 30, 30, 175, [0.3, 0.42, 0.52], { taper: 0.7, yaw: 0.4 });
    glassTower(kit, [-700, -560], 28, 28, 130, [0.45, 0.42, 0.36]);
    horizon(kit, 86, 100, (x) => x < 0 || x > SHORE);
  },
};
