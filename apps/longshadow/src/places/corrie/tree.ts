/** The giant beech: trunk, roots, moss, the burr ledges and the crown. All in the tree's own space, the foot at 0. */
import type { Steps } from "../../steps";
import { add, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Luck } from "../kit/props-wood";
import type { Level } from "../kit";
import { Stock } from "../kit/stock";
import { bend, compass, flake, noise, patch, spray, steps, TAU, tube } from "./shapes";

/** Where a piece's triangles go: its own space, by material. */
export type Of = (material: string, level?: Level) => Stock;

/** Inside of the hollow foot; the floor where the trunk forks. */
export const ROOM = 1.75;
const FORK = 25.6;
/** The way in (bearing, half width, height) and the knothole (bearing, half width, from, to). */
export const DOOR = [90, 0.8, 2.4] as const;
export const KNOT = [45, 0.72, 8, 10.4] as const;
/** Bearings of the six great roots, as `giant` in corrie.rs sets their solids. */
const ROOTS = [15, 140, 190, 240, 300, 345] as const;

/** Radius of the trunk by height, between the solids of the simulation. */
const GIRTH: readonly (readonly [y: number, r: number])[] = [
  [-1.6, 4.1],
  [0, 3.85],
  [1, 3.55],
  [3, 3.4],
  [5.6, 3.5],
  [6.6, 4.35],
  [7.5, 4.75],
  [8, 4.6],
  [8.02, 3.35],
  [10.4, 3.1],
  [11, 2.98],
  [15, 2.92],
  [17, 2.42],
  [20, 2.33],
  [25.6, 2.25],
];
function girth(y: number): number {
  let i = 1;
  while (i < GIRTH.length - 1 && GIRTH[i]![0] < y) i++;
  const [[y0, r0], [y1, r1]] = [GIRTH[i - 1]!, GIRTH[i]!];
  return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
}

/** Degrees between two bearings, -180..180. */
const apart = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;
const bell = (x: number): number => Math.exp(-x * x);
const ramp = (from: number, to: number, x: number): number =>
  Math.min(1, Math.max(0, (x - from) / (to - from)));

/** Burls: bearing, height, size, how far they stand out. */
const BURLS: readonly (readonly [number, number, number, number])[] = [
  [150, 4.6, 0.7, 0.45],
  [262, 2.7, 0.55, 0.35],
  [118, 12.8, 0.8, 0.4],
  [305, 13.5, 0.6, 0.38],
  [20, 14.2, 0.5, 0.3],
  [215, 22, 0.7, 0.35],
  [70, 23.3, 0.5, 0.3],
  [328, 6.2, 0.6, 0.3],
];

/** The trunk's surface: flutes that run up it, roots that swell out of it, burls. */
function radius(az: number, y: number): number {
  // Round the openings it stays as the simulation has it.
  const door = y < 3.4 ? ramp(16, 34, Math.abs(apart(az, DOOR[0]))) : 1;
  const knot = y > 7 && y < 11.4 ? ramp(14, 32, Math.abs(apart(az, KNOT[0]))) : 1;
  const calm = Math.min(door, knot);
  const a = (az * Math.PI) / 180;
  const flutes =
    0.13 * Math.abs(Math.sin(3.5 * a + 0.09 * y + Math.sin(0.23 * y))) +
    0.07 * Math.sin(11 * a + 1.7 * Math.sin(0.31 * y + 2 * a)) +
    0.03 * noise(az, y * 0.6) -
    0.09;
  let out = girth(y) + flutes * calm;
  const spread = Math.exp(-Math.max(0, y) / 1.5);
  for (const foot of ROOTS) out += spread * bell(apart(az, foot) / 11) * calm;
  for (const [at, high, size, far] of BURLS) {
    const d = Math.hypot((apart(az, at) / 57.3) * girth(y), y - high) / size;
    if (d < 2) out += far * bell(d * 1.3) * (1 + 0.45 * noise(az * 7, y * 9)) * calm;
  }
  return out;
}

const trunkAt =
  (lift: (az: number, y: number) => number) =>
  (az: number, y: number): V3 =>
    compass(az, radius(az, y) + lift(az, y), y);

/** Above 0 inside one of the openings, about in metres. */
function hole(az: number, y: number): number {
  const inside = (mid: number, half: number, from: number, to: number): number =>
    Math.min(
      half - Math.abs(apart(az, mid) / 57.3) * radius(mid, y),
      to - y,
      from > 0 ? y - from : 1,
    );
  return Math.max(inside(DOOR[0], DOOR[1], 0, DOOR[2]), inside(...KNOT));
}

/** How much moss: it climbs from the foot on the side that faces east-north-east, where no afternoon came. */
function mossy(az: number, y: number): number {
  const side = Math.cos((apart(az, 55) * Math.PI) / 180);
  const speckle = 0.16 * noise(az * 5, y * 7);
  const creep = 0.75 * side - 0.05 - y * 0.035 + 0.5 * noise(az * 2, y * 0.8) + speckle;
  const foot = 0.75 - y * 0.6 + 0.4 * noise(az * 3, y * 2) + speckle;
  return Math.max(creep, foot);
}

/** Bleached grey, on the side the afternoon had. */
function bleached(az: number, y: number): number {
  return 62 + 22 * noise(az, y * 0.45) + 8 * noise(az * 6, y * 3) - Math.abs(apart(az, 262));
}

/** Soft: thin at its edges, thick where it is old. */
const cushion = (az: number, y: number): number => -0.012 + 0.07 * Math.min(1, mossy(az, y) * 1.6);

const COLUMNS = steps(0, 360, 112);
const barkUv = (az: number, y: number): [number, number] => [(az / 360) * 10, y / 2];

export function* trunk(of: Of): Steps {
  const rows = [...steps(-1, 2.4, 10), ...steps(2.4, 8, 18).slice(1), 8.02];
  rows.push(...steps(8.02, 10.4, 7).slice(1), ...steps(10.4, FORK, 38).slice(1));
  const flush = trunkAt(() => 0);
  const skin = (name: string, keep: (az: number, y: number) => number): void =>
    patch(of(name), flush, COLUMNS, rows, barkUv, (az, y) => Math.min(keep(az, y), -hole(az, y)));
  skin("beech", (az, y) => -bleached(az, y));
  yield;
  skin("beechPale", bleached);
  yield;
  patch(
    of("moss"),
    trunkAt(cushion),
    steps(0, 360, 160),
    [...steps(-0.6, 8, 40), ...steps(8.4, FORK, 36)],
    (az, y) => [(az / 360) * 20, y],
    (az, y) => Math.min(mossy(az, y), -hole(az, y) * 3),
  );
  yield;
  // Its shape from afar.
  patch(
    of("beech", "far"),
    (az, y) => compass(az, girth(y), y),
    steps(0, 360, 12),
    [-1, 6, 7.6, 8.1, 16, FORK],
    barkUv,
  );
}

/** A root that grows out of the foot, high and narrow like a buttress, and dives into the ground. */
export function buttressRoot(of: Of, { size: [w, h, long] }: { size: V3 }, luck: Luck): void {
  const wander = (): number => (luck() - 0.5) * 0.9;
  const path: V3[] = [
    [0, h + 0.9, -2.4],
    [0, h * 0.6, -3.3],
    [wander() * 0.3, 1.05, -4.3],
    [wander() * 0.6, 0.45, -(long - 0.3)],
    [wander(), 0.14, -long - 0.9],
    [wander() * 1.6, -0.02, -long - 2.1],
    [wander() * 2.4, -0.3, -long - 3.2],
  ];
  const thick = (t: number): number => w * (0.62 - 0.54 * t) * (1 + 0.14 * Math.sin(t * 23));
  tube(of("beech", "both"), path, thick, 10, 1.55);
  tube(
    of("moss"),
    path.slice(2).map(([x, y, z], i): V3 => [x, y + thick((i + 2) / 6) * 1.05, z]),
    (t) => w * (0.2 - 0.17 * t),
    6,
    0.45,
  );
  // A second, thinner one that leaves it sideways.
  const side = luck() < 0.5 ? -1 : 1;
  tube(
    of("beech"),
    [
      [0, 0.6, -4.4],
      [side * 0.8, 0.18, -5.6],
      [side * 1.9, -0.15, -6.4 - luck()],
    ],
    (t) => 0.2 - 0.14 * t,
    6,
  );
}

/** Just inside the bark, where a ledge grows out of it. */
const skinned = (az: number, y: number): number => radius(az, y) - 0.06;
const ledgeUv = (az: number, t: number): [number, number] => [(az / 360) * 12, t * 1.5];

/**
 * A burr ledge of the trunk, where one can stand: on the side of the way up it carries one great bracket fungus
 * (bearing `face`), elsewhere the wood itself swells out to the edge. `full`: the radius of the solid.
 */
export function ledge(
  of: Of,
  { full, thick, face }: { full: number; thick: number; face: number },
  y: number,
  luck: Luck,
): void {
  const turn = luck() * 6;
  const fan = (az: number): number => bell((apart(az, face) / 75) ** 2);
  const rim = (az: number): number =>
    full * (0.9 + 0.13 * fan(az) + 0.04 * noise(az, turn) + 0.02 * Math.sin(az / 4.3 + turn));
  const around = steps(0, 360, 90);
  // Flat on top, a little rounded at the lip. t: 0 at the trunk, 1 at the lip.
  const top = (az: number, t: number): V3 => {
    const r = skinned(az, y) + (rim(az) - skinned(az, y)) * t;
    return compass(az, r, y + 0.012 * Math.sin(t * 26 + turn) * fan(az) - 0.1 * t ** 8);
  };
  const deep = (az: number): number => thick + (1 - fan(az)) * 1.5 + 0.2 * noise(az * 2, turn);
  // From the lip down and in, until it is trunk again. t: 0 at the trunk, 1 at the lip.
  const under = (az: number, t: number): V3 => {
    const foot = y - deep(az) - 0.5;
    const s = Math.max(0, 1 - t);
    const r = rim(az) + (skinned(az, foot) - rim(az)) * (fan(az) * s + (1 - fan(az)) * s ** 0.6);
    const down = 0.1 + (y - foot - 0.1) * s ** (1.6 - fan(az));
    return compass(az, r, y - down);
  };
  const out = steps(0, 1, 6);
  patch(of("earth"), top, around.toReversed(), out, ledgeUv, (az, t) =>
    Math.min(fan(az) - 0.4, 0.86 - t),
  );
  patch(
    of("beechPale"),
    top,
    around.toReversed(),
    out,
    ledgeUv,
    (az, t) =>
      Math.max(t - 0.86, 0) * fan(az) - 0.001 + Math.max(0, fan(az) - 0.4) * (t > 0.86 ? 1 : 0),
  );
  patch(of("moss"), top, around.toReversed(), out, ledgeUv, (az) => 0.4 - fan(az));
  patch(of("beechPale"), under, around, out, ledgeUv, (az) => fan(az) - 0.55);
  patch(of("beech"), under, around, out, ledgeUv, (az) => 0.55 - fan(az));
  // Smaller brackets under it.
  for (let i = 0; i < 4; i++) {
    const az = face - 55 + 37 * i + 14 * luck();
    const at = y - thick - 0.45 - 0.55 * luck();
    const wide = 0.45 + 0.35 * luck();
    const base = skinned(az, at) + 0.05;
    const shape = (a: number, t: number): V3 => {
      const c = compass(az, base);
      const o = compass(az + a, wide * t);
      return [c[0] + o[0], at - 0.04 * t * t, c[2] + o[2]];
    };
    const fanned = steps(-100, 100, 10);
    patch(of("earth"), shape, fanned.toReversed(), [0.02, 0.5, 1], ledgeUv);
    patch(
      of("beechPale"),
      (a, t) => add(shape(a, t), [0, -0.2 * (1 - t * t), 0]),
      fanned,
      [0.02, 0.5, 1],
      ledgeUv,
    );
  }
}

/** Where a great limb leaves the trunk, its bearing, its reach, the height of its end, and of its hanging tip. */
const LIMBS: readonly (readonly [
  from: number,
  az: number,
  far: number,
  to: number,
  tip: number,
])[] = [
  [24, 250, 15, 32, 25],
  [23.5, 325, 14, 33, 23.5],
  [26, 190, 14, 36, 29],
  [29, 20, 13.5, 36, 30],
  [31, 130, 12, 41, 35],
  [32, 285, 11, 41, 35],
  [34, 55, 10, 42, 36],
  [25, 298, 10, 29, 21],
  [28, 215, 11, 40, 34],
];

/** Middle of the crown, and what its sprays may use: sprays, and leaves on a full one. */
const HEART: V3 = [0, 31, 0];
const SPRAYS = 510;
const LEAVES = 225;

/** One of the few sprays that the crown repeats: where it hangs, the way it grows, how large, and which one. */
export interface Hung {
  at: V3;
  out: V3;
  radius: number;
  which: number;
}
/** How steeply each of them is lit, in radians, and whether it is one of the dark ones. */
const SHAPES = [
  [0.25, true],
  [0.7, true],
  [0.45, false],
  [1.15, false],
] as const;
/** Their leaves, growing towards -z from the origin, `radius` 1.6. */
export function sprays(luck: Luck): { stock: Stock; dark: boolean }[] {
  return SHAPES.map(([up, dark]) => {
    const stock = new Stock();
    const heart: V3 = [0, -20 * Math.sin(up), 20 * Math.cos(up)];
    const at: V3 = [0, 0, 0];
    spray(
      new Stock(),
      stock,
      { at, out: [0, 0, -1], radius: 1.6, leaves: LEAVES, heart, high: true },
      luck,
    );
    return { stock, dark };
  });
}

/** The great limbs and the layered sprays of leaves on them: what is seen from a kilometre off. */
export function crown(of: Of, out: number, high: number, luck: Luck): Hung[] {
  const bark = of("beech", "both");
  const stem: V3 = [-1, 32, 0.7];
  tube(bark, bend([-0.6, 24.5, 0.4], stem, 4, 0, luck, 0.2), (t) => 1.7 - 0.5 * t, 12);
  tube(bark, bend(stem, [0.4, high - 6, -0.5], 6, 0, luck, 0.5), (t) => 1.2 - 1 * t, 9);
  const spots: V3[] = [];
  for (const [from, az, far, to, tip] of LIMBS) {
    const a = compass(az, 1.2, from);
    const elbow = compass(az + 16 * (luck() - 0.5), far * 0.55, from + (to - from) * 0.8);
    const end = compass(az, far, to - 1);
    const hang = compass(az + 8 * (luck() - 0.5), far + 3.5, tip);
    const path = [
      ...bend(a, elbow, 4, -0.7, luck, 0.6),
      ...bend(elbow, end, 3, -0.5, luck, 0.6).slice(1),
      ...bend(end, hang, 3, -1, luck, 0.3).slice(1),
    ];
    tube(bark, path, (t) => 0.72 * (1 - t) ** 0.8 + 0.05, 8);
    for (const [i, at] of path.entries()) {
      if (i < 3) continue;
      if (i > 7) spots.push(add(at, [0, -0.2, 0]));
      for (const way of [-1, 1]) {
        const turn = az + way * (50 + 50 * luck());
        const reach = 1.4 + 2.2 * luck();
        const p = add(at, compass(turn, reach, 0.3 + 1.3 * luck() - (i > 7 ? 1.2 : 0)));
        tube(of("beech"), bend(at, p, 2, -0.2, luck, 0.4), (t) => 0.11 - 0.08 * t, 4);
        spots.push(p);
      }
    }
    spots.push(add(hang, [0, -0.3, 0]), add(end, [0, 0.4, 0]));
  }
  // A dome of layers over them all.
  const fill = SPRAYS - spots.length;
  for (let i = 0; i < fill; i++) {
    const t = (i + 0.5) / fill;
    const a = i * 2.39996;
    const lat = Math.asin(1 - t * 1.25);
    const k = [1, 0.86, 0.7, 0.95][i % 4]! * (0.88 + 0.24 * luck());
    // East of the trunk hang the bell and the dead limb: the leaves stay above them.
    const floor = Math.sin(a) > 0.6 ? 33.5 : 27.5;
    const y = 33 + Math.sin(lat) * (high - 35) * k + (luck() - 0.5) * 1.5;
    spots.push([
      Math.sin(a) * Math.cos(lat) * out * k,
      Math.max(floor + 2.5 * luck(), y),
      -Math.cos(a) * Math.cos(lat) * out * k,
    ]);
  }
  const hung: Hung[] = [];
  for (const [i, at] of spots.entries()) {
    const rim = Math.min(1, Math.hypot(at[0], at[2]) / out);
    const flat: V3 = [at[0] + luck() - 0.5, 0, at[2] + luck() - 0.5];
    const lower = at[1] < 34 || rim < 0.55;
    const wide = 1.35 + 0.65 * luck() - 0.25 * rim;
    const grows = unit(flat);
    const dark = lower === i % 7 > 0;
    const steep = Math.atan2(at[1] - HEART[1], Math.hypot(at[0], at[2])) > (dark ? 0.45 : 0.8);
    hung.push({ at, out: grows, radius: wide, which: (dark ? 0 : 2) + Number(steep) });
    // Only its twig is drawn here.
    const bare = { at, out: grows, radius: wide, leaves: 0, heart: HEART, high: true };
    spray(of("beech"), of("beechLeaf"), bare, luck);
    // From afar: a few large ragged flakes where the spray is.
    for (let k = 0; k < 4; k++) {
      const p = add(at, [3 * (luck() - 0.5), 1.4 * (luck() - 0.5), 3 * (luck() - 0.5)]);
      const b = luck() * TAU;
      const u: V3 = [Math.cos(b) * 1.5, luck() - 0.5, Math.sin(b) * 1.5];
      const v: V3 = [-Math.sin(b) * 1.1, luck() - 0.5, Math.cos(b) * 1.1];
      const n = unit(add(unit(sub(p, HEART)), [0, 0.8, 0]));
      flake(
        of(lower ? "beechLeafDeep" : "beechLeaf", "far"),
        sub(p, u),
        add(p, v),
        add(p, scale(u, 0.7)),
        n,
        k < 2 ? [0, 1, 0] : [n[0], -0.4, n[2]],
      );
    }
  }
  return hung;
}
