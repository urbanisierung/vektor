/**
 * Times Square: the bright screens and tickers on the fronts of the map's buildings from 42nd to 48th Street, on scaffolds over the low
 * ones, the stacks at both ends, the red
 * steps over the ticket booth, and the ball on its pole on One Times Square. The buildings themselves are the map's.
 */
import { addLight, type Engine, LightKind, type Material, type MeshData } from "@vektor/engine";
import type { Part } from "../game";
import { SURFACES } from "../surfaces";
import { type Model, yawOf } from "./kit/model";
import { type Cell, SQUARE, TALL, WIDE } from "./kit/screens";
import { type P2, Shape, type V3 } from "./kit/shape";
import { STUFFS } from "./kit/stuffs";

/**
 * A front of the map from its left end to its right, seen from the street, as metres east and uptown of the middle; its pavement
 * over `at`, its roof over that; and the screens on it: from and to in metres from the left end, from and to in height. From 0 and
 * to `END` they reach the corner, to meet those on the next front. Above the roof a scaffold carries them.
 */
type Front = readonly [
  P2,
  P2,
  number,
  number,
  readonly (readonly [number, number, number, number])[],
];
const END = 999;

const FRONTS: readonly Front[] = [
  // One Times Square: north, west, south and east, to the top.
  // prettier-ignore
  [[15, -205.9], [8.4, -205.9], 1.7, 80, [[0.3, END, 9, 17], [0.3, END, 19, 33], [0.3, END, 35, 59], [0.3, END, 61, 78]]],
  // prettier-ignore
  [[8.4, -205.9], [8.1, -229.2], 1.7, 80, [[0, 22.8, 8, 20], [0, 22.8, 23, 45], [0, 22.8, 49, 78]]],
  // prettier-ignore
  [[8.1, -229.2], [7.1, -248.5], 1.8, 111, [[0.4, END, 12, 40], [0.4, END, 45, 62], [0.4, END, 66, 92], [0.4, END, 96, 108]]],
  // prettier-ignore
  [[7.1, -248.5], [26.2, -248.6], 1.8, 111, [[0, 18.6, 14, 34], [0, 18.6, 38, 70], [0, 18.6, 74, 108]]],
  // prettier-ignore
  [[20.8, -228.3], [8.1, -229.2], 1.8, 111, [[0.4, 12.3, 83, 93], [0.4, 12.3, 95, 108]]],
  // East side, from 42nd Street up.
  // prettier-ignore
  [[38.5, -196.5], [49.4, -236.9], 2.2, 35, [[4, 19, 8, 30], [21, 41, 6, 19], [21, 41, 21, 33]]],
  // prettier-ignore
  [[21.3, -108.8], [34.7, -168.8], 1.4, 25, [[1, 13, 6, 23], [15, 37, 7, 24], [40, 60.5, 6, 23]]],
  // prettier-ignore
  [[37.1, -120.3], [37.2, -159.9], 1.5, 126, [[2, 27, 29, 49], [29, 38, 27, 60]]],
  // prettier-ignore
  [[11, -26.8], [19.9, -79], 0.5, 19, [[1, 13, 4, 17], [15, 40, 20, 40], [15, 40, 6, 17], [42, 51, 6, 42]]],
  // prettier-ignore
  [[7.6, 44.6], [8.3, -10], 0.2, 20, [[1, 13, 6, 18], [15, 41, 21, 41], [15, 41, 7, 18.5], [43, END, 8, 18.5]]],
  // prettier-ignore
  [[8.3, -10], [64.8, -9.2], 0.2, 20, [[0, 12, 8, 18.5], [14, 30, 6, 18]]],
  // prettier-ignore
  [[31.7, 44.7], [31.5, 32.1], 0.5, 132, [[1, 11.5, 23, 57]]],
  // prettier-ignore
  [[7.4, 100.9], [7.5, 82.1], 0.4, 57, [[0.4, END, 6, 20], [0.4, END, 23, 40], [0.4, END, 43, 55]]],
  // prettier-ignore
  [[7.5, 82.1], [32.4, 82.3], 0.4, 57, [[0, 14, 23, 40], [0, 14, 43, 55]]],
  // prettier-ignore
  [[7.9, 123.7], [8, 100.9], 0.2, 20, [[2, 21, 4, 18]]],
  // prettier-ignore
  [[12.7, 115.2], [12.7, 100.8], 0.3, 146, [[1, END, 37, 62]]],
  // prettier-ignore
  [[8.4, 149.7], [57, 149.5], 0.5, 157, [[0, 26, 7, 28], [0, 26, 31, 42], [29, 39, 6, 48]]],
  // prettier-ignore
  [[8.3, 180], [8.4, 149.7], 0.5, 157, [[1, 13, 8, 52], [15, END, 7, 28], [15, END, 31, 42]]],
  // prettier-ignore
  [[8.3, 194.8], [8.3, 180], 0.7, 114, [[2, 13, 10, 46]]],
  // prettier-ignore
  [[7.6, 244.1], [7.6, 228.6], 1, 54, [[1, END, 7, 50]]],
  // prettier-ignore
  [[7.6, 228.6], [27.9, 228.6], 1, 54, [[0, 14, 7, 50]]],
  // West side, from 42nd Street up.
  // prettier-ignore
  [[-27.3, -239.5], [-24.2, -226.3], 1.2, 134, [[1, 12.5, 41, 58], [1, 12.5, 62, 92]]],
  // prettier-ignore
  [[-24.2, -226.3], [-23.4, -205.6], 1.2, 134, [[1, 19.5, 6, 30], [1, 19.5, 33, 56]]],
  // prettier-ignore
  [[-22.4, -204.8], [-22.4, -190.2], 1.2, 95, [[1.5, 13, 8, 46]]],
  // prettier-ignore
  [[-43.9, -168.3], [-22.4, -168.4], 0.6, 59, [[8, END, 20, 31], [8, END, 38, 56]]],
  // prettier-ignore
  [[-22.4, -168.4], [-22.6, -107.2], 0.6, 59, [[0, 13, 20, 31], [0, 13, 38, 56], [15, 19, 6, 56], [21, 46, 33, 53], [21, 46, 6, 29], [48, END, 8, 31], [48, END, 38, 56]]],
  // prettier-ignore
  [[-22.6, -107.2], [-51.8, -107.3], 0.6, 59, [[0, 13, 8, 31], [0, 13, 38, 56]]],
  // prettier-ignore
  [[-22.7, -84.8], [-23, -37.3], 0, 25, [[1, 16, 6, 23], [20, 45, 5, 23]]],
  // prettier-ignore
  [[-61.9, -76.2], [-61.7, -36.4], -0.4, 205, [[5, 35, 36, 60]]],
  // prettier-ignore
  [[-31, -7.5], [-33.9, 5.2], -0.2, 35, [[0.8, 12, 9, 33]]],
  // prettier-ignore
  [[-48, 5.3], [-48.3, 37.4], -0.3, 67, [[2, 14, 43, 64], [16, 30, 43, 64]]],
  // prettier-ignore
  [[-41.1, 37.3], [-44.1, 50.7], -0.3, 35, [[1, 13, 8, 31]]],
  // prettier-ignore
  [[-48.1, 69.2], [-51.8, 83.9], -0.3, 20, [[1, 14, 5, 18], [1, 14, 21, 36]]],
  // prettier-ignore
  [[-53.6, 91.2], [-58.4, 110.8], -0.2, 14, [[1, 19, 4, 13], [1, 19, 16, 32]]],
  // prettier-ignore
  [[-68.3, 158.8], [-77.7, 201.9], 0.5, 20, [[2, 28, 22, 41], [6, 38, 4, 18]]],
  // prettier-ignore
  [[-24.2, 149.5], [-23.6, 161.1], 0.2, 18, [[0.5, 11, 5, 16]]],
  // The north end: the stack on Two Times Square.
  // prettier-ignore
  [[-38.4, 159.2], [-20.2, 161.5], 0.5, 94, [[2, END, 20, 34], [2, END, 36, 52], [2, END, 54, 66], [2, END, 68, 83]]],
  // prettier-ignore
  [[-20.2, 161.5], [-25.4, 202.8], 0.5, 94, [[0, 28, 20, 34], [0, 28, 36, 52], [30, 40, 21, 62]]],
  // prettier-ignore
  [[-20.2, 161.5], [-22.6, 210.1], 0.7, 18, [[12, 36, 4, 16]]],
  // prettier-ignore
  [[-46.7, 232.5], [-32.7, 232.3], 1.1, 66, [[1, 13, 20, 44]]],
];

/** Tickers around the fronts: along these points from left to right, from and to over `at`. */
const BANDS: readonly (readonly [number, number, readonly P2[]])[] = [
  // prettier-ignore
  [5.3, 8, [[15, -205.9], [8.4, -205.9], [8.1, -229.2], [7.1, -248.5], [26.2, -248.6]]],
  // prettier-ignore
  [3.4, 5.9, [[-43.9, -168.3], [-22.4, -168.4], [-22.6, -107.2], [-51.8, -107.3]]],
  // prettier-ignore
  [3, 5.4, [[7.6, 44.6], [8.3, -10], [64.8, -9.2]]],
  // prettier-ignore
  [20.9, 23, [[7.4, 100.9], [7.5, 82.1], [32.4, 82.3]]],
  // prettier-ignore
  [3.2, 5.8, [[8.3, 180], [8.4, 149.7], [57, 149.5]]],
  // prettier-ignore
  [29.5, 31.5, [[7.6, 244.1], [7.6, 228.6], [27.9, 228.6]]],
];

/** How bright the screens are at night. */
const NIGHT = 3.5;

/** Where the screens change, together: every so many seconds. */
const GROUPS = [2.3, 3.1, 3.7, 4.3, 5.3] as const;
/** Pictures that each screen shows in turn. */
const FRAMES = 3;
/** How far a screen stands before its front. */
const PROUD = 0.4;

interface Screen {
  /** Its front's left end and, along it, one metre; the way out. In the model's axes. */
  at: P2;
  along: P2;
  out: P2;
  from: number;
  to: number;
  low: number;
  high: number;
  /** It reaches the corner, left and right. */
  corner: readonly [boolean, boolean];
  /** The roof of its front. */
  roof: number;
}
function wall([au, av]: P2, [bu, bv]: P2) {
  const long = Math.hypot(bu - au, bv - av);
  const [du, dv] = [(bu - au) / long, (bv - av) / long];
  return { long, at: [au, -av] as const, along: [du, -dv] as const, out: [dv, du] as const };
}
const SCREENS: readonly Screen[] = FRONTS.flatMap(([a, b, ground, roof, some]) => {
  const { long, ...front } = wall(a, b);
  return some.map(([from, to, low, high]) => ({
    ...front,
    from: from === 0 ? -PROUD : from,
    to: to === END ? long + PROUD : to,
    low: ground + low,
    high: ground + high,
    corner: [from === 0, to === END] as const,
    roof: ground + roof,
  }));
});
/** The tickers in pieces as long as one wide picture. */
const TICKERS: readonly Screen[] = BANDS.flatMap(([low, high, points]) =>
  points.slice(1).flatMap((b, i) => {
    const { long, ...front } = wall(points[i]!, b);
    const n = Math.max(1, Math.round(long / ((high - low) * 2.8)));
    return Array.from({ length: n }, (_, k) => ({
      ...front,
      from: k === 0 ? -PROUD : (long * k) / n,
      to: k === n - 1 ? long + PROUD : (long * (k + 1)) / n,
      low,
      high,
      corner: [k === 0, k === n - 1] as const,
      roof: high,
    }));
  }),
);

/** A point `along` the front of a screen and `proud` before it. */
const before = (s: Screen, along: number, y: number, proud: number): V3 => [
  s.at[0] + s.along[0] * along + s.out[0] * proud,
  y,
  s.at[1] + s.along[1] * along + s.out[1] * proud,
];
/** The four corners, `proud` before the wall and `grow` larger all around, but not beyond a corner of the house. */
function corners(s: Screen, proud: number, grow = 0): [V3, V3, V3, V3] {
  const from = s.corner[0] && grow ? s.from + PROUD - proud : s.from - grow;
  const to = s.corner[1] && grow ? s.to - PROUD + proud : s.to + grow;
  return [
    before(s, from, s.low - grow, proud),
    before(s, to, s.low - grow, proud),
    before(s, to, s.high + grow, proud),
    before(s, from, s.high + grow, proud),
  ];
}

/** The middle of the picture that has the screen's shape. */
function uvs(s: Screen, pick: number): [P2, P2, P2, P2] {
  const shape = (s.to - s.from) / (s.high - s.low);
  const cells = shape < 0.85 ? TALL : shape < 1.6 ? SQUARE : WIDE;
  const [x, y, w, h]: Cell = cells[pick % cells.length]!;
  const [wide, high] = [Math.min(w, h * shape), Math.min(h, w / shape)];
  const [u0, v0] = [(x + (w - wide) / 2) / 1024, (y + (h - high) / 2) / 1024];
  const [u1, v1] = [u0 + wide / 1024, v0 + high / 1024];
  return [
    [u0, v1],
    [u1, v1],
    [u1, v0],
    [u0, v0],
  ];
}

/** The screens of one group as they look in one of its frames; the tickers are in the first. */
export function screensMesh(group: number, frame: number): MeshData {
  const shape = new Shape();
  SCREENS.forEach((s, i) => {
    if (i % GROUPS.length === group) shape.face(corners(s, PROUD), uvs(s, i * 7 + frame * 5));
  });
  if (group === 0) TICKERS.forEach((s, i) => shape.face(corners(s, PROUD), uvs(s, i + frame * 3)));
  return shape.build();
}

/** The black case of a screen; above the roof its back and the scaffold that carries it. */
function cased(kit: Parameters<Model["build"]>[0], s: Screen): void {
  const back = corners(s, 0.22, 0.25);
  kit.both("black").face(back);
  if (s.high <= s.roof + 0.5) return;
  kit.both("black").face(corners(s, 0.18, 0.25).toReversed());
  const posts = Math.ceil((s.to - s.from) / 6);
  for (let i = 0; i <= posts; i++) {
    const along = s.from + 0.6 + ((s.to - s.from - 1.2) * i) / posts;
    kit
      .near("steelDark")
      .bar(before(s, along, s.roof - 0.5, -0.5), before(s, along, s.high, -0.5), 0.45);
    kit
      .near("steelDark")
      .bar(
        before(s, along, s.roof - 0.5, -5),
        before(s, along, Math.min(s.high, s.roof + 9), -0.6),
        0.3,
      );
  }
  kit
    .far("steelDark")
    .bar(before(s, s.from + 1, s.roof - 0.5, -0.5), before(s, s.from + 1, s.low, -0.5), 1);
  kit
    .far("steelDark")
    .bar(before(s, s.to - 1, s.roof - 0.5, -0.5), before(s, s.to - 1, s.low, -0.5), 1);
}

/** Shops along the foot of the fronts, the canyon's floor at night: bays of lit glass, every third one a screen, dark posts between. */
function shops(kit: Parameters<Model["build"]>[0]): void {
  FRONTS.forEach(([a, b, ground], k) => {
    const { long, ...front } = wall(a, b);
    const bays = Math.max(1, Math.round(long / 4.4));
    const wide = (long - 0.8) / bays;
    for (let i = 0; i < bays; i++) {
      const from = 0.4 + wide * i;
      const bay: Screen = {
        ...front,
        from: from + 0.14,
        to: from + wide - 0.14,
        low: ground + 0.4,
        high: ground + 2.7,
        corner: [false, false],
        roof: 0,
      };
      const pick = i + k;
      if (pick % 3 === 1) kit.near("screen").face(corners(bay, 0.15), uvs(bay, pick * 5));
      else kit.near(pick % 3 ? "warmWindow" : "lampWindow").face(corners(bay, 0.15));
    }
    const foot = { ...front, from: 0.4, to: long - 0.4, low: ground + 0.4, high: ground + 2.7 };
    kit.near("black").face(corners({ ...foot, corner: [false, false], roof: 0 }, 0.1, 0.12));
  });
}

/** Rows of lamps above and below the great screens. */
function marquee(kit: Parameters<Model["build"]>[0], s: Screen): void {
  if (s.low > 12 && (s.to - s.from < 15 || s.high - s.low < 11)) return;
  const n = Math.floor((s.to - s.from - 1) / 1.5);
  for (const y of [s.low - 0.5, s.high + 0.5])
    for (let i = 0; i <= n; i++)
      kit
        .near("lineLampWarm")
        .lamp(
          before(s, s.from + 0.5 + ((s.to - s.from - 1) * i) / n, y, 0.6),
          0.16,
          i % 2 ? 1.5 : 3,
        );
}

/** The steps: from the pavement south of the booth up over its roof; `v`, height, west and east edge. */
const STEPS: readonly (readonly [number, number, number, number])[] = [
  [101, 0.2, -30.6, -19.4],
  [112, 5.4, -30.8, -19.4],
  [130.8, 8.2, -35.6, -19.4],
];
/** Where the steps are at `v`. */
function step(v: number): [number, number, number] {
  const i = v < STEPS[1]![0] ? 0 : 1;
  const [a, b] = [STEPS[i]!, STEPS[i + 1]!];
  const t = (v - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
}

/** `walls` takes the sides and the back, which are glass; only the steps are red. */
function stairs(shape: Shape, walls: Shape, count: number): void {
  const [first, last] = [STEPS[0]![0], STEPS.at(-1)![0]];
  for (let i = 0; i < count; i++) {
    const [v0, v1] = [
      first + ((last - first) * i) / count,
      first + ((last - first) * (i + 1)) / count,
    ];
    const [below] = step(v0);
    const [high, west, east] = step(v1);
    const outline: P2[] = [
      [west, -v0],
      [east, -v0],
      [east, -v1],
      [west, -v1],
    ];
    shape.flat(outline, high);
    shape.face([
      [west, below, -v0],
      [east, below, -v0],
      [east, high, -v0],
      [west, high, -v0],
    ]);
    for (const [x, out] of [
      [west, -1],
      [east, 1],
    ] as const)
      walls.facing(
        [
          [x, -3, -v0],
          [x, high, -v0],
          [x, high, -v1],
          [x, -3, -v1],
        ],
        [out, 0, 0],
      );
  }
  const [high, west, east] = step(last);
  walls.face([
    [east, -3, -last],
    [west, -3, -last],
    [west, high, -last],
    [east, high, -last],
  ]);
}

/** The back of the booth under the steps: counters behind lit glass, posts between, a red edge of light along the top. */
function booth(kit: Parameters<Model["build"]>[0]): void {
  const last = STEPS.at(-1)![0];
  const [high, west, east] = step(last);
  const bays = 8;
  const wide = (east - west) / bays;
  const z = -last - 0.06;
  for (let i = 0; i < bays; i++) {
    const [a, b] = [west + wide * i + 0.25, west + wide * (i + 1) - 0.25];
    for (const [low, top] of [
      [1.1, 2.7],
      [3.6, 6.6],
    ] as const)
      kit.near(low < 2 ? "lampWindow" : "clearGlass").face([
        [b, low, z],
        [a, low, z],
        [a, top, z],
        [b, top, z],
      ]);
  }
  for (let i = 0; i <= bays; i++)
    kit.near("steelGrey").bar([west + wide * i, -3, z], [west + wide * i, high, z], 0.16);
  for (const y of [3.1, 7])
    kit.near("steelGrey").bar([west, y, z - 0.05], [east, y, z - 0.05], 0.2);
  kit.near("lineLampRed").line(
    [
      [west, high + 0.05, z - 0.05],
      [east, high + 0.05, z - 0.05],
    ],
    0.09,
  );
}

/** The profile of a ball of radius `r` about `y`, for `lathe`. */
const round = (y: number, r: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * Math.PI - Math.PI / 2;
    return [y + Math.sin(a) * r, Math.max(Math.cos(a) * r, 0.05)];
  });

/** The pole on One Times Square where the map has it, and the ball of lamps on it. */
function ball(kit: Parameters<Model["build"]>[0]): void {
  const [x, z] = [15.3, 238.6];
  kit.both("steelPale").bar([x, 110, z], [x, 134, z], 0.9, 0.9, true);
  kit.near("lampWhite").lathe([x, 0, z], round(135.8, 2.3, 8), 14);
  kit.far("lampWhite").lathe([x, 0, z], round(135.8, 2.3, 4), 6);
  for (let i = -2; i <= 2; i++) {
    const [y, r] = [Math.sin(i * 0.5) * 2.45, Math.cos(i * 0.5) * 2.45];
    for (let k = 0; k < 12; k++) {
      const a = ((k + (i & 1) / 2) / 12) * Math.PI * 2;
      kit
        .both("lineLamp")
        .lamp([x + Math.cos(a) * r, 135.8 + y, z + Math.sin(a) * r], 0.2, i === 0 ? 0 : 3);
    }
  }
}

const GLOWS: readonly (readonly [number, number])[] = [
  // v, then where between pink and blue
  [-228, 0.1],
  [-160, 0.7],
  [-80, 0.35],
  [0, 0.9],
  [80, 0.2],
  [150, 0.6],
];
/** Strength of each of them: a colour at one metre. */
const GLOW = 2500;

function live(engine: Engine, place: (local: V3) => V3): Part {
  const { surface: _layer, ...stuff } = STUFFS.screen;
  // By night the same pictures burn stronger: a material of its own, as a material cannot change.
  const materials = [0.75, NIGHT].map((glow) =>
    engine.addMaterial({
      ...(stuff as Material),
      emissive: [glow, glow, glow],
      layer: SURFACES["lm-screens"]!,
    }),
  );
  const at = place([0, 0, 0]);
  const [s, c] = [Math.sin(yawOf(timesSquare.bearing)), Math.cos(yawOf(timesSquare.bearing))];
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, ...at, 1]));
  const instances = new Uint32Array([0]);
  /** Group, then frame, then day and night. */
  const groups = GROUPS.map((_seconds, group) =>
    Array.from({ length: FRAMES }, (_, frame) => {
      const mesh = engine.addMesh(screensMesh(group, frame));
      return materials.map((material, night) => {
        const batch = engine.addBatch({
          mesh,
          material,
          transforms,
          instances,
          castsShadow: false,
        });
        batch.visible = frame === 0 && night === 0;
        return batch;
      });
    }),
  );
  const lights = GLOWS.map(([v]) => ({
    kind: LightKind.point,
    position: place([-12, 14, -v]),
    direction: [0, -1, 0] as V3,
    color: [0, 0, 0] as [number, number, number],
    range: 90,
    noAir: true,
  }));
  return {
    update(_dt, time) {
      const night = engine.environment.lamps > 0.5 ? 1 : 0;
      for (let g = 0; g < groups.length; g++) {
        const frames = groups[g]!;
        const now = Math.floor(time / GROUPS[g]!) % FRAMES;
        for (let f = 0; f < FRAMES; f++)
          for (let n = 0; n < 2; n++) frames[f]![n]!.visible = f === now && n === night;
      }
      const eye = engine.camera.position;
      if (!night || Math.hypot(eye[0]! - at[0], eye[2]! - at[2]) > 1500) return;
      for (let i = 0; i < lights.length; i++) {
        const light = lights[i]!;
        const t = 0.5 + 0.5 * Math.sin(time * 0.7 + GLOWS[i]![1] * 6.3);
        light.color[0] = GLOW * (1 - 0.75 * t);
        light.color[1] = GLOW * (0.25 + 0.3 * t);
        light.color[2] = GLOW * (0.4 + 0.6 * t);
        addLight(engine.lights, light);
      }
    },
  };
}

export const timesSquare: Model = {
  id: "times-square",
  at: [-1296, 14.7, -3118],
  bearing: 29,
  build(kit) {
    for (const s of SCREENS) {
      cased(kit, s);
      marquee(kit, s);
    }
    for (const s of TICKERS) kit.both("black").face(corners(s, 0.22, 0.2));
    shops(kit);
    stairs(kit.near("floodRed"), kit.near("glass"), 27);
    booth(kit);
    stairs(kit.far("floodRed"), kit.far("glass"), 3);
    for (const x of [-19.6, -30.6])
      kit.near("lineWhite").line(
        [
          [x, step(112)[0] + 1.1, -112],
          [x, step(130.8)[0] + 1.1, -130.8],
        ],
        0.05,
      );
    ball(kit);
  },
  live,
};
