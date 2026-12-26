/** What stands about behind the garages: a technical container, slicks on trolleys, a forklift and scooters. */
import type { P2 } from "@vektor/shell/shape";
import {
  CLADDING,
  DARK,
  DARK_CAST,
  type Kit,
  line,
  type Model,
  ORANGE,
  RED,
  STEEL,
  WHITE,
} from "../kit";
import { across, block, panel, RUBBER, wheel } from "./paddock-parts";

const CABLE = line([0.012, 0.012, 0.012]);

/** A 20 foot container with doors and louvres, its generator beside it and the cables between. */
function container(kit: Kit): void {
  const { lean } = kit;
  const skin = kit.of(CLADDING);
  const frame = kit.of(WHITE);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const x0 = -4.6;
  const x1 = 1.45;
  block(skin, x0 + 0.06, x1 - 0.06, 0.2, 2.66, 0.06, 2.38);
  // Corner posts and the rails above and below stand proud of the sheet.
  for (const x of [x0, x1 - 0.14])
    for (const z of [0, 2.3]) block(frame, x, x + 0.14, 0.08, 2.76, z, z + 0.14);
  for (const y of [0.14, 2.7]) {
    for (const z of [0.01, 2.31])
      block(frame, x0 + 0.14, x1 - 0.14, y - 0.06, y + 0.05, z, z + 0.12);
    for (const x of [x0 + 0.01, x1 - 0.13])
      block(frame, x, x + 0.12, y - 0.06, y + 0.05, 0.14, 2.3);
  }
  for (const x of [x0 + 0.2, x1 - 0.2])
    block(kit.of(DARK_CAST), x - 0.25, x + 0.25, -0.5, 0.09, 0.1, 2.34);
  // Two door leaves with locking bars, a louvred vent and a warning plate.
  panel(frame, [-2.9, 1.34, 0.048], [0, 0, -1], 2.2, 2.2);
  panel(dark, [-2.9, 1.34, 0.036], [0, 0, -1], 0.025, 2.2);
  if (!lean)
    for (const x of [-3.7, -3.2, -2.6, -2.1]) {
      block(steel, x - 0.018, x + 0.018, 0.26, 2.42, 0.005, 0.035);
      block(steel, x - 0.02, x + 0.2, 1.1, 1.14, -0.01, 0.005);
    }
  panel(dark, [0.1, 1.55, 0.045], [0, 0, -1], 1.5, 1);
  if (!lean)
    for (let i = 0; i < 6; i++)
      block(steel, -0.65, 0.85, 1.12 + i * 0.16, 1.16 + i * 0.16, 0.005, 0.032);
  panel(kit.of(RED), [0.1, 0.72, 0.045], [0, 0, -1], 0.35, 0.25);
  // Cooling units on the roof with their fans.
  for (const x of [-3.2, -0.6]) {
    block(frame, x - 0.7, x + 0.7, 2.76, 3.16, 0.5, 1.9);
    kit.of(DARK).lathe(
      [x, 3.16, 1.2],
      [
        [0, 0.48],
        [0.05, 0.48],
        [0.05, 0],
      ],
      lean ? 6 : 12,
    );
    if (!lean)
      for (const a of [-0.3, 0, 0.3])
        block(steel, x - 0.45, x + 0.45, 3.218, 3.232, 1.19 + a, 1.21 + a);
  }
  // Generator: canopy on a base frame, grille, exhaust, control flap.
  const gen = kit.of(ORANGE);
  block(dark, 2.2, 4.6, 0, 0.22, 0.4, 1.7);
  block(gen, 2.25, 4.55, 0.22, 1.55, 0.45, 1.65);
  block(frame, 2.2, 4.6, 1.55, 1.64, 0.4, 1.7);
  panel(dark, [2.9, 0.9, 0.438], [0, 0, -1], 1, 0.85);
  panel(steel, [4.05, 1.05, 0.438], [0, 0, -1], 0.55, 0.4);
  panel(dark, [4.562, 0.9, 1.05], [1, 0, 0], 0.9, 0.9);
  if (!lean)
    for (let i = 0; i < 5; i++)
      block(frame, 2.45, 3.35, 0.56 + i * 0.16, 0.59 + i * 0.16, 0.415, 0.43);
  steel.pipe(
    [
      [4.3, 1.6, 1.4],
      [4.3, 2.35, 1.4],
      [4.5, 2.5, 1.4],
    ],
    0.07,
    lean ? 4 : 8,
  );
  if (lean) return;
  const cable = kit.of(CABLE);
  for (const [z, bend] of [
    [0.8, 0.15],
    [1.05, -0.12],
    [1.3, 0.25],
  ] as const)
    cable.line(
      [
        [2.25, 0.4, z],
        [1.95, 0.025, z + bend],
        [1.7, 0.025, z - bend],
        [1.44, 0.3, z],
      ],
      0.025,
    );
}

/** A slick lying on its side; the top one of a stack shows its rim. */
function slick(kit: Kit, x: number, y: number, z: number, top: boolean): void {
  const n = kit.lean ? 8 : 10;
  kit.of(RUBBER).lathe(
    [x, y, z],
    top
      ? [
          [0, 0.3],
          [0.05, 0.36],
          [0.33, 0.36],
          [0.38, 0.3],
          [0.38, 0.23],
        ]
      : [
          [0, 0.31],
          [0.07, 0.36],
          [0.31, 0.36],
          [0.38, 0.31],
        ],
    n,
  );
  if (!top) return;
  kit.of(STEEL).lathe(
    [x, y, z],
    [
      [0.38, 0.23],
      [0.33, 0.17],
      [0.36, 0],
    ],
    n,
  );
}

function tyreStack(kit: Kit): void {
  const { lean } = kit;
  const frame = kit.of(DARK);
  for (let i = 0; i < 4; i++) {
    const x = -1.65 + i * 1.1;
    block(frame, x - 0.42, x + 0.42, 0.12, 0.18, 0.75, 1.6);
    for (const s of [-0.36, 0.36]) {
      if (!lean) block(frame, x + s - 0.05, x + s + 0.05, 0, 0.12, 0.76, 1.58);
      frame.bar([x + s, 0.18, 1.6], [x + s, 1.75, 1.6], 0.05);
    }
    for (let k = 0; k < (lean ? 2 : 4); k++)
      slick(kit, x, 0.19 + k * (lean ? 0.7 : 0.39), 1.18, k === (lean ? 1 : 3));
  }
  const steel = kit.of(STEEL);
  for (const x of [-2.3, 2.3])
    for (const z of [0.2, 2.2]) steel.bar([x, -0.3, z], [x, z < 1 ? 2.35 : 2.55, z], 0.07);
  const roof = kit.of(WHITE);
  const corners = [
    [-2.4, 2.35, 0.1],
    [2.4, 2.35, 0.1],
    [2.4, 2.56, 2.3],
    [-2.4, 2.56, 2.3],
  ] as const;
  roof.facing(corners, [0, 1, 0]);
  roof.facing(corners, [0, -1, 0]);
  panel(kit.of(RED), [0, 2.28, 0.09], [0, 0, -1], 4.8, 0.14);
}

/** Counterbalance truck with its forks towards the front. */
function forklift(kit: Kit): void {
  const { lean } = kit;
  const body = kit.of(ORANGE);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const rubber = kit.of(RUBBER);
  const side: readonly P2[] = [
    [1.3, 0.25],
    [2.7, 0.25],
    [2.95, 0.55],
    [2.95, 1.15],
    [2.75, 1.35],
    [2.1, 1.35],
    [1.95, 0.95],
    [1.3, 0.95],
  ];
  across(body, side, -0.6, 0.6);
  // Forks, their carriage and the two mast rails.
  for (const x of [-0.3, 0.3]) {
    block(steel, x - 0.07, x + 0.07, 0.04, 0.09, 0, 1.05);
    block(steel, x - 0.07, x + 0.07, 0.04, 0.75, 1.05, 1.11);
  }
  for (const y of [0.3, 0.65]) block(dark, -0.5, 0.5, y - 0.05, y + 0.05, 1.12, 1.17);
  for (const x of [-0.42, 0.42]) {
    block(dark, x - 0.05, x + 0.05, 0.12, 2.35, 1.18, 1.3);
    steel.bar([x * 0.6, 0.3, 1.24], [x * 0.6, 1.9, 1.24], 0.05);
  }
  block(dark, -0.47, 0.47, 2.25, 2.35, 1.19, 1.29);
  // Overhead guard over the seat.
  for (const x of [-0.55, 0.55]) {
    dark.bar([x, 0.95, 1.4], [x, 2.15, 1.55], 0.06);
    dark.bar([x, 1.3, 2.55], [x, 2.15, 2.45], 0.06);
    dark.bar([x, 2.15, 1.55], [x, 2.15, 2.45], 0.06);
  }
  for (let i = 0; i < (lean ? 2 : 6); i++) {
    const z = 1.55 + i * (lean ? 0.9 : 0.18);
    block(dark, -0.55, 0.55, 2.16, 2.19, z - 0.03, z + 0.03);
  }
  block(dark, -0.24, 0.24, 0.95, 1.12, 1.9, 2.3);
  block(dark, -0.24, 0.24, 1.3, 1.75, 2.24, 2.34);
  if (!lean) {
    dark.bar([0, 0.95, 1.45], [0, 1.4, 1.65], 0.07);
    kit.of(RED).box([0.45, 2.26, 2.45], [0.12, 0.13, 0.12]);
    for (const x of [-0.45, 0.45]) panel(steel, [x, 1.15, 2.962], [0, 0, 1], 0.14, 0.1);
    for (const x of [-0.61, 0.61]) panel(dark, [x, 0.62, 2.45], [Math.sign(x), 0, 0], 0.55, 0.28);
  }
  for (const s of [-1, 1]) {
    wheel(rubber, steel, [s * 0.66, 0.36, 1.55], [0.36, 0.28], [s, 0, 0], lean ? 8 : 16);
    wheel(rubber, steel, [s * 0.56, 0.27, 2.6], [0.27, 0.22], [s, 0, 0], lean ? 8 : 14);
  }
}

/** One scooter, its front wheel towards -z. */
function scooter(kit: Kit, x: number, i: number): void {
  const { lean } = kit;
  const body = kit.of([RED, WHITE, ORANGE, WHITE][i % 4]!);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const shield: readonly P2[] = [
    [0.35, 0.3],
    [0.62, 0.3],
    [0.52, 1.02],
    [0.42, 1.02],
  ];
  across(body, shield, x - 0.2, x + 0.2);
  const tail: readonly P2[] = [
    [0.98, 0.24],
    [1.55, 0.4],
    [1.75, 0.72],
    [1.08, 0.74],
  ];
  across(body, tail, x - 0.19, x + 0.19);
  block(dark, x - 0.17, x + 0.17, 0.22, 0.3, 0.55, 1.05);
  block(dark, x - 0.14, x + 0.14, 0.74, 0.83, 1.08, 1.7);
  steel.bar([x, 0.22, 0.24], [x, 1.12, 0.5], 0.06);
  dark.bar([x - 0.34, 1.12, 0.5], [x + 0.34, 1.12, 0.5], 0.04);
  if (!lean) {
    panel(kit.of(WHITE), [x, 0.9, 0.415], [0, 0, -1], 0.13, 0.13);
    steel.bar([x - 0.13, 0.25, 0.85], [x - 0.27, 0, 0.9], 0.03);
  }
  for (const z of [0.22, 1.5])
    wheel(dark, lean ? null : steel, [x, 0.22, z], [0.22, 0.12], [1, 0, 0], lean ? 6 : 9);
}

const small = (near: (kit: Kit) => void, far: (kit: Kit) => void): Model => ({
  levels: [
    { to: 110, build: near },
    { to: 500, build: far },
  ],
});

export const CONTAINER = small(container, (kit) => {
  block(kit.of(CLADDING), -4.6, 1.45, 0, 2.76, 0, 2.44);
  block(kit.of(WHITE), -3.9, 0.1, 2.76, 3.16, 0.5, 1.9);
  block(kit.of(ORANGE), 2.2, 4.6, 0, 1.64, 0.4, 1.7);
});

export const TYRE_STACK = small(tyreStack, (kit) => {
  const rubber = kit.of(RUBBER);
  for (let i = 0; i < 4; i++) {
    const x = -1.65 + i * 1.1;
    block(rubber, x - 0.34, x + 0.34, 0.1, 1.74, 0.84, 1.52);
  }
  const roof = kit.of(WHITE);
  roof.facing(
    [
      [-2.4, 2.35, 0.1],
      [2.4, 2.35, 0.1],
      [2.4, 2.56, 2.3],
      [-2.4, 2.56, 2.3],
    ],
    [0, 1, 0],
  );
  const steel = kit.of(STEEL);
  for (const x of [-2.3, 2.3]) steel.bar([x, 0, 1.2], [x, 2.45, 1.2], 0.08);
});

export const FORKLIFT = small(forklift, (kit) => {
  block(kit.of(ORANGE), -0.6, 0.6, 0.25, 1.35, 1.3, 2.95);
  const dark = kit.of(DARK);
  for (const x of [-0.42, 0.42]) block(dark, x - 0.06, x + 0.06, 0, 2.35, 1.15, 1.3);
  block(dark, -0.55, 0.55, 2.1, 2.2, 1.5, 2.5);
  block(dark, -0.75, 0.75, 0, 0.55, 1.4, 1.75);
  block(kit.of(STEEL), -0.4, 0.4, 0.04, 0.09, 0, 1.1);
});

const SCOOTERS = Array.from({ length: 8 }, (_, i) => -3.15 + i * 0.9);

export const SCOOTER_ROW = small(
  (kit) => SCOOTERS.forEach((x, i) => scooter(kit, x, i)),
  (kit) => {
    SCOOTERS.forEach((x, i) =>
      kit.of([RED, WHITE, ORANGE, WHITE][i % 4]!).box([x, 0.55, 1.08], [0.36, 0.5, 1.25], false),
    );
    // Their wheels as one shadow under the row.
    kit.of(DARK).box([0, 0.15, 0.9], [6.7, 0.3, 1.5], false);
  },
);
