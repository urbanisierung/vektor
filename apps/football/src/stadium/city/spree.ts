/**
 * Berlin. An old power station with four chimneys and tall arched windows stands behind the left end; rows of tenements round
 * their yards, a railway on brick arches, the river, a green dome, and far off the television tower: a sphere on a needle.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, paint, sheet, steel } from "../kit";
import type { City } from "./index";
import {
  archBridge,
  ASPHALT,
  AUTUMN,
  CARS,
  closeRows,
  glassTower,
  ground,
  horizon,
  lamppost,
  PANE,
  RED,
  ring,
  ship,
  type Style,
  town,
} from "./town";

const OCHRE = front([0.46, 0.3, 0.12]);
const GREY = front([0.3, 0.3, 0.29]);
const CREAM = front([0.55, 0.48, 0.34]);
const ROSE = front([0.38, 0.17, 0.12]);
const SAGE = front([0.22, 0.29, 0.2]);
const TILE = sheet([0.24, 0.07, 0.038]);
const DARK = sheet([0.055, 0.058, 0.065]);
const STACK = brick([0.22, 0.08, 0.05]);
const TENEMENT: Style = {
  walls: [OCHRE, GREY, CREAM, ROSE, SAGE, CREAM],
  roofs: [TILE, TILE, DARK],
  roof: "gable",
  storeys: [5, 5],
  bays: [5, 7],
  chimney: STACK,
  pitch: 0.55,
};
const SLABS: Style = {
  walls: [GREY, CREAM],
  roofs: [DARK],
  roof: "flat",
  storeys: [8, 11],
  bays: [8, 12],
};
const OLD: Style = { ...TENEMENT, storeys: [3, 4], bays: [3, 4] };

const CLINKER = brick([0.27, 0.085, 0.045]);
const HALL = floodlit(CLINKER, [1.2, 0.55, 0.28]);
const SOOT = brick([0.16, 0.055, 0.035]);
const BAND = concrete([0.42, 0.38, 0.3]);
const COPPER = floodlit(sheet([0.1, 0.27, 0.21]), [0.5, 0.9, 0.7]);
const STONE = floodlit(concrete([0.45, 0.41, 0.32]), [1, 0.75, 0.4]);
const NEEDLE = floodlit(concrete([0.5, 0.5, 0.48]), [0.35, 0.38, 0.5]);
const BALL = floodlit(paint([0.5, 0.54, 0.6], 0.22, 0.85), [0.45, 0.5, 0.7]);
const BED: P2 = [-610, -540];
const RAIL = -285;

/** Brick halls with arched windows as high as the walls, a taller block behind, four chimneys. */
function station(kit: Kit): void {
  const [east, west, half] = [-154, -196, 74];
  const mid = (east + west) / 2;
  const high = 30;
  const stone = kit.of(HALL);
  // The front towards the ground, pierced by its windows.
  const count = 7;
  const bay = (half * 2) / count;
  const steps = kit.lean ? 2 : 6;
  const holes = Array.from({ length: count }, (_, i) =>
    arch(-half + (i + 0.5) * bay, 5, bay * 0.56, 19, 19 + bay * 0.28, steps),
  );
  stone.plate(
    [
      [-half, 0],
      [half, 0],
      [half, high],
      [-half, high],
    ],
    holes,
    [east, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
    1.4,
  );
  // Behind the openings the panes, some lit, with their iron bars.
  const dark = kit.of(CARS[0]!);
  for (let i = 0; i < count; i++) {
    const z = half - (i + 0.5) * bay;
    kit.of(i % 3 === 1 ? CARS[0]! : PANE).facing(
      arch(0, 5, bay * 0.58, 19, 19.3 + bay * 0.28, steps).map(([a, y]): V3 => [
        east - 0.55,
        y,
        z - a,
      ]),
      [1, 0, 0],
    );
    if (!kit.lean) {
      for (const o of [-0.19, 0, 0.19])
        dark.box([east - 0.4, 13.5, z + o * bay], [0.2, 17, 0.2], false);
      for (const y of [9, 13, 17]) dark.box([east - 0.4, y, z], [0.2, 0.2, bay * 0.56], false);
    }
    // A pilaster between two windows.
    stone.walls(rect(east + 1, z + bay / 2, 1.2, 2), { from: 0, to: high + 1 });
  }
  stone.walls(rect(east + 1, -half + 0.5, 1.2, 2), { from: 0, to: high + 1 });
  for (const [y, o] of [
    [3, 1.8],
    [26, 2.4],
    [high, 2.8],
  ] as const)
    kit.of(BAND).box([east + 0.4, y, 0], [o, 0.8, half * 2 + 2]);
  // The other walls and the roof with its lantern.
  stone.walls(rect(mid - 0.7, 0, east - west - 1.4, half * 2), {
    from: 0,
    to: high - 0.1,
    top: false,
  });
  const roof = kit.of(DARK);
  for (const [x, out] of [
    [east, 1],
    [west, -1],
  ] as const)
    roof.facing(
      [
        [x, high, -half],
        [x, high, half],
        [mid, high + 10, half],
        [mid, high + 10, -half],
      ],
      [out, 1, 0],
    );
  for (const side of [-1, 1])
    stone.facing(
      [
        [east, high, side * half],
        [west, high, side * half],
        [mid, high + 10, side * half],
      ],
      [0, 0, side],
    );
  kit.of(PANE).box([mid, high + 10, 0], [6, 3, half * 1.5], false);
  roof.box([mid, high + 12, 0], [8, 1.2, half * 1.55]);
  // The boiler house and the chimneys.
  kit
    .of(front([0.27, 0.085, 0.045]))
    .walls(rect(-216, 0, 38, 120), { from: 0, to: 42, top: false });
  kit.of(DARK).flat(rect(-216, 0, 38, 120), 42);
  kit.of(BAND).walls(rect(-216, 0, 39, 121), { from: 41, to: 43, top: false });
  const sides = kit.lean ? 8 : 18;
  for (const z of [-48, -16, 16, 48]) {
    kit.of(SOOT).lathe(
      [-216, 42, z],
      [
        [0, 5.6],
        [52, 3.7],
      ],
      sides,
    );
    for (const [y, r] of [
      [42, 6.4],
      [86, 4.6],
      [94, 4.3],
    ] as const)
      kit.of(BAND).lathe(
        [-216, y, z],
        [
          [0, r - 0.6],
          [0, r],
          [1.6, r],
          [1.6, r - 0.8],
        ],
        sides,
      );
    kit.of(RED).lamp([-216, 97, z], 0.6);
  }
}

function televisionTower(kit: Kit, x: number, z: number): void {
  const sides = kit.lean ? 8 : 20;
  kit.of(NEEDLE).lathe(
    [x, 0, z],
    [
      [0, 17],
      [12, 11],
      [60, 8],
      [200, 4.6],
    ],
    sides,
  );
  const cuts = kit.lean ? 6 : 12;
  const ball = Array.from({ length: cuts + 1 }, (_, i): P2 => {
    const a = (i / cuts) * Math.PI - Math.PI / 2;
    return [Math.sin(a) * 17, Math.max(0.1, Math.cos(a) * 17)];
  });
  kit.of(BALL).lathe([x, 216, z], ball, sides * 2);
  // The two rows of windows round the ball.
  for (const y of [-3, 2])
    kit.of(PANE).lathe(
      [x, 216 + y, z],
      [
        [0, 17.4],
        [2.2, 17.4],
      ],
      sides * 2,
    );
  const white = kit.of(NEEDLE);
  white.lathe(
    [x, 232, z],
    [
      [0, 5],
      [16, 5],
      [18, 2.6],
      [30, 2.2],
    ],
    sides,
  );
  // The antenna in red and white.
  let y = 262;
  [2, 1.7, 1.4, 1.1, 0.9, 0.7, 0.5].forEach((r, i) => {
    kit.of(i % 2 ? NEEDLE : CARS[2]!).lathe(
      [x, y, z],
      [
        [0, r],
        [15, r * 0.9],
      ],
      6,
    );
    kit.of(RED).lamp([x + r + 0.3, y + 15, z], 0.7);
    y += 15;
  });
  // The folded roof of the halls at its foot.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [p, q, m] = [a, a + Math.PI / 4, a + Math.PI / 8].map((t) => [Math.cos(t), Math.sin(t)]);
    white.facing(
      [
        [x + p![0]! * 34, 9, z + p![1]! * 34],
        [x + m![0]! * 52, 20, z + m![1]! * 52],
        [x + q![0]! * 34, 9, z + q![1]! * 34],
        [x, 14, z],
      ],
      [0, 1, 0],
    );
  }
  kit.of(PANE).walls(circle(x, z, 32, 8), { from: 0, to: 9, top: false });
}

/** Brick arches carry the tracks across town, with a train on them. */
function railway(kit: Kit): void {
  for (const [a, b] of [
    [-520, -180],
    [-180, 180],
    [180, 520],
  ] as const)
    archBridge(kit, CLINKER, [a, RAIL], [b, RAIL], 9, 11, kit.lean ? 10 : 24, -0.5);
  const yellow = paint([0.6, 0.36, 0.02], 0.35, 0.2);
  for (let i = 0; i < 6; i++) {
    const x = -90 + i * 17.4;
    kit.of(yellow).box([x, 11.6, RAIL], [16.8, 3.2, 3], false);
    kit.of(PANE).box([x, 12.2, RAIL], [15.6, 1.1, 3.06], false);
    kit.of(DARK).box([x, 13.35, RAIL], [16.8, 0.4, 2.6], false);
  }
}

/** A domed church with a lantern, and a corner tower either side. */
function dome(kit: Kit, x: number, z: number): void {
  const stone = kit.of(STONE);
  const sides = kit.lean ? 8 : 16;
  stone.walls(rect(x, z, 76, 46), { from: 0, to: 30 });
  stone.walls(rect(x, z, 78, 48), { from: 27, to: 31, bottom: true });
  if (!kit.lean)
    for (let o = -32; o <= 32; o += 8)
      kit.of(PANE).facing(
        arch(x + o, 8, 3.6, 18, 20, 3).map(([a, y]): V3 => [a, y, z + 23.05]),
        [0, 0, 1],
      );
  stone.walls(circle(x, z, 18, sides), { from: 30, to: 48 });
  const bowl = (r: number, at: V3, high: number): void => {
    kit.of(COPPER).lathe(
      at,
      [0, 0.25, 0.5, 0.75, 0.92, 1].map((t): P2 => [
        high * Math.sin((t * Math.PI) / 2),
        Math.max(0.3, r * Math.cos((t * Math.PI) / 2.15)),
      ]),
      sides,
    );
  };
  bowl(19, [x, 48, z], 24);
  stone.walls(circle(x, z, 5, 8), { from: 70, to: 80 });
  bowl(5.5, [x, 80, z], 8);
  kit.of(BALL).bar([x, 88, z], [x, 97, z], 0.6, 0.6, true);
  kit.of(BALL).bar([x - 2, 94, z], [x + 2, 94, z], 0.5, 0.5, true);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [cx, cz] = [x + sx * 32, z + sz * 17];
      stone.walls(circle(cx, cz, 7, 8), { from: 30, to: 44 });
      bowl(7.5, [cx, 44, cz], 11);
    }
}

export const spree: City = {
  build(kit) {
    ground(kit, ASPHALT, { bed: BED });
    closeRows(kit, 21, OLD, "far near right");
    ring(kit, 22, AUTUMN, (x) => x > -140);
    station(kit);
    town(kit, {
      seed: 23,
      angle: -0.09,
      block: [86, 66],
      street: 18,
      depth: 12,
      near: 340,
      mid: 640,
      far: 1150,
      trees: AUTUMN,
      keep: (x, z, r) =>
        !(x > -245 - r && x < -148 + r && Math.abs(z) < 92 + r) &&
        Math.abs(z - RAIL) > 13 + r &&
        !(z > BED[0] - 14 - r && z < BED[1] + 14 + r) &&
        !(Math.abs(x + 260) < 52 + r && Math.abs(z + 420) < 38 + r) &&
        Math.hypot(x - 90, z + 850) > 75 + r,
      style: (x, z, rand) =>
        Math.hypot(x, z) > 420 && rand() < 0.3 ? SLABS : rand() < 0.15 ? OLD : TENEMENT,
    });
    railway(kit);
    dome(kit, -260, -420);
    televisionTower(kit, 90, -850);
    archBridge(kit, STONE, [-40, BED[1] + 10], [-40, BED[0] - 10], 5, 15, kit.lean ? 2 : 3);
    ship(kit, [190, -575], 0, 44, CARS[0]!, CREAM);
    glassTower(kit, [330, -700], 30, 30, 125, [0.45, 0.4, 0.32]);
    glassTower(kit, [-480, -760], 46, 22, 90, [0.3, 0.44, 0.52], { yaw: 0.4 });
    for (let z = -70; z <= 70; z += 35) lamppost(kit, [-148, z], 7);
    kit.of(steel([0.12, 0.13, 0.14])).box([-148, 0.6, 96], [3, 1.2, 40]);
    horizon(kit, 24, 45);
  },
};
