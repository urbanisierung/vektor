/**
 * Madrid. Blocks of brick and stucco with their awnings, a stone gate with five arches, the white corner tower of a baroque palace,
 * four slim office towers side by side, and the bare mountains behind.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { concrete, curtain, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  fields,
  ASPHALT,
  AUTUMN,
  between,
  CARS,
  GRASS,
  ground,
  horizon,
  lamppost,
  mountains,
  PANE,
  PAVEMENT,
  pick,
  random,
  RED,
  ring,
  type Style,
  terrace,
  town,
  tree,
} from "./town";

const BRICK = front([0.4, 0.14, 0.07]);
const APRICOT = front([0.62, 0.34, 0.17]);
const STRAW = front([0.66, 0.5, 0.24]);
const CREAM = front([0.68, 0.6, 0.45]);
const ROSE = front([0.55, 0.27, 0.2]);
const TILE = sheet([0.34, 0.11, 0.045]);
const DARK = sheet([0.07, 0.075, 0.09]);
const FLATS: Style = {
  walls: [BRICK, BRICK, APRICOT, STRAW, CREAM, ROSE],
  roofs: [TILE],
  roof: "flat",
  storeys: [5, 7],
  bays: [4, 7],
};
const OLD: Style = { ...FLATS, roof: "hip", pitch: 0.45, storeys: [4, 6] };
const GRAND: Style = { ...FLATS, walls: [CREAM, STRAW], roofs: [DARK], roof: "mansard" };

const AWNINGS = [
  paint([0.05, 0.16, 0.08], 0.9),
  paint([0.45, 0.12, 0.03], 0.9),
  paint([0.6, 0.4, 0.06], 0.9),
];
const GRANITE = floodlit(concrete([0.5, 0.45, 0.36]), [1.3, 0.95, 0.55]);
const WHITE = floodlit(concrete([0.76, 0.72, 0.62]), [1.15, 0.95, 0.65]);
const GOLD = floodlit(paint([0.66, 0.43, 0.07], 0.3, 0.9), [1.8, 1.15, 0.3]);
const ROCK = concrete([0.17, 0.14, 0.145]);
const PEAK = concrete([0.27, 0.23, 0.23]);

const GATE: P2 = [-30, -235];
const PALACE: P2 = [-215, -285];

/** Awnings over windows of the fronts that look at the stadium. */
function awnings(kit: Kit, seed: number, a: P2, b: P2): void {
  if (kit.lean) return;
  const rand = random(seed);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const n: P2 = [t[1], -t[0]];
  for (let s = 2.5; s < long - 2; s += 2.7)
    for (let k = 1; k < 5; k++) {
      if (rand() > 0.3) continue;
      const y = k * 3.5 + 2.6;
      const at = (side: number, out: number, h: number): V3 => [
        a[0] + t[0] * (s + side) + n[0] * out,
        h,
        a[1] + t[1] * (s + side) + n[1] * out,
      ];
      kit
        .of(pick(rand, AWNINGS))
        .facing(
          [at(-0.9, 0.05, y), at(0.9, 0.05, y), at(0.9, 1, y - 0.75), at(-0.9, 1, y - 0.75)],
          [n[0], 1, n[1]],
        );
    }
}

/** Three round arches between two square ones, columns, a cornice and an attic with its figures. */
function gate(kit: Kit): void {
  const [x, z] = GATE;
  const stone = kit.of(GRANITE);
  const steps = kit.lean ? 3 : 8;
  const holes = [-17, -8.5, 0, 8.5, 17].map((o) =>
    Math.abs(o) > 10
      ? ([
          [o - 2.5, 0.4],
          [o + 2.5, 0.4],
          [o + 2.5, 9],
          [o - 2.5, 9],
        ] as P2[])
      : arch(o, 0.4, 5.6, 10, 12.8, steps),
  );
  stone.plate(
    [
      [-22, 0],
      [22, 0],
      [22, 15],
      [-22, 15],
    ],
    holes,
    [x, 0, z],
    [1, 0, 0],
    [0, 1, 0],
    7,
  );
  for (const o of [-21.3, -12.8, -4.25, 4.25, 12.8, 21.3])
    for (const s of [-1, 1])
      stone.walls(circle(x + o, z + s * 4, 0.75, kit.lean ? 5 : 10), { from: 0, to: 14.5 });
  stone.box([x, 15.6, z], [46, 1.4, 9.4]);
  stone.box([x, 18, z], [19, 3.4, 6]);
  stone.plate(
    [
      [-7, 19.7],
      [7, 19.7],
      [0, 23],
    ],
    [],
    [x, 0, z],
    [1, 0, 0],
    [0, 1, 0],
    6,
  );
  for (const o of [-21, -15, -10, 10, 15, 21])
    stone.walls(rect(x + o, z, 1.4, 1.4), {
      from: 16.3,
      to: 19.5,
      into: rect(x + o, z, 0.4, 0.4),
    });
}

/** A white palace on its corner: wings, a round tower with columns, a slate dome with gilt ribs and a winged figure. */
function palace(kit: Kit): void {
  const [x, z] = PALACE;
  const stone = kit.of(WHITE);
  const walls = kit.of(front([0.72, 0.68, 0.58]));
  const sides = kit.lean ? 10 : 24;
  walls.walls(rect(x - 30, z, 46, 18), { from: 0, to: 28 });
  walls.walls(rect(x, z - 30, 18, 46), { from: 0, to: 28 });
  walls.walls(circle(x, z, 13, sides), { from: 0, to: 35 });
  for (const [y, r] of [
    [7, 14],
    [28, 14.2],
    [35, 14.6],
  ] as const)
    stone.walls(circle(x, z, r, sides), { from: y, to: y + 1.2, bottom: true });
  stone.walls(circle(x, z, 8.5, sides), { from: 36, to: 48 });
  for (let i = 0; i < (kit.lean ? 8 : 16); i++) {
    const a = (i / (kit.lean ? 8 : 16)) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    stone.walls(circle(x + c * 11.4, z + s * 11.4, 0.6, 6), { from: 36, to: 46, top: false });
    stone.walls(circle(x + c * 13.6, z + s * 13.6, 0.7, 6), { from: 8, to: 28, top: false });
    if (i % 2)
      kit.of(PANE).bar([x + c * 8.55, 39, z + s * 8.55], [x + c * 8.55, 45, z + s * 8.55], 1.3);
  }
  stone.walls(circle(x, z, 12.4, sides), { from: 46, to: 47.6, bottom: true });
  const dome: P2[] = [
    [0, 9.5],
    [4, 9.2],
    [8, 7.6],
    [11, 5],
    [13, 2.2],
  ];
  kit.of(DARK).lathe([x, 48, z], dome, sides);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (let k = 1; k < dome.length; k++) {
      const at = ([y, r]: P2): V3 => [x + Math.cos(a) * r, 48.1 + y, z + Math.sin(a) * r];
      kit.of(GOLD).bar(at(dome[k - 1]!), at(dome[k]!), 0.45);
    }
  }
  stone.walls(circle(x, z, 2.4, 8), { from: 61, to: 67 });
  const gold = kit.of(GOLD);
  gold.walls(circle(x, z, 2.8, 8), { from: 67, to: 70, into: circle(x, z, 0.3, 8) });
  gold.bar([x, 70, z], [x, 75, z], 0.7);
  gold.bar([x, 73, z], [x - 3, 76, z], 0.5);
  gold.bar([x, 73, z], [x + 3, 76, z], 0.5);
}

/** The four of the north: each its own shape, side by side. */
function towers(kit: Kit): void {
  const shape = (
    x: number,
    outline: readonly P2[],
    high: number,
    tint: readonly [number, number, number],
  ): void => {
    const z = -880;
    kit.of(curtain(tint)).walls(
      outline.map(([a, b]): P2 => [x + a, z + b]),
      { from: 0, to: high },
    );
    // Bands of service floors, and a frame up the sides.
    for (const f of [0.34, 0.67, 1])
      kit.of(WHITE).walls(
        outline.map(([a, b]): P2 => [x + a * 1.04, z + b * 1.04]),
        { from: high * f - 3, to: high * f, bottom: true },
      );
    kit.of(RED).lamp([x, high + 14, z], 0.9);
  };
  shape(230, rect(0, 0, 34, 34), 200, [0.3, 0.44, 0.55]);
  shape(300, circle(0, 0, 20, 14), 212, [0.42, 0.52, 0.56]);
  shape(370, circle(0, 0, 23, 3, Math.PI / 2), 224, [0.26, 0.4, 0.5]);
  shape(440, rect(0, 0, 38, 24), 206, [0.36, 0.46, 0.5]);
  // Their crowns: a fin, a ring, a hole under a beam, two ears.
  const stone = kit.of(WHITE);
  stone.box([230, 208, -880], [34, 16, 3]);
  stone.walls(circle(300, -880, 14, 14), { from: 212, to: 222 });
  for (const s of [-1, 1]) {
    stone.box([370 + s * 9, 232, -880], [3, 18, 8]);
    stone.box([440 + s * 17, 216, -880], [4, 20, 24]);
  }
  stone.box([370, 240, -880], [21, 3, 8]);
}

export const verbena: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 52, AUTUMN);
    const [gx, gz] = GATE;
    const [px, pz] = PALACE;
    const clear = (x: number, z: number, r: number): boolean =>
      Math.hypot(x - gx, z - gz) > 52 + r &&
      Math.hypot(x - px + 12, z - pz + 12) > 56 + r &&
      !(Math.abs(x - 335) < 140 + r && Math.abs(z + 820) < 60 + r) &&
      !(Math.abs(x - gx) < 16 + r && z < -200 && z > -520);
    town(kit, {
      seed: 53,
      angle: -0.2,
      block: [68, 48],
      street: 14,
      depth: 11,
      near: 260,
      mid: 480,
      far: 1150,
      keep: clear,
      trees: AUTUMN,
      style: (_x, _z, rand) => {
        const which = rand();
        return which < 0.4 ? OLD : which < 0.5 ? GRAND : FLATS;
      },
    });
    // The gate's round plaza and the boulevard behind it.
    const rand = random(54);
    kit.of(PAVEMENT).flat(circle(gx, gz, 48, 32), 0.06);
    kit.of(GRASS).flat(circle(gx, gz, 33, 32), 0.08);
    kit.of(PAVEMENT).flat(rect(gx, -360, 30, 170), 0.07);
    for (let i = 0; i < (kit.lean ? 8 : 26); i++) {
      const a = (i / (kit.lean ? 8 : 26)) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < 0.97)
        tree(
          kit,
          rand,
          [gx + Math.cos(a) * 40, gz + Math.sin(a) * 40],
          between(rand, 6, 8),
          "round",
          AUTUMN,
        );
    }
    for (const side of [-1, 1])
      for (let z = -290; z > -520; z -= kit.lean ? 40 : 13) {
        tree(kit, rand, [gx + side * 12, z], between(rand, 9, 12), "round", AUTUMN);
        if (!kit.lean) lamppost(kit, [gx + side * 7, z - 6]);
      }
    for (const [a, b, seed] of [
      [[30, -186], [150, -186], 55],
      [[-190, -190], [-95, -190], 56],
    ] as const) {
      terrace(kit, random(seed), a, b, 11, GRAND, kit.lean ? 0 : 2, (x, z) => !clear(x, z, 8));
      awnings(kit, seed + 2, a, b);
    }
    fields(kit, concrete([0.14, 0.12, 0.07]));
    gate(kit);
    palace(kit);
    towers(kit);
    // Cars round the plaza.
    if (!kit.lean)
      for (let i = 0; i < 14; i++) {
        const a = i * 0.47;
        kit
          .of(CARS[i % 3]!)
          .place([gx + Math.cos(a) * 45, 0, gz + Math.sin(a) * 45], -a + Math.PI / 2)
          .box([0, 0.8, 0], [4.3, 1.3, 1.85])
          .place();
      }
    mountains(kit, 57, { from: -2.9, to: -0.25, r: 2150, high: 230, rock: ROCK, snow: PEAK });
    horizon(kit, 58, 55, (x, z) => z > -900 || Math.abs(x) > 1900);
  },
};
