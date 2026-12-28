/** Blue hour: the last pink rim, first stars, strings of bulbs, lamps on the way, snow that falls. */
import { addLight, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { type Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import {
  blanket,
  bulbs,
  FOOT,
  fringe,
  lantern,
  pad,
  type Palette,
  paperStar,
  slab,
  squareAt,
  Y,
  Z,
} from "./plan";
import type { Glow } from "./stalls";
import { FIR, RIDE } from "./town";

const WARM: Rgb = [58, 28, 9.6];

/** Lamps at the back of the way: x, height of the post, to which side the arm goes. */
const POSTS: readonly (readonly [number, number, number])[] = [
  [-6, 5.4, 1],
  [16.5, 5.6, 1],
  [40.4, 5.2, -1],
  [55, 6.6, 1],
  [74, 5.2, 1],
  [97.5, 5.4, 1],
  [117, 5.8, -1],
  [135, 5.2, -1],
  [156.5, 5, 1],
  [176.5, 5, -1],
  [186.4, 5.4, 1],
  [212, 5, 1],
  [230.8, 5.2, 1],
  [246, 5.6, -1],
  [263, 5.6, -1],
];

/** A post of wood with an arm; the lantern hangs from it. Returns where its flame is. */
function lampPost(m: Model, p: Palette, x: number, y: number, h: number, side: number): V3 {
  const z = -2.9;
  slab(m, p.oak, [x - 0.15, x + 0.15], [y - 0.4, y + h], [z - 0.15, z + 0.15], 0.04);
  slab(
    m,
    p.oak,
    [x + (side > 0 ? -0.3 : -1.5), x + (side > 0 ? 1.5 : 0.3)],
    [y + h - 0.55, y + h - 0.33],
    [z - 0.1, z + 0.1],
    0.03,
  );
  m.flat(p.oak).prism(
    [
      [side * 0.1, h - 1.5],
      [side * 0.1, h - 1.25],
      [side * 0.95, h - 0.5],
      [side * 1.2, h - 0.5],
    ],
    [x, y, z],
    [1, 0, 0],
    Y,
    0.07,
  );
  pad(m, p, [x, y + h, z], 0.25, 0.25, 0.24, x);
  pad(m, p, [x + side * 0.85, y + h - 0.35, z], 0.68, 0.17, 0.17, x + 2);
  pad(m, p, [x, y, z + 0.05], 0.42, 0.36, 0.26, x + 4);
  const [lx, ly] = [x + side * 1.2, y + h - 0.58];
  lantern(m, p, [lx, ly, z], 1.35);
  return [lx, ly - 0.85, z];
}

/** What an icicle hangs from: a beam with snow that reaches over the way from a post, or a rope of lights between two. */
function holders(m: Model, p: Palette, level: Level): V3[] {
  const lit: V3[] = [];
  const hung = level.foes.filter((f) => f.kind === "icicle");
  for (const f of hung) {
    const y = f.y + 1.3;
    const free = level.solids.some(
      (s) => s.stuff === "ice" && s.w < 6 && f.x > s.x && f.x < s.x + s.w,
    );
    const z = -3.3;
    const foot = Math.max(ground(level, f.x + (free ? 1.8 : 0.5), y, FOOT), FOOT);
    const x = f.x + (foot === FOOT ? 0 : 0.5);
    slab(
      m,
      p.oak,
      [x - 0.14, x + 0.14],
      [foot === FOOT ? squareAt(level, x, -5) - 3 : foot - 0.3, y + 0.75],
      [z - 0.14, z + 0.14],
      0.04,
    );
    slab(m, p.oak, [f.x - 0.16, f.x + 0.16], [y, y + 0.42], [z - 0.45, 0.62], 0.05);
    m.flat(p.oak).prism(
      [
        [z + 0.1, y - 1.7],
        [z + 0.1, y - 1.35],
        [z + 1.5, y + 0.05],
        [z + 1.95, y + 0.05],
      ],
      [(x + f.x) / 2, 0, 0],
      Z,
      Y,
      0.1,
    );
    blanket(m, p.snow, [f.x - 0.2, f.x + 0.2], () => y + 0.62, [z - 0.4, 0.62], {
      deep: 0.24,
      lip: 0.1,
      bank: 0.05,
      seed: f.x,
      step: 0.2,
    });
    // Frost where it grew, and small brothers that never fall.
    pad(m, p, [f.x, y - 0.02, 0], 0.3, 0.3, 0.09, 3);
    fringe(m, p, [f.x - 0.02, y, -2.6], [f.x + 0.02, y, -0.6], f.x, 0.5, 0.3);
  }
  // Ropes of lights from post to post, behind the way.
  for (const [a, b, y0, y1] of [
    [156.4, 166.4, 12.9, 14.3],
    [166.4, 176.4, 14.3, 12.9],
  ] as const)
    lit.push(...bulbs(m, p, [a, y0, -2.7], [b, y1, -2.7], 0.9, 0.85, 0.15));
  for (const [a, b] of [
    [25, 40.4],
    [60.4, 67],
  ] as const) {
    const h = (x: number): number => hung.find((f) => f.x === x)?.y ?? 3.6;
    lit.push(...bulbs(m, p, [a, h(a) + 1.6, -2.9], [b, h(b) + 1.5, -2.9], 1, 0.85, 0.14));
  }
  return lit;
}

const wrap = (v: number, n: number): number => v - Math.floor(v / n) * n;

const FLAKES = 520;

export async function buildLight(
  kit: Kit,
  level: Level,
  p: Palette,
  glows: readonly Glow[],
): Promise<(dt: number, time: number, x: number, y: number) => void> {
  const { engine } = kit;
  const { environment, lights, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  // The sun is just under the hills, straight behind the town: what is left of it is a rim of rose on the snow.
  const sun = [0.36, 0.008, -0.93] as const;
  const l = Math.hypot(...sun);
  environment.sun.direction = [sun[0] / l, sun[1] / l, sun[2] / l];
  environment.sun.color = [0.34, 0.15, 0.19];
  environment.sky = 9;
  environment.night = 1;
  environment.lamps = 1;
  environment.clouds = 0.14;
  environment.ambient = [0.05, 0.1, 0.22];
  environment.exposure = 1.25;
  environment.fogColor = [0.05, 0.085, 0.19];
  environment.fogDensity = 0.0042;
  environment.rain = environment.wetness = 0;
  environment.wind = [0.5, 0.2];
  lens.shade = [-0.05, -0.005, 0.085];
  lens.lit = [0.03, 0.008, -0.03];
  lens.saturation = 0.1;
  lens.contrast = 0.04;

  const point = (position: V3, color: Rgb, range: number, noAir = false): number =>
    addLight(lights, {
      kind: LightKind.point,
      position,
      direction: [0, 1, 0],
      color,
      range,
      noAir,
    }) * LIGHT_FLOATS;
  const flames: { at: number; color: Rgb; beat: number }[] = [];
  const flame = (at: V3, color: Rgb, range: number, noAir = false): void => {
    flames.push({ at: point(at, color, range, noAir) + 4, color, beat: flames.length * 2.4 });
  };
  const m = new Model();
  for (const [x, h, side] of POSTS) {
    const [fx, fy, fz] = lampPost(m, p, x, ground(level, x, 99, 0), h, side);
    flame([fx, fy, fz + 0.75], WARM, 13);
  }
  const strung = holders(m, p, level);
  // Every sixth bulb stands for its neighbours.
  strung.forEach(
    ([x, y, z], i) => i % 6 === 3 && flame([x, y - 0.3, z + 0.6], [11, 5.4, 1.9], 9, true),
  );
  await kit.settle(m);
  for (const [x, y, z, k] of glows)
    flame([x, y, z], [15 * k, 7.6 * k, 2.8 * k], k > 2 ? 15 : 8.5, k < 2);

  // Strings of bulbs over the square, from pole to pole, stars of paper between.
  const s = new Model();
  const r = dice(12);
  let before: V3 | null = null;
  for (let x = -22; x < 285; x += r(11, 15)) {
    const z = r(-20, -15.5);
    const y = squareAt(level, x, z);
    const top: V3 = [x, y + r(9.2, 10.4), z];
    if (Math.abs(x - FIR.x) > 8)
      limb(
        s.round(p.beam),
        [
          [x, y - 0.5, z],
          [x, top[1], z],
        ],
        [0.2, 0.13],
        7,
      );
    if (before) {
      const path = bulbs(s, p, before, top, 1.7, 0.95, 0.17);
      const q = path[Math.floor(path.length / 2)]!;
      if (r() < 0.6)
        paperStar(s, r() < 0.5 ? p.paper : p.paperRed, [q[0], q[1] - 1.1, q[2]], 0.85, r(0, 1));
      point([q[0], q[1] - 1, q[2] + 1.5], [22, 10.5, 3.6], 15, true);
    }
    before = top;
  }
  await kit.settle(s, false);
  const fy = squareAt(level, FIR.x, FIR.z);
  for (const [dx, dy, dz] of [
    [-4, 4, 8],
    [4.5, 9, 6.5],
    [0, 16, 5],
  ] as const)
    point([FIR.x + dx, fy + dy, FIR.z + dz], [70, 34, 12], 18, true);
  const ry = squareAt(level, RIDE.x, RIDE.z);
  point([RIDE.x - 3, ry + 5, RIDE.z + 5.5], [60, 30, 11], 17);
  point([RIDE.x + 4, ry + 4, RIDE.z + 6], [60, 30, 11], 17, true);

  point([RIDE.x, ry + 11, RIDE.z + 9], [80, 42, 18], 20, true);

  // What snow and sky throw on the side of things that we see; it goes along.
  const fill = point([0, 0, 24], [420, 760, 1600], 60, true);
  const lead = point([0, 0, 13], [120, 92, 72], 30, true);

  // Snow falls in a box around the picture; what leaves it on one side comes in on the other.
  const count = lean ? FLAKES / 2 : FLAKES;
  const flake = new Model();
  const soft = kit.stuff.plain({
    baseColor: [0.85, 0.9, 1],
    roughness: 0.9,
    emissive: [0.09, 0.12, 0.2],
  });
  flake.round(soft).lathe(
    [
      [-1, 0],
      [-0.5, 0.86],
      [0.5, 0.86],
      [1, 0],
    ],
    5,
    [0, 0, 0],
    "y",
  );
  const falling = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const seeds = Float32Array.from({ length: count * 5 }, () => r());
  for (const [material, data] of flake.meshes(80))
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms: falling,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });

  return (_dt, time, cx, cy) => {
    const { data } = lights;
    for (let i = 0; i < flames.length; i++) {
      const { at, color, beat } = flames[i]!;
      const t = time + beat;
      const f = 1 + 0.03 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 3.3);
      data[at] = color[0] * f;
      data[at + 1] = color[1] * f;
      data[at + 2] = color[2] * f;
    }
    data[fill] = cx - 5;
    data[fill + 1] = cy + 9;
    data[lead] = cx + 2;
    data[lead + 1] = cy + 2;
    for (let i = 0; i < count; i++) {
      const k = i * 5;
      const o = i * 16;
      const near = seeds[k + 3]!;
      const size = 0.017 + 0.022 * seeds[k + 4]!;
      // Deep: from close to the eye to behind the stalls. The further away, the wider the box.
      const z = 8 - 30 * near;
      const wide = 26 + 26 * near;
      const high = 15 + 14 * near;
      const x =
        seeds[k]! * wide + time * (0.35 + 0.3 * seeds[k + 1]!) + 0.5 * Math.sin(time * 0.7 + i);
      const y = seeds[k + 1]! * high - time * (0.75 + 0.6 * seeds[k + 2]!);
      matrices[o] = matrices[o + 5] = matrices[o + 10] = size;
      matrices[o + 12] = cx - wide / 2 + wrap(x - cx, wide);
      matrices[o + 13] = cy - high * 0.55 + wrap(y - cy, high);
      matrices[o + 14] = z;
      matrices[o + 15] = 1;
    }
    falling.write(matrices);
  };
}
