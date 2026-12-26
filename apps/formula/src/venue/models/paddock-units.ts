/** Hospitality units and the white tents. The front with the deck looks along -z. */
import type { V3 } from "@vektor/shell/shape";
import { Print, TEAMS } from "../brands";
import { DARK, DARK_CAST, type Kit, type Model, paint, PANE, STEEL, WHITE, WIRE } from "../kit";
import { block, FABRIC, HEDGE, linear, panel, rail, signAt, TIMBER } from "./paddock-parts";

/** The unit stands behind its deck. */
const FRONT = 3.2;
const BACK = 13.2;
const ROOF = 6.95;
const PARASOLS = [-4.6, 0.4, 5.2] as const;

/** An eight sided parasol with its pole. */
function parasol(kit: Kit, cloth: ReturnType<Kit["of"]>, x: number, z: number, foot: number): void {
  const n = 8;
  const rim = (i: number, y: number): V3 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * 1.35, foot + y, z + Math.sin(a) * 1.35];
  };
  const top: V3 = [x, foot + 2.65, z];
  for (let i = 0; i < n; i++) {
    cloth.face([rim(i + 1, 2.2), rim(i, 2.2), top]);
    if (kit.lean) continue;
    cloth.face([rim(i, 2.2), rim(i + 1, 2.2), top]);
    cloth.facing(
      [rim(i, 2.2), rim(i + 1, 2.2), rim(i + 1, 2.05), rim(i, 2.05)],
      [rim(i, 0)[0] - x, 0, rim(i, 0)[2] - z],
    );
  }
  kit.of(STEEL).bar([x, foot, z], [x, foot + 2.6, z], 0.05);
}

function near(kit: Kit, team: number): void {
  const { back, mark } = TEAMS[team]!;
  const { lean } = kit;
  const shell = kit.of(paint(linear(back), 0.35, 0.15));
  const accent = kit.of(paint(linear(mark), 0.5));
  const white = kit.of(WHITE);
  const glass = kit.of(PANE);
  const steel = kit.of(STEEL);
  const wood = kit.of(TIMBER);

  // Two storeys between three slabs: the slabs stand proud and leave a shadow gap.
  block(white, -8.08, 8.08, 3.45, 3.95, FRONT - 0.5, BACK + 0.05);
  block(white, -8.08, 8.08, 6.6, ROOF, FRONT - 0.3, BACK + 0.05);
  // Flanks and back are closed, the front is glass set back between them.
  for (const s of [-1, 1]) {
    block(shell, s * 7.85 - 0.15, s * 7.85 + 0.15, 0, 6.6, FRONT, BACK);
    signAt(kit, [s * 8.02, 5.15, 8.6], [s, 0, 0], 8, 1, Print.team(team));
    panel(accent, [s * 8.02, 2.95, 8.2], [s, 0, 0], 9.4, 0.22);
    if (!lean)
      for (const z of [5, 7.4, 9.8]) {
        panel(white, [s * 8.012, 1.75, z], [s, 0, 0], 1.3, 1.25);
        panel(glass, [s * 8.024, 1.75, z], [s, 0, 0], 1.14, 1.09);
      }
  }
  block(shell, -7.7, 7.7, 0, 6.6, BACK - 0.25, BACK);
  if (!lean) {
    // Service door and two cooling units at the back.
    panel(steel, [-5.5, 1.4, BACK + 0.012], [0, 0, 1], 1, 2.1);
    for (const x of [2, 4.6]) {
      block(white, x - 0.8, x + 0.8, 0.35, 1.55, BACK, BACK + 0.55);
      panel(glass, [x, 0.95, BACK + 0.562], [0, 0, 1], 1.25, 0.9);
    }
  }
  for (const [foot, head] of [
    [0.35, 3.45],
    [3.95, 6.6],
  ] as const) {
    const wall = FRONT + 0.25;
    panel(glass, [0, (foot + head) / 2, wall], [0, 0, -1], 15.4, head - foot);
    block(steel, -7.7, 7.7, head - 0.08, head, wall - 0.06, wall - 0.012);
    block(steel, -7.7, 7.7, foot, foot + 0.08, wall - 0.06, wall - 0.012);
    const panes = lean ? 5 : 10;
    for (let i = 0; i <= panes; i++) {
      const x = -7.7 + (i * 15.4) / panes;
      block(steel, x - 0.035, x + 0.035, foot + 0.08, head - 0.08, wall - 0.06, wall - 0.012);
    }
    if (!lean) block(steel, -7.7, 7.7, foot + 2.12, foot + 2.17, wall - 0.04, wall - 0.012);
  }
  // Entrance: a frame 2.1 m high with a leaf each side.
  for (const x of [-0.95, 0, 0.95])
    block(white, x - 0.04, x + 0.04, 0.35, 2.45, FRONT + 0.11, FRONT + 0.18);
  block(white, -0.99, 0.99, 2.45, 2.53, FRONT + 0.11, FRONT + 0.18);
  if (!lean)
    for (const x of [-0.14, 0.14])
      block(steel, x - 0.02, x + 0.02, 1.15, 1.65, FRONT + 0.07, FRONT + 0.11);
  signAt(kit, [0, 3.7, FRONT - 0.52], [0, 0, -1], 3.6, 0.45, Print.team(team));
  signAt(kit, [0, 6.78, FRONT - 0.32], [0, 0, -1], 2.6, 0.325, Print.team(team));
  // Awnings on both sides of the door.
  for (const s of [-1, 1]) {
    const [a, b] = [s * 1.5, s * 7.4];
    const [x0, x1] = [Math.min(a, b), Math.max(a, b)];
    const cloth: V3[] = [
      [x0, 2.75, FRONT - 1.7],
      [x1, 2.75, FRONT - 1.7],
      [x1, 3.3, FRONT],
      [x0, 3.3, FRONT],
    ];
    accent.facing(cloth, [0, 1, 0]);
    accent.facing(cloth, [0, -1, 0]);
    accent.facing(
      [
        [x0, 2.55, FRONT - 1.7],
        [x1, 2.55, FRONT - 1.7],
        [x1, 2.75, FRONT - 1.7],
        [x0, 2.75, FRONT - 1.7],
      ],
      [0, 0, -1],
    );
    for (const x of [x0, x1]) steel.bar([x, 3.0, FRONT], [x, 2.73, FRONT - 1.68], 0.04);
  }
  // Timber deck with its boards, steps, planters and rail.
  block(wood, -8, 8, -0.5, 0.35, 0.35, FRONT + 0.25);
  block(wood, -1.6, 1.6, -0.5, 0.18, 0, 0.35);
  if (!lean)
    for (let i = 1; i < 8; i++) panel(glass, [-8 + i * 2, 0.17, 0.338], [0, 0, -1], 0.02, 0.34);
  for (const s of [-1, 1]) {
    rail(
      steel,
      [
        [s * 7.9, 0.35, FRONT - 0.1],
        [s * 7.9, 0.35, 0.5],
        [s * 4.9, 0.35, 0.5],
      ],
      lean,
    );
    for (const x of lean ? [2.6] : [2.6, 3.9]) {
      block(white, s * x - 0.5, s * x + 0.5, 0.35, 0.85, 0.42, 0.9);
      block(kit.of(HEDGE), s * x - 0.44, s * x + 0.44, 0.85, 1.25, 0.48, 0.84);
    }
  }
  // Stair up the right flank to the roof: two strings, treads and a handrail.
  const steps = lean ? 10 : 24;
  const [z0, z1] = [3.4, 11.4];
  const at = (t: number, x: number): V3 => [x, t * ROOF, z0 + (z1 - z0) * t];
  for (const x of [8.2, 9.3]) steel.bar(at(0, x), at(1, x), 0.07, 0.24);
  for (let i = 1; i <= steps; i++) {
    const [, y, z] = at(i / steps, 0);
    block(steel, 8.2, 9.3, y - 0.05, y, z - 0.3, z);
  }
  rail(steel, [at(0, 9.33), at(1, 9.33)], lean, 2.6, 1);
  block(steel, 8.0, 9.35, ROOF - 0.12, ROOF - 0.01, z1 - 0.1, z1 + 1.1);
  // Roof terrace.
  block(wood, -7.9, 7.9, ROOF, ROOF + 0.06, FRONT - 0.15, BACK - 0.15);
  const top = ROOF + 0.06;
  rail(
    steel,
    [
      [8, top, 12.6],
      [8, top, BACK - 0.1],
      [-8, top, BACK - 0.1],
      [-8, top, FRONT - 0.2],
      [8, top, FRONT - 0.2],
      [8, top, 11.3],
    ],
    lean,
  );
  PARASOLS.forEach((x, i) => {
    parasol(kit, i === 1 ? accent : white, x, i === 1 ? 9.6 : 6.4, top);
    if (lean) return;
    // A table with two benches under each.
    const z = i === 1 ? 9.6 : 6.4;
    block(white, x - 0.55, x + 0.55, top + 0.72, top + 0.77, z - 0.4, z + 0.4);
    for (const s of [-1, 1])
      block(accent, x - 0.55, x + 0.55, top, top + 0.45, z + s * 0.75 - 0.18, z + s * 0.75 + 0.18);
  });
}

function middle(kit: Kit, team: number): void {
  const { back, mark } = TEAMS[team]!;
  const shell = kit.of(paint(linear(back), 0.35, 0.15));
  const accent = kit.of(paint(linear(mark), 0.5));
  const white = kit.of(WHITE);
  block(shell, -8, 8, 0, 6.6, FRONT + 0.3, BACK);
  block(white, -8.08, 8.08, 3.45, 3.95, FRONT - 0.5, BACK + 0.05);
  block(white, -8.08, 8.08, 6.6, ROOF, FRONT - 0.3, BACK + 0.05);
  const glass = kit.of(PANE);
  panel(glass, [0, 1.9, FRONT + 0.28], [0, 0, -1], 15.4, 3.1);
  panel(glass, [0, 5.3, FRONT + 0.28], [0, 0, -1], 15.4, 2.65);
  for (const s of [-1, 1]) signAt(kit, [s * 8.02, 5.15, 8.6], [s, 0, 0], 8, 1, Print.team(team));
  block(kit.of(TIMBER), -8, 8, -0.5, 0.35, 0, FRONT + 0.25);
  accent.facing(
    [
      [-7.4, 2.75, FRONT - 1.7],
      [7.4, 2.75, FRONT - 1.7],
      [7.4, 3.3, FRONT],
      [-7.4, 3.3, FRONT],
    ],
    [0, 1, 0],
  );
  kit.of(STEEL).bar([8.75, 0, 3.4], [8.75, ROOF, 11.4], 1.1, 0.2);
  for (const [i, x] of PARASOLS.entries()) {
    const z = i === 1 ? 9.6 : 6.4;
    for (let k = 0; k < 4; k++) {
      const p = (j: number): V3 => [
        x + [1.3, 0, -1.3, 0][j % 4]!,
        ROOF + 2.2,
        z + [0, -1.3, 0, 1.3][j % 4]!,
      ];
      white.facing([p(k), p(k + 1), [x, ROOF + 2.65, z]], [0, 1, 0]);
    }
  }
}

function far(kit: Kit, team: number): void {
  const shell = kit.of(paint(linear(TEAMS[team]!.back), 0.35, 0.15));
  shell.box([0, 3.3, 8.35], [16.1, 6.6, 9.7], false);
  const white = kit.of(WHITE);
  white.box([0, ROOF - 0.17, 8.05], [16.2, 0.34, 10.3], false);
  white.box([0, 3.7, 7.95], [16.16, 0.5, 10.5], false);
  panel(kit.of(PANE), [0, 2.4, 3.18], [0, 0, -1], 15.4, 2.1);
}

export const hospitality = (team: number): Model => ({
  levels: [
    { to: 140, build: (kit) => near(kit, team) },
    { to: 400, build: (kit) => middle(kit, team) },
    { to: 3000, build: (kit) => far(kit, team) },
  ],
});

const EAVE = 2.5;
const PEAK = 5.6;
const HALF = 4.9;

/** Corner i of the square at half width `w`, height `y`, the middle at z = 5. */
const corner = (i: number, w: number, y: number): V3 => {
  const [x, z] = (
    [
      [1, -1],
      [-1, -1],
      [-1, 1],
      [1, 1],
    ] as const
  )[i % 4]!;
  return [x * w, y, 5 + z * w];
};

/** The roof's sweep: it hangs in from the eaves and runs up steeply into the peak. */
function roof(kit: Kit, rows: number, under: boolean): void {
  const cloth = kit.of(FABRIC);
  const at = (i: number, r: number): V3 => {
    const t = r / rows;
    return corner(i, HALF * (1 - t) + 0.08 * t, EAVE + (PEAK - EAVE) * Math.pow(t, 1.9));
  };
  for (let i = 0; i < 4; i++)
    for (let r = 0; r < rows; r++) {
      const quad = [at(i, r), at(i + 1, r), at(i + 1, r + 1), at(i, r + 1)];
      cloth.facing(quad, [0, 1, 0]);
      if (under) cloth.facing(quad, [0, -1, 0]);
    }
}

function tent(kit: Kit): void {
  const { lean } = kit;
  const cloth = kit.of(FABRIC);
  const steel = kit.of(STEEL);
  roof(kit, lean ? 3 : 7, !lean);
  steel.bar([0, PEAK, 5], [0, PEAK + 0.45, 5], 0.09);
  cloth.lathe(
    [0, PEAK - 0.12, 5],
    [
      [0, 0.22],
      [0.3, 0],
    ],
    6,
  );
  // Valance with scallops under the eaves.
  const scallops = lean ? 4 : 10;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corner(i, HALF, EAVE), corner(i + 1, HALF, EAVE)];
    const out: V3 = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2 - 5];
    const along = (t: number, drop: number): V3 => [
      a[0] + (b[0] - a[0]) * t,
      EAVE - drop,
      a[2] + (b[2] - a[2]) * t,
    ];
    for (let k = 0; k < scallops; k++) {
      const [t, u] = [k / scallops, (k + 1) / scallops];
      cloth.facing([along(t, 0), along(u, 0), along(u, 0.18), along(t, 0.18)], out);
      cloth.facing([along(t, 0.18), along(u, 0.18), along((t + u) / 2, 0.38)], out);
    }
    steel.bar(a, b, 0.07);
  }
  for (let i = 0; i < 4; i++) {
    const top = corner(i, HALF, EAVE);
    steel.bar([top[0], -0.5, top[2]], top, 0.1);
    if (lean) continue;
    block(
      kit.of(DARK_CAST),
      top[0] - 0.22,
      top[0] + 0.22,
      -0.5,
      0.09,
      top[2] - 0.22,
      top[2] + 0.22,
    );
    const wire = kit.of(WIRE);
    const [sx, sz] = [Math.sign(top[0]), Math.sign(top[2] - 5)];
    wire.line([top, [top[0] + sx * 0.6, 0, top[2]]], 0.012);
    wire.line([top, [top[0], 0, top[2] + sz * 0.6]], 0.012);
  }
  // The back is closed, with a seam at every bay, and a floor of boards.
  const wall: V3[] = [
    [-4.8, 0, 9.86],
    [4.8, 0, 9.86],
    [4.8, EAVE - 0.38, 9.86],
    [-4.8, EAVE - 0.38, 9.86],
  ];
  cloth.facing(wall, [0, 0, -1]);
  cloth.facing(wall, [0, 0, 1]);
  if (!lean)
    for (const x of [-2.4, 0, 2.4]) {
      panel(steel, [x, 1.06, 9.845], [0, 0, -1], 0.03, 2.12);
      panel(steel, [x, 1.06, 9.875], [0, 0, 1], 0.03, 2.12);
    }
  block(kit.of(TIMBER), -4.75, 4.75, -0.5, 0.07, 0.25, 9.75);
}

export const TENT: Model = {
  levels: [
    { to: 150, build: tent },
    {
      to: 3000,
      build: (kit) => {
        roof(kit, 2, false);
        const cloth = kit.of(FABRIC);
        cloth.facing(
          [
            [-4.8, 0, 9.86],
            [4.8, 0, 9.86],
            [4.8, EAVE, 9.86],
            [-4.8, EAVE, 9.86],
          ],
          [0, 0, -1],
        );
        for (let i = 0; i < 4; i++) {
          const top = corner(i, HALF, EAVE);
          kit.of(DARK).bar([top[0], 0, top[2]], top, 0.16);
        }
      },
    },
  ],
};
