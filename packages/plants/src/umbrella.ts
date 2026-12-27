/** The stone pine of the Mediterranean: a bare trunk, limbs like the ribs of an umbrella, and a flat dark crown on top. */
import { sub, type V3 } from "@vektor/shell";
import {
  along,
  blend,
  type Branch,
  curve,
  DETAIL,
  GOLDEN,
  jitter,
  rng,
  round,
  Soup,
  taper,
  TAU,
  unit,
  UP,
  wood,
} from "./grow";
import { CELLS, type Sprig, sprig } from "./leaves";
import { foot, roots, type Tree, trunkPath } from "./trees";

/** Metres at scale 1. */
export const UMBRELLA = { height: 16, fork: 9.4, radius: 5.6, trunk: 0.36 } as const;
const { height, fork, radius, trunk } = UMBRELLA;
/** The crown is a flat dome: its rim lies here, its middle at `height`. */
const RIM = 12.7;
const LEVELS = [
  { cards: 1, wider: 1, wood: 1100, detail: 1 },
  { cards: 0.55, wider: 1.3, wood: 420, detail: 2 },
  { cards: 0.24, wider: 1.8, wood: 120, detail: 2 },
] as const;

const top = (share: number): number => RIM + (height - RIM) * Math.sqrt(1 - share * share * 0.96);

export function growUmbrella(shape: number): Tree {
  const r = rng(900 + shape * 19);
  const path = trunkPath(r, [-0.5, -0.1, 0.4, 1, 2, 3.5, 5, 6.5, 8, fork], 0.28);
  const branches: Branch[] = [
    {
      path,
      radii: taper(path, trunk, trunk * 0.72),
      order: 0,
      girth: trunk,
      swell: foot(4, 0.3, 0.9, r(0, TAU)),
    },
    ...roots(r, 4, trunk),
  ];
  const cards: Sprig[] = [];
  const put = (at: V3, axis: V3, face: V3, size: number, heart: V3, shade: number): void => {
    cards.push({ at, axis: unit(axis), face, length: size, width: size * 0.92, heart, shade });
  };
  const limbs = 8;
  const turn = r(0, TAU);
  for (let i = 0; i < limbs; i++) {
    const out = round(turn + (i / limbs) * TAU + r(-0.2, 0.2));
    const at = along(path, 0.86 + 0.14 * (i / limbs)).at;
    const reach = radius * r(0.6, 0.8);
    const end = blend([[at[0], RIM + 0.5, at[2]], 1], [out, reach], [UP, r(-0.2, 0.7)]);
    const limb = curve(at, blend([at, 1], [out, reach * 0.42], [UP, 2]), end, 6, r, 0.12);
    branches.push({ path: limb, radii: taper(limb, 0.16, 0.05), order: 1 });
    for (let k = 0; k < 4; k++) {
      const from = along(limb, 0.5 + k * 0.13).at;
      const aside = round(turn + (i / limbs) * TAU + (k % 2 ? 0.75 : -0.75) + r(-0.3, 0.3));
      const tip = blend([from, 1], [aside, r(1, 1.8)], [UP, r(0.7, 1.4)]);
      const twig = curve(from, blend([from, 0.5], [tip, 0.5]), tip, 2, r, 0.06);
      branches.push({ path: twig, radii: taper(twig, 0.05, 0.02), order: 2 });
    }
  }
  // Cushions of needles, side by side over the whole dome; each has a light top and a dark belly.
  const heaps = 34;
  for (let i = 0; i < heaps; i++) {
    const share = Math.sqrt((i + 0.4) / heaps);
    const d = round(turn + i * GOLDEN);
    const wide = r(1.05, 1.45);
    const heart: V3 = [
      d[0] * share * radius * 0.88,
      top(share) - 0.75 + r(-0.25, 0.25),
      d[2] * share * radius * 0.88,
    ];
    for (let k = 0; k < 11; k++) {
      const a = round(k * GOLDEN + i);
      const up = 1 - (k + 0.5) / 5.5;
      const flat = Math.sqrt(1 - up * up);
      const away: V3 = [a[0] * flat, up, a[2] * flat];
      const at = blend([heart, 1], [[away[0], away[1] * 0.55, away[2]], wide * 0.72]);
      const axis = blend([away, 0.55], [a, 0.6], [jitter(r, 0.4), 1]);
      const shade = up > 0.3 ? 0 : up > -0.3 ? 2 : 5;
      put(at, axis, blend([away, 1], [UP, 0.35]), wide * r(1.05, 1.35), heart, shade);
    }
  }
  // Every first part of the list is spread over the crown.
  const order = cards
    .map((card, i) => ({ card, key: (i * 0.618034) % 1 }))
    .toSorted((a, b) => a.key - b.key)
    .map(({ card }) => card);
  const levels = LEVELS.map((level) => {
    const leaves = new Soup();
    for (const c of order.slice(0, Math.round(order.length * level.cards)))
      sprig(leaves, c, CELLS.pineBough, blendDown(c), level.wider);
    return {
      wood: wood(branches, level.wood, DETAIL[level.detail]!).build(),
      leaves: leaves.build(),
    };
  });
  return { levels };
}
/** Below the crown, so that its light side is the upper one. */
const blendDown = (c: Sprig): V3 => sub(c.heart, [c.heart[0] * 0.4, 2.4, c.heart[2] * 0.4]);
