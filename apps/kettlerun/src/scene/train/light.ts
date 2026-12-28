/** Moon and stars, lamps that go by, the glow of coaches and fire, smoke that streams back over the roofs. */
import { addLight, BEAM_FLOATS, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { type Kit, Model } from "../../look/kit";
import { CHIMNEY } from "./engine";
import { type Land, MOON, POSTS } from "./land";
import { type Car, type Palette, SPEED, TAU } from "./plan";

/** Kinds of steam for `Effects.plume`. */
export const PUFF = { smoke: 0, jet: 1, wisp: 2 } as const;
const AWAY = 640;
/** Across the moon, at that distance. */
const WIDE = 50;

export function buildLight(
  kit: Kit,
  level: Level,
  p: Palette,
  cars: readonly Car[],
  flames: readonly V3[],
  land: Land,
): (dt: number, time: number, x: number, y: number) => void {
  const { engine } = kit;
  const { environment, lights, beams, lens, camera, effects } = engine;
  const lean = isLean(engine.context.quality.tier);
  const l = Math.hypot(...MOON);
  // Where the moon is seen its light comes from, a little steeper: longer shadows would cross the whole roof.
  const up = 0.36;
  const s = Math.hypot(MOON[0], up, MOON[2]);
  environment.sun.direction = [MOON[0] / s, up / s, MOON[2] / s];
  environment.sun.color = [2.1, 2.9, 4.6];
  environment.sky = 0.4;
  environment.night = 1;
  environment.lamps = 1;
  environment.clouds = 0.12;
  environment.drift = [900, 300];
  environment.exposure = 1.25;
  environment.fogColor = [0.009, 0.016, 0.034];
  environment.fogDensity = 0.0017;
  environment.rain = environment.wetness = 0;
  environment.wind = [-SPEED * 0.4, 0.3];
  lens.lit = [0.03, 0.005, -0.03];
  lens.shade = [-0.02, 0, 0.035];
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
  // What lanterns give, each with a flicker of its own.
  const burning = flames.map((at, i) => ({
    at: point(at, [16, 7.8, 2.7], 10) + 4,
    beat: i * 2.4,
  }));
  cars.forEach((car, i) => {
    // Out of the gaps comes light from both ends; it lies on the ballast and on the couplings.
    const next = cars[i + 1];
    if (next) point([(car.x + car.w + next.x) / 2, 0.6, -2.6], [26, 12.5, 4.4], 13);
    if (car.kind !== "coach") return;
    for (let x = car.x + 5; x < car.x + car.w; x += 10) {
      // From the windows to the front and back over the stones, and from the lantern roof over the canvas.
      point([x, 1.6, 6.5], [24, 11.6, 4], 13, true);
      point([x, car.top + 0.75, -0.95], [2.6, 1.25, 0.42], 6, true);
    }
  });
  const fire = [
    point([235, 9.4, 3.4], [30, 11, 2.6], 13) + 4,
    point([CHIMNEY[0] - 1.6, CHIMNEY[1] + 2.4, CHIMNEY[2] + 1], [120, 42, 10], 22) + 4,
  ] as const;
  const [first, second] = [
    [30, 11, 2.6],
    [120, 42, 10],
  ] as const;
  // The night on the side of things that we see; it goes along.
  const fill = point([0, 0, 24], [270, 310, 440], 60, true);
  const lead = point([0, 0, 15], [200, 134, 84], 34, true);
  const posts = Array.from({ length: POSTS.count }, () => point([0, -90, 0], [260, 128, 44], 26));

  // The moon, larger than the engine draws it.
  const disc = new Model();
  disc
    .flat(
      kit.stuff.plain({
        baseColor: [1, 1, 1],
        roughness: 1,
        layer: kit.stuff.layer("own_moon"),
        tiling: 0,
        lit: true,
        emissive: [3.4, 3.35, 3.2],
      }),
    )
    .face(
      Array.from({ length: 56 }, (_, k): V3 => [
        0.5 + 0.5 * Math.cos((k / 56) * TAU),
        0.5 + 0.5 * Math.sin((k / 56) * TAU),
        0,
      ]),
      [0, 0, 1],
    );
  const moon = kit.mover(disc, 1, false);

  effects.plumes([
    // Smoke, a jet out of a valve, a wisp before it opens.
    {
      form: 0,
      color: [0.6, 0.62, 0.68],
      thick: 0.5,
      size: 0.9,
      grows: 3.2,
      life: 3.4,
      rise: 0.35,
      drag: 0.12,
      carry: 1,
      spread: 0.5,
    },
    {
      form: 0,
      color: [0.95, 0.97, 1],
      thick: 0.62,
      size: 0.24,
      grows: 0.6,
      life: 0.62,
      rise: -3,
      drag: 1.6,
      carry: 1,
      spread: 0.55,
    },
    {
      form: 0,
      color: [0.9, 0.93, 1],
      thick: 0.34,
      size: 0.1,
      grows: 0.42,
      life: 0.7,
      rise: 1.4,
      drag: 1.2,
      carry: 1,
      spread: 0.3,
    },
  ]);
  const smoke = (dt: number, x: number, y: number): void => {
    // It thins out towards the end of the train.
    const full = Math.min(1, 0.22 + 0.78 * Math.max(0, (x - 40) / 200));
    for (let i = 0; i < 7; i++) {
      const sx = x - 14 + i * 7;
      if (sx > CHIMNEY[0] - 6) continue;
      const rise = 6.4 + 1.2 * Math.sin(i * 2.4) + 0.02 * (CHIMNEY[0] - sx) * (1 - full);
      effects.plume(
        PUFF.smoke,
        sx,
        Math.max(y - 2.6, 4) + rise,
        -6.5 - 2.2 * Math.sin(i * 1.7),
        -SPEED * 0.75,
        0.2,
        0,
        6.5 * full * dt,
        0,
      );
    }
    if (Math.abs(x - CHIMNEY[0]) < 34)
      effects.plume(
        PUFF.smoke,
        CHIMNEY[0],
        CHIMNEY[1] + 0.3,
        CHIMNEY[2],
        -7.5,
        5.4,
        -1.6,
        34 * dt,
        0,
      );
  };
  // The lamp of the engine throws its beam ahead.
  beams.count = 2;
  const nose: V3 = [276.2, 7.9, -1.5];
  for (const [i, wide, k] of [
    [0, 0.8, 0.8],
    [1, 2.4, 0.25],
  ] as const)
    beams.data.set(
      [...nose, wide, nose[0] + 90, nose[1] - 5, nose[2], 1, k, k * 0.78, k * 0.45, 0],
      i * BEAM_FLOATS,
    );
  point([290, 6, -1], [160, 110, 60], 30);

  let fresh = true;
  return (dt, time, cx, cy) => {
    const { data } = lights;
    for (let i = 0; i < burning.length; i++) {
      const { at, beat } = burning[i]!;
      const t = time + beat;
      const f = 1 + 0.04 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 3.3);
      data[at] = 16 * f;
      data[at + 1] = 7.8 * f;
      data[at + 2] = 2.7 * f;
    }
    const roar = 1 + 0.12 * Math.sin(time * 11.3) + 0.1 * Math.sin(time * 5.1 + 2);
    for (let c = 0; c < 3; c++) {
      data[fire[0] + c] = first[c]! * roar;
      data[fire[1] + c] = second[c]! * roar;
    }
    data[fill] = cx - 4;
    data[fill + 1] = cy + 7;
    data[lead] = cx + 2;
    data[lead + 1] = cy + 1.5;
    for (let i = 0; i < posts.length; i++) {
      data[posts[i]!] = land.lamps[i]!;
      data[posts[i]! + 1] = POSTS.y;
      data[posts[i]! + 2] = POSTS.z + 1.6;
    }
    const { position } = camera;
    const k = AWAY / l;
    kit.put(
      moon,
      position[0]! + MOON[0] * k - WIDE / 2,
      position[1]! + MOON[1] * k - WIDE / 2,
      position[2]! + MOON[2] * k,
      0,
      0,
      0,
      WIDE,
    );
    // Deep enough for a soft land, sharp enough for stars.
    if (!lean) lens.aperture = 0.045;
    // Everything sways a hair, over the joints of the rails.
    camera.roll = 0.0022 * Math.sin(time * 2.3) + 0.001 * Math.sin(time * 5.9);
    const jolt = Math.max(0, Math.sin(time * 7.1)) ** 12;
    const bob = 0.012 * Math.sin(time * 4.7) - 0.02 * jolt;
    position[1]! += bob;
    camera.target[1]! += bob;
    if (fresh) {
      // It has been under way for a while when the picture opens.
      fresh = false;
      for (let i = 0; i < 60; i++) {
        smoke(0.06, cx, cy);
        effects.undrawn(0.06);
      }
    }
    smoke(dt, cx, cy);
  };
}
