/** Race transporters: a tractor with a sleeper cab and a 13.5 m box trailer, 16.5 m in all. The cab looks along -z. */
import type { P2 } from "@vektor/shell/shape";
import { Print, TEAMS } from "../brands";
import { DARK, type Kit, type Model, paint, PANE, RED, STEEL } from "../kit";
import { across, block, linear, panel, signAt, wheel } from "./paddock-parts";

const AXLES: readonly number[] = [1.45, 4.95, 11.9, 13.2, 14.5];
const RADIUS = 0.52;
/** The cab seen from the side. */
const CAB: readonly P2[] = [
  [0.1, 1.06],
  [0.1, 1.98],
  [0.34, 3.12],
  [0.55, 3.45],
  [1.1, 3.72],
  [2.45, 3.96],
  [2.45, 1.06],
];

function near(kit: Kit, team: number): void {
  const { back, mark } = TEAMS[team]!;
  const body = kit.of(paint(linear(back), 0.3, 0.1));
  const trim = kit.of(paint(linear(mark), 0.35, 0.1));
  const dark = kit.of(DARK);
  const steel = kit.of(STEEL);
  const glass = kit.of(PANE);
  const { lean } = kit;

  across(body, CAB, -1.24, 1.24);
  // Windscreen on the slant, the visor over it, the grille under it.
  glass.face([
    [1.12, 2.1, 0.105],
    [-1.12, 2.1, 0.105],
    [-1.12, 3.05, 0.305],
    [1.12, 3.05, 0.305],
  ]);
  block(dark, -1.2, 1.2, 3.12, 3.2, 0.16, 0.42);
  panel(dark, [0, 1.55, 0.085], [0, 0, -1], 1.7, 0.72);
  if (!lean)
    for (let i = 0; i < 5; i++)
      block(steel, -0.8, 0.8, 1.26 + i * 0.14, 1.29 + i * 0.14, 0.05, 0.075);
  panel(trim, [0, 1.99, 0.085], [0, 0, -1], 2.2, 0.08);
  // Bumper with step and lamps.
  block(dark, -1.25, 1.25, 0.45, 1.02, 0, 0.4);
  for (const x of [-0.95, 0.95]) {
    panel(steel, [x, 0.78, -0.01], [0, 0, -1], 0.34, 0.2);
    if (!lean) panel(steel, [x, 0.55, -0.01], [0, 0, -1], 0.18, 0.08);
  }
  panel(steel, [0, 0.66, -0.01], [0, 0, -1], 0.52, 0.13);

  for (const s of [-1, 1]) {
    const x = s * 1.252;
    const out = [s, 0, 0] as const;
    // Side window, door seam, handle, the sleeper's window.
    const pane: [number, number, number][] = [
      [x, 2.15, 0.42],
      [x, 3.0, 0.6],
      [x, 3.0, 1.35],
      [x, 2.15, 1.35],
    ];
    glass.facing(pane, out);
    panel(glass, [x, 2.95, 2.0], out, 0.45, 0.3);
    if (!lean) {
      panel(dark, [x, 1.95, 1.47], out, 0.025, 1.7);
      panel(dark, [x, 1.95, 0.3], out, 0.025, 1.7);
      panel(steel, [s * 1.265, 1.98, 1.25], out, 0.2, 0.06);
      block(steel, s * 1.0 - 0.22, s * 1.0 + 0.22, 0.62, 0.68, 0.4, 0.8);
    }
    panel(trim, [x, 1.3, 1.95], out, 0.9, 0.16);
    // Mirrors on arms.
    steel.bar([s * 1.2, 2.85, 0.4], [s * 1.46, 2.75, 0.18], 0.04);
    block(dark, s * 1.46 - 0.07, s * 1.46 + 0.07, 2.2, 2.75, 0.12, 0.24);
    // Fuel tank, mudguards.
    block(steel, s * 0.92 - 0.26, s * 0.92 + 0.26, 0.45, 0.98, 2.4, 3.9);
    for (const z of AXLES.slice(1)) {
      const arc: [number, number][] = [
        [z - 0.62, 0.62],
        [z - 0.38, 1.1],
        [z + 0.38, 1.1],
        [z + 0.62, 0.62],
      ];
      for (let i = 1; i < arc.length; i++)
        dark.bar(
          [s * 1.04, arc[i - 1]![1], arc[i - 1]![0]],
          [s * 1.04, arc[i]![1], arc[i]![0]],
          0.4,
          0.04,
        );
    }
    // Trailer side: stripes, the team's sign, the skirt and the corner rails.
    const side = s * 1.262;
    panel(trim, [side, 1.55, 9.67], out, 13.2, 0.2);
    panel(trim, [side, 1.77, 9.67], out, 13.2, 0.07);
    signAt(kit, [side, 2.9, 9.67], out, 9.6, 1.2, Print.team(team));
    block(dark, s * 1.2 - 0.025, s * 1.2 + 0.025, 0.55, 1.19, 6.3, 11.1);
    for (const y of [1.23, 3.97])
      block(steel, s * 1.245 - 0.025, s * 1.245 + 0.025, y - 0.04, y + 0.04, 2.96, 16.39);
    if (!lean) {
      for (const z of [2.97, 16.38])
        block(steel, s * 1.245 - 0.03, s * 1.245 + 0.03, 1.27, 3.93, z - 0.03, z + 0.03);
      // Lockers in the skirt and marker lamps.
      for (const z of [7.6, 9.1]) panel(steel, [s * 1.232, 0.87, z], out, 0.03, 0.5);
      for (const z of [5.5, 10.5, 15.6]) panel(steel, [side, 1.34, z], out, 0.14, 0.05);
      // Landing leg.
      block(steel, s * 0.85 - 0.07, s * 0.85 + 0.07, 0.12, 1.2, 5.93, 6.07);
      block(dark, s * 0.85 - 0.16, s * 0.85 + 0.16, 0.04, 0.12, 5.84, 6.16);
    }
    for (const z of AXLES)
      wheel(dark, steel, [s * 1.05, RADIUS, z], [RADIUS, 0.36], out, lean ? 8 : 16);
  }
  // Exhaust behind the cab and the chassis.
  steel.pipe(
    [
      [0.95, 0.8, 2.68],
      [0.95, 4.0, 2.68],
    ],
    0.09,
    lean ? 4 : 8,
  );
  block(dark, -0.55, 0.55, 0.7, 1.02, 0.4, 5.9);
  block(dark, -0.6, 0.6, 0.75, 1.18, 5.9, 15.9);

  block(body, -1.25, 1.25, 1.2, 4, 2.95, 16.4);
  // Rear doors, their bars, the folded tail lift, lamps and the underrun bar.
  const rear = 16.412;
  panel(dark, [0, 2.7, rear], [0, 0, 1], 0.03, 2.5);
  if (!lean)
    for (const x of [-0.75, -0.35, 0.35, 0.75])
      block(steel, x - 0.02, x + 0.02, 2.3, 3.9, 16.4, 16.45);
  block(steel, -1.2, 1.2, 0.8, 2.22, 16.45, 16.5);
  if (!lean)
    for (let i = 0; i < 4; i++)
      block(dark, -1.15, 1.15, 0.95 + i * 0.34, 0.99 + i * 0.34, 16.5, 16.512);
  block(dark, -1.2, 1.2, 0.48, 0.6, 16.2, 16.3);
  const red = kit.of(RED);
  for (const x of [-0.95, 0.95]) panel(red, [x, 0.7, 16.31], [0, 0, 1], 0.4, 0.14);
}

function middle(kit: Kit, team: number): void {
  const { back, mark } = TEAMS[team]!;
  const body = kit.of(paint(linear(back), 0.3, 0.1));
  const trim = kit.of(paint(linear(mark), 0.35, 0.1));
  const dark = kit.of(DARK);
  across(body, CAB, -1.24, 1.24);
  block(body, -1.25, 1.25, 1.2, 4, 2.95, 16.45);
  kit.of(PANE).face([
    [1.12, 2.1, 0.09],
    [-1.12, 2.1, 0.09],
    [-1.12, 3.05, 0.29],
    [1.12, 3.05, 0.29],
  ]);
  block(dark, -1.25, 1.25, 0.45, 1.02, 0, 0.4);
  block(dark, -0.6, 0.6, 0.7, 1.19, 0.4, 15.9);
  for (const s of [-1, 1]) {
    const out = [s, 0, 0] as const;
    panel(trim, [s * 1.27, 1.6, 9.7], out, 13.2, 0.3);
    signAt(kit, [s * 1.27, 2.9, 9.7], out, 9.6, 1.2, Print.team(team));
    panel(kit.of(PANE), [s * 1.262, 2.6, 0.95], out, 0.8, 0.8);
    for (const [z0, z1] of [
      [0.95, 1.95],
      [4.45, 5.45],
      [11.4, 15],
    ] as const)
      block(dark, s * 1.05 - 0.18, s * 1.05 + 0.18, 0, 1.04, z0, z1);
  }
}

function far(kit: Kit, team: number): void {
  const body = kit.of(paint(linear(TEAMS[team]!.back), 0.3, 0.1));
  body.box([0, 2.6, 9.7], [2.5, 2.8, 13.5], false);
  body.box([0, 2.45, 1.3], [2.48, 2.8, 2.35], false);
  kit.of(DARK).box([0, 0.6, 8.2], [2.3, 1.2, 15], false);
}

export const truck = (team: number): Model => ({
  levels: [
    { to: 120, build: (kit) => near(kit, team) },
    { to: 350, build: (kit) => middle(kit, team) },
    { to: 3000, build: (kit) => far(kit, team) },
  ],
});
