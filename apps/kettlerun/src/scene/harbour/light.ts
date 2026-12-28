/** Lamps on the quays, posts for the gulls, the night itself, the lighthouse. */
import { addLight, BEAM_FLOATS, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { BACK, lantern, type Palette, SEA, stumps } from "./plan";
import { pile } from "./quay";
import type { Moored } from "./ships";
import { LIGHTHOUSE } from "./town";

/** Foot and height of the lamps on the quays, behind the way. */
const POSTS: readonly (readonly [number, number, number])[] = [
  [-5.5, 2, 5.6],
  [8.4, 2, 5.8],
  [20.6, 2, 6.4],
  [62.2, 2, 5.6],
  [115.4, 3, 5.6],
  [169.6, 2, 6.6],
  [208.8, 4, 5.4],
  [221.6, 5.2, 6],
  [243.6, 9, 5.8],
  [262.4, 9, 5.8],
];
const WARM: Rgb = [92, 45, 16];

/** Cast iron with a neck like a swan's; returns where its flame is. */
function lampPost(m: Model, p: Palette, x: number, y: number, h: number, way: number): V3 {
  const z = BACK + 1.7;
  m.round(p.iron).lathe(
    [
      [0, 0.42],
      [0.16, 0.42],
      [0.26, 0.26],
      [1, 0.2],
      [1.1, 0.26],
      [1.2, 0.2],
      [h * 0.62, 0.12],
      [h * 0.63, 0.19],
      [h * 0.65, 0.12],
      [h, 0.09],
    ],
    16,
    [x, y, z],
    "y",
  );
  const neck = Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI;
    return [x + way * 0.6 * (1 - Math.cos(a)), y + h + 0.62 * Math.sin(a), z + 0.06 * i];
  });
  limb(m.round(p.iron), neck, (t) => 0.09 - 0.03 * t, 9);
  const end = neck.at(-1)!;
  lantern(m, p, [end[0], end[1] + 0.02, end[2]], 1.5);
  return [end[0], end[1] - 0.9, end[2]];
}

/** Gulls sit on the arms of lamps: on a pile where there is water. */
export const PERCH = -1.35;
function perch(m: Model, p: Palette, level: Level, x: number, y: number, side: number): V3 {
  const [px, pz] = [x + side * 0.95, -2.5];
  const foot = ground(level, px, y, -9);
  if (foot < SEA) {
    pile(m, p, px, pz, 2.6, 0.34);
    for (const d of [-0.5, 0.5]) pile(m, p, px + d, pz - 0.55, 1.7 + d * 0.5, 0.3);
  }
  const from = foot < SEA ? 2.5 : foot;
  limb(
    m.round(p.iron),
    [
      [px, from, pz],
      [px, (from + y) / 2, pz],
      [px, y + 0.35, pz],
    ],
    [0.17, 0.12, 0.09],
    10,
  );
  ball(m.round(p.brass), [px, y + 0.42, pz], [0.14, 0.14, 0.14], 12);
  limb(
    m.round(p.iron),
    [
      [px, y - 0.07, pz],
      [x + side * 0.3, y - 0.065, PERCH],
      [x - side * 0.75, y - 0.06, PERCH],
    ],
    [0.07, 0.065, 0.055],
    8,
  );
  limb(
    m.round(p.iron),
    [
      [px, y - 1.5, pz],
      [px - side * 0.25, y - 0.8, pz + 0.3],
      [x + side * 0.3, y - 0.1, PERCH],
    ],
    () => 0.04,
    7,
  );
  lantern(m, p, [x - side * 0.6, y - 0.08, PERCH], 1.15);
  return [x - side * 0.6, y - 0.8, PERCH];
}

export function buildLight(
  kit: Kit,
  level: Level,
  p: Palette,
  far: readonly V3[],
  ships: readonly Moored[],
): (time: number, x: number, y: number) => void {
  const { engine } = kit;
  const { environment, lights, beams, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  // A moon behind thin clouds, from the back and the left: cold rims against the warm lamps.
  const sun = [-0.52, 0.62, -0.58] as const;
  const l = Math.hypot(...sun);
  environment.sun.direction = [sun[0] / l, sun[1] / l, sun[2] / l];
  environment.sun.color = [0.8, 1.2, 1.95];
  environment.sky = 0.7;
  environment.night = 1;
  environment.lamps = 1;
  environment.clouds = 0.72;
  environment.drift = [5200, 1400];
  environment.exposure = 1.15;
  environment.fogColor = [0.01, 0.016, 0.03];
  environment.fogDensity = 0.0048;
  environment.rain = lean ? 0.35 : 0.45;
  environment.wetness = 1;
  environment.wind = [1.15, 0.4];
  lens.lit = [0.03, 0.005, -0.03];
  lens.shade = [-0.02, 0, 0.03];
  lens.saturation = 0.12;
  lens.contrast = 0.05;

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
  const flame = (at: V3, color: Rgb, range: number): void => {
    flames.push({ at: point(at, color, range) + 4, color, beat: flames.length * 2.4 });
  };
  const m = new Model();
  POSTS.forEach(([x, y, h], i) => {
    const [fx, fy, fz] = lampPost(m, p, x, y, h, i % 2 ? -1 : 1);
    flame([fx, fy - 0.1, fz + 0.75], WARM, 17);
  });
  for (const { kind, x, y, reach } of level.foes) {
    if (kind !== "gull") continue;
    for (const [at, side] of [
      [x, 1],
      [x - reach, -1],
    ] as const) {
      const [fx, fy, fz] = perch(m, p, level, at, y, side);
      flame([fx, fy, fz + 0.6], [48, 24, 8.6], 14);
    }
  }
  // Low lanterns on stumps at the water's edge: theirs is the light that the wet stones carry forward to the way.
  for (const s of level.solids) {
    if (s.stuff !== "quay") continue;
    const y = s.y + s.h;
    for (const x of stumps(s)) {
      const z = BACK + 0.45;
      m.round(p.pile).lathe(
        [
          [0, 0.26],
          [0.62, 0.23],
          [0.66, 0.16],
          [0.66, 0],
        ],
        12,
        [x, y, z],
        "y",
      );
      lantern(m, p, [x, y + 0.66 + 0.98, z], 1);
      flame([x, y + 1.06, z + 0.36], [15, 7.4, 2.6], 9);
    }
  }
  kit.place(m);
  for (const [x, y, z] of far) point([x, y, z + 1.5], [420, 210, 80], 30);
  for (const { x, z, long } of ships)
    for (const s of [-0.3, 0.32]) point([x + s * long, 9, z + 13], [230, 150, 82], 34, true);
  // Sky and houses on the side of things that we see; it goes along.
  const fill = point([0, 0, 26], [430, 430, 480], 64, true);
  const lead = point([0, 0, 21], [330, 215, 125], 50, true);

  // The lamp that turns: two soft rays, and a glare when it looks at us.
  const [hx, hy, hz] = LIGHTHOUSE;
  const head = new Model();
  ball(head.round(kit.stuff.glow(16, 14, 9.5)), [0, 0, 0], [0.62, 0.75, 0.62], 14);
  const eye = kit.mover(head, 1, false);
  beams.count = 5;
  const ray = (
    i: number,
    [ax, ay, az]: V3,
    r: number,
    bx: number,
    by: number,
    bz: number,
    k: number,
    cr: number,
    cg: number,
    cb: number,
  ): void => {
    const { data } = beams;
    const o = i * BEAM_FLOATS;
    data[o] = ax;
    data[o + 1] = ay;
    data[o + 2] = az;
    data[o + 3] = r;
    data[o + 4] = bx;
    data[o + 5] = by;
    data[o + 6] = bz;
    data[o + 7] = 1;
    data[o + 8] = cr * k;
    data[o + 9] = cg * k;
    data[o + 10] = cb * k;
  };
  const from: V3 = [hx, hy, hz];
  const storm: [number, number, number] = [0, -30, -420];

  return (time, cx, cy) => {
    const { data } = lights;
    for (let i = 0; i < flames.length; i++) {
      const { at, color, beat } = flames[i]!;
      const t = time + beat;
      const f = 1 + 0.03 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 3.3);
      data[at] = color[0] * f;
      data[at + 1] = color[1] * f;
      data[at + 2] = color[2] * f;
    }
    data[fill] = cx - 3;
    data[fill + 1] = cy + 5;
    data[lead] = cx + 2;
    data[lead + 1] = cy + 1;
    const turn = time * 0.42 + 0.9;
    for (let k = 0; k < 4; k++) {
      // Each way a narrow one in a wide one.
      const a = turn + (k > 1 ? Math.PI : 0);
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const long = 120;
      const wide = k % 2 ? 4.2 : 1.5;
      const toUs = Math.max(0, dz) ** 3;
      ray(
        k,
        from,
        wide,
        hx + dx * long,
        hy - 1,
        hz + dz * long * 0.8,
        (k % 2 ? 0.3 : 0.75) * (1 - 0.75 * toUs),
        1,
        0.86,
        0.58,
      );
    }
    const look = Math.max(0, Math.sin(turn), -Math.sin(turn));
    kit.put(eye, hx, hy, hz, 0, 0, 0, 1 + 1.3 * look ** 24);
    // Far off, seldom and without a sound, a storm lights the clouds.
    const t = (time + 9) % 31;
    const flash =
      Math.exp(-3.4 * t) + 0.7 * Math.exp(-5 * Math.max(0, t - 0.35)) * (t > 0.35 ? 1 : 0);
    storm[0] = cx + 90 * Math.sin(Math.floor((time + 9) / 31) * 2.4);
    ray(4, storm, 85, storm[0], 330, -420, 0.16 * flash, 0.45, 0.55, 1);
  };
}
