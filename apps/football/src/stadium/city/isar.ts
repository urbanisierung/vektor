/**
 * Munich. Plastered houses under steep red roofs, the brick church with its two onion towers, the slim television tower with its
 * basket, the four cylinders of an office tower, and the Alps in snow along the horizon.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, curtain, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  fields,
  ASPHALT,
  AUTUMN,
  between,
  GRASS,
  ground,
  horizon,
  mountains,
  PANE,
  PAVEMENT,
  random,
  RED,
  ring,
  type Style,
  terrace,
  town,
  tree,
} from "./town";

const RED_TILE = sheet([0.4, 0.085, 0.035]);
const OLD_TILE = sheet([0.27, 0.07, 0.038]);
const BROWN = sheet([0.17, 0.075, 0.045]);
const HOUSE: Style = {
  walls: [
    front([0.7, 0.62, 0.44]),
    front([0.66, 0.42, 0.16]),
    front([0.72, 0.7, 0.64]),
    front([0.5, 0.56, 0.42]),
    front([0.62, 0.3, 0.2]),
  ],
  roofs: [RED_TILE, RED_TILE, OLD_TILE, BROWN],
  roof: "gable",
  storeys: [3, 4],
  bays: [3, 5],
  chimney: brick([0.32, 0.13, 0.07]),
  pitch: 1.15,
};
const GABLED: Style = { ...HOUSE, roof: "front", pitch: 1.1, bays: [3, 4] };
const BLOCKS: Style = { ...HOUSE, roof: "hip", pitch: 0.7, storeys: [4, 5], bays: [4, 7] };

const CLINKER = floodlit(brick([0.34, 0.11, 0.055]), [1.5, 0.75, 0.35]);
const ROOF = floodlit(RED_TILE, [0.4, 0.25, 0.2]);
const COPPER = floodlit(paint([0.09, 0.27, 0.19], 0.5, 0.3), [0.6, 1.2, 0.85]);
const PALE = floodlit(concrete([0.6, 0.57, 0.48]), [1, 0.85, 0.55]);
const SHAFT = floodlit(concrete([0.52, 0.52, 0.5]), [0.4, 0.45, 0.6]);
const ALU = floodlit(paint([0.45, 0.48, 0.52], 0.3, 0.8), [0.3, 0.35, 0.45]);
const ROCK = concrete([0.09, 0.12, 0.17]);
const SNOW = concrete([0.5, 0.56, 0.68]);
const MEADOW = concrete([0.06, 0.095, 0.06]);

const CHURCH: P2 = [-90, -380];
const TV: P2 = [330, -760];
const MOTOR: P2 = [-430, -430];
const PARK: P2 = [360, -760];

/** A square brick tower, its eight-sided top storey and the green onion cap with its lantern. */
function onionTower(kit: Kit, x: number, z: number): void {
  const stone = kit.of(CLINKER);
  stone.walls(rect(x, z, 14, 14), { from: 0, to: 62 });
  for (const y of [24, 44, 61]) kit.of(PALE).box([x, y, z], [14.8, 0.8, 14.8]);
  const oct = circle(x, z, 7.4, 8, Math.PI / 8);
  stone.walls(oct, { from: 62, to: 80 });
  kit.of(PALE).walls(circle(x, z, 8.2, 8, Math.PI / 8), { from: 79, to: 80.4, bottom: true });
  // Slits up the shaft, clock faces and the belfry's openings.
  for (const s of [-1, 1])
    for (const [dx, dz] of [
      [s, 0],
      [0, s],
    ] as const) {
      const at = (y: number, o: number): V3 => [x + dx * o, y, z + dz * o];
      for (const y of [12, 30, 48]) kit.of(PANE).bar(at(y, 7), at(y + 8, 7), 1.2, 1.2);
      kit.of(PALE).bar(at(56, 7.1), at(56, 7.4), 6, 6, true);
      kit.of(PANE).bar(at(66, 6.8), at(76, 6.8), 2.4, 2.4);
    }
  const cap = kit.of(COPPER);
  cap.lathe(
    [x, 80, z],
    [
      [0, 7],
      [3, 8.4],
      [7, 8.2],
      [11, 6.2],
      [14, 3],
      [16, 2],
    ],
    kit.lean ? 8 : 16,
  );
  cap.walls(circle(x, z, 2.2, 8), { from: 95.5, to: 99 });
  cap.lathe(
    [x, 99, z],
    [
      [0, 2.6],
      [1.6, 2.7],
      [3.2, 1.4],
      [4.6, 0.3],
    ],
    8,
  );
  cap.bar([x, 103, z], [x, 108, z], 0.5);
}

/** The long brick hall under a roof higher than its walls, the two towers at its west end. */
function church(kit: Kit): void {
  const [x, z] = CHURCH;
  const stone = kit.of(CLINKER);
  const [west, east] = [x - 40, x + 62];
  stone.walls(rect((west + east) / 2, z, east - west, 38), { from: 0, to: 31, top: false });
  for (const s of [-1, 1])
    kit.of(ROOF).facing(
      [
        [west, 31, z + s * 20],
        [east, 31, z + s * 20],
        [east - 14, 62, z],
        [west, 62, z],
      ],
      [0, 1, s],
    );
  kit.of(ROOF).facing(
    [
      [east, 31, z - 20],
      [east, 31, z + 20],
      [east - 14, 62, z],
    ],
    [1, 1, 0],
  );
  stone.facing(
    [
      [west, 31, z - 19],
      [west, 31, z + 19],
      [west, 62, z],
    ],
    [-1, 0, 0],
  );
  // Buttresses and the tall windows between them.
  for (let a = west + 10; a < east; a += kit.lean ? 24 : 12)
    for (const s of [-1, 1]) {
      stone.box([a, 15, z + s * 19.6], [1.8, 30, 1.8]);
      kit.of(PANE).box([a + 6, 17, z + s * 19], [3, 20, 0.3], false);
    }
  for (const s of [-1, 1]) onionTower(kit, west - 6, z + s * 12);
}

function television(kit: Kit): void {
  const [x, z] = TV;
  const sides = kit.lean ? 8 : 18;
  const shaft = kit.of(SHAFT);
  shaft.lathe(
    [x, 0, z],
    [
      [0, 9],
      [30, 7],
      [100, 5.2],
      [182, 4],
    ],
    sides,
  );
  // The basket: two rings of floors with glass between.
  for (const [y, r, h] of [
    [148, 11, 6],
    [182, 15, 8],
  ] as const) {
    shaft.walls(circle(x, z, 5, sides), { from: y - 6, to: y, into: circle(x, z, r, sides) });
    kit.of(PANE).walls(circle(x, z, r, sides), { from: y, to: y + h * 0.5, top: false });
    shaft.walls(circle(x, z, r + 1, sides), { from: y + h * 0.5, to: y + h, bottom: true });
  }
  shaft.lathe(
    [x, 190, z],
    [
      [0, 4],
      [40, 2.6],
    ],
    sides,
  );
  const mast = kit.of(ALU);
  for (let k = 0; k < 6; k++) {
    mast.walls(circle(x, z, 1.8 - k * 0.2, 8), { from: 230 + k * 10, to: 240 + k * 10 });
    if (k % 2) kit.of(RED).lamp([x + 2, 235 + k * 10, z], 0.8);
  }
  kit.of(RED).lamp([x, 291, z], 1);
}

/** Four cylinders hung about a core, banded floor by floor, and the round bowl beside them. */
function cylinders(kit: Kit): void {
  const [x, z] = MOTOR;
  const sides = kit.lean ? 10 : 20;
  const floors = kit.lean ? 5 : 20;
  const step = 80 / floors;
  kit.of(SHAFT).walls(rect(x, z, 14, 14), { from: 0, to: 108 });
  for (const [dx, dz, lift] of [
    [-14, 0, 0],
    [14, 0, 0],
    [0, -14, 3],
    [0, 14, 3],
  ] as const) {
    for (let k = 0; k < floors; k++) {
      const y = 18 + lift + k * step;
      const skin = k === floors >> 1 ? SHAFT : ALU;
      kit.of(skin).walls(circle(x + dx, z + dz, 12, sides), {
        from: y,
        to: y + step * 0.55,
        bottom: true,
      });
      kit.of(curtain([0.25, 0.34, 0.42])).walls(circle(x + dx, z + dz, 11.6, sides), {
        from: y + step * 0.55,
        to: y + step,
        top: k === floors - 1,
      });
    }
  }
  kit.of(ALU).walls(circle(x + 62, z + 30, 16, sides), {
    from: 0,
    to: 22,
    into: circle(x + 62, z + 30, 27, sides),
  });
}

export const isar: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 72, AUTUMN);
    const [cx, cz] = CHURCH;
    const clear = (x: number, z: number, r: number): boolean =>
      !(x > cx - 75 - r && x < cx + 80 + r && Math.abs(z - cz) < 42 + r) &&
      Math.hypot(x - PARK[0], z - PARK[1]) > 120 + r &&
      Math.hypot(x - MOTOR[0] - 20, z - MOTOR[1]) > 75 + r;
    town(kit, {
      seed: 73,
      angle: -0.1,
      block: [62, 44],
      street: 12,
      depth: 10,
      near: 270,
      mid: 500,
      far: 1150,
      keep: clear,
      trees: AUTUMN,
      parks: 0.1,
      style: (x, z, rand) => {
        if (Math.hypot(x, z) > 620) return BLOCKS;
        return rand() < 0.2 ? GABLED : rand() < 0.15 ? BLOCKS : HOUSE;
      },
    });
    // The square before the church with its market, and the park about the tower.
    const rand = random(74);
    kit.of(PAVEMENT).flat(rect(cx, cz, 155, 82), 0.06);
    for (const side of [-1, 1])
      terrace(
        kit,
        rand,
        side > 0 ? [cx - 60, cz - 44] : [cx + 70, cz + 44],
        side > 0 ? [cx + 70, cz - 44] : [cx - 60, cz + 44],
        9,
        GABLED,
        kit.lean ? 0 : 1,
      );
    kit.of(GRASS).flat(circle(PARK[0], PARK[1], 118, 36), 0.06);
    for (let i = 0; i < (kit.lean ? 16 : 110); i++) {
      const a = rand() * Math.PI * 2;
      const r = between(rand, 24, 112);
      tree(
        kit,
        rand,
        [PARK[0] + Math.cos(a) * r, PARK[1] + Math.sin(a) * r],
        between(rand, 9, 14),
        "round",
        AUTUMN,
      );
    }
    fields(kit, MEADOW);
    church(kit);
    television(kit);
    cylinders(kit);
    mountains(kit, 75, { from: -3.1, to: -0.05, r: 2200, high: 215, rock: ROCK, snow: SNOW });
    horizon(kit, 76, 55, (_x, z) => z > -700);
  },
};
