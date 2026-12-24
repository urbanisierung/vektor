/**
 * London. Terraces of yellow brick with their chimney pots close behind the walls; over the far stand a gothic clock tower and
 * its long hall on the river, a bascule bridge downstream, the glass of the banks, and the frame of an old gasholder.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import {
  brick,
  concrete,
  floodlit,
  front,
  glow,
  type Kit,
  line,
  paint,
  sheet,
  steel,
} from "../kit";
import type { City } from "./index";
import {
  archBridge,
  AUTUMN,
  between,
  car,
  closeRows,
  glassTower,
  GRASS,
  CARS,
  ground,
  horizon,
  lamppost,
  PANE,
  random,
  RED,
  ring,
  ship,
  type Style,
  town,
  tree,
  ASPHALT,
} from "./town";

const YELLOW = front([0.42, 0.29, 0.13]);
const STOCK = front([0.3, 0.2, 0.105]);
const RUDDY = front([0.33, 0.11, 0.06]);
const STUCCO = front([0.62, 0.59, 0.5]);
const SLATE = sheet([0.06, 0.07, 0.088]);
const TILE = sheet([0.2, 0.07, 0.042]);
const STACK = brick([0.3, 0.17, 0.08]);
const TERRACE: Style = {
  walls: [YELLOW, YELLOW, STOCK, STOCK, RUDDY],
  roofs: [SLATE, SLATE, TILE],
  roof: "gable",
  storeys: [2, 3],
  bays: [2, 3],
  chimney: STACK,
  pitch: 0.75,
};
const MANSIONS: Style = {
  walls: [STUCCO, YELLOW, RUDDY],
  roofs: [SLATE],
  roof: "mansard",
  storeys: [3, 5],
  bays: [3, 5],
  chimney: STACK,
};
const OFFICES: Style = {
  walls: [STUCCO, STOCK, front([0.36, 0.34, 0.3])],
  roofs: [SLATE],
  roof: "flat",
  storeys: [4, 8],
  bays: [5, 8],
};

const BED: P2 = [-620, -500];
const HONEY = concrete([0.5, 0.39, 0.22]);
/** Stone under floodlights at night. */
const LIT = floodlit(HONEY, [1.1, 0.72, 0.34]);
const WINDOW = PANE;
const GILT = floodlit(paint([0.62, 0.4, 0.08], 0.3, 0.9), [1.4, 0.9, 0.3]);
const DIAL = glow([0.75, 0.72, 0.62], [3.2, 2.9, 2.1]);
const IRON = line([0.03, 0.035, 0.04]);

/** A thin shaft with a pointed cap. */
function pinnacle(kit: Kit, x: number, y: number, z: number, high: number, w: number): void {
  const s = kit.of(LIT);
  if (!kit.lean) s.walls(rect(x, z, w, w), { from: y, to: y + high * 0.45, top: false });
  s.walls(rect(x, z, w * 1.2, w * 1.2), {
    from: y + high * 0.45,
    to: y + high,
    into: rect(x, z, 0.1, 0.1),
    top: false,
  });
}

function clockTower(kit: Kit, x: number, z: number): void {
  const stone = kit.of(LIT);
  const w = 14;
  stone.walls(rect(x, z, w, w), { from: 0, to: 58 });
  for (const y of [16, 32, 46, 57])
    stone.walls(rect(x, z, w + 1.2, w + 1.2), { from: y, to: y + 1, bottom: true });
  // Ribs up the faces and buttresses at the corners.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      stone.walls(rect(x + sx * 7, z + sz * 7, 2.4, 2.4), { from: 0, to: 58 });
  const ribs = kit.lean ? [0] : [-3.4, 0, 3.4];
  for (const o of ribs)
    for (const side of [-1, 1]) {
      stone.box([x + o, 29, z + side * 7.1], [0.6, 58, 0.5]);
      stone.box([x + side * 7.1, 29, z + o], [0.5, 58, 0.6]);
    }
  // The clock stage, wider than the shaft.
  stone.walls(rect(x, z, 15.6, 15.6), { from: 58, to: 72, bottom: true });
  const faces: readonly [V3, V3][] = [
    [
      [0, 0, 1],
      [1, 0, 0],
    ],
    [
      [1, 0, 0],
      [0, 0, -1],
    ],
    [
      [0, 0, -1],
      [-1, 0, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
    ],
  ];
  for (const [n, u] of faces) {
    const at = (a: number, y: number, o: number): V3 => [
      x + n[0] * o + u[0] * a,
      y,
      z + n[2] * o + u[2] * a,
    ];
    const disc = (r: number, o: number): V3[] =>
      circle(0, 0, r, kit.lean ? 10 : 24).map(([a, b]) => at(a, 65 + b, o));
    kit.of(GILT).facing(disc(5.7, 7.86), n);
    kit.of(DIAL).facing(disc(5, 7.92), n);
    const hand = kit.of(CARS[0]!);
    hand.bar(at(0, 65, 8.05), at(-2.5, 66.7, 8.05), 0.45, 0.45, true);
    hand.bar(at(0, 65, 8.1), at(2.2, 68.8, 8.1), 0.3, 0.3, true);
    // Slim lancets up the shaft, dark in their recesses.
    for (const foot of [19, 35, 48])
      for (const a of kit.lean ? [0] : [-5, -1.7, 1.7, 5])
        kit.of(CARS[0]!).facing(
          arch(a, foot, 1.3, foot + 7, foot + 8.6, 2).map(([p, y]) => at(p, y, 7.06)),
          n,
        );
    // The belfry's tall openings.
    for (const a of kit.lean ? [0] : [-4.2, -1.4, 1.4, 4.2])
      kit.of(WINDOW).facing(
        arch(a, 74, 1.9, 79, 81.5, 3).map(([p, y]) => at(p, y, 7.06)),
        n,
      );
    // A gable over every dial.
    stone.facing([at(-4.5, 72, 7.9), at(4.5, 72, 7.9), at(0, 77, 7.9)], n);
  }
  stone.walls(rect(x, z, 14, 14), { from: 72, to: 84 });
  stone.walls(rect(x, z, 15.2, 15.2), { from: 83, to: 84.4, bottom: true });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) pinnacle(kit, x + sx * 7, 70, z + sz * 7, 24, 2);
  const slate = kit.of(floodlit(SLATE, [0.35, 0.4, 0.45]));
  slate.walls(rect(x, z, 13, 13), { from: 84.4, to: 96, into: rect(x, z, 5.6, 5.6) });
  stone.walls(rect(x, z, 6, 6), { from: 96, to: 100 });
  for (const [n] of faces)
    kit.of(WINDOW).facing(
      arch(0, 96.4, 2.6, 98.2, 99.4, 3).map(([p, y]): V3 => [
        x + n[0] * 3.05 + n[2] * p,
        y,
        z + n[2] * 3.05 - n[0] * p,
      ]),
      n,
    );
  slate.walls(rect(x, z, 7, 7), { from: 100, to: 114, into: rect(x, z, 0.3, 0.3) });
  kit.of(GILT).bar([x, 113, z], [x, 119, z], 0.5, 0.5, true);
  kit.of(RED).lamp([x, 120, z], 0.5);
}

/** The long hall with its many pinnacles, and a square tower at the other end. */
function hall(kit: Kit, x0: number, x1: number, z: number): void {
  const stone = kit.of(LIT);
  const mid = (x0 + x1) / 2;
  const long = x1 - x0;
  stone.walls(rect(mid, z, long, 26), { from: 0, to: 22, top: false });
  const roof = kit.of(SLATE);
  for (const side of [-1, 1])
    roof.facing(
      [
        [x0, 22, z + side * 13],
        [x1, 22, z + side * 13],
        [x1, 30, z],
        [x0, 30, z],
      ],
      [0, 1, side],
    );
  for (const [x, n] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    stone.facing(
      [
        [x, 22, z - 13],
        [x, 22, z + 13],
        [x, 30, z],
      ],
      [n, 0, 0],
    );
  for (let x = x0; x <= x1; x += kit.lean ? 24 : 8) {
    pinnacle(kit, x, 0, z + 13.4, 30, 1.6);
    if (!kit.lean) pinnacle(kit, x, 0, z - 13.4, 30, 1.6);
    if (x + 4 < x1)
      for (const [foot, top] of [
        [3, 10],
        [12, 19],
      ] as const)
        kit.of(WINDOW).facing(
          arch(x + (kit.lean ? 12 : 4), foot, 3.4, top - 2, top, 3).map(([p, y]): V3 => [
            p,
            y,
            z + 13.05,
          ]),
          [0, 0, 1],
        );
  }
  // Lancets all along the upper storey of the river front and the near one.
  if (!kit.lean)
    for (let x = x0 + 2; x < x1 - 1; x += 4)
      for (const side of [-1, 1])
        kit.of(CARS[0]!).facing(
          arch(x, 13, 1.5, 18, 19.6, 2).map(([p, y]): V3 => [p, y, z + side * 13.04]),
          [0, 0, side],
        );
  // Square towers that break the long roof.
  for (const [x, w, high] of [
    [x0 + 8, 20, 62],
    [mid, 11, 46],
  ] as const) {
    stone.walls(rect(x, z, w, w), { from: 0, to: high });
    stone.walls(rect(x, z, w + 1, w + 1), { from: high - 3, to: high - 2, bottom: true });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        pinnacle(kit, x + (sx * w) / 2, high - 12, z + (sz * w) / 2, 26, 2.4);
    kit.of(SLATE).walls(rect(x, z, w - 2, w - 2), {
      from: high,
      to: high + w * 0.8,
      into: rect(x, z, 0.2, 0.2),
    });
  }
}

/** Two towers of pale stone on piers, walkways high between them, the road that opens, chains down to the banks. */
function basculeBridge(kit: Kit, x: number): void {
  const [south, north] = [BED[1], BED[0]];
  const mid = (south + north) / 2;
  const stone = kit.of(LIT);
  const blue = kit.of(floodlit(steel([0.09, 0.22, 0.36]), [0.3, 0.45, 0.8]));
  const road = 9;
  kit.of(ASPHALT).box([x, road, mid], [15, 1.2, south - north + 20]);
  const piers = [mid - 31, mid + 31] as const;
  for (const z of piers) {
    stone.walls(rect(x, z, 26, 20), { from: -4, to: road - 0.5 });
    // Two legs beside the road, and over it the storeys.
    for (const side of [-1, 1])
      stone.walls(rect(x + side * 10, z, 6, 14), { from: road - 0.5, to: 25 });
    stone.walls(rect(x, z, 26, 14), { from: 25, to: 49, bottom: true });
    for (const y of [25, 37, 48])
      stone.walls(rect(x, z, 27.4, 15.4), { from: y, to: y + 1.2, bottom: true });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const turret = circle(x + sx * 13, z + sz * 7, 2.4, kit.lean ? 5 : 8);
        stone.walls(turret, { from: road, to: 55, top: false });
        kit.of(SLATE).walls(turret, {
          from: 55,
          to: 66,
          into: circle(x + sx * 13, z + sz * 7, 0.1, kit.lean ? 5 : 8),
          top: false,
        });
      }
    kit.of(SLATE).walls(rect(x, z, 22, 12), { from: 49, to: 64, into: rect(x, z, 4, 0.2) });
    if (!kit.lean)
      for (const y of [28.5, 40])
        for (let o = -9; o <= 9; o += 4.5)
          for (const side of [-1, 1])
            kit.of(WINDOW).facing(
              arch(o, y, 2.2, y + 4, y + 5.6, 3).map(([p, h]): V3 => [x + p, h, z + side * 7.05]),
              [0, 0, side],
            );
  }
  for (const side of [-1, 1]) {
    for (const y of [42, 47])
      blue.bar([x + side * 8, y, piers[0]], [x + side * 8, y, piers[1]], 1, 1.2);
    if (!kit.lean)
      for (let z = piers[0] + 7; z < piers[1] - 7; z += 6) {
        blue.bar([x + side * 8, 42, z], [x + side * 8, 47, z + 3], 0.4);
        blue.bar([x + side * 8, 47, z + 3], [x + side * 8, 42, z + 6], 0.4);
      }
    blue.bar([x + side * 8, road + 1.5, piers[0]], [x + side * 8, road + 1.5, piers[1]], 0.6, 1.4);
    // The chains of the side spans: down from the towers in a curve.
    for (const [from, to] of [
      [piers[1] + 7, south + 10],
      [piers[0] - 7, north - 10],
    ] as const) {
      const at = (t: number): V3 => [
        x + side * 8,
        road + 2 + 33 * (1 - t) ** 1.8,
        from + (to - from) * t,
      ];
      const steps = kit.lean ? 4 : 10;
      for (let i = 0; i < steps; i++) {
        blue.bar(at(i / steps), at((i + 1) / steps), 0.8, 1.2);
        if (i) blue.bar(at(i / steps), [x + side * 8, road, at(i / steps)[2]], 0.3);
      }
    }
  }
  for (let z = north; z <= south; z += kit.lean ? 40 : 14) lamppost(kit, [x + 7, z], 4, road + 0.6);
}

/** Iron columns in a ring with rings between them, what is left of the gas works. */
function gasholder(kit: Kit, x: number, z: number, r: number, high: number): void {
  const s = kit.of(steel([0.13, 0.17, 0.15]));
  const count = kit.lean ? 10 : 16;
  const posts = circle(x, z, r, count);
  for (let i = 0; i < count; i++) {
    const [ax, az] = posts[i]!;
    const [bx, bz] = posts[(i + 1) % count]!;
    s.bar([ax, 0, az], [ax, high, az], 1, 1, true);
    for (const y of [high * 0.34, high * 0.67, high]) {
      s.bar([ax, y, az], [bx, y, bz], 0.45);
      if (!kit.lean) {
        const under = y - high * 0.33;
        kit.of(IRON).line(
          [
            [ax, under, az],
            [bx, y, bz],
          ],
          0.14,
        );
        kit.of(IRON).line(
          [
            [bx, under, bz],
            [ax, y, az],
          ],
          0.14,
        );
      }
    }
    if (i % 4 === 0) kit.of(RED).lamp([ax, high + 1, az], 0.4);
  }
  s.walls(circle(x, z, r - 2, count * 2), {
    from: 0,
    to: high * 0.3,
  });
}

function banks(kit: Kit): void {
  const blue = [0.34, 0.46, 0.55] as const;
  const green = [0.3, 0.46, 0.44] as const;
  glassTower(kit, [-300, -700], 34, 34, 150, blue, { taper: 0.72, yaw: 0.3 });
  glassTower(kit, [-370, -760], 40, 28, 118, green, { yaw: -0.2 });
  glassTower(kit, [-240, -780], 30, 30, 96, blue, { yaw: 0.6 });
  glassTower(kit, [430, -330], 30, 30, 84, green, { yaw: 0.45 });
  glassTower(kit, [560, -720], 36, 36, 205, blue, { taper: 0.12, yaw: 0.8, crown: 18 });
  glassTower(kit, [-650, -180], 32, 26, 92, blue, { yaw: 0.2 });
  // The one that is round.
  const x = -430;
  const z = -690;
  const skin = kit.of({
    ...glow([0.08, 0.13, 0.16], [0.16, 0.2, 0.24]),
    roughness: 0.12,
    metallic: 0.6,
  });
  const profile: readonly P2[] = [
    [0, 17],
    [35, 21],
    [75, 21],
    [110, 17],
    [135, 10],
    [150, 1],
  ];
  skin.lathe([x, 0, z], profile, kit.lean ? 10 : 24);
  kit.of(RED).lamp([x, 151, z], 0.8);
}

/** A square of green with old planes, beside the ground. */
function square(kit: Kit, x: number, z: number): void {
  const rand = random(31);
  kit.of(GRASS).flat(rect(x, z, 86, 60), 0.08);
  for (let i = 0; i < (kit.lean ? 5 : 22); i++)
    tree(
      kit,
      rand,
      [x + between(rand, -38, 38), z + between(rand, -25, 25)],
      between(rand, 10, 16),
      "round",
      AUTUMN,
    );
}

export const lanterns: City = {
  build(kit) {
    ground(kit, ASPHALT, { bed: BED });
    closeRows(kit, 11, TERRACE, "far left right near");
    ring(kit, 12, AUTUMN);
    const clear = (x: number, z: number, r: number): boolean =>
      !(z > BED[0] - 14 - r && z < BED[1] + 14 + r) &&
      // The tower and the hall, with a yard before them.
      !(x > -190 - r && x < 60 + r && z > -500 && z < -400 + r) &&
      // The bridge's road and the gasholder.
      !(Math.abs(x - 270) < 16 + r && z < -440 && z > -700) &&
      Math.hypot(x + 285, z + 175) > 52 + r &&
      !(Math.abs(x - 215) < 48 + r && Math.abs(z - 140) < 34 + r);
    town(kit, {
      seed: 13,
      angle: 0.16,
      block: [74, 46],
      street: 13,
      depth: 9,
      near: 270,
      mid: 500,
      far: 1150,
      keep: clear,
      trees: AUTUMN,
      style: (x, z, rand) => {
        const off = Math.hypot(x, z);
        if (off > 560) return rand() < 0.5 ? OFFICES : MANSIONS;
        if (off > 330) return rand() < 0.6 ? MANSIONS : TERRACE;
        return rand() < 0.14 ? MANSIONS : TERRACE;
      },
    });
    square(kit, 215, 140);
    gasholder(kit, -285, -175, 34, 42);
    hall(kit, -170, -10, -468);
    clockTower(kit, 12, -462);
    basculeBridge(kit, 270);
    archBridge(kit, LIT, [-330, BED[1] + 8], [-330, BED[0] - 8], 5, 14, kit.lean ? 3 : 5);
    banks(kit);
    ship(kit, [110, -545], 0.04, 36, CARS[0]!, STUCCO);
    ship(kit, [-190, -578], Math.PI, 28, CARS[2]!, STUCCO);
    // Red buses on the ring.
    if (!kit.lean)
      for (const [x, z, yaw] of [
        [-58, -151, 0],
        [151, -48, Math.PI / 2],
        [-151, 30, Math.PI / 2],
      ] as const) {
        const red = kit.of(CARS[2]!).place([x, 0, z], yaw);
        red.box([0, 2.5, 0], [11, 4, 2.6]);
        red.place();
        const glass = kit.of(PANE).place([x, 0, z], yaw);
        for (const y of [1.9, 3.6]) glass.box([0, y, 0], [10.2, 0.8, 2.66], false);
        glass.place();
      }
    car(kit, random(5), [30, -151], 0);
    horizon(kit, 14, 70);
  },
};
