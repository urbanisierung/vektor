/**
 * Athens. White and cream blocks with flat roofs, awnings and water tanks spread over the hills; the temple on its rock, lit at
 * night; cypresses and olives, the steep cone of a hill with a white chapel, and the sea.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { concrete, floodlit, front, type Kit, paint, sheet, water } from "../kit";
import type { City } from "./index";
import {
  ASPHALT,
  between,
  ground,
  hill,
  horizon,
  lamppost,
  PANE,
  PAVEMENT,
  pick,
  random,
  type Rand,
  ring,
  ship,
  slope,
  type Style,
  town,
  tree,
} from "./town";

const WHITE = front([0.68, 0.66, 0.6]);
const CREAM = front([0.66, 0.55, 0.36]);
const SAND = front([0.56, 0.42, 0.25]);
const APRICOT = front([0.62, 0.38, 0.22]);
const SLAB = concrete([0.6, 0.57, 0.5]);
const AWNINGS = [
  paint([0.5, 0.2, 0.03], 0.9),
  paint([0.05, 0.17, 0.11], 0.9),
  paint([0.04, 0.1, 0.3], 0.9),
  paint([0.55, 0.45, 0.25], 0.9),
];
const TANK = paint([0.5, 0.52, 0.55], 0.3, 0.7);
const SOLAR = paint([0.015, 0.025, 0.06], 0.15, 0.5);

/** Balconies with their awnings along both faces, and on the roof tanks over their sun panels. */
const balconies: NonNullable<Style["extra"]> = (kit, rand, at, yaw, [w, d, h], detail) => {
  if (detail === 0 || kit.lean) return;
  const close = detail === 2 && Math.hypot(at[0], at[2]) < 245;
  const slab = kit.of(SLAB).place(at, yaw);
  const storeys = Math.round(h / 3.5);
  for (const side of [1]) {
    const z = side * (d / 2);
    for (let k = 1; k < storeys; k += 2) {
      const y = k * 3.5;
      slab.box([0, y + 0.5, z + side * 0.55], [w - 0.6, 1, 0.16], false);
      slab.facing(
        [
          [-w / 2 + 0.3, y, z],
          [w / 2 - 0.3, y, z],
          [w / 2 - 0.3, y, z + side * 0.65],
          [-w / 2 + 0.3, y, z + side * 0.65],
        ],
        [0, 1, 0],
      );
      if (!close || rand() < 0.3) continue;
      const x = between(rand, -w / 4, w / 4);
      const wide = between(rand, w * 0.25, w * 0.5) / 2;
      const cloth = kit.of(pick(rand, AWNINGS)).place(at, yaw);
      cloth.facing(
        [
          [x - wide, y + 2.9, z],
          [x + wide, y + 2.9, z],
          [x + wide, y + 1.9, z + side * 1.3],
          [x - wide, y + 1.9, z + side * 1.3],
        ],
        [0, 1, side],
      );
      cloth.place();
    }
  }
  slab.place();
  for (let i = 0; i < (rand() < 0.6 ? 1 : 0); i++) {
    const [x, z] = [between(rand, -w / 2 + 1.5, w / 2 - 1.5), between(rand, -d / 4, d / 4)];
    const tank = kit.of(TANK).place(at, yaw);
    tank.bar([x - 0.9, h + 1.7, z], [x + 0.9, h + 1.7, z], 1, 1, true);
    tank.place();
    if (!close) continue;
    const panel = kit.of(SOLAR).place(at, yaw);
    panel.facing(
      [
        [x - 1, h + 1.3, z + 0.6],
        [x + 1, h + 1.3, z + 0.6],
        [x + 1, h + 0.35, z + 2],
        [x - 1, h + 0.35, z + 2],
      ],
      [0, 1, 1],
    );
    panel.place();
  }
};

const FLATS: Style = {
  walls: [WHITE, WHITE, CREAM, CREAM, SAND, APRICOT],
  roofs: [sheet([0.3, 0.1, 0.05])],
  roof: "flat",
  storeys: [3, 6],
  bays: [3, 5],
  extra: balconies,
};
const OLD: Style = {
  ...FLATS,
  roof: "hip",
  storeys: [2, 2],
  bays: [2, 3],
  pitch: 0.4,
  extra: undefined,
};

const CYPRESS = [paint([0.018, 0.048, 0.022], 0.95)];
const OLIVE = [paint([0.11, 0.14, 0.075], 0.95), paint([0.07, 0.11, 0.045], 0.95)];
const CRAG = floodlit(concrete([0.34, 0.25, 0.17]), [0.22, 0.14, 0.08]);
const EARTH = concrete([0.19, 0.14, 0.07]);
const MARBLE = floodlit(concrete([0.68, 0.57, 0.38]), [0.85, 0.58, 0.28]);
const CHAPEL = floodlit(concrete([0.72, 0.7, 0.66]), [1.4, 1.2, 0.95]);

const ROCK: P2 = [-30, -500];
const HIGH = 46;
const CONE = [380, -720, 175, 170, 112] as const;
const HILLS: readonly (readonly [number, number, number, number, number])[] = [
  [-620, -430, 340, 300, 55],
  [-520, 380, 320, 300, 40],
  [120, -940, 520, 270, 60],
  [560, 260, 300, 340, 36],
];
const slopes = HILLS.map((h) => slope(...h));
const up = (x: number, z: number): number => Math.max(...slopes.map((h) => h(x, z)));
const cone = slope(...CONE);

/** The rock: cliffs of broken stone around a flat top, woods at its foot. */
function rock(kit: Kit): void {
  const [x, z] = ROCK;
  const sides = kit.lean ? 18 : 48;
  const rand = random(711);
  const jag = Array.from({ length: sides }, () => between(rand, 0.9, 1.12));
  const levels: readonly (readonly [number, number, number])[] = [
    [-1, 165, 115],
    [12, 128, 86],
    [20, 108, 68],
    [32, 100, 60],
    [HIGH - 6, 95, 55],
    [HIGH, 90, 52],
    [HIGH + 0.1, 0.1, 0.1],
  ];
  const rows = levels.map(([y, rx, rz], k) => {
    const row = Array.from({ length: sides }, (_, i): V3 => {
      const a = -(i / sides) * Math.PI * 2;
      const q = k > 0 && k < 5 ? jag[i]! * between(rand, 0.93, 1.07) : 1;
      return [x + Math.cos(a) * rx * q, y, z + Math.sin(a) * rz * q];
    });
    return [...row, row[0]!];
  });
  kit.of(EARTH).grid(rows.slice(0, 3));
  // The cliffs keep their edges.
  for (let k = 3; k < rows.length; k++)
    for (let i = 0; i < sides; i++) {
      const [a, b, c, d] = [rows[k - 1]![i]!, rows[k - 1]![i + 1]!, rows[k]![i + 1]!, rows[k]![i]!];
      const out: V3 = [a[0] - x, k > 4 ? 200 : 1, a[2] - z];
      kit.of(CRAG).facing([a, b, c], out);
      kit.of(CRAG).facing([a, c, d], out);
    }
  // The old wall along the edge of the top.
  for (let i = 0; i < sides; i++) {
    const [a, b] = [rows[5]![i]!, rows[5]![i + 1]!];
    kit.of(CRAG).bar([a[0], HIGH, a[2]], [b[0], HIGH, b[2]], 2.5, 5, true);
  }
  for (let i = 0; i < (kit.lean ? 10 : 70); i++) {
    const a = rand() * Math.PI * 2;
    const q = between(rand, 0.02, 0.98);
    const [px, pz] = [x + Math.cos(a) * (165 - 50 * q), z + Math.sin(a) * (115 - 39 * q)];
    const y = 13 * q - 2;
    if (i % 3) tree(kit, rand, [px, pz], between(rand, 6, 9), "round", OLIVE, y);
    else tree(kit, rand, [px, pz], between(rand, 10, 15), "poplar", CYPRESS, y);
  }
}

/** Columns all round on three steps, the beam and frieze on them, the two gables; parts of the roof are gone. */
function temple(kit: Kit, x: number, y: number, z: number, scale: number, yaw: number): void {
  const [w, d] = [72 * scale, 33 * scale];
  const high = 11 * scale;
  const sides = kit.lean ? 5 : 10;
  const put = () => kit.of(MARBLE).place([x, y, z], yaw);
  const s = put();
  for (const k of [0, 1, 2])
    s.walls(rect(0, 0, w + (3 - k) * 2, d + (3 - k) * 2), { from: k * 0.8, to: (k + 1) * 0.8 });
  const column = (cx: number, cz: number): void => {
    s.walls(circle(cx, cz, 1.25 * scale, sides), {
      from: 2.4,
      to: 2.4 + high,
      into: circle(cx, cz, 0.95 * scale, sides),
      top: false,
    });
    s.box([cx, 2.4 + high + 0.3, cz], [2.8 * scale, 0.6, 2.8 * scale]);
  };
  const [nx, nz] = [kit.lean ? 9 : 17, kit.lean ? 5 : 8];
  for (let i = 0; i < nx; i++)
    for (const side of [-1, 1]) column((i / (nx - 1) - 0.5) * (w - 3), side * (d / 2 - 1.5));
  for (let i = 1; i < nz - 1; i++)
    for (const side of [-1, 1]) column(side * (w / 2 - 1.5), (i / (nz - 1) - 0.5) * (d - 3));
  const beam = 2.4 + high + 0.6;
  for (const side of [-1, 1]) {
    s.box([0, beam + 1.3 * scale, side * (d / 2 - 1.5)], [w, 2.6 * scale, 2.6]);
    s.box([side * (w / 2 - 1.5), beam + 1.3 * scale, 0], [2.6, 2.6 * scale, d - 4]);
    s.box([0, beam + 2.8 * scale, side * (d / 2 - 1.2)], [w + 1.6, 0.5, 3.6]);
    // Dark gaps make the frieze.
    if (!kit.lean)
      for (let cx = -w / 2 + 2; cx < w / 2 - 1; cx += 3.2 * scale)
        s.box([cx, beam + 1.6 * scale, side * (d / 2 - 0.1)], [1, 1.8 * scale, 0.3]);
    s.plate(
      [
        [-d / 2, beam + 3 * scale],
        [d / 2, beam + 3 * scale],
        [0, beam + 7.4 * scale],
      ],
      [],
      [side * (w / 2 - 1.2), 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      1.6,
    );
    // The slabs of the roof that are left at each end.
    for (const half of [-1, 1])
      s.facing(
        [
          [half * (w / 2), beam + 3 * scale, side * (d / 2)],
          [half * (w / 2 - 12 * scale), beam + 3 * scale, side * (d / 2)],
          [half * (w / 2 - 15 * scale), beam + 7.4 * scale, 0],
          [half * (w / 2), beam + 7.4 * scale, 0],
        ],
        [0, 1, side],
      );
  }
  // The walls of the inner room.
  for (const side of [-1, 1])
    s.box([side * 3, 2.4 + high * 0.42, side * (d * 0.22)], [w * 0.55, high * 0.84, 1.4]);
  s.place();
}

function chapel(kit: Kit): void {
  const [x, z] = [CONE[0], CONE[1]];
  const y = CONE[4] - 1;
  const stone = kit.of(CHAPEL);
  stone.walls(rect(x, z, 30, 26), { from: y - 8, to: y + 1.5 });
  stone.walls(rect(x - 4, z, 14, 9), { from: y, to: y + 8 });
  stone.walls(circle(x - 4, z, 3.4, 12), { from: y + 8, to: y + 11 });
  stone.lathe(
    [x - 4, y + 11, z],
    [
      [0, 3.8],
      [2, 3.1],
      [3.4, 1.6],
      [3.9, 0.2],
    ],
    12,
  );
  stone.walls(rect(x + 9, z + 4, 4, 4), { from: y, to: y + 14 });
  stone.walls(rect(x + 9, z + 4, 4.6, 4.6), {
    from: y + 14,
    to: y + 17,
    into: rect(x + 9, z + 4, 0.2, 0.2),
  });
  kit.of(PANE).box([x + 9, y + 11.5, z + 4], [1.4, 2.4, 4.1], false);
  for (const o of [-8, -4, 0]) kit.of(PANE).box([x + o, y + 4, z + 4.5], [1.2, 2.6, 0.1], false);
  // The zigzag path, lit.
  for (let i = 0; i < 30; i++) {
    const t = i / 30;
    const a = 1.9 + Math.sin(t * 12) * 0.45;
    const q = 0.95 - t * 0.75;
    const [px, pz] = [x + Math.cos(a) * CONE[2] * q, z + Math.sin(a) * CONE[3] * q];
    lamppost(kit, [px, pz], 3, cone(px, pz));
  }
}

function woods(kit: Kit, rand: Rand): void {
  const [cx, cz, rx, rz] = CONE;
  for (let i = 0; i < (kit.lean ? 16 : 250); i++) {
    const [a, q] = [rand() * Math.PI * 2, between(rand, 0.3, 0.98)];
    const [x, z] = [cx + Math.cos(a) * rx * q, cz + Math.sin(a) * rz * q];
    const cypress = i % 4 === 0;
    tree(
      kit,
      rand,
      [x, z],
      cypress ? between(rand, 11, 17) : between(rand, 9, 14),
      cypress ? "poplar" : "round",
      cypress ? CYPRESS : OLIVE,
      cone(x, z) - 2,
    );
  }
  // Cypresses and olives between the houses.
  for (let i = 0; i < (kit.lean ? 8 : 70); i++) {
    const [a, q] = [rand() * Math.PI * 2, between(rand, 160, 600)];
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
    if (i % 2) tree(kit, rand, [x, z], between(rand, 13, 19), "poplar", CYPRESS, up(x, z));
    else tree(kit, rand, [x, z], between(rand, 7, 10), "round", OLIVE, up(x, z));
  }
}

export const glafka: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 712, OLIVE);
    // The sea far off, a little above the land's sheet.
    kit.of(water, { castsShadow: false, drifts: true }).flat(rect(1900, 0, 1200, 5000), 0.6);
    for (const h of HILLS) hill(kit, random(713), EARTH, ...h, 0);
    hill(kit, random(714), concrete([0.11, 0.115, 0.06]), ...CONE);
    town(kit, {
      seed: 715,
      angle: 0.2,
      block: [70, 46],
      street: 8,
      depth: 11,
      near: 220,
      mid: 370,
      far: 900,
      trees: OLIVE,
      up,
      parks: 0.03,
      keep: (x, z, r) =>
        x < 1240 - r &&
        Math.hypot((x - ROCK[0]) / 1.4, z - ROCK[1]) > 122 + r &&
        Math.hypot(x - CONE[0], z - CONE[1]) > 180 + r,
      style: (x, z, rand) =>
        Math.hypot(x - ROCK[0], z - ROCK[1]) < 270 && rand() < 0.7 ? OLD : FLATS,
    });
    rock(kit);
    temple(kit, ROCK[0] + 8, HIGH, ROCK[1] - 4, 1.2, 0.18);
    // The gate building and a small temple at the west end.
    temple(kit, ROCK[0] - 72, HIGH, ROCK[1] + 14, 0.34, -0.3);
    chapel(kit);
    woods(kit, random(716));
    kit.of(PAVEMENT).flat(circle(0, -250, 24, 24), 0.1);
    for (const [x, z, yaw] of [
      [1420, -500, 1.6],
      [1620, 100, 0.4],
      [1380, 520, 2.2],
    ] as const)
      ship(kit, [x, z], yaw, 90, AWNINGS[2]!, WHITE);
    horizon(kit, 717, 110, (x) => x < 1000);
  },
};
