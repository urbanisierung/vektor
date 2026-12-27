/**
 * The crossing at Shibuya: great screens on the fronts around it, which change together in groups. The fronts are the map's
 * buildings, their corners from its files; the pictures are the invented ones of Hudson's Times Square.
 */
import type { MaterialId } from "@vektor/engine";
import { SURFACES } from "@vektor/hudson/surfaces";
import { Shape, type P2, type V3 } from "@vektor/shell/shape";
import { SPACING } from "../../../course/course";
import { type Part, shine, type Stage } from "../../../part";
import { along } from "../../../street/along";
import { strokes } from "./script";

/** Four pictures each in the layer `lm-screens` of 1024 pixels: x, y, wide, high, as apps/hudson/src/landmarks/kit/screens.ts draws them. */
const row = (y: number, w: number, h: number): (readonly [number, number, number, number])[] =>
  [0, 1, 2, 3].map((i) => [(i * w) % 1024, y + Math.floor((i * w) / 1024) * h, w, h] as const);
const [TALL, SQUARE, WIDE] = [row(0, 256, 384), row(384, 256, 256), row(640, 512, 192)];

/** The ends of a front, left and right as seen from the street, its ground, its roof; its screens: from and to along it, low and high. */
type Front = readonly [
  P2,
  P2,
  number,
  number,
  readonly (readonly [number, number, number, number])[],
];
// prettier-ignore
const FRONTS: readonly Front[] = [
  [[-2562.8, -59.9], [-2526.6, -48.9], 16.9, 30, [[4, 34, 8.5, 27], [0.5, 37.3, 4.4, 7.2]]],
  [[-2543.3, -28.9], [-2531.5, -31.3], 16.3, 45.9, [[0.6, 11.4, 9, 20], [0.6, 11.4, 22, 42]]],
  [[-2507, -19.6], [-2499.9, -10.4], 15.8, 34.2, [[0.4, 11.2, 9, 29]]],
  [[-2496.4, -70.6], [-2507, -19.6], 15.8, 34.2, [[5, 24, 8, 17], [30, 50, 9, 24]]],
  [[-2568.9, 22], [-2578.9, 9.9], 16.4, 35.1, [[0.6, 15, 11, 31]]],
  [[-2575.5, 55.8], [-2568.9, 22], 16.4, 35.1, [[3, 32, 13, 27], [3, 32, 8, 11.4]]],
  [[-2444.9, -32.9], [-2445.1, -6.3], 15.5, 37.3, [[3, 24, 13, 27]]],
  [[-2571.1, -23.4], [-2564.8, -29.3], 16.8, 24.1, [[0.4, 8.3, 8, 22]]],
  [[-2599.3, -20.4], [-2571.1, -23.4], 16.8, 24.1, [[1, 13, 8, 21], [15, 27, 8, 21]]],
  [[-2603.6, -19.5], [-2600.9, -47.4], 17.3, 37.8, [[3, 25, 21, 35]]],
  [[-2573.4, -51.9], [-2568.1, -65], 17.1, 24.2, [[1, 13, 10, 23]]],
  [[-2486.8, 18.4], [-2481, 65.1], 14.1, 10.9, [[5, 25, 12.2, 20], [28, 44, 12.2, 20], [5, 25, 3.6, 9.4], [28, 44, 3.6, 9.4]]],
  [[-2446, 14.4], [-2486.8, 18.4], 14.1, 10.9, [[8, 34, 12.2, 19.5]]],
  [[-2527.3, 66.1], [-2577.9, 72.1], 15.7, 18.9, [[4, 23, 8.5, 17.5], [27, 46, 8.5, 17.5]]],
  [[-2580, 62], [-2613.3, 71.6], 19.7, 38.9, [[4, 31, 20, 34]]],
  [[-2575.4, 91.4], [-2580.9, 77], 17.4, 79.2, [[1, 14, 30, 58]]],
];
/** Seconds after which a group changes; pictures in turn. */
const GROUPS = [2.9, 4.1, 5.3] as const;
const FRAMES = 3;
const PROUD = 0.45;
const MIDDLE: P2 = [-2530, -2];

/** What scrolls along the foot of the greater screens: words of every day. */
const LINES = ["ミカヅキ", "ヨルナカ", "コンヤ", "カフェ", "ゲーム", "ネコ"] as const;

interface Screen {
  corners: [V3, V3, V3, V3];
  back: [V3, V3, V3, V3];
  shape: number;
  /** Metres. */
  wide: number;
  high: number;
}
const SCREENS: readonly Screen[] = FRONTS.flatMap(([a, b, ground, roof, some]) => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  // To the right seen from the street, so out of the wall is a quarter to the front.
  const [nx, nz] = [-uz, ux];
  const put = (u: number, y: number, proud: number): V3 => [
    a[0] + ux * u + nx * proud,
    ground + y,
    a[1] + uz * u + nz * proud,
  ];
  return some.map(([from, to, low, high]): Screen => {
    const all = (proud: number, grow: number): [V3, V3, V3, V3] => [
      put(from - grow, low - grow, proud),
      put(to + grow, low - grow, proud),
      put(to + grow, high + grow, proud),
      put(from - grow, high + grow, proud),
    ];
    return {
      corners: all(PROUD, 0),
      back: all(high > roof ? PROUD - 0.1 : 0.2, 0.3),
      shape: (to - from) / (high - low),
      wide: to - from,
      high: high - low,
    };
  });
});

/** The middle of the picture that has the screen's shape. */
function uvs(shape: number, pick: number): P2[] {
  const cells = shape < 0.85 ? TALL : shape < 1.6 ? SQUARE : WIDE;
  const [x, y, w, h] = cells[pick % cells.length]!;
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

/** Where people cross from every corner at once: stripes over both ends of the crossing and along its diagonals; so many metres before and behind its middle. */
const REACH = 20;
function zebra(course: Stage["course"]): Shape {
  const shape = new Shape();
  const from = (i: number): number =>
    Math.hypot(course.points[i]!.x - MIDDLE[0], course.points[i]!.z - MIDDLE[1]);
  let middle = 0;
  for (let i = 0; i < course.points.length; i++) if (from(i) < from(middle)) middle = i;
  const [near, far] = [middle * SPACING - REACH, middle * SPACING + REACH];
  const road = along(course).lifted(0.03);
  const quad = (corners: readonly P2[]): void => {
    const p = road.at(corners.flat());
    const at = (i: number): V3 => [p[i * 8]! - MIDDLE[0], p[i * 8 + 1]!, p[i * 8 + 2]! - MIDDLE[1]];
    shape.facing([at(0), at(1), at(2), at(3)], [0, 1, 0]);
  };
  for (const s of [near, far])
    for (let d = -8.1; d <= 8.2; d += 0.9)
      quad([
        [s - 2, d - 0.22],
        [s + 2, d - 0.22],
        [s + 2, d + 0.22],
        [s - 2, d + 0.22],
      ]);
  const [ds, dd] = [far - near - 9, 16];
  const long = Math.hypot(ds, dd);
  for (const side of [-1, 1])
    for (let t = 1; t < long; t += 0.9) {
      const [us, ud] = [ds / long, (dd * side) / long];
      const [s, d] = [near + 4.5 + us * t, -8 * side + ud * t];
      // Where the two meet only one is painted.
      if (side > 0 && Math.abs(t - long / 2) < 4.4) continue;
      const corner = (u: number, v: number): P2 => [s + us * u - ud * v, d + ud * u + us * v];
      quad([corner(-0.22, -2), corner(0.22, -2), corner(0.22, 2), corner(-0.22, 2)]);
    }
  return shape;
}

export function createScreens({ engine, course }: Stage): Part {
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, MIDDLE[0], 0, MIDDLE[1], 1));
  const here = (p: V3): V3 => [p[0] - MIDDLE[0], p[1], p[2] - MIDDLE[1]];
  const add = (shape: Shape, material: MaterialId) =>
    engine.addBatch({
      mesh: engine.addMesh(shape.build()),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
      far: 900,
      castsShadow: false,
    });
  const cases = new Shape();
  for (const { back } of SCREENS) {
    cases.face(back.map(here));
    cases.face(back.map(here).toReversed());
  }
  add(cases, engine.addMaterial({ baseColor: [0.02, 0.02, 0.022], roughness: 0.5 }));
  // A dark band at the foot of the great ones, and a line in our strokes on it.
  const [bands, words] = [new Shape(), new Shape()];
  SCREENS.forEach((s, i) => {
    if (s.wide < 9 || s.high < 6) return;
    const [a, b, , d] = s.corners.map(here) as [V3, V3, V3, V3];
    const [ux, uz] = [(b[0] - a[0]) / s.wide, (b[2] - a[2]) / s.wide];
    const band = Math.min(3.4, s.high * 0.24);
    const put = (x: number, y: number, proud: number): V3 => [
      a[0] + ux * x - uz * proud,
      a[1] + y,
      a[2] + uz * x + ux * proud,
    ];
    if (d[1] - a[1] < band) return;
    bands.face([
      put(0, 0, 0.04),
      put(s.wide, 0, 0.04),
      put(s.wide, band, 0.04),
      put(0, band, 0.04),
    ]);
    const word = LINES[i % LINES.length]!;
    const size = Math.min(band * 0.86, (s.wide * 0.9) / word.length);
    const left = (s.wide - size * word.length) / 2;
    for (const [px, py, half, dx, dy] of strokes(word, size, true)) {
      const [x, y] = [left + px, band / 2 + size / 2 + py];
      const pen = size * 0.05;
      const corner = (u: number, v: number): V3 =>
        put(x + dx * u - dy * v, y + dy * u + dx * v, 0.09);
      const reach = half + pen;
      words.face([
        corner(-reach, -pen),
        corner(reach, -pen),
        corner(reach, pen),
        corner(-reach, pen),
      ]);
    }
  });
  add(bands, engine.addMaterial({ baseColor: [0.01, 0.012, 0.03], roughness: 0.4 }));
  add(
    words,
    engine.addMaterial({ baseColor: [0.6, 0.6, 0.6], roughness: 0.5, emissive: [5, 4.8, 4.2] }),
  );

  const picture = engine.addMaterial({
    baseColor: [1, 1, 1],
    roughness: 1,
    layer: SURFACES["lm-screens"]!,
    lit: true,
    emissive: [3.2, 3.2, 3.2],
  });
  const batches = GROUPS.map((_, group) =>
    Array.from({ length: FRAMES }, (__, frame) => {
      const shape = new Shape();
      SCREENS.forEach((s, i) => {
        if (i % GROUPS.length === group)
          shape.face(s.corners.map(here), uvs(s.shape, i * 7 + frame * 5));
      });
      return add(shape, picture);
    }),
  );
  add(
    zebra(course),
    engine.addMaterial({ baseColor: [0.6, 0.6, 0.58], roughness: 0.55, porosity: 0.5 }),
  );
  const { camera, environment, lights } = engine;
  const TINTS = [
    [30, 12, 26],
    [10, 22, 34],
    [34, 20, 10],
  ] as const;
  let clock = 0;
  return {
    update({ dt }) {
      clock += dt;
      batches.forEach((frames, group) => {
        const now = Math.floor(clock / GROUPS[group]!) % FRAMES;
        for (let f = 0; f < FRAMES; f++) frames[f]!.visible = f === now;
      });
      if (
        environment.lamps < 0.05 ||
        Math.hypot(camera.position[0]! - MIDDLE[0], camera.position[2]! - MIDDLE[1]) > 260
      )
        return;
      // What they throw on the crossing.
      for (let k = 0; k < 6; k++) {
        const turn = (k / 6) * Math.PI * 2;
        const [r, g, b] = TINTS[(k + Math.floor(clock / GROUPS[k % 3]!)) % 3]!;
        shine(
          lights,
          MIDDLE[0] + Math.cos(turn) * 26,
          27,
          MIDDLE[1] + Math.sin(turn) * 22,
          48,
          r * 3,
          g * 3,
          b * 3,
        );
      }
    },
  };
}
