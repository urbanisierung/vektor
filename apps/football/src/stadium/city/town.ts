/**
 * What all the cities are made of: ground and water, blocks of houses along streets, trees, lamps, cars, towers, hills, bridges,
 * ships and cranes. Everything is seeded, so that a city is the same every time.
 */
import type { Rgb } from "@vektor/engine";
import { circle, type Outline, type P2, rect, type Shape, type V3 } from "@vektor/shell/shape";
import {
  concrete,
  curtain,
  floodlit,
  glow,
  type Kit,
  lamps,
  line,
  paint,
  paving,
  steel,
  type Stuff,
  water,
} from "../kit";

export type Rand = () => number;
/** Mulberry32. */
export function random(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(rand: Rand, from: readonly T[]): T =>
  from[Math.floor(rand() * from.length)]!;
export const between = (rand: Rand, a: number, b: number): number => a + rand() * (b - a);

/** A storey and a bay of a `front`. */
export const STOREY = 3.5;
export const BAY = 2.7;
export const GROUND = -0.05;

export const ASPHALT = concrete([0.052, 0.054, 0.06]);
export const PAVEMENT = paving([0.25, 0.23, 0.2]);
/** Woods so far off that the air has made them blue. */
const FAR_WOOD = concrete([0.07, 0.1, 0.11]);
export const GRASS = concrete([0.07, 0.115, 0.032]);
export const LEAVES: readonly Stuff[] = [paint([0.045, 0.1, 0.028], 0.95)];
export const AUTUMN: readonly Stuff[] = [
  paint([0.045, 0.1, 0.028], 0.95),
  paint([0.11, 0.135, 0.03], 0.95),
];
const TRUNK = paint([0.07, 0.048, 0.032], 0.9);
const POST = line([0.035, 0.04, 0.042]);
const LAMP = lamps([5, 3.4, 1.6]);
export const RED = lamps([7, 0.25, 0.1]);
export const CARS: readonly Stuff[] = [
  paint([0.02, 0.022, 0.028], 0.25, 0.6),
  paint([0.45, 0.46, 0.48], 0.25, 0.7),
  paint([0.25, 0.02, 0.015], 0.25, 0.4),
];

// Ground and water.

const FAR = 2500;

/** A wall of a quay from z or x `a` to `b` at `at`, facing `out`. */
function quay(kit: Kit, alongZ: boolean, at: number, a: number, b: number, out: 1 | -1): void {
  const put = (t: number, y: number): V3 => (alongZ ? [at, y, t] : [t, y, at]);
  kit
    .of(FLATROOF)
    .facing(
      [put(a, -4), put(b, -4), put(b, GROUND), put(a, GROUND)],
      alongZ ? [out, 0, 0] : [0, 0, out],
    );
}
const river = (kit: Kit): Shape => kit.of(water, { castsShadow: false, drifts: true });

/**
 * Everything from radius 130 out to 2500 m. With `shore` the side +x is open: water from the quay at x = 100 to there.
 * With `bed` a river runs along x between these two z. `canals`, only beside a shore: more of them, ending before the quay.
 */
export function ground(
  kit: Kit,
  stuff: Stuff,
  { shore, bed, canals = [] }: { shore?: number; bed?: P2; canals?: readonly P2[] } = {},
): void {
  const s = kit.of(stuff);
  const R = 130;
  if (shore === undefined) {
    const holes: Outline[] = [circle(0, 0, R, 48)];
    if (bed) {
      const [a, b] = bed;
      holes.push(rect(0, (a + b) / 2, FAR * 2 - 20, b - a));
      river(kit).flat(rect(0, (a + b) / 2, FAR * 2, b - a + 60), -2.2);
      quay(kit, false, a, -FAR, FAR, 1);
      quay(kit, false, b, -FAR, FAR, -1);
      for (const z of [a - 0.6, b + 0.6])
        kit.of(CORNICE).box([0, 0.3, z], [FAR * 2, 0.8, 1.2], false);
    }
    s.flat(rect(0, 0, FAR * 2, FAR * 2), GROUND, true, holes);
    return;
  }
  const zc = Math.sqrt(R * R - 100 * 100);
  const from = Math.asin(zc / R);
  const arc = Array.from({ length: 41 }, (_, i): P2 => {
    const a = -from - (i / 40) * (Math.PI * 2 - 2 * from);
    return [Math.cos(a) * R, Math.sin(a) * R];
  });
  const beds = canals.map(([a, b]) => rect(-356, (a + b) / 2, 888, b - a));
  s.flat([[-FAR, -FAR], [100, -FAR], ...arc, [100, FAR], [-FAR, FAR]], GROUND, true, beds);
  for (const [a, b] of canals) {
    river(kit).flat(rect(-356, (a + b) / 2, 920, b - a + 30), -2.2);
    quay(kit, false, a, -800, 88, 1);
    quay(kit, false, b, -800, 88, -1);
    quay(kit, true, 88, a, b, -1);
    quay(kit, true, -800, a, b, 1);
    for (const z of [a - 0.4, b + 0.4]) kit.of(CORNICE).box([-356, 0.1, z], [888, 0.3, 0.8], false);
  }
  s.flat(
    [
      [shore, -FAR],
      [FAR, -FAR],
      [FAR, FAR],
      [shore, FAR],
    ],
    GROUND,
  );
  river(kit).flat(rect((shore + 70) / 2, 0, shore - 40, FAR * 2), -2.2);
  quay(kit, true, 100, -FAR, FAR, 1);
  quay(kit, true, shore, -FAR, FAR, -1);
  // A kerb of dressed stone, only where it does not cross the promenade.
  for (const x of [99.4, shore + 0.6])
    for (const [a, b] of [
      [-FAR, -100],
      [100, FAR],
    ] as const)
      kit.of(CORNICE).box([x, 0.15, (a + b) / 2], [1.2, 0.4, b - a], false);
}

// Houses.

/** `gable`: ridge along the street; `front` and `stepped`: the gable faces the street. */
export type Roof = "gable" | "mansard" | "flat" | "hip" | "front" | "stepped";
export interface Style {
  walls: readonly Stuff[];
  roofs: readonly Stuff[];
  roof: Roof;
  storeys: readonly [number, number];
  /** Widths in bays. */
  bays?: readonly [number, number];
  chimney?: Stuff;
  /** Height of a gabled roof over half its depth. Default 0.8. */
  pitch?: number;
  /** Gable ends, default the chimney's stuff or the roof's. */
  gable?: Stuff;
  /** Gables towards the street, by wall: the same colour without windows. */
  gables?: readonly Stuff[];
  /** Beside the windows of fronts seen from close by. */
  shutters?: Stuff;
  /** Whatever else a house carries. */
  extra?: (
    kit: Kit,
    rand: Rand,
    at: V3,
    yaw: number,
    size: readonly [number, number, number],
    detail: Detail,
  ) => void;
}
const POT = paint([0.33, 0.12, 0.06], 0.8);
const FLATROOF = concrete([0.09, 0.09, 0.095]);
const CORNICE = concrete([0.45, 0.42, 0.36]);
/** A window that is lit at night. */
export const PANE = glow([0.04, 0.045, 0.06], [0.9, 0.6, 0.25]);

/** How much is moulded: 2 near, with chimneys and pots; 1 roofs and fronts; 0 bare. */
export type Detail = 0 | 1 | 2;

/**
 * A house on `GROUND` with its front towards +z, turned by `yaw`; `w` along the street, `d` deep. Returns the height of its eaves.
 */
export function house(
  kit: Kit,
  rand: Rand,
  at: P2,
  yaw: number,
  w: number,
  d: number,
  style: Style,
  detail: Detail,
  /** Height of the ground under it, for towns on a slope. */
  up = 0,
): number {
  const storeys = Math.round(between(rand, style.storeys[0] - 0.49, style.storeys[1] + 0.49));
  const h = storeys * STOREY;
  const which = Math.floor(rand() * style.walls.length);
  const wall = style.walls[which]!;
  const roof = pick(rand, style.roofs);
  const place: V3 = [at[0], up, at[1]];
  const put = (stuff: Stuff): Shape => kit.of(stuff).place(place, yaw);
  const [a, b] = [w / 2, d / 2];
  // On a slope one storey more, to stand in it.
  put(wall).walls(rect(0, 0, w, d), { from: up > 0 ? -STOREY : GROUND, to: h, top: false });
  if (style.shutters && detail === 2 && Math.hypot(...at) < 260) {
    const bays = Math.max(1, Math.round(w / BAY));
    const s = put(style.shutters);
    for (let k = 0; k < bays; k++)
      for (let storey = 0; storey < storeys; storey++)
        for (const side of [-1, 1]) {
          const x = -a + ((k + 0.5) * w) / bays + side * 0.92 * (w / bays / BAY);
          const y = storey * STOREY + 0.6;
          s.face([
            [x - 0.27, y, b + 0.06],
            [x + 0.27, y, b + 0.06],
            [x + 0.27, y + 1.9, b + 0.06],
            [x - 0.27, y + 1.9, b + 0.06],
          ]);
        }
  }
  if (style.roof === "flat") {
    put(FLATROOF).flat(rect(0, 0, w, d), h + 0.3);
    put(CORNICE).walls(rect(0, 0, w + 0.5, d + 0.5), {
      from: h - 0.25,
      to: h + 0.55,
      top: false,
    });
    if (detail === 2)
      put(FLATROOF).box(
        [between(rand, -a / 2, a / 2), h + 1.3, between(rand, -b / 2, b / 2)],
        [2.4, 2, 2],
        false,
      );
  } else if (style.roof === "mansard") {
    const rise = 3.2;
    put(roof).walls(rect(0, 0, w + 0.3, d + 0.5), {
      from: h,
      to: h + rise,
      into: rect(0, 0, w - 0.3, d - 3),
      top: false,
    });
    put(FLATROOF).walls(rect(0, 0, w - 0.3, d - 3), {
      from: h + rise,
      to: h + rise + 0.7,
      into: rect(0, 0, w - 1, Math.max(0.1, d - 7)),
    });
    if (detail === 2)
      for (let x = -a + 2; x < a - 1; x += 3.2) {
        put(CORNICE).box([x, h + 1.45, b - 0.7], [1.3, 1.8, 1], false);
        put(rand() < 0.4 ? PANE : CARS[0]!).face([
          [x - 0.45, h + 0.8, b - 0.18],
          [x + 0.45, h + 0.8, b - 0.18],
          [x + 0.45, h + 2.1, b - 0.18],
          [x - 0.45, h + 2.1, b - 0.18],
        ]);
      }
  } else if (style.roof === "hip") {
    const rise = (Math.min(w, d) / 2) * (style.pitch ?? 0.7);
    const ridge = rect(0, 0, Math.max(0.1, w - d), Math.max(0.1, d - w));
    put(roof).walls(rect(0, 0, w + 0.8, d + 0.8), {
      from: h,
      to: h + rise,
      into: ridge,
      top: false,
    });
  } else if (style.roof === "front" || style.roof === "stepped") {
    const rise = a * (style.pitch ?? 1);
    for (const side of [-1, 1])
      put(roof).facing(
        [
          [side * (a + 0.1), h - 0.1, -b],
          [side * (a + 0.1), h - 0.1, b],
          [0, h + rise, b],
          [0, h + rise, -b],
        ],
        [side, 1, 0],
      );
    const end = style.gables?.[which] ?? style.chimney ?? roof;
    const face = (z: number, out: number, points: readonly P2[], stuff: Stuff = end): void =>
      put(stuff).facing(
        points.map(([x, y]): V3 => [x, y, z]),
        [0, 0, out],
      );
    face(-b, -1, [
      [-a, h],
      [a, h],
      [0, h + rise],
    ]);
    if (style.roof === "front") {
      face(b, 1, [
        [-a, h],
        [a, h],
        [0, h + rise],
      ]);
    } else {
      // Three steps that stand above the roof, each with its coping of pale stone.
      let low = h;
      for (const [half, to] of [
        [a, h + rise * 0.38],
        [a * 0.66, h + rise * 0.76],
        [a * 0.3, h + rise * 1.18],
      ] as const) {
        face(b + 0.05, 1, [
          [-half, low],
          [half, low],
          [half, to],
          [-half, to],
        ]);
        if (detail === 2) face(b + 0.1, 1, rect(0, to + 0.12, half * 2 + 0.3, 0.3), CORNICE);
        low = to;
      }
    }
    // A loft door under the ridge.
    if (detail === 2) face(b + 0.1, 1, rect(0, h + rise * 0.35, 1.1, 1.5), PANE);
    kit.of(end).place();
    kit.of(PANE).place();
  } else {
    const rise = b * (style.pitch ?? 0.8);
    const o = 0.4;
    const low = h - (o * rise) / b;
    const s = put(roof);
    for (const side of [-1, 1])
      s.facing(
        [
          [-a, low, side * (b + o)],
          [a, low, side * (b + o)],
          [a, h + rise, 0],
          [-a, h + rise, 0],
        ],
        [0, 1, side],
      );
    const end = put(style.gable ?? style.chimney ?? roof);
    for (const side of [-1, 1])
      end.facing(
        [
          [side * a, h, -b],
          [side * a, h, b],
          [side * a, h + rise, 0],
        ],
        [side, 0, 0],
      );
  }
  if (detail > 0 && style.chimney && (detail === 2 || rand() < 0.4)) {
    const top =
      style.roof === "gable"
        ? h + b * (style.pitch ?? 0.8)
        : style.roof === "mansard"
          ? h + 3.9
          : h + 1;
    const x = (rand() < 0.5 ? -1 : 1) * (a - 0.55);
    const s = put(style.chimney);
    s.box([x, top + 0.2, 0], [0.8, 1.8, 1.9], false);
    // Pots on top of those one sees from close by.
    if (detail === 2 && Math.hypot(...at) < 235)
      put(POT).box([x, top + 1.35, 0], [0.34, 0.5, 1.5], false);
  }
  put(wall).place();
  for (const stuff of [roof, FLATROOF, CORNICE, POT]) kit.of(stuff).place();
  if (style.chimney) kit.of(style.chimney).place();
  if (style.gable) kit.of(style.gable).place();
  style.extra?.(kit, rand, place, yaw, [w, d, h], detail);
  return h;
}

/** A row of houses from `a` to `b`, their fronts to the left of the way; `skip` leaves gaps. */
export function terrace(
  kit: Kit,
  rand: Rand,
  a: P2,
  b: P2,
  depth: number,
  style: Style,
  detail: Detail,
  skip?: (x: number, z: number) => boolean,
  up?: (x: number, z: number) => number,
): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const n: P2 = [t[1], -t[0]];
  const yaw = Math.atan2(n[0], n[1]);
  const [least, most] = style.bays ?? [3, 5];
  // Far away neighbours are one house.
  const merge = detail === 2 ? 1 : detail === 1 ? 2 : 4;
  for (let at = 0; long - at > BAY * 2;) {
    let w = Math.round(between(rand, least - 0.49, most + 0.49)) * BAY * merge;
    if (long - at - w < BAY * 3) w = long - at;
    const s = at + w / 2;
    const [x, z] = [a[0] + t[0] * s - (n[0] * depth) / 2, a[1] + t[1] * s - (n[1] * depth) / 2];
    if (!skip?.(x, z))
      house(kit, rand, [x, z], yaw, w, depth + between(rand, -0.6, 0.6), style, detail, up?.(x, z));
    at += w;
  }
}

// Green things, lamps, cars.

/** A round crown, lumpy, or a poplar, or an umbrella pine. */
export function tree(
  kit: Kit,
  rand: Rand,
  [x, z]: P2,
  high: number,
  kind: "round" | "poplar" | "pine" = "round",
  leaves: readonly Stuff[] = LEAVES,
  foot = GROUND,
): void {
  const sides = kit.lean ? 4 : 5;
  const [trunk, wide] =
    kind === "poplar" ? [0.14, 0.13] : kind === "pine" ? [0.68, 0.42] : [0.3, 0.36];
  if (!kit.lean) kit.of(TRUNK).bar([x, foot, z], [x, foot + high * (trunk + 0.1), z], high * 0.045);
  const low = foot + high * trunk;
  const span = high * (1 - trunk);
  const profile: readonly P2[] =
    kind === "pine"
      ? [
          [0, 0.1],
          [0.3, 1],
          [0.75, 0.75],
          [1, 0.02],
        ]
      : [
          [0, 0.2],
          [0.3, 0.95],
          [0.7, 0.85],
          [1, 0.02],
        ];
  const turn = rand() * 6;
  const rows = profile.map(([y, r]) => {
    const row = Array.from({ length: sides }, (_, i): V3 => {
      const a = turn - (i / sides) * Math.PI * 2;
      const k = high * wide * r * between(rand, 0.72, 1.2);
      return [
        x + Math.cos(a) * k,
        low + y * span + between(rand, -0.04, 0.04) * span,
        z + Math.sin(a) * k,
      ];
    });
    return [...row, row[0]!];
  });
  kit.of(pick(rand, leaves)).grid(rows);
}

export function lamppost(kit: Kit, [x, z]: P2, high = 7, foot = 0): void {
  if (!kit.lean)
    kit.of(POST).line(
      [
        [x, foot, z],
        [x, foot + high, z],
      ],
      0.11,
    );
  kit.of(LAMP).lamp([x, foot + high + 0.2, z], 0.28);
}

export function car(kit: Kit, rand: Rand, [x, z]: P2, yaw: number): void {
  const s = kit.of(pick(rand, CARS)).place([x, 0, z], yaw);
  s.box([0, 0.6, 0], [4.3, 0.75, 1.85], false);
  s.walls(rect(-0.2, 0, 2.4, 1.75), { from: 0.97, to: 1.55, into: rect(-0.4, 0, 1.5, 1.55) });
  s.place();
}

// Blocks of houses.

export interface Town {
  seed: number;
  /** Turn of the grid of streets, radians. */
  angle?: number;
  /** A block and the street beside it, metres. */
  block?: P2;
  street?: number;
  /** Near: single houses with chimneys, trees, cars. Mid: longer roofs. Far: one or two bodies a block. */
  near?: number;
  mid?: number;
  far?: number;
  depth?: number;
  /** May a house or a tree stand here? Water, squares, landmarks. `r` is how much room it takes. */
  keep?: (x: number, z: number, r: number) => boolean;
  /** Which style a block has. */
  style: (x: number, z: number, rand: Rand) => Style;
  /** How many of the courtyards are parks without houses. Default 0.08. */
  parks?: number;
  trees?: readonly Stuff[];
  cars?: boolean;
  /** Height of the ground at a point: a hill moulded with `hill` and no roughness. */
  up?: (x: number, z: number) => number;
}

/** Fills the land around the stadium with blocks and streets. */
export function town(kit: Kit, plan: Town): void {
  const {
    seed,
    angle = 0,
    block: [bw, bd] = [78, 52] as P2,
    street = 14,
    depth = 11,
    parks = 0.08,
    keep = () => true,
    trees = LEAVES,
    up = () => 0,
  } = plan;
  const near = kit.lean ? 0 : (plan.near ?? 320);
  const mid = kit.lean ? 300 : (plan.mid ?? 600);
  const far = kit.lean ? Math.min(plan.far ?? 1250, 1150) * 0.8 : (plan.far ?? 1250);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turn = (u: number, v: number): P2 => [u * c - v * s, u * s + v * c];
  const [pw, pd] = [bw + street, bd + street];
  const n = Math.ceil(far / Math.min(pw, pd)) + 1;
  for (let i = -n; i <= n; i++)
    for (let k = -n; k <= n; k++) {
      const rand = random(seed + i * 7919 + k * 104729);
      const [u, v] = [i * pw + pw / 2, k * pd];
      const [x, z] = turn(u, v);
      const off = Math.hypot(x, z);
      if (off > far) continue;
      const style = plan.style(x, z, rand);
      const inside = (px: number, pz: number, r: number): boolean =>
        Math.hypot(px, pz) > 148 + r && keep(px, pz, r);
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => turn(u + (a! * bw) / 2, v + (b! * bd) / 2));
      const whole = [...corners, [x, z] as P2].every(([px, pz]) => inside(px, pz, 0));
      if (off > mid) {
        if (!whole || (kit.lean && (i + 2 * k) % 3)) continue;
        // Far off: two long bodies with roofs.
        if (!kit.lean && up(x, z) < 0.5)
          kit.of(PAVEMENT).flat(
            corners.map(([px, pz]) => [px, pz] as P2),
            0.04,
          );
        const flat: Style = { ...style, roof: style.roof === "flat" ? "flat" : "gable" };
        delete (flat as { chimney?: Stuff }).chimney;
        for (const side of kit.lean || off > 850 ? [0] : [-1, 1]) {
          const [px, pz] = turn(u, v + (side * (bd - depth)) / 2);
          const wide = bw * between(rand, 0.7, 0.95);
          house(kit, rand, [px, pz], -angle, wide, depth * 1.3, flat, 0, up(px, pz));
        }
        continue;
      }
      const detail: Detail = off < near ? 2 : off < (near + mid) / 2 ? 1 : 0;
      const park = rand() < parks;
      if (whole && corners.every(([px, pz]) => up(px!, pz!) < 0.5)) {
        kit.of(park ? GRASS : PAVEMENT).flat(
          corners.map(([px, pz]) => [px, pz] as P2),
          0.04,
        );
      }
      const green = (count: number, spread: number): void => {
        for (let t = 0; t < count; t++) {
          const [px, pz] = turn(
            u + between(rand, -0.5, 0.5) * spread * bw,
            v + between(rand, -0.5, 0.5) * spread * bd,
          );
          if (inside(px, pz, 4))
            tree(kit, rand, [px, pz], between(rand, 8, 14), "round", trees, up(px, pz));
        }
      };
      if (park) green(kit.lean ? 4 : detail === 2 ? 14 : 8, 0.85);
      else {
        for (let e = 0; e < 4; e++) {
          // The two long sides first; the short ones fit between them.
          const long = e % 2 === 0;
          const [a, b] = [corners[e]!, corners[(e + 1) % 4]!];
          const length = long ? bw : bd;
          const inset = long ? 0 : depth + 1;
          const at = (f: number): P2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          terrace(
            kit,
            rand,
            at(inset / length),
            at(1 - inset / length),
            depth,
            style,
            detail,
            (px, pz) => !inside(px, pz, depth * 0.8),
            up,
          );
        }
        green(detail === 2 ? 3 : detail === 1 ? 1 : 0, 0.45);
      }
      if (off > mid * 0.75) continue;
      // Lamps at two corners, cars along one kerb, street trees along another.
      for (const [a, b] of [
        [-1, -1],
        [1, 1],
      ] as const) {
        const [px, pz] = turn(u + a * (bw / 2 + 1.5), v + b * (bd / 2 + 1.5));
        if (inside(px, pz, 1)) lamppost(kit, [px, pz], 7, up(px, pz));
      }
      if (detail === 2 && (plan.cars ?? true)) {
        for (let t = -bw / 2 + 8; t < bw / 2 - 4; t += 7) {
          if (rand() > 0.3) continue;
          const [px, pz] = turn(u + t, v + bd / 2 + 2.3);
          if (inside(px, pz, 3) && up(px, pz) < 0.5) car(kit, rand, [px, pz], -angle);
        }
        if (rand() < 0.45)
          for (let t = -bw / 2 + 8; t < bw / 2 - 4; t += 13) {
            const [px, pz] = turn(u + t, v - bd / 2 - 2.6);
            if (inside(px, pz, 3))
              tree(kit, rand, [px, pz], between(rand, 7, 9), "round", trees, up(px, pz));
          }
      }
    }
}

/** A ring of street around the stadium's paving, with trees and lamps. */
export function ring(
  kit: Kit,
  seed: number,
  trees: readonly Stuff[] = LEAVES,
  keep: (x: number, z: number) => boolean = () => true,
): void {
  const rand = random(seed);
  const count = kit.lean ? 30 : 76;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (keep(c * 144, s * 144)) lamppost(kit, [c * 143, s * 143], 8);
    const [x, z] = [Math.cos(a + 0.04) * 147, Math.sin(a + 0.04) * 147];
    if (!kit.lean && keep(x, z) && rand() < 0.7)
      tree(kit, rand, [x, z], between(rand, 6.5, 9), "round", trees);
  }
}

/** Old houses close to the walls of a tight ground, from |x| or |z| = 123 on, their fronts to the stadium. */
export function closeRows(kit: Kit, seed: number, style: Style, sides: string): void {
  const rand = random(seed);
  const detail: Detail = kit.lean ? 0 : 2;
  const rows: Record<string, readonly [P2, P2]> = {
    far: [
      [-92, -123],
      [92, -123],
    ],
    near: [
      [92, 123],
      [-92, 123],
    ],
    left: [
      [-123, 92],
      [-123, -92],
    ],
    right: [
      [123, -92],
      [123, 92],
    ],
  };
  for (const side of sides.split(" ")) {
    const [b, a] = rows[side]!;
    // The row's left, where fronts look, is towards the pitch.
    terrace(kit, rand, a, b, 9, style, detail);
  }
}

// Big things.

/** A tower with a skin of glass, a lit crown and a red lamp. */
export function glassTower(
  kit: Kit,
  [x, z]: P2,
  w: number,
  d: number,
  high: number,
  tint: Rgb,
  { yaw = 0, taper = 1, crown = 3 } = {},
): void {
  const s = kit.of(curtain(tint)).place([x, 0, z], yaw);
  s.walls(rect(0, 0, w, d), { from: GROUND, to: high, into: rect(0, 0, w * taper, d * taper) });
  s.place();
  kit
    .of(CORNICE)
    .place([x, 0, z], yaw)
    .walls(rect(0, 0, w * taper * 0.8, d * taper * 0.8), { from: high, to: high + crown })
    .place();
  kit.of(CORNICE).place();
  kit.of(RED).lamp([x, high + crown + 1, z], 0.7);
}

/** A hill: its middle, half axes and height. */
export type Hill = readonly [number, number, number, number, number];
/** Height of `hill` over a point, 0 outside it. */
export const slope =
  (cx: number, cz: number, rx: number, rz: number, high: number) =>
  (x: number, z: number): number => {
    const r = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (r >= 1) return 0;
    const t = Math.min(1, (1 - r) / 0.7);
    return high * t * t * (3 - 2 * t);
  };

/** A rounded hill, a little uneven, flat on top. */
export function hill(
  kit: Kit,
  rand: Rand,
  stuff: Stuff,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  high: number,
  /** 0 for a hill that a town stands on. */
  rough = 1,
): void {
  const at = slope(cx, cz, rx, rz, high);
  const sides = kit.lean ? 10 : 18;
  const radii = rough
    ? [1, 0.86, 0.68, 0.48, 0.28, 0.01]
    : [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.15, 0.01];
  const rows = radii.map((r, k) => {
    const row = Array.from({ length: sides }, (_, i): V3 => {
      const a = -(i / sides) * Math.PI * 2;
      const q = r * (k ? 1 + rough * between(rand, -0.05, 0.05) : 1);
      const [x, z] = [cx + Math.cos(a) * rx * q, cz + Math.sin(a) * rz * q];
      return [x, k ? at(x, z) * (1 + rough * between(rand, -0.04, 0.04)) : -1, z];
    });
    return [...row, row[0]!];
  });
  kit.of(stuff).grid(rows);
}

/** Low blue-grey hills and towers at the edge of sight. */
export function horizon(
  kit: Kit,
  seed: number,
  high = 90,
  keep: (x: number, z: number) => boolean = () => true,
): void {
  const rand = random(seed);
  // Clumps of woods and roofs between the last streets and the hills.
  for (let i = 0; i < (kit.lean ? 30 : 140); i++) {
    const a = rand() * Math.PI * 2;
    const r = between(rand, 1150, 1700);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!keep(x, z)) continue;
    const built = i % 3 > 0;
    kit
      .of(built ? CORNICE : FAR_WOOD)
      .place([x, 0, z], rand() * 3)
      .walls(rect(0, 0, between(rand, 30, 90), between(rand, 14, 40)), {
        from: GROUND,
        to: built ? between(rand, 8, 22) : between(rand, 8, 14),
      })
      .place();
  }
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.2;
    const r = between(rand, 1800, 2000);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!keep(x, z)) continue;
    hill(
      kit,
      rand,
      FAR_WOOD,
      x,
      z,
      between(rand, 350, 480),
      between(rand, 350, 480),
      high * between(rand, 0.4, 1.2),
    );
  }
}

/** An arched bridge of stone or brick from `a` to `b`, its road at `high`; `spans` round arches. */
export function archBridge(
  kit: Kit,
  stuff: Stuff,
  a: P2,
  b: P2,
  high: number,
  wide: number,
  spans: number,
  foot = -3,
): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: V3 = [(b[0] - a[0]) / long, 0, (b[1] - a[1]) / long];
  const at: V3 = [a[0], 0, a[1]];
  const span = long / spans;
  const steps = kit.lean ? 3 : 8;
  const holes = Array.from({ length: spans }, (_, i): Outline => {
    const x = (i + 0.5) * span;
    const r = span * 0.38;
    const top = high - 1.1;
    const spring = Math.max(foot + 0.6, top - r);
    return [
      [x - r, foot + 0.3],
      ...Array.from({ length: steps + 1 }, (_p, k): P2 => {
        const t = Math.PI * (1 - k / steps);
        return [x + Math.cos(t) * r, spring + Math.sin(t) * (top - spring)];
      }),
      [x + r, foot + 0.3],
    ];
  });
  const s = kit.of(stuff);
  s.plate(
    [
      [0, foot],
      [long, foot],
      [long, high],
      [0, high],
    ],
    holes,
    at,
    u,
    [0, 1, 0],
    wide,
  );
  const side: V3 = [-u[2], 0, u[0]];
  for (const k of [-1, 1])
    s.bar(
      [a[0] + side[0] * k * (wide / 2), high + 0.4, a[1] + side[2] * k * (wide / 2)],
      [b[0] + side[0] * k * (wide / 2), high + 0.4, b[1] + side[2] * k * (wide / 2)],
      0.5,
      0.9,
      true,
    );
  for (let t = span / 2; t < long; t += span * (kit.lean ? 2 : 1))
    lamppost(
      kit,
      [a[0] + u[0] * t + side[0] * (wide / 2), a[1] + u[2] * t + side[2] * (wide / 2)],
      3.5,
      high + 0.8,
    );
}

export interface Suspension {
  /** Ends on the ground, and the towers between them, along one line. */
  from: P2;
  to: P2;
  towers: readonly [number, number];
  deck: number;
  top: number;
  wide: number;
  tower: Stuff;
  cable: Rgb;
}
/** A suspension bridge: two portals, two cables with hangers and lamps, a deck with a truss under it. */
export function suspension(kit: Kit, o: Suspension): void {
  const [ax, az] = o.from;
  const long = Math.hypot(o.to[0] - ax, o.to[1] - az);
  const yaw = Math.atan2(o.to[0] - ax, o.to[1] - az);
  const place: V3 = [ax, 0, az];
  // Local: z along the bridge, x across.
  const [t0, t1] = [o.towers[0] * long, o.towers[1] * long];
  const half = o.wide / 2;
  const tower = kit.of(o.tower).place(place, yaw);
  for (const z of [t0, t1]) {
    for (const x of [-half - 1, half + 1])
      tower.walls(rect(x, z, 4.5, 6), { from: -4, to: o.top, into: rect(x, z, 2.8, 3.6) });
    for (const y of [o.deck - 3, (o.deck + o.top) / 2, o.top - 4])
      tower.box([0, y, z], [o.wide + 2, 3, 2.4]);
  }
  tower.place();
  const road = kit.of(ASPHALT).place(place, yaw);
  road.box([0, o.deck, long / 2], [o.wide, 1, long]);
  road.place();
  const under = kit.of(floodlit(steel(o.cable), [0.25, 0.25, 0.25])).place(place, yaw);
  for (const x of [-half, half]) {
    under.bar([x, o.deck - 2.6, 0], [x, o.deck - 2.6, long], 0.6, 0.6);
    if (!kit.lean)
      for (let z = 0; z + 12 <= long; z += 12) {
        under.bar([x, o.deck - 2.6, z], [x, o.deck, z + 6], 0.4);
        under.bar([x, o.deck, z + 6], [x, o.deck - 2.6, z + 12], 0.4);
      }
    for (const z of [t0 * 0.5, (t1 + long) / 2]) under.bar([x, -4, z], [x, o.deck - 0.5, z], 3, 4);
  }
  under.place();
  const at = (z: number): number => {
    if (z < t0) return o.deck + (o.top - o.deck) * (z / t0) ** 1.6;
    if (z > t1) return o.deck + (o.top - o.deck) * ((long - z) / (long - t1)) ** 1.6;
    const f = (z - t0) / (t1 - t0);
    return o.deck + 3 + (o.top - o.deck - 3) * (2 * f - 1) ** 2;
  };
  const cable = kit.of(line(o.cable)).place(place, yaw);
  const light = kit.of(LAMP).place(place, yaw);
  const steps = kit.lean ? 16 : 56;
  for (const x of [-half - 1, half + 1]) {
    cable.line(
      Array.from({ length: steps + 1 }, (_, i): V3 => [
        x,
        at((i / steps) * long),
        (i / steps) * long,
      ]),
      0.45,
    );
    for (let i = 1; i < steps; i++) {
      const z = (i / steps) * long;
      cable.line(
        [
          [x, o.deck, z],
          [x, at(z), z],
        ],
        0.12,
        (i % 2 ? 1 : 2) * (long / steps),
      );
      if (!kit.lean && i % 2) light.lamp([x, at(z) + 0.6, z], 0.35);
    }
  }
  for (let z = 10; z < long; z += kit.lean ? 90 : 30)
    for (const x of [-half + 0.5, half - 0.5]) light.lamp([x, o.deck + 5, z], 0.4);
  cable.place();
  light.place();
  for (const z of [t0, t1])
    for (const x of [-half - 1, half + 1]) {
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      kit.of(RED).lamp([ax + c * x + s * z, o.top + 1.5, az - s * x + c * z], 0.8);
    }
}

/** A ferry or a barge, its bow towards +x before `yaw`. */
export function ship(
  kit: Kit,
  [x, z]: P2,
  yaw: number,
  long: number,
  hull: Stuff,
  cabin: Stuff,
): void {
  const [a, b] = [long / 2, long / 9];
  const outline: P2[] = [
    [-a, -b * 0.8],
    [-a * 0.7, -b],
    [a * 0.6, -b],
    [a, 0],
    [a * 0.6, b],
    [-a * 0.7, b],
    [-a, b * 0.8],
  ];
  const paintOf = (stuff: Stuff): Shape => kit.of(stuff).place([x, -2.2, z], yaw);
  const h = long / 16;
  paintOf(hull).walls(outline, { from: -0.3, to: h, top: false });
  paintOf(CORNICE).walls(outline, { from: h, to: h + 0.5 });
  paintOf(cabin).walls(rect(-long * 0.06, 0, long * 0.6, b * 1.5), {
    from: h + 0.5,
    to: h + 3.7,
    storey: 3.2,
  });
  paintOf(cabin).walls(rect(long * 0.04, 0, long * 0.22, b * 1.1), {
    from: h + 3.7,
    to: h + 6.6,
    storey: 2.9,
  });
  paintOf(CARS[2]!).walls(circle(-long * 0.14, 0, b * 0.35, 8), {
    from: h + 3.7,
    to: h + 3.7 + long / 9,
  });
  for (const stuff of [hull, CORNICE, cabin, CARS[2]!]) kit.of(stuff).place();
  kit.of(LAMP).lamp([x, -2.2 + h + 9, z], 0.3);
}

/** A harbour crane of lattice legs with a jib towards `yaw`. */
export function crane(kit: Kit, [x, z]: P2, yaw: number, high: number, colour: Rgb): void {
  const s = kit.of(steel(colour)).place([x, 0, z], yaw);
  for (const sx of [-4, 4])
    for (const sz of [-4, 4]) s.bar([sx, GROUND, sz], [sx * 0.35, high * 0.7, sz * 0.35], 0.9);
  s.box([0, high * 0.7, 0], [5, 4, 7]);
  s.bar([0, high * 0.7, 0], [0, high, -2], 1.2);
  s.bar([0, high * 0.72, 2], [0, high * 1.15, high * 0.75], 1.1);
  s.bar([0, high, -2], [0, high * 1.15, high * 0.75], 0.25);
  s.bar([0, high, -2], [0, high * 0.72, -9], 0.25);
  s.box([0, high * 0.7, -8], [4, 3, 3]);
  s.place();
  const [sn, c] = [Math.sin(yaw), Math.cos(yaw)];
  kit.of(RED).lamp([x + sn * high * 0.75, high * 1.15 + 0.5, z + c * high * 0.75], 0.5);
}

/** Where one may build beside open water: west of the quay, or beyond the far shore. */
export const dry =
  (shore: number) =>
  (x: number, _z: number, r: number): boolean =>
    x < 86 - r || x > shore + 14 + r;

/** A mast with its yards and stays, over a wooden boat. */
export function sailboat(kit: Kit, [x, z]: P2, yaw: number, long: number, high: number): void {
  const hull = kit.of(paint([0.09, 0.04, 0.02], 0.6)).place([x, -2.2, z], yaw);
  const [a, b] = [long / 2, long / 8];
  hull.walls(
    [
      [-a, -b],
      [a * 0.5, -b],
      [a, 0],
      [a * 0.5, b],
      [-a, b],
    ],
    { from: -0.3, to: 1.6 },
  );
  hull.place();
  const wood = kit.of(paint([0.22, 0.12, 0.05], 0.7)).place([x, -2.2, z], yaw);
  const masts = long > 18 ? [-a * 0.35, a * 0.3] : [0];
  for (const m of masts) {
    wood.bar([m, 1.4, 0], [m, high, 0], 0.4, 0.4, true);
    for (const y of kit.lean ? [0.6] : [0.45, 0.72]) {
      wood.bar([m, high * y, -b * 1.3], [m, high * y, b * 1.3], 0.22);
      // A sail furled along the yard.
      kit
        .of(CORNICE)
        .place([x, -2.2, z], yaw)
        .bar([m + 0.3, high * y - 0.35, -b * 1.1], [m + 0.3, high * y - 0.35, b * 1.1], 0.5)
        .place();
    }
  }
  wood.place();
  if (!kit.lean) {
    const rope = kit.of(POST).place([x, -2.2, z], yaw);
    for (const m of masts)
      rope.line(
        [
          [m - a * 0.55, 1.6, 0],
          [m, high, 0],
          [m + a * 0.6, 1.6, 0],
        ],
        0.05,
      );
    rope.place();
  }
}

/**
 * A range of peaks on an arc of radius `r` around the stadium, from angle `from` to `to` (from +x towards +z, -π/2 is far). With `snow`
 * the upper part of every peak is that stuff.
 */
export function mountains(
  kit: Kit,
  seed: number,
  o: { from: number; to: number; r: number; high: number; rock: Stuff; snow?: Stuff },
): void {
  const rand = random(seed);
  const count = kit.lean ? 28 : 90;
  const crest = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const fade = Math.min(1, t * 6, (1 - t) * 6);
    const wave = 0.62 + 0.22 * Math.sin(t * 23 + seed) + 0.16 * Math.sin(t * 57);
    return o.high * fade * (wave + (i % 2 ? 0.14 : -0.1) * rand() * 2);
  });
  // Foot, shoulder, snow line, crest and the back: distance beyond `r` and part of the height.
  const steps = [
    [-260, 0],
    [-150, 0.3],
    [-75, 0.6],
    [0, 1],
    [220, 0],
  ] as const;
  const rows = steps.map(([out, part], k) =>
    crest.map((h, i): V3 => {
      const a = o.from + ((o.to - o.from) * i) / count;
      const rough = k === 0 || k === 4 ? 0 : between(rand, -35, 35);
      const q = o.r + out + rough;
      const ragged = k === 2 ? between(rand, 0.55, 1.35) : between(rand, 0.75, 1.2);
      const y = k === 0 || k === 4 ? -2 : h * part * (k === 3 ? 1 : ragged);
      return [Math.cos(a) * q, y, Math.sin(a) * q];
    }),
  );
  kit.of(o.rock).grid(rows.slice(0, 3));
  kit.of(o.snow ?? o.rock).grid(rows.slice(2, 4));
  kit.of(o.rock).grid(rows.slice(3));
}

/** Fields and woods beyond the last streets, so that no bare asphalt lies before the far hills. */
export function fields(kit: Kit, stuff: Stuff = GRASS, from = 1180): void {
  kit.of(stuff).flat(rect(0, 0, FAR * 2, FAR * 2), GROUND + 0.06, true, [circle(0, 0, from, 48)]);
}
