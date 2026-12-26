/** What stands at the road itself: the teams' stands at the pit wall, the start gantry and its burning lamps. */
import type { V3 } from "@vektor/shell/shape";
import { Print, TEAMS } from "../brands";
import {
  CAST,
  DARK,
  glow,
  type Kit,
  lit,
  type Model,
  paint,
  PANE,
  print,
  STEEL,
  WHITE,
} from "../kit";
import { START_LIGHT } from "../plan";
import { block, disc, front, rear, rgb, sign } from "./pits-parts";

const SCREEN = glow([0.25, 0.7, 1.6]);
const STOOLS = [-1.7, -0.85, 0, 0.85, 1.7];

function stand(kit: Kit, i: number, level: number): void {
  const team = kit.of(paint(rgb(TEAMS[i]!.back), 0.4));
  const dark = kit.of(DARK);
  if (level === 2) {
    block(dark, [-2.5, 2.5], [0, 0.5], [-0.8, 0.8], false);
    block(team, [-2.5, 2.5], [2.7, 3], [-0.85, 0.85]);
    return;
  }
  const lean = kit.lean || level === 1;
  block(dark, [-2.5, 2.5], [-0.5, 0.42], [-0.76, 0.76], false);
  block(kit.of(STEEL), [-2.5, 2.5], [0.42, 0.5], [-0.8, 0.8]);
  for (const x of [-2.4, 2.4])
    for (const z of [-0.74, 0.74]) dark.bar([x, 0.5, z], [x, 2.75, z], 0.07);
  // Canopy: a thin dark deck under a coloured roof, the team's name on both long edges.
  block(dark, [-2.55, 2.55], [2.7, 2.76], [-0.85, 0.85]);
  block(team, [-2.6, 2.6], [2.76, 3.22], [-0.9, 0.9]);
  const shown = kit.of(lit);
  sign(shown, Print.team(i), 0, 2.99, -0.912, 3.4, 0.425);
  sign(shown, Print.team(i), 0, 2.99, 0.912, 3.4, 0.425, true);
  // The desk and its screens, which look at the stools.
  block(kit.of(WHITE), [-2.3, 2.3], [1.2, 1.26], [-0.62, -0.18]);
  front(team, -2.3, 2.3, 0.5, 1.2, -0.6);
  rear(dark, -2.3, 2.3, 0.5, 1.2, -0.588);
  for (let k = 0; k < (lean ? 2 : 7); k++) {
    const wide = lean ? 2.1 : 0.58;
    const x = lean ? (k - 0.5) * 2.2 : (k - 3) * 0.64;
    block(dark, [x - wide / 2, x + wide / 2], [1.34, 1.74], [-0.58, -0.53]);
    rear(kit.of(SCREEN), x - wide / 2 + 0.03, x + wide / 2 - 0.03, 1.37, 1.71, -0.518);
    if (!lean) dark.bar([x, 1.26, -0.56], [x, 1.36, -0.56], 0.05);
  }
  for (const x of STOOLS) {
    block(dark, [x - 0.2, x + 0.2], [0.98, 1.05], [0.04, 0.4]);
    if (level === 1) continue;
    dark.bar([x, 0.5, 0.22], [x, 0.98, 0.22], 0.06);
    if (lean) continue;
    block(dark, [x - 0.17, x + 0.17], [0.5, 0.52], [0.06, 0.38]);
    dark.bar([x - 0.15, 0.75, 0.04], [x + 0.15, 0.75, 0.04], 0.03);
  }
  // Antenna with its cross pieces.
  const steel = kit.of(STEEL);
  steel.bar([2.2, 3.22, 0.5], [2.2, 4.6, 0.5], 0.04);
  if (lean) return;
  for (const [y, w] of [
    [4.2, 0.5],
    [4.45, 0.32],
  ] as const)
    steel.bar([2.2 - w / 2, y, 0.5], [2.2 + w / 2, y, 0.5], 0.025);
  steel.bar([-2.2, 3.22, 0.5], [-2.2, 3.75, 0.5], 0.03);
  // Cables down a post and along the deck.
  dark.bars(
    [
      [2.33, 2.7, 0.68],
      [2.3, 1.4, 0.66],
      [2.36, 0.53, 0.55],
      [1.2, 0.53, -0.4],
      [-2.1, 0.53, -0.42],
    ],
    0.035,
  );
  // Headsets on the desk's edge, and a step up at the back.
  for (const x of [-1.3, 0.4, 1.4]) block(dark, [x - 0.09, x + 0.09], [1.261, 1.35], [-0.3, -0.2]);
  block(steel, [-0.5, 0.5], [0.18, 0.25], [0.8, 1.1]);
}

export const pitStand = (i: number): Model => ({
  levels: [90, 250, 700].map((to, level) => ({ to, build: (kit: Kit) => stand(kit, i, level) })),
});

/** Feet of the two legs, the truss's underside and top, half its depth. */
const LEGS = [-13.6, 16.6] as const;
const [LOW, HIGH, HALF] = [8, 9.6, 0.7];
/** The four lamps of a column, from the top, over the middle of its panel. The lower two are the ones that burn. */
const LAMPS = [0.51, 0.17, -0.17, -0.51];

function leg(kit: Kit, x: number, level: number): void {
  const steel = kit.of(STEEL);
  if (level === 2) return block(steel, [x - 0.4, x + 0.4], [-0.5, LOW], [-0.6, 0.6], false);
  block(kit.of(CAST), [x - 0.55, x + 0.55], [-0.5, 0.3], [-1, 1], false);
  for (const dx of [-0.4, 0.4])
    for (const z of [-0.6, 0.6]) steel.bar([x + dx, 0.3, z], [x + dx, HIGH, z], 0.13);
  const panels = kit.lean || level ? 4 : 8;
  const step = (HIGH - 0.3) / panels;
  for (let k = 0; k < panels; k++) {
    const [y0, y1] = [0.3 + k * step, 0.3 + (k + 1) * step];
    const s = k % 2 ? 1 : -1;
    for (const z of [-0.6, 0.6]) steel.bar([x - 0.4 * s, y0, z], [x + 0.4 * s, y1, z], 0.06);
    if (level) continue;
    for (const dx of [-0.4, 0.4]) {
      steel.bar([x + dx, y0, -0.6 * s], [x + dx, y1, 0.6 * s], 0.06);
      if (!kit.lean) steel.bar([x + dx, y1, -0.6], [x + dx, y1, 0.6], 0.06);
    }
  }
}

function truss(kit: Kit, level: number): void {
  const steel = kit.of(STEEL);
  const [x0, x1] = [LEGS[0] - 0.4, LEGS[1] + 0.4];
  for (const y of [LOW + 0.08, HIGH - 0.08])
    for (const z of [-HALF, HALF]) steel.bar([x0, y, z], [x1, y, z], 0.16, 0.16, true);
  const bays = level ? 8 : kit.lean ? 12 : 20;
  const step = (x1 - x0) / bays;
  for (let k = 0; k <= bays; k++) {
    const x = x0 + k * step;
    for (const z of [-HALF, HALF]) {
      steel.bar([x, LOW, z], [x, HIGH, z], 0.08);
      if (k === bays) continue;
      const [a, b] = k % 2 ? [HIGH, LOW] : [LOW, HIGH];
      steel.bar([x, a, z], [x + step, b, z], 0.07);
    }
    if (level || kit.lean) continue;
    for (const y of [LOW + 0.08, HIGH - 0.08]) steel.bar([x, y, -HALF], [x, y, HALF], 0.07);
  }
  // Maintenance walkway on top, with its rails.
  block(kit.of(DARK), [x0, x1], [HIGH, HIGH + 0.05], [-HALF + 0.1, HALF - 0.1]);
  for (const z of [-HALF, HALF]) {
    for (const y of level || kit.lean ? [1.1] : [0.55, 1.1])
      steel.bar([x0, HIGH + y, z], [x1, HIGH + y, z], 0.05);
    const posts = level || kit.lean ? 10 : 20;
    for (let k = 0; k <= posts; k++) {
      const x = x0 + ((x1 - x0) * k) / posts;
      steel.bar([x, HIGH, z], [x, HIGH + 1.1, z], 0.05);
    }
  }
}

function gantry(kit: Kit, level: number): void {
  for (const x of LEGS) leg(kit, x, level);
  const dark = kit.of(DARK);
  if (level === 2) block(kit.of(STEEL), [LEGS[0], LEGS[1]], [LOW, HIGH], [-HALF, HALF]);
  else truss(kit, level);
  // Sponsor boards, on both faces, in front of the steel.
  const boards = kit.of(print);
  [-10.4, -6.4, 0, 6.4, 10.4, 14].forEach((x, i) => {
    for (const away of [false, true]) {
      const k = away ? 1 : -1;
      sign(boards, Print.sponsor(i + (away ? 3 : 0)), x, 8.8, k * (HALF + 0.13), 3.6, 0.9, away);
      if (level === 0)
        block(
          dark,
          [x - 1.83, x + 1.83],
          [8.32, 9.28],
          [k * (HALF + 0.1) - 0.02, k * (HALF + 0.1) + 0.02],
        );
    }
  });
  const [bottom, height] = [START_LIGHT.y - 0.75, 1.5];
  for (let i = 0; i < 5; i++) {
    const x = START_LIGHT.x(i);
    block(dark, [x - 0.45, x + 0.45], [bottom, bottom + height], [-0.125, 0.125]);
    if (level === 2) continue;
    for (const dx of [-0.3, 0.3]) dark.bar([x + dx, bottom + height, 0], [x + dx, LOW, 0], 0.06);
    const sides = level ? 6 : kit.lean ? 8 : 16;
    for (const dy of LAMPS) {
      const y = START_LIGHT.y + dy;
      disc(kit.of(PANE), [x, y, -0.135], 0.15, sides);
      if (level) continue;
      // A hood: a thin bent visor over the upper half of the glass.
      const arc = Array.from({ length: kit.lean ? 3 : 6 }, (_, k): V3 => {
        const a = Math.PI * (0.12 + (0.76 * k) / ((kit.lean ? 3 : 6) - 1));
        return [x + Math.cos(a) * 0.163, y + Math.sin(a) * 0.163, -0.19];
      });
      dark.bars(arc, 0.13, 0.012);
    }
  }
  if (level) return;
  // Camera pods under the truss, their lenses towards the grid.
  for (const x of [-8.5, 8.5, 12.5]) {
    dark.bar([x, LOW, -0.3], [x, LOW - 0.35, -0.3], 0.08);
    block(kit.of(WHITE), [x - 0.22, x + 0.22], [LOW - 0.65, LOW - 0.35], [-0.6, 0]);
    disc(kit.of(PANE), [x, LOW - 0.5, -0.612], 0.1, kit.lean ? 6 : 12);
  }
  if (kit.lean) return;
  // Cable tray to the lights.
  block(dark, [-3.2, 3.2], [LOW - 0.08, LOW - 0.02], [0.2, 0.5]);
  dark.bars(
    [
      [3.2, LOW - 0.04, 0.35],
      [13, LOW + 0.05, 0.5],
      [LEGS[1] - 0.5, LOW - 0.3, 0.6],
      [LEGS[1] - 0.45, 0.4, 0.62],
    ],
    0.07,
  );
}

export const startGantry: Model = {
  levels: [150, 400, 3000].map((to, level) => ({ to, build: (kit: Kit) => gantry(kit, level) })),
};

export const startLight: Model = {
  castsShadow: false,
  levels: [
    {
      to: 1500,
      build: (kit) => {
        for (const y of LAMPS.slice(2))
          disc(kit.of(glow([30, 0.6, 0.3])), [0, y, -0.147], 0.135, kit.lean ? 10 : 20);
      },
    },
  ],
};
