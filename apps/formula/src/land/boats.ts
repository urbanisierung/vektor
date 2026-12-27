/** Boats of our own, along x with the bow to the right, the water at y = 0: rowing boat, cruiser, sailing yacht, motor yacht, and one as long as a street. */
import type { P2, V3 } from "@vektor/shell/shape";
import { cast, DARK, type Kit, paint, PANE, STEEL, type Stuff, WHITE } from "../venue/kit";

const GEL = paint([0.78, 0.785, 0.78], 0.22);
const CREAM = paint([0.7, 0.655, 0.56], 0.35);
const NAVY = paint([0.012, 0.028, 0.075], 0.18);
const TEAK = cast([0.42, 0.25, 0.13]);
const VARNISH = paint([0.24, 0.075, 0.022], 0.2);
const ANTIFOUL = paint([0.2, 0.025, 0.018], 0.7);
const CANVAS = paint([0.03, 0.075, 0.2], 0.85);
const CUSHION = paint([0.68, 0.62, 0.5], 0.9);
const FENDER = paint([0.03, 0.05, 0.12], 0.5);

/** Half width along the hull at `t` from stern 0 to bow 1. */
const beam = (t: number, full: number): number =>
  t < 0.45
    ? 0.86 + 0.14 * Math.sin((t / 0.45) * (Math.PI / 2))
    : (1 - ((t - 0.45) / 0.55) ** full) ** 0.8;
const outline = (
  long: number,
  wide: number,
  n: number,
  full = 2.4,
  grow = 1,
  from = 0,
  to = 1,
): P2[] => {
  const right: P2[] = Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [(t - 0.5) * long, (Math.max(0.01, beam(t, full)) * wide * grow) / 2];
  });
  return [
    ...right,
    ...right
      .slice(0, -1)
      .toReversed()
      .map(([x, z]): P2 => [x, -z]),
  ];
};

/** Hull: a flared skin whose sheer rises to the bow, a boot top, a deck of teak inside a bulwark. */
function hull(
  kit: Kit,
  long: number,
  wide: number,
  high: number,
  skin: Stuff,
  n: number,
  full = 2.4,
): (t: number) => number {
  const sheer = (t: number): number => high * (0.86 + 0.3 * t * t);
  const row = (t: number): { x: number; z: number; low: number; y: number } => ({
    x: (t - 0.5) * long,
    z: (Math.max(0.004, beam(t, full)) * wide) / 2,
    low: (Math.max(0.004, beam(Math.min(1, t * 1.05), full * 0.8)) * wide * 0.86) / 2,
    y: sheer(t),
  });
  const shape = kit.of(skin);
  const boot = kit.of(ANTIFOUL);
  const deck = kit.of(TEAK);
  const cap = kit.of(kit.lean ? skin : VARNISH);
  for (let i = 0; i < n; i++) {
    const [a, b] = [row(i / n), row((i + 1) / n)];
    // The bow leans forward over its waterline.
    const rake = (r: typeof a, t: number): number => r.x - 0.07 * long * t ** 3;
    const [ta, tb] = [i / n, (i + 1) / n];
    for (const s of [-1, 1]) {
      const out: V3 = [b.x > 0.3 * long ? 0.5 : 0, 0.1, s];
      shape.facing(
        [
          [rake(a, ta), 0.12, s * a.low],
          [rake(b, tb), 0.12, s * b.low],
          [b.x, b.y, s * b.z],
          [a.x, a.y, s * a.z],
        ],
        out,
      );
      boot.facing(
        [
          [rake(a, ta), -0.9, s * a.low * 0.8],
          [rake(b, tb), -0.9, s * b.low * 0.8],
          [rake(b, tb), 0.12, s * b.low],
          [rake(a, ta), 0.12, s * a.low],
        ],
        out,
      );
      // The bulwark from inside, or its rail would float.
      const low = Math.min(0.75, high * 0.22) + 0.05;
      shape.facing(
        [
          [a.x, a.y - low, s * a.z],
          [b.x, b.y - low, s * b.z],
          [b.x, b.y, s * b.z],
          [a.x, a.y, s * a.z],
        ],
        [0, 0.1, -s],
      );
      cap.bar([a.x, a.y, s * a.z], [b.x, b.y, s * b.z], Math.max(0.07, wide * 0.018), 0.07);
    }
    const drop = Math.min(0.75, high * 0.22);
    deck.facing(
      [
        [a.x, a.y - drop, -a.z],
        [b.x, b.y - drop, -b.z],
        [b.x, b.y - drop, b.z],
        [a.x, a.y - drop, a.z],
      ],
      [0, 1, 0],
    );
  }
  const stern = row(0);
  shape.facing(
    [
      [stern.x, -0.9, -stern.low],
      [stern.x, -0.9, stern.low],
      [stern.x, stern.y, stern.z],
      [stern.x, stern.y, -stern.z],
    ],
    [-1, 0, 0],
  );
  return sheer;
}

/** A house on deck: white, a dark band of glass around it that leans, a roof that reaches out. */
function house(
  kit: Kit,
  long: number,
  wide: number,
  [from, to]: readonly [number, number],
  y: number,
  high: number,
  share: number,
  { roof = 1.06, white = GEL, back = 0.05 }: { roof?: number; white?: Stuff; back?: number } = {},
): void {
  const n = kit.lean ? 3 : 6;
  const base = outline(long, wide, n, 2.1, share, from, to);
  const lean = outline(long, wide, n, 2.1, share * 0.95, from + back * 0.2, to - back);
  const middle = (k: number): P2[] =>
    base.map((p, i) => [p[0] + (lean[i]![0] - p[0]) * k, p[1] + (lean[i]![1] - p[1]) * k]);
  kit.of(white).walls(middle(0), { from: y, to: y + high * 0.36, into: middle(0.36), top: false });
  kit.of(PANE).walls(middle(0.36), {
    from: y + high * 0.36,
    to: y + high * 0.8,
    into: middle(0.8),
    top: false,
  });
  kit.of(white).walls(middle(0.8), { from: y + high * 0.8, to: y + high, into: lean, top: false });
  kit.of(white).walls(outline(long, wide, n, 2.1, share * roof, from - 0.02, to - back * 0.7), {
    from: y + high,
    to: y + high + 0.16,
    bottom: true,
  });
}
const rails = (
  kit: Kit,
  long: number,
  wide: number,
  from: number,
  to: number,
  y: (t: number) => number,
  full = 2.4,
): void => {
  if (kit.lean) return;
  const steel = kit.of(STEEL);
  const n = 7;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
      const at = (t: number, up: number): V3 => [
        (t - 0.5) * long,
        y(t) + up,
        (s * beam(t, full) * wide * 0.96) / 2,
      ];
      steel.bar(at(a, 0.75), at(b, 0.75), 0.04);
      steel.bar(at(a, 0), at(a, 0.75), 0.035);
    }
};
const fenders = (kit: Kit, long: number, wide: number, y: number): void => {
  if (kit.lean) return;
  for (const s of [-1, 1])
    for (const t of [0.2, 0.42, 0.64]) {
      const z = s * ((beam(t, 2.4) * wide) / 2 + 0.12);
      kit.of(FENDER).lathe(
        [(t - 0.5) * long, y, z],
        [
          [-0.45, 0.02],
          [-0.35, 0.16],
          [0.35, 0.16],
          [0.45, 0.02],
        ],
        6,
      );
    }
};

function dinghy(kit: Kit): void {
  hull(kit, 5.2, 1.9, 0.62, kit.lean ? CREAM : VARNISH, 5);
  for (const x of [-1.5, 0.1]) kit.of(CREAM).box([x, 0.52, 0], [0.32, 0.06, 1.5]);
  kit.of(NAVY).box([-2.5, 0.75, 0], [0.35, 0.7, 0.34]);
}
function cruiser(kit: Kit): void {
  const [l, w] = [12.5, 3.9];
  const y = hull(kit, l, w, 1.45, GEL, kit.lean ? 5 : 9);
  house(kit, l, w, [0.36, 0.76], 1.05, 1.35, 0.76, { back: 0.12 });
  kit.of(CANVAS).box([-2.6, 2.75, 0], [2.6, 0.08, 2.9]);
  for (const z of [-1.35, 1.35]) kit.of(STEEL).bar([-3.7, 1.2, z], [-3.7, 2.75, z], 0.05);
  kit.of(CUSHION).box([-4.6, 1.25, 0], [1.1, 0.4, 2.7]);
  rails(kit, l, w, 0.55, 0.96, (t) => y(t));
  fenders(kit, l, w, 0.7);
  kit.of(WHITE).bar([-1.8, 2.5, 0], [-2.3, 3.6, 0], 0.1);
}
function sloop(kit: Kit): void {
  const [l, w] = [15, 4.1];
  const y = hull(kit, l, w, 1.35, kit.lean ? GEL : NAVY, kit.lean ? 5 : 9, 1.8);
  house(kit, l, w, [0.36, 0.7], 1, 0.62, 0.55, { back: 0.1 });
  const white = kit.of(WHITE);
  const mast = [1.4, 0, 0] as const;
  white.bar([mast[0], 1, 0], [mast[0], 20.5, 0], 0.17);
  white.bar([mast[0], 2.5, 0], [-4.4, 2.45, 0], 0.16);
  // The sail lies on its boom under a cover.
  kit.of(CANVAS).bar([mast[0] - 0.1, 2.9, 0], [-4.2, 2.66, 0], 0.32, 0.42, true);
  if (kit.lean) return;
  for (const h of [7.4, 13.4]) white.bar([mast[0], h, -1.25], [mast[0], h, 1.25], 0.07);
  const steel = kit.of(STEEL);
  steel.bar([mast[0], 20.3, 0], [7.2, 1.7, 0], 0.035);
  steel.bar([mast[0], 20.3, 0], [-7.3, 1.5, 0], 0.03);
  for (const s of [-1, 1]) {
    steel.bar([mast[0], 20, 0], [mast[0], 13.4, s * 1.25], 0.03);
    steel.bar([mast[0], 13.4, s * 1.25], [mast[0], 1.4, s * 1.85], 0.03);
  }
  rails(kit, l, w, 0.1, 0.97, y, 1.8);
  fenders(kit, l, w, 0.7);
}
function yacht(kit: Kit): void {
  const [l, w] = [27, 6.6];
  const y = hull(kit, l, w, 2.7, GEL, kit.lean ? 6 : 11);
  house(kit, l, w, [0.17, 0.74], 2.1, 2.25, 0.8, { roof: 1.12, back: 0.1 });
  house(kit, l, w, [0.3, 0.58], 4.5, 1.75, 0.62, { roof: 1.1, back: 0.1 });
  const white = kit.of(GEL);
  // The arch with the radar, sun beds behind it.
  for (const z of [-1.7, 1.7]) white.bar([-3.6, 4.5, z], [-5, 7, z * 0.85], 0.7, 0.24);
  white.bar([-5, 7, -1.6], [-5, 7, 1.6], 0.8, 0.24, true);
  white.lathe(
    [-5, 7.1, 0],
    [
      [0, 0.5],
      [0.5, 0.5],
      [0.7, 0],
    ],
    8,
  );
  kit.of(CUSHION).box([-9.2, 2.75, 0], [2.4, 0.45, 4.2]);
  kit.of(CUSHION).box([8.2, 2.85, 0], [2.6, 0.3, 2.6]);
  rails(kit, l, w, 0.6, 0.98, y);
  fenders(kit, l, w, 1.2);
  for (let i = 0; i < (kit.lean ? 0 : 6); i++)
    for (const s of [-1, 1])
      kit
        .of(DARK)
        .box([-3 + i * 1.9, 1.35, (s * beam(0.5, 2.4) * w * 0.97) / 2], [0.8, 0.34, 0.12]);
}
/** A palace afloat: four decks. */
function ship(skin: Stuff) {
  return (kit: Kit): void => {
    const [l, w] = [62, 11];
    const y = hull(kit, l, w, 5, skin, kit.lean ? 7 : 13, 2.9);
    house(kit, l, w, [0.12, 0.79], 4.3, 2.7, 0.86, { roof: 1.12, back: 0.05 });
    house(kit, l, w, [0.2, 0.68], 7.2, 2.6, 0.78, { roof: 1.14, back: 0.06 });
    house(kit, l, w, [0.3, 0.6], 10, 2.4, 0.62, { roof: 1.16, back: 0.08 });
    const white = kit.of(GEL);
    white.box([-6, 13.1, 0], [7, 0.9, 3.6]);
    for (const z of [-1.5, 1.5]) white.bar([-5, 12.5, z], [-7.5, 16.5, z * 0.7], 1.1, 0.4);
    white.bar([-7.5, 16.5, -1.6], [-7.5, 16.5, 1.6], 1.2, 0.35, true);
    white.bar([-7.4, 16.6, 0], [-7.8, 20.5, 0], 0.2);
    for (const z of [-1, 1])
      white.lathe(
        [-7.5, 16.7, z],
        [
          [0, 0.7],
          [0.7, 0.75],
          [1.2, 0],
        ],
        8,
      );
    // A pool on the after deck, beds around it, a tender on its cradle.
    kit.of(paint([0.02, 0.3, 0.38], 0.1)).box([-26, 4.35, 0], [3.4, 0.2, 3.8]);
    kit.of(CUSHION).box([-21.5, 4.5, 0], [2.2, 0.5, 6.4]);
    kit.of(CUSHION).box([16.8, 7.4, 0], [3, 0.35, 4]);
    if (kit.lean) return;
    for (let i = 0; i < 13; i++)
      for (const s of [-1, 1])
        kit
          .of(PANE)
          .box(
            [-22 + i * 3.1, 2.7, (s * beam(Math.min(0.72, 0.15 + i * 0.05), 2.9) * w * 0.955) / 2],
            [1.5, 0.7, 0.3],
          );
    rails(kit, l, w, 0.62, 0.99, y, 2.9);
    rails(kit, l, w * 0.86, 0.02, 0.3, () => 7.35);
    fenders(kit, l, w, 2);
  };
}

export interface Boat {
  long: number;
  wide: number;
  levels: readonly { to: number; build(kit: Kit): void }[];
  /** Where guests stand: from and to along x, z, height of the deck. */
  guests: readonly (readonly [number, number, number, number])[];
  /** Lies at a quay wherever there is room. */
  moored: boolean;
}
/** Seen from far: the same with fewer lines. */
const plain =
  (build: (kit: Kit) => void) =>
  (kit: Kit): void =>
    build(Object.assign(Object.create(kit) as Kit, { lean: true }));
const boat = (
  long: number,
  wide: number,
  near: number,
  to: number,
  build: (kit: Kit) => void,
  guests: Boat["guests"] = [],
  moored = true,
): Boat => ({
  long,
  wide,
  moored,
  guests,
  levels: [
    { to: near, build },
    { to, build: plain(build) },
  ],
});
const GUESTS: Boat["guests"] = [
  [-24, -17, -3.6, 7.2],
  [-24, -17, 3.6, 7.2],
  [-19, -13, -2.6, 9.95],
  [-19, -13, 2.4, 9.95],
  [-29, -21, 4.2, 4.3],
];
/** The common ones first: `berthsOf` takes those more often. */
export const BOATS = {
  cruiser: boat(12.5, 3.9, 110, 1500, cruiser),
  sloop: boat(15, 4.1, 130, 1700, sloop),
  dinghy: boat(5.2, 1.9, 60, 500, dinghy),
  yacht: boat(27, 6.6, 190, 3000, yacht, [
    [-12, -8, -1.9, 2.1],
    [-12, -8, 1.9, 2.1],
    [-7, -4, -1.2, 4.6],
  ]),
  ship: boat(62, 11, 320, 6000, ship(GEL), GUESTS),
  "dark-ship": boat(62, 11, 320, 6000, ship(NAVY), [], false),
} as const satisfies Record<string, Boat>;
export type BoatName = keyof typeof BOATS;
