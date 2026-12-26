/**
 * One team's bay of the pit building. From below: the open garage, the fascia with the team's name, the lounge behind its balcony,
 * the roof terrace under one thin roof. The bays touch at x = ±9 and make one house.
 */
import { Print, TEAMS } from "../brands";
import {
  CAST,
  DARK,
  type Kit,
  lit,
  type Model,
  paint,
  STEEL,
  type Stuff,
  WARM_LIGHT,
} from "../kit";
import { block, CLEAR, drum, front, INSIDE, rear, rgb, sign, TIMBER, top } from "./pits-parts";

/** Heights: the fascia above the openings, the lounge's floor, the terrace, the underside and top of the roof. */
export const LEVEL = {
  open: 4.6,
  fascia: 5.9,
  lounge: 6.15,
  terrace: 9.45,
  soffit: 12.15,
  roof: 12.45,
};
/** The roof reaches this far over the pit lane; the house ends at `DEEP`. */
export const EAVE = -1.3;
export const DEEP = 18;

const SOLAR = paint([0.012, 0.018, 0.04], 0.12);
const COLUMNS = [
  [-9, -8.65],
  [-3.25, -2.75],
  [2.75, 3.25],
  [8.65, 9],
] as const;

/** Balcony and terrace rail: glass between steel. */
export function balustrade(kit: Kit, x0: number, x1: number, y: number, z: number): void {
  front(kit.of(CLEAR), x0, x1, y + 0.08, y + 1.02, z);
  rear(kit.of(CLEAR), x0, x1, y + 0.08, y + 1.02, z + 0.012);
  const dark = kit.of(DARK);
  block(dark, [x0, x1], [y + 1.04, y + 1.1], [z - 0.04, z + 0.05]);
  if (kit.lean) return;
  const posts = Math.max(1, Math.round((x1 - x0) / 2.25));
  for (let i = 0; i <= posts; i++) {
    const x = x0 + 0.04 + ((x1 - x0 - 0.08) * i) / posts;
    dark.bar([x, y, z + 0.035], [x, y + 1.05, z + 0.035], 0.05);
  }
}

function tyres(kit: Kit, team: Stuff, x: number): void {
  const dark = kit.of(DARK);
  const sides = kit.lean ? 8 : 12;
  for (const [y, z] of [
    [0.55, 5.2],
    [1.45, 5.2],
  ] as const) {
    for (let i = 0; i < (kit.lean ? 2 : 4); i++) {
      const at = x + (i - (kit.lean ? 0.5 : 1.5)) * (kit.lean ? 0.9 : 0.45);
      // Blanket, and the rim that looks out of it.
      drum(kit.of(team), [at, y, z], 0.36, 0.38, sides);
      if (!kit.lean) drum(dark, [at, y, z - 0.2], 0.2, 0.012, 8);
    }
    block(dark, [x - 0.95, x + 0.95], [y - 0.42, y - 0.37], [z - 0.25, z + 0.25]);
  }
  if (kit.lean) return;
  for (const s of [-0.93, 0.93])
    for (const z of [4.97, 5.43]) dark.bar([x + s, 0, z], [x + s, 1.9, z], 0.05);
}

/** Cabinets with drawer fronts and a worktop, along the back wall. */
function cabinets(kit: Kit, team: Stuff, x0: number, x1: number): void {
  const count = Math.round((x1 - x0) / 0.9);
  const wide = (x1 - x0) / count;
  block(kit.of(DARK), [x0, x1], [0.95, 1], [6.2, 6.88]);
  if (kit.lean) return block(kit.of(team), [x0, x1], [0.02, 0.95], [6.3, 6.85]);
  for (let i = 0; i < count; i++) {
    const x = x0 + i * wide;
    block(kit.of(team), [x + 0.03, x + wide - 0.03], [0.08, 0.95], [6.3, 6.85], false);
    for (const y of [0.3, 0.55, 0.8])
      front(kit.of(INSIDE), x + 0.12, x + wide - 0.12, y, y + 0.035, 6.29);
  }
}

/** The rig over the car's place: two rails with lamps, hung from the ceiling, and the hoses of the air guns. */
function rig(kit: Kit): void {
  const dark = kit.of(DARK);
  for (const x of [-1.7, 1.7]) {
    block(dark, [x - 0.08, x + 0.08], [3.6, 3.75], [0.8, 6.2]);
    top(dark, x - 0.11, x + 0.11, 0.8, 6.2, 3.76);
    block(kit.of(WARM_LIGHT), [x - 0.05, x + 0.05], [3.56, 3.59], [1, 6]);
    if (kit.lean) continue;
    for (const z of [1.2, 5.8]) dark.bar([x, 3.75, z], [x, 4.95, z], 0.04);
    // Hoses that hang in a bow and end in a gun at hip height.
    const s = Math.sign(x);
    for (const z of [2, 4.4]) {
      dark.bars(
        [
          [x, 3.6, z],
          [x + s * 0.18, 2.5, z + 0.12],
          [x + s * 0.42, 1.55, z + 0.3],
          [x + s * 0.5, 1.3, z + 0.34],
        ],
        0.035,
      );
      block(dark, [x + s * 0.5 - 0.06, x + s * 0.5 + 0.06], [1.12, 1.3], [z + 0.24, z + 0.44]);
    }
  }
  for (const z of [1, 3.5, 6]) block(dark, [-1.62, 1.62], [3.62, 3.72], [z - 0.05, z + 0.05]);
}

function ground(kit: Kit, team: Stuff, i: number): void {
  const [cast, inside, dark, own] = [kit.of(CAST), kit.of(INSIDE), kit.of(DARK), kit.of(team)];
  const lean = kit.lean;
  // Floor: light tiles, the team's stripe round the car's place.
  top(inside, -8.65, 8.65, 0, 7, 0.02);
  for (const x of [-2.2, 2.05]) top(own, x, x + 0.15, 0.3, 6, 0.032);
  top(own, -2.05, 2.05, 5.85, 6, 0.032);
  top(dark, -8.65, 8.65, -0.3, 0, 0.012);
  front(inside, -8.88, 8.88, 0, 4.95, 7);
  // Ceiling and everything behind the garage.
  inside.face([
    [-8.88, 4.95, 0.5],
    [8.88, 4.95, 0.5],
    [8.88, 4.95, 7],
    [-8.88, 4.95, 7],
  ]);
  for (const [x0, x1] of [
    [-9, -8.88],
    [8.88, 9],
  ] as const)
    block(cast, [x0, x1], [-0.5, LEVEL.fascia], [0.36, DEEP]);
  block(cast, [-8.88, 8.88], [-0.5, LEVEL.fascia], [7.01, DEEP - 0.01]);
  for (const [x0, x1] of COLUMNS) {
    block(cast, [x0, x1], [-0.5, LEVEL.open], [0, 0.35]);
    if (lean) continue;
    // Shutter guides, on the side of each opening.
    for (const x of [x0 - 0.04, x1 + 0.04])
      if (Math.abs(x) < 8.9) block(dark, [x - 0.035, x + 0.035], [0, LEVEL.open], [0.1, 0.22]);
  }
  for (const [x0, x1] of [
    [-8.65, -3.25],
    [-2.75, 2.75],
    [3.25, 8.65],
  ] as const) {
    // The rolled up shutter in its box, its last slats below.
    block(dark, [x0 + 0.01, x1 - 0.01], [LEVEL.open, 4.97], [0.34, 0.75]);
    front(dark, x0 + 0.05, x1 - 0.05, LEVEL.open - 0.14, LEVEL.open, 0.16);
    if (!lean) block(kit.of(INSIDE), [x0 + 0.05, x1 - 0.05], [4.42, 4.46], [0.13, 0.18]);
  }
  for (const x of [-3, 3]) {
    block(own, [x - 0.05, x + 0.05], [0, 2.5], [2.4, 6.99]);
    if (!lean) block(dark, [x - 0.07, x + 0.07], [2.5, 2.56], [2.4, 6.99]);
  }
  // Partition wall panels at the back, with their screens.
  for (const x of [-6, 0, 6]) {
    front(own, x - 2.3, x + 2.3, 1.2, 3.7, 6.97);
    for (const s of lean ? [0] : [-0.9, 0.9]) {
      block(dark, [x + s - 0.72, x + s + 0.72], [2.05, 2.95], [6.86, 6.94]);
      sign(kit.of(lit), Print.sponsor(i + (s > 0 ? 3 : 0)), x + s, 2.5, 6.845, 1.32, 0.76);
    }
  }
  cabinets(kit, team, -8.6, -3.4);
  cabinets(kit, team, -1.8, 1.8);
  cabinets(kit, team, 3.4, 8.6);
  tyres(kit, team, -6);
  tyres(kit, team, 6);
  rig(kit);
  for (const x of lean ? [-6, 6] : [-7.2, -4.8, 4.8, 7.2])
    block(kit.of(WARM_LIGHT), [x - 0.06, x + 0.06], [4.9, 4.94], [1, 6]);

  // The fascia with the team's name in light.
  block(own, [-9, 9], [LEVEL.open, LEVEL.fascia], [-0.15, 0.33]);
  sign(kit.of(lit), Print.team(i), 0, 5.25, -0.162, 9, 1.125);
  block(dark, [-9, 9], [LEVEL.open - 0.06, LEVEL.open - 0.005], [-0.18, 0.12]);
}

function lounge(kit: Kit): void {
  const [cast, inside, dark] = [kit.of(CAST), kit.of(INSIDE), kit.of(DARK)];
  const { fascia, lounge: floor, terrace: deck } = LEVEL;
  // The balcony's slab, with a shadow gap under its edge.
  block(cast, [-9, 9], [fascia + 0.04, floor], [-0.3, 1.3]);
  block(dark, [-9, 9], [fascia, fascia + 0.04], [0, 1.3]);
  block(cast, [-9, 9], [fascia, floor], [1.31, DEEP]);
  balustrade(kit, -9, 9, floor, -0.22);
  // Glazing from floor to ceiling, set back.
  front(kit.of(CLEAR), -8.88, 8.88, floor, deck - 0.3, 1.2);
  const mullions = kit.lean ? 4 : 10;
  for (let k = 0; k <= mullions; k++) {
    const x = -8.84 + (17.68 * k) / mullions;
    block(dark, [x - 0.035, x + 0.035], [floor, deck - 0.3], [1.14, 1.19]);
  }
  for (const y of [floor + 0.08, deck - 0.32])
    block(dark, [-8.88, 8.88], [y - 0.06, y + 0.04], [1.12, 1.23]);
  // Inside: a light wall, lamps, a bar and tables.
  front(inside, -8.88, 8.88, floor, deck - 0.3, 5);
  top(dark, -8.88, 8.88, 1.3, 5, floor + 0.012);
  block(kit.of(TIMBER), [-5, -1], [floor, floor + 1.1], [4.2, 4.9]);
  for (const x of kit.lean ? [-4, 4] : [-6.5, -4, -1.5, 1.5, 4, 6.5]) {
    block(kit.of(WARM_LIGHT), [x - 0.4, x + 0.4], [deck - 0.38, deck - 0.33], [2.4, 2.7]);
    if (kit.lean || x < 0) continue;
    block(inside, [x - 0.45, x + 0.45], [floor + 0.72, floor + 0.77], [2.6, 3.4]);
    dark.bar([x, floor, 3], [x, floor + 0.72, 3], 0.07);
  }
  for (const s of [-1, 1])
    block(cast, [s * 8.94 - 0.06, s * 8.94 + 0.06], [floor, deck - 0.3], [1.2, DEEP]);
  block(cast, [-8.87, 8.87], [floor, deck - 0.3], [DEEP - 0.3, DEEP - 0.002]);
  block(cast, [-9, 9], [deck - 0.3, deck], [0.4, DEEP]);
  block(dark, [-9, 9], [deck - 0.36, deck - 0.3], [0.7, 1.3]);
  // Timber slats that screen one team's balcony from the next.
  const slats = kit.lean ? 4 : 11;
  for (let k = 0; k < slats; k++) {
    const x = 6.7 + (2.1 * k) / (slats - 1);
    block(kit.of(TIMBER), [x - 0.045, x + 0.045], [floor, deck - 0.36], [0.75, 0.95]);
  }
}

/** What lies on the roof, as cameras in the air see it: solar panels in rows, a walk between them, skylights, air handling. */
function rooftop(kit: Kit, level: number): void {
  const [panes, dark] = [kit.of(SOLAR), kit.of(DARK)];
  const y = LEVEL.roof;
  if (level === 2) {
    for (const z of [3.2, 8.4]) top(panes, -8.4, 8.4, z - 1.9, z + 1.9, y + 0.12);
    return;
  }
  for (let row = 0; row < 5; row++) {
    const z = 0.9 + row * 2.1;
    const across = level || kit.lean ? 1 : 8;
    for (let i = 0; i < across; i++) {
      const [x0, x1] = [-8.4 + (i * 16.8) / across + 0.03, -8.4 + ((i + 1) * 16.8) / across - 0.03];
      // Tilted to the noon sun, their backs and frames dark.
      panes.face([
        [x0, y + 0.52, z + 1.5],
        [x1, y + 0.52, z + 1.5],
        [x1, y + 0.16, z],
        [x0, y + 0.16, z],
      ]);
      dark.face([
        [x1, y + 0.02, z + 1.52],
        [x1, y + 0.5, z + 1.52],
        [x0, y + 0.5, z + 1.52],
        [x0, y + 0.02, z + 1.52],
      ]);
    }
  }
  for (const x of [-5.5, 5.5]) {
    block(kit.of(CAST), [x - 1.4, x + 1.4], [y, y + 1.15], [12.6, 14.4], false);
    if (level) continue;
    block(dark, [x - 1.1, x + 1.1], [y + 0.25, y + 0.95], [12.55, 12.6], false);
    kit.of(CAST).lathe(
      [x, y + 1.15, 13.5],
      [
        [0, 0.62],
        [0.16, 0.62],
        [0.16, 0.5],
        [0.02, 0.45],
      ],
      kit.lean ? 8 : 14,
    );
  }
  block(panes, [-2.2, 2.2], [y, y + 0.3], [12.4, 16.4], false);
}

function terrace(kit: Kit, team: Stuff): void {
  const [cast, dark, wood] = [kit.of(CAST), kit.of(DARK), kit.of(TIMBER)];
  const { terrace: y, soffit, roof } = LEVEL;
  balustrade(kit, -9, 9, y, 0.48);
  // The closed part at the back, clad in timber.
  block(wood, [-9, 9], [y, soffit], [10, DEEP - 0.3], false);
  if (!kit.lean)
    for (let x = -8.6; x < 9; x += 0.9)
      block(dark, [x - 0.03, x + 0.03], [y, soffit], [9.93, 9.99]);
  // The roof: a thin edge far out, the body of it set back above.
  block(cast, [-9, 9], [soffit + 0.14, roof], [EAVE + 0.5, DEEP + 0.3]);
  block(cast, [-9, 9], [roof - 0.08, roof - 0.01], [EAVE, EAVE + 0.5]);
  block(dark, [-9, 9], [roof - 0.14, roof - 0.08], [EAVE + 0.08, EAVE + 0.5]);
  block(wood, [-9, 9], [soffit + 0.05, soffit + 0.14], [EAVE + 0.55, 9.9]);
  for (const x of [-4.5, 4.5]) {
    dark.bar([x, y, 0.9], [x, soffit + 0.1, 0.9], 0.14);
    if (!kit.lean) dark.bar([x, y, 7.5], [x, soffit + 0.1, 7.5], 0.14);
  }
  for (const x of [-7, -2.2, 2.2, 7]) {
    block(dark, [x - 0.7, x + 0.7], [y, y + 0.5], [0.7, 1.15]);
    if (!kit.lean) {
      block(kit.of(team), [x - 0.71, x + 0.71], [y + 0.38, y + 0.44], [0.69, 1.16]);
      block(wood, [x - 0.62, x + 0.62], [y + 0.5, y + 0.68], [0.78, 1.07], false);
    }
  }
  // Parasols, folded for the evening.
  for (const x of [-5.8, 0, 5.8]) {
    dark.bar([x, y, 2.6], [x, y + 2.35, 2.6], 0.05);
    kit.of(INSIDE).lathe(
      [x, y, 2.6],
      [
        [1.05, 0.1],
        [1.3, 0.2],
        [2.3, 0.03],
      ],
      kit.lean ? 5 : 8,
    );
  }
}

/** Doors, windows, vents and the stair to the lounge, towards the paddock. */
function back(kit: Kit, team: Stuff): void {
  const [cast, dark, inside] = [kit.of(CAST), kit.of(DARK), kit.of(INSIDE)];
  const lean = kit.lean;
  for (const x of [3, 6.5]) {
    rear(dark, x - 0.62, x + 0.62, 0, 2.18, DEEP + 0.012);
    rear(kit.of(team), x - 0.52, x + 0.52, 0, 2.1, DEEP + 0.024);
    if (lean) continue;
    block(inside, [x + 0.3, x + 0.42], [1, 1.04], [DEEP + 0.03, DEEP + 0.09]);
    block(dark, [x - 0.9, x + 0.9], [2.45, 2.55], [DEEP, DEEP + 0.7]);
  }
  for (const [y0, y1] of [
    [6.9, 8.7],
    [10.1, 11.5],
  ] as const) {
    const z = y0 > 9 ? DEEP - 0.3 : DEEP;
    rear(dark, -8.4, 8.4, y0, y1, z + 0.014);
    rear(kit.of(WARM_LIGHT), -8.2, 8.2, y1 - 0.14, y1 - 0.08, z + 0.026);
    for (let x = -8.4; x <= 8.41; x += lean ? 4.2 : 1.4)
      block(inside, [x - 0.03, x + 0.03], [y0, y1], [z + 0.02, z + 0.08]);
    block(cast, [-8.5, 8.5], [y0 - 0.1, y0], [z, z + 0.14]);
  }
  for (const x of [-2.4, -0.4]) {
    rear(dark, x, x + 1.5, 3, 4.2, DEEP + 0.014);
    if (!lean)
      for (let y = 3.1; y < 4.2; y += 0.18)
        block(cast, [x + 0.05, x + 1.45], [y, y + 0.05], [DEEP, DEEP + 0.07]);
  }
  // A steel stair along the wall up to the lounge.
  const steps = lean ? 10 : 30;
  for (let k = 0; k < steps; k++) {
    const x = -2 - (k * 5.4) / steps;
    const y = (LEVEL.lounge * (k + 1)) / (steps + 1);
    block(dark, [x - 5.4 / steps, x], [y - 0.05, y], [DEEP + 0.06, DEEP + 1.2]);
  }
  block(dark, [-8.8, -7.4], [LEVEL.lounge - 0.12, LEVEL.lounge], [DEEP, DEEP + 1.2]);
  dark.bar([-2, 0, DEEP + 1.23], [-7.4, LEVEL.lounge - 0.1, DEEP + 1.23], 0.06, 0.28);
  dark.bar([-2, 1.1, DEEP + 1.23], [-7.4, LEVEL.lounge + 1, DEEP + 1.23], 0.05);
  if (!lean)
    for (let k = 0; k <= 4; k++) {
      const [x, y] = [-2 - k * 1.35, (LEVEL.lounge * k) / 4];
      dark.bar([x, y, DEEP + 1.23], [x, y + 1.08, DEEP + 1.23], 0.04);
    }
  rear(dark, -8.6, -7.5, LEVEL.lounge, LEVEL.lounge + 2.1, DEEP + 0.1);
}

function middle(kit: Kit, team: Stuff, i: number): void {
  const [cast, dark, own, inside] = [kit.of(CAST), kit.of(DARK), kit.of(team), kit.of(INSIDE)];
  const { open, fascia, lounge: floor, terrace: deck, soffit, roof } = LEVEL;
  front(inside, -8.9, 8.9, 0, open, 3);
  top(inside, -8.9, 8.9, 0, 3, 0.02);
  for (const [x0, x1] of COLUMNS) block(cast, [x0, x1], [-0.5, open], [0, 0.35]);
  for (const x of [-6, 0, 6]) front(own, x - 2.3, x + 2.3, 1.2, 3.5, 2.97);
  for (const x of [-6, 6]) block(dark, [x - 1, x + 1], [0, 1.7], [2.2, 2.6]);
  block(cast, [-9, 9], [-0.5, open], [3.01, DEEP], false);
  block(own, [-9, 9], [open, fascia], [-0.15, 0.4]);
  sign(kit.of(lit), Print.team(i), 0, 5.25, -0.17, 9, 1.125);
  block(cast, [-9, 9], [fascia, floor], [-0.3, DEEP]);
  front(dark, -9, 9, floor, deck - 0.3, 1.2);
  front(kit.of(CLEAR), -9, 9, floor, floor + 1.1, -0.22);
  block(dark, [-9, 9], [floor + 1.04, floor + 1.12], [-0.26, -0.18]);
  block(cast, [-9, 9], [floor, deck - 0.3], [1.22, DEEP], false);
  block(cast, [-9, 9], [deck - 0.3, deck], [0.4, DEEP]);
  front(kit.of(CLEAR), -9, 9, deck, deck + 1.1, 0.48);
  block(dark, [-9, 9], [deck, soffit], [10, DEEP - 0.3], false);
  block(cast, [-9, 9], [soffit + 0.1, roof], [EAVE, DEEP + 0.3]);
  for (const x of [-4.5, 4.5]) dark.bar([x, deck, 0.9], [x, soffit + 0.1, 0.9], 0.2);
}

function far(kit: Kit, team: Stuff): void {
  const [cast, dark] = [kit.of(CAST), kit.of(DARK)];
  const { open, fascia, terrace: deck, soffit, roof } = LEVEL;
  block(cast, [-9, 9], [-0.5, deck], [1.2, DEEP], false);
  front(dark, -9, 9, 0, open, 1.15);
  front(kit.of(team), -9, 9, open, fascia, 1.1);
  front(dark, -9, 9, fascia + 0.3, deck - 0.3, 1.15);
  block(cast, [-9, 9], [fascia, fascia + 0.3], [-0.3, 1.1]);
  block(dark, [-9, 9], [deck, soffit], [10, DEEP], false);
  block(cast, [-9, 9], [soffit, roof], [EAVE, DEEP]);
}

export function garage(i: number): Model {
  const team = paint(rgb(TEAMS[i]!.back), 0.4);
  return {
    levels: [
      {
        to: 120,
        build: (kit) => {
          ground(kit, team, i);
          lounge(kit);
          terrace(kit, team);
          rooftop(kit, 0);
          back(kit, team);
        },
      },
      {
        to: 350,
        build: (kit) => {
          middle(kit, team, i);
          rooftop(kit, 1);
        },
      },
      {
        to: 3000,
        build: (kit) => {
          far(kit, team);
          rooftop(kit, 2);
        },
      },
    ],
  };
}
