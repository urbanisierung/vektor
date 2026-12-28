/** The low sun through the dials, shafts of it with dust, oil lamps, what the room throws back. */
import { addLight, BEAM_FLOATS, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { LAMPS } from "./movement";
import { DIALS, floorAt, SUN, TAU, WALL } from "./plan";

const MOTES = 60;

export function buildLight(kit: Kit, level: Level): (time: number, x: number) => void {
  const { engine } = kit;
  const { environment, lights, beams, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  const l = Math.hypot(...SUN);
  const way: V3 = [-SUN[0] / l, -SUN[1] / l, -SUN[2] / l];
  environment.sun.direction = [-way[0], -way[1], -way[2]];
  environment.sun.color = [23, 13.4, 5.6];
  environment.sky = 0;
  environment.ambient = [0.056, 0.06, 0.066];
  environment.fogColor = [0.02, 0.014, 0.009];
  environment.fogDensity = 0.0092;
  environment.exposure = 1.1;
  environment.rain = environment.wetness = 0;
  lens.shade = [-0.02, 0.005, 0.03];
  lens.lit = [0.03, 0.005, -0.03];
  lens.saturation = 0.06;

  // What polished metal shows: the bay in which it stands.
  engine.setReflectionProbes(
    DIALS.map(({ x, y }, i) => {
      const [before, after] = [DIALS[i - 1]?.x ?? x - 40, DIALS[i + 1]?.x ?? x + 40];
      return {
        position: [x, y + 1, -2.6] as const,
        min: [(before + x) / 2 - 1, y - 13, WALL] as const,
        max: [(after + x) / 2 + 1, y + 13, 12] as const,
      };
    }),
  );

  const point = (position: V3, color: Rgb, range: number, noAir = false): number =>
    addLight(lights, {
      kind: LightKind.point,
      position,
      direction: [0, 1, 0],
      color,
      range,
      noAir,
    });
  // From beside the camera: the side that one sees must not lie in the dark.
  for (let x = -4; x < 262; x += 10.5)
    point([x, floorAt(level, x) + 6.8, 8.8], [70, 52, 36], 21, true);
  // What the glass gives to the wall around it and to all that stands before it.
  for (const { x, y, r } of DIALS) {
    point([x + 1, y + 1, WALL + 5.6], [30, 17, 7.4], 17, true);
    for (const s of [-1, 1]) point([x + s * (r + 3), y + 3, WALL + 7.6], [19, 12, 6.6], 14, true);
  }
  const flames = LAMPS.map(([x, h, z], i) => ({
    at: point([x, floorAt(level, x) + h + 0.35, z + 0.6], [20, 9.4, 3], 11) * LIGHT_FLOATS + 4,
    beat: i * 2.4,
  }));

  // Shafts: soft rays that begin in the glass.
  const k = lean ? 1 : 0.55;
  beams.count = 0;
  for (const { x, y, r } of DIALS)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const from: V3 = [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, WALL + 0.4];
      const long = 15;
      beams.data.set(
        [
          ...from,
          0.9,
          from[0] + way[0] * long,
          from[1] + way[1] * long,
          from[2] + way[2] * long,
          1,
          0.16 * k,
          0.092 * k,
          0.036 * k,
          0,
        ],
        beams.count++ * BEAM_FLOATS,
      );
    }

  const mote = new Model();
  ball(mote.round(kit.stuff.glow(1.1, 0.72, 0.36)), [0, 0, 0], [1, 1, 1], 5);
  const count = DIALS.length * MOTES;
  const dust = engine.createTransforms(count);
  const matrices = new Float32Array(count * 16);
  const r = random(8);
  const seeds = Float32Array.from({ length: count * 4 }, () => r());
  for (const [material, data] of mote.meshes())
    engine.addBatch({
      mesh: engine.addMesh(data),
      material,
      transforms: dust,
      instances: Uint32Array.from({ length: count }, (_, i) => i),
      castsShadow: false,
    });

  return (time, cx) => {
    const { data } = lights;
    for (let i = 0; i < flames.length; i++) {
      const { at, beat } = flames[i]!;
      const t = time + beat;
      const f = 1 + 0.05 * Math.sin(t * 8.3) + 0.05 * Math.sin(t * 3.1 + 1);
      data[at] = 20 * f;
      data[at + 1] = 9.4 * f;
      data[at + 2] = 3 * f * f;
    }
    for (let w = 0; w < DIALS.length; w++) {
      const d = DIALS[w]!;
      if (Math.abs(d.x - cx) > 26) continue;
      for (let i = w * MOTES; i < (w + 1) * MOTES; i++) {
        const s = i * 4;
        const along = 2 + 13 * ((seeds[s]! + time * 0.006 * (0.5 + seeds[s + 3]!)) % 1);
        const a = seeds[s + 1]! * TAU + 0.05 * Math.sin(time * 0.2 + i);
        const q = Math.sqrt(seeds[s + 2]!) * d.r * 0.92;
        const o = i * 16;
        const size = 0.014 + 0.018 * seeds[s + 3]!;
        matrices[o] = matrices[o + 5] = matrices[o + 10] = size;
        matrices[o + 12] = d.x + Math.cos(a) * q + way[0] * along;
        matrices[o + 13] = d.y + Math.sin(a) * q + way[1] * along + 0.2 * Math.sin(time * 0.31 + i);
        matrices[o + 14] = WALL + way[2] * along;
        matrices[o + 15] = 1;
      }
    }
    dust.write(matrices);
  };
}
