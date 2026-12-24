/**
 * Paris. Limestone blocks under grey zinc mansards, an avenue of plane trees that runs from the far stand to the iron tower, and a
 * white domed basilica on its hill.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { concrete, floodlit, front, type Kit, lamps, line, paint, sheet, steel } from "../kit";
import type { City } from "./index";
import {
  fields,
  ASPHALT,
  AUTUMN,
  between,
  car,
  CARS,
  GRASS,
  ground,
  hill,
  horizon,
  house,
  lamppost,
  PAVEMENT,
  random,
  RED,
  ring,
  slope,
  type Style,
  town,
  tree,
} from "./town";

const LIME = front([0.6, 0.51, 0.36]);
const PALE = front([0.68, 0.61, 0.47]);
const WORN = front([0.48, 0.4, 0.28]);
const ZINC = sheet([0.14, 0.17, 0.2]);
const SLATE = sheet([0.075, 0.085, 0.11]);
const POTS = concrete([0.42, 0.2, 0.12]);
const RAIL = paint([0.015, 0.016, 0.018], 0.5, 0.6);
const BLOCK: Style = {
  walls: [LIME, LIME, PALE, WORN],
  roofs: [ZINC, ZINC, SLATE],
  roof: "mansard",
  storeys: [5, 6],
  bays: [4, 7],
  chimney: POTS,
};

const IRON = floodlit(steel([0.2, 0.135, 0.085]), [2.6, 1.5, 0.45]);
const WIRE = floodlit(line([0.17, 0.115, 0.075]), [2.4, 1.4, 0.4]);
const GOLD = lamps([6, 3.6, 0.9]);
const WHITE = floodlit(concrete([0.78, 0.76, 0.7]), [1, 0.92, 0.75]);

const TOWER: P2 = [-20, -690];
const AVENUE = TOWER[0];
const HILL = [350, -620, 210, 200, 72] as const;

/** Half the width of the tower at a height, from the drawing of the real one. */
const PROFILE: readonly P2[] = [
  [0, 62],
  [30, 46],
  [57, 35],
  [86, 26],
  [115, 20],
  [160, 13],
  [200, 9.5],
  [240, 7],
  [276, 5.5],
  [300, 3.5],
];
function half(y: number): number {
  const i = Math.max(
    1,
    PROFILE.findIndex(([h]) => h >= y),
  );
  const [[a, p], [b, q]] = [PROFILE[i - 1]!, PROFILE[i]!];
  return p + ((q - p) * (y - a)) / (b - a);
}

/** Width of a leg; above the second platform the four have become one. */
const leg = (y: number): number => Math.max(0, 25 - y * 0.13);

function tower(kit: Kit): void {
  const [cx, cz] = TOWER;
  const iron = kit.of(IRON);
  const wire = kit.of(WIRE);
  const light = kit.of(GOLD);
  const levels = kit.lean
    ? [0, 30, 57, 115, 160, 200, 276]
    : [0, 14, 29, 43, 57, 72, 86, 100, 115, 133, 151, 169, 187, 205, 223, 241, 258, 276];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  for (let k = 1; k < levels.length; k++) {
    const [a, b] = [levels[k - 1]!, levels[k]!];
    const apart = a < 115;
    for (const [sx, sz] of corners) {
      // The four chords of a leg, or the one corner of the shaft.
      const chords = apart && !kit.lean ? corners : ([[1, 1]] as const);
      const at = (y: number, [i, j]: readonly [number, number]): V3 => {
        const w = apart ? leg(y) : 0;
        return [cx + sx * (half(y) - (i < 0 ? w : 0)), y, cz + sz * (half(y) - (j < 0 ? w : 0))];
      };
      for (const c of chords) {
        iron.bar(at(a, c), at(b, c), apart ? 2.2 : 2.6);
        light.lamp(at((a + b) / 2, c), 0.5);
      }
      if (apart)
        for (let e = 0; e < 4; e++) {
          const [p, q] = [corners[e]!, corners[(e + 1) % 4]!];
          wire.line([at(a, p), at(b, q), at(b, p), at(a, q), at(a, p)], 0.55);
        }
    }
    if (!apart)
      for (let e = 0; e < 4; e++) {
        const [p, q] = [corners[e]!, corners[(e + 1) % 4]!];
        const at = (y: number, [i, j]: readonly [number, number]): V3 => [
          cx + i * half(y),
          y,
          cz + j * half(y),
        ];
        wire.line([at(a, p), at(b, q), at(b, p), at(a, q)], 0.45);
      }
  }
  // The arches between the feet, two rings and the struts that join them.
  const steps = kit.lean ? 8 : 20;
  for (const [nx, nz] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ] as const) {
    const at = (t: number, lower: number): V3 => {
      const a = Math.PI * t;
      const u = -Math.cos(a) * (37 - lower * 0.6);
      const y = 8 + Math.sin(a) * (44 - lower);
      const o = half(y);
      return [cx + nx * o - nz * u, y, cz + nz * o + nx * u];
    };
    for (let i = 0; i < steps; i++) {
      iron.bar(at(i / steps, 0), at((i + 1) / steps, 0), 1.8);
      iron.bar(at(i / steps, 6), at((i + 1) / steps, 6), 1.1);
      wire.line([at(i / steps, 6), at(i / steps, 0), at((i + 1) / steps, 6)], 0.35);
    }
  }
  for (const [y, over, thick] of [
    [57, 3.5, 5],
    [115, 3, 4],
    [276, 3, 5],
  ] as const) {
    const w = (half(y) + over) * 2;
    iron.walls(rect(cx, cz, w, w), { from: y - thick / 2, to: y + thick / 2, bottom: true });
    for (let t = -w / 2; t <= w / 2; t += w / (kit.lean ? 4 : 10))
      for (const s of [-1, 1]) {
        light.lamp([cx + t, y + thick / 2 + 0.4, cz + (s * w) / 2], 0.6);
        light.lamp([cx + (s * w) / 2, y + thick / 2 + 0.4, cz + t], 0.6);
      }
  }
  iron.walls(circle(cx, cz, 4, 8), { from: 278, to: 298 });
  iron.walls(circle(cx, cz, 5, 8), { from: 294, to: 297, bottom: true });
  iron.bar([cx, 298, cz], [cx, 330, cz], 1.2);
  kit.of(RED).lamp([cx, 332, cz], 1);
}

/** White stone on the hill: the great dome, four small ones, the bell tower behind, three arches before. */
function basilica(kit: Kit): void {
  const [x, z, , , high] = HILL;
  const stone = kit.of(WHITE);
  const sides = kit.lean ? 8 : 18;
  const y = high - 3;
  const dome = (dx: number, dz: number, at: number, r: number, tall: number): void => {
    stone.walls(circle(x + dx, z + dz, r, sides), { from: y, to: at, top: false });
    stone.lathe(
      [x + dx, at, z + dz],
      [
        [0, r * 1.05],
        [tall * 0.3, r],
        [tall * 0.6, r * 0.78],
        [tall * 0.82, r * 0.48],
        [tall, r * 0.12],
      ],
      sides,
    );
    stone.walls(circle(x + dx, z + dz, r * 0.14, 6), {
      from: at + tall - 1,
      to: at + tall + r / 2,
    });
  };
  stone.walls(rect(x, z, 46, 62), { from: y, to: y + 24 });
  dome(0, 0, y + 42, 13, 28);
  for (const [dx, dz] of [
    [-17, 20],
    [17, 20],
    [-17, -18],
    [17, -18],
  ] as const)
    dome(dx, dz, y + 31, 6, 13);
  stone.walls(rect(x, z - 46, 11, 11), { from: y, to: y + 60 });
  stone.walls(rect(x, z - 46, 11, 11), { from: y + 60, to: y + 74, into: rect(x, z - 46, 1, 1) });
  stone.walls(rect(x, z + 35, 30, 9), { from: y, to: y + 17 });
  for (const o of [-9, 0, 9])
    kit.of(CARS[0]!).facing(
      arch(o, y + 2, 6, y + 10, y + 13, 3).map(([p, h]): V3 => [x + p, h, z + 39.6]),
      [0, 0, 1],
    );
}

/** Stone balconies with iron rails along the whole front of a house, on the second and the fifth floor. */
function balconies(kit: Kit, [x, z]: P2, yaw: number, w: number, d: number, h: number): void {
  if (kit.lean) return;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (const y of [7, 17.5]) {
    if (y > h - 2) continue;
    const place: V3 = [x + s * (d / 2 + 0.45), 0, z + c * (d / 2 + 0.45)];
    const slab = kit.of(POTS).place(place, yaw);
    slab.box([0, y, 0], [w - 0.3, 0.25, 0.9]);
    slab.place();
    const rail = kit.of(RAIL).place(place, yaw);
    rail.box([0, y + 0.95, 0.4], [w - 0.3, 0.12, 0.08], false);
    rail.box([0, y + 0.45, 0.4], [w - 0.3, 0.55, 0.04], false);
    rail.place();
  }
}

/** The avenue: a wide road, two rows of planes on each side, tall houses with balconies behind them. */
function avenue(kit: Kit): void {
  const rand = random(41);
  const [near, far] = [-160, -560];
  kit.of(PAVEMENT).flat(rect(AVENUE, (near + far) / 2, 52, near - far), 0.06);
  kit.of(ASPHALT).flat(rect(AVENUE, (near + far) / 2, 20, near - far), 0.09);
  for (const side of [-1, 1]) {
    for (let z = near - 4; z > far; z -= kit.lean ? 34 : 11)
      for (const o of kit.lean ? [15] : [14, 22])
        tree(kit, rand, [AVENUE + side * o, z], between(rand, 11, 13), "round", AUTUMN);
    for (let z = near - 10; z > far; z -= 34) lamppost(kit, [AVENUE + side * 11, z], 8);
    const x = AVENUE + side * 33;
    const yaw = (-side * Math.PI) / 2;
    for (let z = near; z > far + 20;) {
      const w = 2.7 * Math.round(between(rand, 5, 9));
      const h = house(
        kit,
        rand,
        [x, z - w / 2],
        yaw,
        w,
        13,
        BLOCK,
        kit.lean ? 0 : z > -330 ? 2 : 1,
      );
      if (z > -400) balconies(kit, [x, z - w / 2], yaw, w, 13, h);
      z -= w + (rand() < 0.2 ? 14 : 0.1);
    }
  }
  if (!kit.lean)
    for (let z = near - 20; z > far; z -= between(rand, 9, 26))
      car(kit, rand, [AVENUE + (rand() < 0.5 ? -7 : 7), z], Math.PI / 2);
}

export const belvedere: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 42, AUTUMN);
    avenue(kit);
    const [tx, tz] = TOWER;
    const clear = (x: number, z: number, r: number): boolean =>
      !(Math.abs(x - AVENUE) < 42 + r && z < -140 && z > -580) &&
      Math.hypot(x - tx, z - tz) > 125 + r &&
      !(Math.abs(x - tx) < 55 + r && z < tz && z > -1100) &&
      Math.hypot(x - HILL[0], z - HILL[1]) > 100 + r;
    const up = slope(...HILL);
    town(kit, {
      seed: 43,
      angle: 0.12,
      block: [70, 50],
      street: 15,
      depth: 11,
      near: 250,
      mid: 470,
      far: kit.lean ? 850 : 1150,
      keep: clear,
      up,
      trees: AUTUMN,
      cars: false,
      style: () => BLOCK,
    });
    hill(kit, random(44), GRASS, ...HILL, 0);
    basilica(kit);
    // The lawns and groves around the tower's feet.
    const rand = random(45);
    kit.of(GRASS).flat(circle(tx, tz, 125, 40), 0.05);
    kit.of(PAVEMENT).flat(rect(tx, tz, 34, 250), 0.08);
    for (let i = 0; i < (kit.lean ? 16 : 90); i++) {
      const [x, z] = [tx + between(rand, -115, 115), tz + between(rand, -115, 115)];
      if (Math.abs(x - tx) > 68 && Math.hypot(x - tx, z - tz) < 122)
        tree(kit, rand, [x, z], between(rand, 9, 13), "round", AUTUMN);
    }
    fields(kit);
    tower(kit);
    horizon(kit, 46, 60);
  },
};
