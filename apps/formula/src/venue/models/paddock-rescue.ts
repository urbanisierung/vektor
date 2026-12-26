/** The emergency van and the crane tractor behind the walls. Both stand side-on: their fronts point along +x. */
import type { P2, V3 } from "@vektor/shell/shape";
import { DARK, type Kit, type Model, ORANGE, paint, PANE, RED, STEEL, WHITE, WIRE } from "../kit";
import { block, deep, panel, RUBBER, wheel } from "./paddock-parts";

const YELLOW = paint([0.82, 0.55, 0.01], 0.4);
const BLUE = paint([0.012, 0.07, 0.55], 0.15, 0.1);

/** Both flanks of a body between z0 and z1: where a detail lies on each and which way it looks. */
const flanks = (z0: number, z1: number) =>
  [
    [z0, -1],
    [z1, 1],
  ] as const;

const NOSE: readonly P2[] = [
  [1.25, 0.45],
  [3.1, 0.45],
  [3.1, 1.12],
  [2.9, 1.3],
  [2.35, 2.22],
  [2.05, 2.45],
  [1.25, 2.45],
];

function ambulance(kit: Kit): void {
  const { lean } = kit;
  const white = kit.of(WHITE);
  const glass = kit.of(PANE);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const red = kit.of(RED);
  const yellow = kit.of(YELLOW);
  deep(white, NOSE, 0.07, 2.13);
  block(white, -3.1, 1.22, 0.55, 2.75, 0, 2.2);
  block(dark, -2.9, 2.9, 0.38, 0.55, 0.2, 2);
  // Windscreen on the slant.
  const screen: V3[] = [
    [2.875, 1.4, 0.17],
    [2.875, 1.4, 2.03],
    [2.4, 2.19, 2.03],
    [2.4, 2.19, 0.17],
  ];
  glass.facing(
    screen.map(([x, y, z]): V3 => [x + 0.014, y + 0.008, z]),
    [1, 0.6, 0],
  );
  // Bumpers, grille, head and tail lamps.
  block(dark, 3.05, 3.16, 0.4, 0.68, 0.05, 2.15);
  block(dark, -3.18, -3.06, 0.4, 0.62, 0.05, 2.15);
  panel(dark, [3.112, 0.9, 1.1], [1, 0, 0], 0.9, 0.3);
  for (const z of [0.36, 1.84]) {
    panel(steel, [3.112, 0.95, z], [1, 0, 0], 0.3, 0.2);
    panel(red, [-3.112, 0.95, z], [-1, 0, 0], 0.18, 0.4);
  }
  // Rear doors.
  panel(dark, [-3.112, 1.65, 1.1], [-1, 0, 0], 0.025, 1.9);
  for (const z of [0.6, 1.6]) panel(glass, [-3.112, 2.0, z], [-1, 0, 0], 0.55, 0.5);
  panel(red, [-3.112, 1.4, 1.1], [-1, 0, 0], 1.9, 0.22);

  for (const [face, s] of flanks(0, 2.2)) {
    const out: V3 = [0, 0, s];
    const z = face + s * 0.012;
    // Blocks of red and yellow along the flank.
    for (let i = 0; i < 6; i++)
      panel(i % 2 ? yellow : red, [-2.7 + i * 0.7, 1.06, z], out, 0.7, 0.42);
    panel(red, [-1.0, 1.5, z], out, 4.2, 0.1);
    panel(glass, [-2.1, 2.15, z], out, 0.95, 0.55);
    panel(glass, [0.45, 2.15, z], out, 0.8, 0.55);
    const cab = face === 0 ? 0.07 : 2.13;
    const cz = cab + s * 0.012;
    const window: V3[] = [
      [1.4, 1.5, cz],
      [2.62, 1.5, cz],
      [2.2, 2.2, cz],
      [1.4, 2.2, cz],
    ];
    glass.facing(window, out);
    panel(red, [2.15, 1.06, cz], out, 1.6, 0.42);
    if (!lean) {
      // Sliding door seams, handles, mirrors, marker lamps.
      for (const x of [-0.8, 0.95]) panel(dark, [x, 1.95, face + s * 0.022], out, 0.025, 1.4);
      panel(steel, [0.75, 1.68, face + s * 0.024], out, 0.16, 0.06);
      panel(dark, [1.35, 1.6, cz + s * 0.01], out, 0.025, 1.5);
      steel.bar([2.55, 1.55, cab], [2.7, 1.55, cab + s * 0.24], 0.04);
      block(dark, 2.66, 2.76, 1.45, 1.85, cab + s * 0.24 - 0.07, cab + s * 0.24 + 0.07);
      for (const x of [-2.9, 1.0]) panel(steel, [x, 2.62, z], out, 0.18, 0.08);
    }
    for (const x of [-2.0, 2.2]) {
      // Arch behind, wheel in front of it.
      deep(
        dark,
        [
          [x - 0.5, 0.45],
          [x + 0.5, 0.45],
          [x + 0.42, 0.72],
          [x + 0.2, 0.9],
          [x - 0.2, 0.9],
          [x - 0.42, 0.72],
        ],
        face + s * 0.018 - 0.004,
        face + s * 0.018 + 0.004,
      );
      wheel(kit.of(RUBBER), steel, [x, 0.38, face - s * 0.08], [0.38, 0.26], out, lean ? 8 : 16);
    }
  }
  // Lamp bar over the cab and two lamps at the back.
  const blue = kit.of(BLUE);
  block(dark, 0.55, 0.95, 2.75, 2.8, 0.25, 1.95);
  block(blue, 0.57, 0.93, 2.8, 2.93, 0.28, 0.88);
  block(white, 0.59, 0.91, 2.8, 2.9, 0.88, 1.32);
  block(blue, 0.57, 0.93, 2.8, 2.93, 1.32, 1.92);
  for (const z of [0.15, 1.75]) block(blue, -3.05, -2.8, 2.75, 2.87, z, z + 0.3);
  block(white, -2, -0.6, 2.75, 2.92, 0.6, 1.6);
}

function ambulanceFar(kit: Kit): void {
  const white = kit.of(WHITE);
  block(white, -3.1, 1.25, 0.45, 2.75, 0, 2.2);
  block(white, 1.25, 3.1, 0.45, 2.1, 0.07, 2.13);
  const red = kit.of(RED);
  for (const [face, s] of flanks(0, 2.2))
    panel(red, [-0.95, 1.1, face + s * 0.02], [0, 0, s], 4.2, 0.45);
  kit.of(BLUE).box([0.75, 2.84, 1.1], [0.4, 0.18, 1.7]);
  kit.of(DARK).box([0.1, 0.22, 1.1], [5.2, 0.44, 2.24]);
}

/** The boom from its pivot at the back up to its head; the inner part is half out. */
const PIVOT: V3 = [-2.7, 2.15, 1.75];
const ELBOW: V3 = [1.2, 3.85, 1.75];
const HEAD: V3 = [3.55, 4.88, 1.75];

function recovery(kit: Kit): void {
  const { lean } = kit;
  const orange = kit.of(ORANGE);
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const glass = kit.of(PANE);
  // Frame, engine hood, counterweight and fenders.
  block(orange, -3.0, 2.9, 0.75, 1.45, 0.5, 2.0);
  block(dark, -3.45, -3.0, 0.7, 1.7, 0.35, 2.15);
  block(orange, -3.0, -1.2, 1.45, 2.0, 0.55, 1.4);
  panel(dark, [-2.1, 1.72, 0.538], [0, 0, -1], 1.4, 0.35);
  block(orange, 2.9, 3.3, 0.85, 1.25, 0.45, 2.05);
  // Cab on the viewer's side.
  block(orange, -0.7, 1.15, 1.45, 1.85, 0.05, 1.15);
  block(glass, -0.66, 1.11, 1.85, 2.85, 0.09, 1.11);
  block(orange, -0.74, 1.19, 2.85, 2.99, 0.01, 1.19);
  for (const x of [-0.69, 0.2, 1.14])
    for (const z of [0.07, 1.13]) steel.bar([x, 1.85, z], [x, 2.85, z], 0.07);
  if (!lean) {
    panel(steel, [0.0, 1.67, 0.038], [0, 0, -1], 0.18, 0.06);
    for (const y of [0.55, 0.95]) block(steel, -0.45, 0.35, y - 0.03, y + 0.03, 0, 0.45);
    for (const x of [-0.47, 0.37]) steel.bar([x, 0.52, 0.04], [x, 1.45, 0.45], 0.05);
  }
  const beacon = kit.of(YELLOW);
  beacon.box([-0.3, 3.08, 0.6], [0.18, 0.18, 0.18]);
  // Boom: pivot tower, outer and inner section, the ram under it.
  block(orange, -2.95, -2.45, 1.45, 2.25, 1.45, 2.05);
  orange.bar(PIVOT, ELBOW, 0.42, 0.52, true);
  steel.bar([0.9, 3.72, 1.75], [3.45, 4.84, 1.75], 0.28, 0.34, true);
  dark.bar([-0.6, 1.4, 1.75], [-0.15, 2.95, 1.75], 0.2, 0.2);
  steel.bar([-0.38, 2.2, 1.75], [-0.15, 3.0, 1.75], 0.12);
  dark.box(HEAD, [0.3, 0.34, 0.46]);
  // Chains to a hook block that hangs free.
  const wire = kit.of(WIRE);
  for (const z of [1.62, 1.88])
    wire.line(
      [
        [HEAD[0] + 0.1, HEAD[1], z],
        [HEAD[0] + 0.1, 2.7, z],
      ],
      0.022,
    );
  dark.box([HEAD[0] + 0.1, 2.6, 1.75], [0.24, 0.24, 0.34]);
  wire.line(
    [
      [3.65, 2.48, 1.75],
      [3.65, 2.28, 1.75],
      [3.52, 2.18, 1.75],
      [3.45, 2.3, 1.75],
    ],
    0.03,
  );
  if (!lean)
    for (const x of [3.3, 4.0])
      wire.line(
        [
          [3.65, 2.3, 1.75],
          [x, 1.7, 1.75],
        ],
        0.015,
      );
  // Fenders, then the big tyres with their lugs.
  for (const [face, s] of flanks(0, 2.5)) {
    const out: V3 = [0, 0, s];
    for (const x of [-2.1, 2.1]) {
      const arc: P2[] = [
        [x - 0.92, 0.95],
        [x - 0.5, 1.62],
        [x + 0.5, 1.62],
        [x + 0.92, 0.95],
      ];
      for (let i = 1; i < arc.length; i++)
        dark.bar(
          [arc[i - 1]![0], arc[i - 1]![1], face - s * 0.24],
          [arc[i]![0], arc[i]![1], face - s * 0.24],
          0.5,
          0.06,
        );
      wheel(kit.of(RUBBER), steel, [x, 0.75, face - s * 0.22], [0.75, 0.46], out, lean ? 10 : 20);
      if (lean) continue;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const p: V3 = [x + Math.cos(a) * 0.7, 0.75 + Math.sin(a) * 0.7, face + s * 0.014];
        kit
          .of(RUBBER)
          .bar(
            p,
            [x + Math.cos(a + 0.12) * 0.55, 0.75 + Math.sin(a + 0.12) * 0.55, p[2]],
            0.09,
            0.02,
          );
      }
    }
    // White stripe with red ends.
    const z = s < 0 ? 0.488 : 2.012;
    panel(kit.of(WHITE), [0, 1.12, z], out, 2.2, 0.18);
  }
}

function recoveryFar(kit: Kit): void {
  const orange = kit.of(ORANGE);
  block(orange, -3.4, 3.3, 0.75, 1.6, 0.4, 2.1);
  block(orange, -0.7, 1.15, 1.6, 2.95, 0.05, 1.15);
  orange.bar(PIVOT, HEAD, 0.36, 0.42);
  const rubber = kit.of(RUBBER);
  for (const x of [-2.1, 2.1]) block(rubber, x - 0.7, x + 0.7, 0, 1.45, 0, 2.5);
}

/** Three or four dozen triangles less than the middle level: two boxes and the colour along the flanks. */
function ambulanceSpeck(kit: Kit): void {
  const white = kit.of(WHITE);
  white.box([-0.95, 1.38, 1.1], [4.3, 2.75, 2.2], false);
  white.box([2.15, 1.05, 1.1], [1.9, 2.1, 2.06], false);
  const red = kit.of(RED);
  for (const [face, s] of flanks(0, 2.2))
    panel(red, [-0.95, 1.1, face + s * 0.02], [0, 0, s], 4.2, 0.45);
}

function recoverySpeck(kit: Kit): void {
  const orange = kit.of(ORANGE);
  orange.bar([-3.4, 1.1, 1.25], [3.3, 1.1, 1.25], 1.7, 1.2);
  orange.bar(PIVOT, HEAD, 0.36, 0.42);
  const rubber = kit.of(RUBBER);
  for (const x of [-2.1, 2.1])
    for (const [face, s] of flanks(0, 2.5)) panel(rubber, [x, 0.7, face], [0, 0, s], 1.4, 1.4);
}

const rescue = (
  near: (kit: Kit) => void,
  far: (kit: Kit) => void,
  speck: (kit: Kit) => void,
): Model => ({
  levels: [
    { to: 120, build: near },
    {
      to: 350,
      build: (kit) => {
        far(kit);
        panel(kit.of(PANE), [0.2, 2.3, -0.012], [0, 0, -1], 1.2, 0.6);
      },
    },
    { to: 3000, build: speck },
  ],
});

export const AMBULANCE = rescue(ambulance, ambulanceFar, ambulanceSpeck);
export const RECOVERY = rescue(recovery, recoveryFar, recoverySpeck);
