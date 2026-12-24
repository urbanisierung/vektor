/**
 * Vienna. The giant wheel with its red cabins close behind the far stand, a long chestnut avenue, the cathedral with one tall
 * south spire and its roof of coloured tiles, the palaces of the Ring, and vineyards on the hills.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, line, paint, sheet, steel } from "../kit";
import type { City } from "./index";
import {
  ASPHALT,
  AUTUMN,
  between,
  ground,
  GRASS,
  hill,
  horizon,
  lamppost,
  PANE,
  PAVEMENT,
  random,
  RED,
  ring,
  slope,
  type Style,
  town,
  tree,
} from "./town";

const CREAM = front([0.66, 0.56, 0.36]);
const WHITE = front([0.66, 0.62, 0.53]);
const YELLOW = front([0.62, 0.44, 0.15]);
const RED_TILE = sheet([0.32, 0.085, 0.04]);
const SLATE = sheet([0.075, 0.085, 0.1]);
const COPPER = sheet([0.13, 0.3, 0.24]);
const HOUSE: Style = {
  walls: [CREAM, WHITE, YELLOW, CREAM],
  roofs: [RED_TILE, RED_TILE, SLATE],
  roof: "hip",
  storeys: [4, 5],
  bays: [4, 6],
  chimney: brick([0.36, 0.17, 0.09]),
  pitch: 0.65,
};
const GRAND: Style = { ...HOUSE, roof: "mansard", roofs: [SLATE], storeys: [4, 6] };

const CHESTNUT = AUTUMN;
const STONE = floodlit(concrete([0.3, 0.25, 0.17]), [1.5, 1.05, 0.55]);
const PALACE = floodlit(front([0.66, 0.59, 0.43]), [0.6, 0.48, 0.3]);
const MARBLE = floodlit(concrete([0.66, 0.6, 0.48]), [1, 0.8, 0.55]);
const GREEN_ROOF = floodlit(COPPER, [0.35, 0.65, 0.5]);
const GILT = floodlit(paint([0.62, 0.42, 0.08], 0.3, 0.9), [1.6, 1.05, 0.35]);
/** The patterned roof: green, yellow and dark glazed tiles. */
const GLAZE = [sheet([0.05, 0.2, 0.09]), sheet([0.6, 0.4, 0.05]), sheet([0.05, 0.045, 0.05])].map(
  (s) => floodlit(s, [0.4, 0.35, 0.25]),
);
const IRON = floodlit(steel([0.09, 0.075, 0.07]), [0.8, 0.55, 0.35]);
const SPOKE = line([0.08, 0.065, 0.06]);
const CABIN = floodlit(paint([0.45, 0.025, 0.015], 0.5), [0.8, 0.3, 0.2]);

const VINES: readonly (readonly [number, number, number, number, number])[] = [
  [-640, -1180, 620, 360, 90],
  [260, -1450, 640, 380, 105],
  [-1380, -300, 380, 620, 85],
];

const WHEEL: P2 = [42, -212];
const AVENUE: readonly [P2, P2] = [
  [135, -185],
  [660, -500],
];
function toAvenue(x: number, z: number): number {
  const [[ax, az], [bx, bz]] = AVENUE;
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Sixty-five metres of iron: two rims, spokes, fifteen cabins that hang level, and the frames it turns on. */
function wheel(kit: Kit, [x, z]: P2): void {
  const [r, hub, yaw] = [30.5, 34.5, 0.22];
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  /** `a` along the wheel, `o` out of its plane. */
  const at = (a: number, y: number, o: number): V3 => [x + c * a + s * o, y, z - s * a + c * o];
  const round = (q: number, t: number, o: number): V3 =>
    at(Math.cos(t) * q, hub + Math.sin(t) * q, o);
  const n = kit.lean ? 30 : 60;
  const iron = kit.of(IRON);
  for (const o of [-2.6, 2.6]) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      iron.bar(round(r, a, o), round(r, b, o), 0.55, 0.55);
      if (!kit.lean) {
        iron.bar(round(r - 2.2, a, o), round(r - 2.2, b, o), 0.3, 0.3);
        iron.bar(round(r, a, o), round(r - 2.2, b, o), 0.2, 0.2);
      }
    }
    for (let i = 0; i < (kit.lean ? 15 : 60); i++) {
      const t = (i / (kit.lean ? 15 : 60)) * Math.PI * 2;
      kit.of(SPOKE).line([at(0, hub, o * 0.5), round(r - 1, t, o)], 0.11);
    }
    // The frames: two legs and their bracing.
    for (const side of [-1, 1]) {
      iron.bar(at(side * 15, 0, o * 2.6), at(0, hub, o * 1.3), 1.2, 1.2);
      if (!kit.lean)
        for (const f of [0.3, 0.62])
          iron.bar(
            at(side * 15 * (1 - f), hub * f, o * (2.6 - 1.3 * f)),
            at(-side * 15 * (1 - f), hub * f, o * (2.6 - 1.3 * f)),
            0.4,
            0.4,
          );
    }
  }
  iron.bar(at(0, hub, -5), at(0, hub, 5), 2.4, 2.4, true);
  for (let i = 0; i < (kit.lean ? 15 : 90); i++) {
    const t = (i / (kit.lean ? 15 : 90)) * Math.PI * 2;
    kit.of(PANE).box(round(r + 0.35, t, 2.95), [0.35, 0.35, 0.35]);
  }
  for (let i = 0; i < 15; i++) {
    const t = (i / 15) * Math.PI * 2 + 0.1;
    const a = Math.cos(t) * r;
    const y = hub + Math.sin(t) * r;
    const mid = at(a, 0, 0);
    const put = (stuff: typeof CABIN) => kit.of(stuff).place([mid[0], y - 3.4, mid[2]], yaw);
    put(CABIN).box([0, 0, 0], [5.8, 3, 3.8]);
    put(CABIN).place();
    const glass = put(PANE);
    for (const o of [-1.94, 1.94])
      for (let k = -2; k <= 2; k += kit.lean ? 2 : 1)
        glass.box([k * 1.05, 0.35, o], [0.72, 1.3, 0.06], false);
    glass.place();
    put(MARBLE)
      .walls(rect(0, 0, 6.2, 4.2), { from: 1.5, to: 2.4, into: rect(0, 0, 4.6, 1.8) })
      .place();
    iron.bar(at(a, y, -2.6), at(a, y, 2.6), 0.35, 0.35);
    if (!kit.lean) iron.bar(at(a, y, 0), at(a, y - 1.2, 0), 0.3, 0.3);
  }
  kit.of(RED).lamp([x, hub + r + 1.2, z], 0.6);
}

/** The amusement park under the wheel: tents, a carousel, booths with their lamps. */
function fair(kit: Kit): void {
  const rand = random(611);
  kit.of(PAVEMENT).flat(rect(20, -225, 190, 80), 0.06);
  const wall = kit.of(concrete([0.45, 0.42, 0.36]));
  const tops = [CABIN, GREEN_ROOF, GILT];
  for (const [x, z, r] of [
    [-30, -200, 7],
    [-52, -232, 9],
    [88, -238, 8],
    [70, -185, 5],
    [105, -205, 5],
    [-5, -250, 6],
    [-65, -196, 4],
  ] as const) {
    const sides = kit.lean ? 6 : 12;
    wall.walls(circle(x, z, r, sides), { from: 0, to: 3.6, top: false });
    const top = tops[Math.floor(rand() * 3)]!;
    kit.of(top).walls(circle(x, z, r * 1.12, sides), {
      from: 3.6,
      to: 3.6 + r * 0.7,
      into: circle(x, z, 0.2, sides),
      top: false,
    });
    for (const [px, pz] of circle(x, z, r * 1.14, sides))
      kit.of(PANE).box([px, 3.5, pz], [0.3, 0.3, 0.3]);
  }
  for (let i = 0; i < (kit.lean ? 0 : 24); i++)
    lamppost(kit, [-70 + (i % 12) * 15.5, i < 12 ? -262 : -176 - (i % 2) * 4], 5);
}

function avenue(kit: Kit): void {
  const [a, b] = AVENUE;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const at = (s: number, o: number): P2 => [a[0] + t[0] * s - t[1] * o, a[1] + t[1] * s + t[0] * o];
  kit.of(GRASS).flat([at(0, -32), at(long, -32), at(long, 32), at(0, 32)], 0.05);
  kit.of(PAVEMENT).flat([at(0, -7), at(long, -7), at(long, 7), at(0, 7)], 0.1);
  const rand = random(612);
  for (let s = 6; s < long; s += kit.lean ? 30 : 11)
    for (const o of [-11, 11, -24, 24])
      if (Math.abs(o) < 20 || (!kit.lean && rand() < 0.8))
        tree(kit, rand, at(s, o), between(rand, 11, 14), "round", CHESTNUT);
  for (let s = 10; s < long; s += 38) lamppost(kit, at(s, 8), 6);
}

/** A tall octagon that thins to a needle, with rings of little gables and pinnacles. */
function spire(kit: Kit, x: number, z: number): void {
  const stone = kit.of(STONE);
  stone.walls(rect(x, z, 20, 20), { from: 0, to: 48 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [px, pz] = [x + sx * 10, z + sz * 10];
      stone.walls(rect(px, pz, 4, 4), { from: 0, to: 58, into: rect(px, pz, 3, 3) });
      stone.walls(rect(px, pz, 2.6, 2.6), {
        from: 58,
        to: 74,
        into: rect(px, pz, 0.1, 0.1),
        top: false,
      });
    }
  for (const [from, to, r, q] of [
    [48, 68, 9.5, 8],
    [68, 86, 7.4, 5.8],
    [86, 130, 5.4, 0.4],
  ] as const) {
    stone.walls(circle(x, z, r, 8, 0.39), {
      from,
      to,
      into: circle(x, z, q, 8, 0.39),
      top: false,
    });
    for (const [px, pz] of circle(x, z, r + 0.6, 8, 0.39))
      stone.walls(rect(px, pz, 1.6, 1.6), {
        from: from - 2,
        to: from + 11,
        into: rect(px, pz, 0.1, 0.1),
        top: false,
      });
  }
  if (!kit.lean)
    for (let y = 92; y < 126; y += 4.5)
      stone.walls(circle(x, z, 5.6 - (y - 86) * 0.114, 8, 0.39), {
        from: y,
        to: y + 0.7,
        bottom: true,
      });
  for (const [y, o] of [
    [18, 10.05],
    [52, 9],
  ] as const)
    for (const dx of [-4, 4])
      kit.of(PANE).facing(
        arch(x + dx, y, 3, y + 12, y + 15, 3).map(([a, h]): V3 => [a, h, z + o]),
        [0, 0, 1],
      );
  kit.of(GILT).bar([x, 129, z], [x, 137, z], 0.6, 0.6, true);
  kit.of(RED).lamp([x, 138, z], 0.6);
}

function cathedral(kit: Kit, x: number, z: number): void {
  const stone = kit.of(STONE);
  const [long, deep, wall, ridge] = [104, 34, 30, 62];
  const [x0, x1] = [x - long / 2, x + long / 2];
  stone.walls(rect(x, z, long, deep), { from: 0, to: wall, top: false });
  // The steep roof, in bands of zigzags.
  const rows = kit.lean ? 4 : 9;
  const cols = kit.lean ? 14 : 34;
  for (const side of [-1, 1]) {
    const at = (i: number, k: number): V3 => [
      x0 + (long * i) / cols,
      wall + ((ridge - wall) * k) / rows,
      z + side * (deep / 2 + 0.8) * (1 - k / rows),
    ];
    for (let i = 0; i < cols; i++)
      for (let k = 0; k < rows; k++) {
        const colour = (k + (i % 6 < 3 ? i % 6 : 6 - (i % 6))) % 3;
        kit
          .of(GLAZE[colour]!)
          .facing([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], [0, 1, side]);
      }
  }
  for (const [px, n] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    stone.facing(
      [
        [px, wall, z - deep / 2],
        [px, wall, z + deep / 2],
        [px, ridge + 1, z],
      ],
      [n, 0, 0],
    );
  for (let px = x0 + 4; px <= x1 - 4; px += kit.lean ? 24 : 12)
    for (const side of [-1, 1]) {
      const pz = z + side * (deep / 2 + 3);
      stone.walls(rect(px, pz, 2.4, 6), { from: 0, to: wall - 2 });
      stone.walls(rect(px, pz + side * 2, 2, 2), {
        from: wall - 2,
        to: wall + 12,
        into: rect(px, pz + side * 2, 0.1, 0.1),
        top: false,
      });
      if (px + 6 < x1)
        kit.of(PANE).facing(
          arch(px + 6, 7, 5, 22, 27, 3).map(([a, h]): V3 => [a, h, z + side * (deep / 2 + 0.05)]),
          [0, 0, side],
        );
    }
  spire(kit, x + 8, z + deep / 2 + 9);
  // The north tower that was never finished, under its green cap.
  stone.walls(rect(x + 8, z - deep / 2 - 7, 16, 16), { from: 0, to: 58 });
  kit.of(GREEN_ROOF).lathe(
    [x + 8, 58, z - deep / 2 - 7],
    [
      [0, 9],
      [4, 8],
      [8, 4],
      [11, 4],
      [14, 1.5],
      [20, 0.2],
    ],
    8,
  );
  // Two slim towers at the west front.
  for (const side of [-1, 1]) {
    const [px, pz] = [x0, z + (side * deep) / 2];
    stone.walls(circle(px, pz, 5, 8), { from: 0, to: 46 });
    stone.walls(circle(px, pz, 4.4, 8), {
      from: 46,
      to: 66,
      into: circle(px, pz, 0.2, 8),
      top: false,
    });
  }
}

/** A palace of the Ring: a long body, pavilions at the ends and in the middle, columns, attic and copper domes. */
function palace(kit: Kit, x: number, z: number, yaw: number, long: number): void {
  const put = (stuff: typeof MARBLE) => kit.of(stuff).place([x, 0, z], yaw);
  put(PALACE).walls(rect(0, 0, long, 30), { from: 0, to: 21, top: false });
  put(SLATE).walls(rect(0, 0, long, 30), { from: 21, to: 27, into: rect(0, 0, long - 12, 12) });
  for (const [o, w, high] of [
    [-long / 2 + 9, 20, 25],
    [0, 34, 28],
    [long / 2 - 9, 20, 25],
  ] as const) {
    put(PALACE).walls(rect(o, 0, w, 36), { from: 0, to: high, top: false });
    put(MARBLE).walls(rect(o, 0, w + 1.6, 37.6), { from: high, to: high + 1.6, bottom: true });
    put(GREEN_ROOF).walls(rect(o, 0, w, 36), {
      from: high + 1.6,
      to: high + 9,
      into: rect(o, 0, w * 0.4, 14),
    });
  }
  const stone = put(MARBLE);
  stone.box([0, 21.5, 0], [long + 1.2, 1.2, 31.2]);
  for (let o = -15; o <= 15; o += kit.lean ? 10 : 5)
    stone.walls(circle(o, 20.5, 1.1, 7), { from: 4, to: 21, top: false });
  stone.box([0, 2, 20], [36, 4, 5]);
  stone.plate(
    [
      [-18, 21],
      [18, 21],
      [0, 29],
    ],
    [],
    [0, 0, 20.5],
    [1, 0, 0],
    [0, 1, 0],
    2,
  );
  stone.walls(circle(0, 0, 10, 16), { from: 28, to: 42 });
  put(GREEN_ROOF).lathe(
    [0, 42, 0],
    [
      [0, 10.6],
      [5, 9.4],
      [9, 6],
      [11.5, 2],
    ],
    kit.lean ? 8 : 16,
  );
  put(GILT).bar([0, 52, 0], [0, 60, 0], 0.9, 0.9, true);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    put(PANE).box([Math.cos(a) * 10, 35, Math.sin(a) * 10], [1.4, 4, 1.4], false);
  }
  for (const stuff of [PALACE, SLATE, MARBLE, GREEN_ROOF, GILT, PANE]) kit.of(stuff).place();
}

/** The town hall's gothic tower with the pointed helm. */
function townHall(kit: Kit, x: number, z: number): void {
  const stone = kit.of(STONE);
  stone.walls(rect(x, z, 90, 26), { from: 0, to: 26, top: false });
  kit.of(SLATE).walls(rect(x, z, 91, 27), { from: 26, to: 40, into: rect(x, z, 80, 0.2) });
  for (const [o, w, high] of [
    [0, 13, 74],
    [-30, 7, 46],
    [30, 7, 46],
    [-45, 7, 40],
    [45, 7, 40],
  ] as const) {
    stone.walls(rect(x + o, z + 11, w, w), { from: 0, to: high });
    stone.walls(rect(x + o, z + 11, w - 1, w - 1), {
      from: high,
      to: high + w * 1.9,
      into: rect(x + o, z + 11, 0.2, 0.2),
      top: false,
    });
  }
  for (let o = -40; o <= 40; o += kit.lean ? 20 : 8)
    kit.of(PANE).facing(
      arch(x + o, 8, 3.4, 18, 21, 3).map(([a, h]): V3 => [a, h, z + 13.05]),
      [0, 0, 1],
    );
  kit.of(PANE).facing(
    circle(x, 66, 3.4, 12).map(([a, h]): V3 => [a, h, z + 17.6]),
    [0, 0, 1],
  );
  kit.of(RED).lamp([x, 101, z + 11], 0.6);
}

/** Rows of vines that follow the slope of a hill, on the side towards the ground. */
function vineyard(kit: Kit, i: number): void {
  const [cx, cz, rx, rz, high] = VINES[i]!;
  const up = slope(cx, cz, rx, rz, high);
  hill(kit, random(613 + i), concrete([0.1, 0.12, 0.045]), cx, cz, rx, rz, high, 0);
  const vine = kit.of(AUTUMN[1]!);
  const wood = kit.of(AUTUMN[0]!);
  const face = Math.atan2(-cz, -cx);
  const rand = random(617 + i);
  const rows = kit.lean ? 0 : 46;
  for (let k = 0; k < rows; k++) {
    const a = face - 1.1 + (k / rows) * 2.2;
    // Patches of vines and of woods.
    const stuff = Math.floor(k / 6) % 3 === 2 ? wood : vine;
    const at = (q: number): V3 => {
      const [x, z] = [cx + Math.cos(a) * rx * q, cz + Math.sin(a) * rz * q];
      return [x, up(x, z) + 1.6, z];
    };
    const from = between(rand, 0.3, 0.45);
    for (let q = from; q < 0.88; q += 0.09) stuff.bar(at(q), at(q + 0.09), 7, 2);
  }
  // Woods along the crest.
  for (let k = 0; k < (kit.lean ? 0 : 50); k++) {
    const [a, q] = [rand() * 6.3, Math.sqrt(rand()) * 0.3];
    const [x, z] = [cx + Math.cos(a) * rx * q, cz + Math.sin(a) * rz * q];
    tree(kit, rand, [x, z], between(rand, 14, 22), "round", CHESTNUT, up(x, z) - 3);
  }
}

export const prater: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 614, CHESTNUT);
    town(kit, {
      seed: 615,
      angle: -0.14,
      block: [68, 50],
      street: 14,
      depth: 11,
      near: 265,
      mid: 500,
      far: 1050,
      trees: AUTUMN,
      keep: (x, z, r) =>
        !(x > -90 - r && x < 135 + r && z > -275 - r && z < -150) &&
        toAvenue(x, z) > 34 + r &&
        Math.hypot((x + 235) / 1.5, z + 520) > 55 + r &&
        !(Math.abs(x - 90) < 75 + r && Math.abs(z + 520) < 38 + r) &&
        !(Math.abs(x + 440) < 45 + r && Math.abs(z + 60) < 190 + r) &&
        !(Math.abs(x + 420) < 58 + r && Math.abs(z + 300) < 30 + r) &&
        VINES.every(([cx, cz, rx, rz]) => Math.hypot((x - cx) / rx, (z - cz) / rz) > 1),
      style: (x, z, pick) => (Math.hypot(x, z) > 310 && pick() < 0.5 ? GRAND : HOUSE),
    });
    wheel(kit, WHEEL);
    fair(kit);
    avenue(kit);
    cathedral(kit, -245, -525);
    palace(kit, 90, -520, 0, 130);
    palace(kit, -442, -150, Math.PI / 2, 140);
    palace(kit, -442, 40, Math.PI / 2, 140);
    townHall(kit, -420, -305);
    VINES.forEach((_, i) => vineyard(kit, i));
    horizon(kit, 616, 90);
  },
};
