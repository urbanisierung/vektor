/** What stands only beside the road through the Ardennes: the old pits down the hill, and cows. */
import { type P2, type V3 } from "@vektor/shell/shape";
import { cast, DARK, type Kit, type Model, paint, sheet, STEEL, type Stuff } from "../kit";

/** Metres of one bay of the old pits; they stand side by side. */
export const OLD_BAY = 12;

const PLASTER = cast([0.66, 0.65, 0.6]);
const SLAB = cast([0.36, 0.36, 0.35]);
const SHUTTERS = [sheet([0.16, 0.24, 0.2]), sheet([0.3, 0.31, 0.32])] as const;

/** A face across x that looks along -z. */
const front = (x0: number, x1: number, y0: number, y1: number, z: number): V3[] => [
  [x1, y0, z],
  [x0, y0, z],
  [x0, y1, z],
  [x1, y1, z],
];

/** Three garages of the sixties under a terrace with a rail, weathered: `variant` says which shutters are up. */
const oldPits =
  (variant: 0 | 1) =>
  (level: 0 | 1) =>
  (kit: Kit): void => {
    const half = OLD_BAY / 2;
    const [high, deep, door] = [3.6, 9, 2.7];
    const plaster = kit.of(PLASTER);
    const slab = kit.of(SLAB);
    // Its foot goes deep: the road falls along it.
    plaster.box([0, (high - 1.5) / 2, deep / 2 + 0.6], [OLD_BAY, high + 1.5, deep - 1.2], false);
    plaster.face(front(-half, half, door, high, 0));
    slab.box([0, high + 0.12, deep / 2 - 0.7], [OLD_BAY, 0.24, deep + 1.4]);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 4;
      const open = (i + variant) % 3 === 0;
      plaster.box([x - 2 + 0.2, (door - 1.5) / 2, 0.3], [0.4, door + 1.5, 0.6], false);
      kit
        .of(open ? DARK : SHUTTERS[(i + variant) % 2 ? 0 : 1])
        .face(front(x - 1.6, x + 2, -0.2, door, open ? 0.58 : 0.3));
      if (open) kit.of(SHUTTERS[0]).face(front(x - 1.6, x + 2, door - 0.45, door, 0.3));
    }
    const steel = kit.of(STEEL);
    steel.bar([-half, high + 1.25, -1.2], [half, high + 1.25, -1.2], 0.06);
    if (level) return;
    steel.bar([-half, high + 0.75, -1.2], [half, high + 0.75, -1.2], 0.035);
    for (let x = -half + 1; x < half; x += 2)
      steel.bar([x, high + 0.2, -1.2], [x, high + 1.25, -1.2], 0.05);
  };

type Coat = readonly [hide: Stuff, spotted: boolean];
const HIDES: readonly Coat[] = [
  [paint([0.62, 0.59, 0.53], 0.9), true],
  [paint([0.12, 0.05, 0.022], 0.9), false],
];
/** Around the body of a cow, from the belly over the back. */
const ring = (z: number, wide: number, low: number, top: number): V3[] =>
  (
    [
      [-0.5, 0.1],
      [-1, 0.45],
      [-0.8, 0.85],
      [0, 1],
      [0.8, 0.85],
      [1, 0.45],
      [0.5, 0.1],
      [-0.5, 0.1],
    ] satisfies P2[]
  ).map(([x, y]): V3 => [x * wide, low + (top - low) * y, z]);

/** Looks along -z. One that grazes has its head in the grass. */
const cow =
  ([hide, spotted]: Coat, grazes: boolean) =>
  (level: 0 | 1) =>
  (kit: Kit): void => {
    const body = kit.of(hide);
    const dark = kit.of(DARK);
    // From the chest to the rump.
    const rings = [
      ring(-0.86, 0.17, 0.82, 1.3),
      ring(-0.6, 0.3, 0.62, 1.42),
      ring(0.1, 0.38, 0.55, 1.4),
      ring(0.75, 0.33, 0.68, 1.43),
      ring(1, 0.18, 0.95, 1.36),
    ];
    for (let r = 0; r + 1 < rings.length; r++)
      for (let i = 0; i < 7; i++) {
        const [a, b] = [rings[r]!, rings[r + 1]!];
        const face = [a[i]!, a[i + 1]!, b[i + 1]!, b[i]!];
        const spot = spotted && ((r === 1 && i > 0 && i < 3) || (r === 2 && i > 2 && i < 6));
        const out: V3 = [a[i]![0] + a[i + 1]![0], a[i]![1] + a[i + 1]![1] - 2, 0];
        (spot ? dark : body).facing(face, out);
      }
    body.facing(rings.at(-1)!.slice(0, 7), [0, 0, 1]);
    const head: V3 = grazes ? [0, 0.28, -1.45] : [0, 1.45, -1.35];
    body.bar([0, 1.12, -0.7], [0, head[1] + 0.08, head[2] + 0.12], 0.26, 0.36);
    body.bar(head, [0, head[1] - 0.16, head[2] - 0.42], 0.2, 0.24, true);
    for (const x of [-0.2, 0.2])
      for (const z of [-0.6, 0.78]) body.bar([x, -0.15, z], [x, 0.8, z], 0.12);
    if (level) return;
    for (const x of [-1, 1])
      dark.bar(
        [x * 0.1, head[1] + 0.06, head[2]],
        [x * 0.27, head[1] + 0.08, head[2] + 0.04],
        0.08,
      );
    body.bar([0, 1.3, 1], [0, 0.55, 1.08], 0.05);
  };

const levels = (make: (level: 0 | 1) => (kit: Kit) => void, near: number, far: number): Model => ({
  levels: [
    { to: near, build: make(0) },
    { to: far, build: make(1) },
  ],
});
export const COWS = ["cow-spotted", "cow-brown", "cow-standing"] as const;
export const ARDENNES: Readonly<Record<string, Model>> = {
  "old-pits-0": levels(oldPits(0), 160, 1500),
  "old-pits-1": levels(oldPits(1), 160, 1500),
  // Too small to cast a shadow that one sees from the road.
  "cow-spotted": { ...levels(cow(HIDES[0]!, true), 70, 600), castsShadow: false },
  "cow-brown": { ...levels(cow(HIDES[1]!, true), 70, 600), castsShadow: false },
  "cow-standing": { ...levels(cow(HIDES[0]!, false), 70, 600), castsShadow: false },
};
