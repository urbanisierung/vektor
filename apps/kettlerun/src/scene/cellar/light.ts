/** Candles, the day that falls through the windows, dust in it. */
import { addLight, BEAM_FLOATS, isLean, LIGHT_FLOATS, LightKind, type Rgb } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { BACK, BAYS, PANE, SUN, WATER } from "./plan";
import { CANDLES, SCONCES } from "./props";

const MOTES = 26;

/** Height of the way at `x`, roughly: over the gaps that of the floors beside them. */
function floorAt(level: Level, x: number): number {
  let [y, best] = [0, Infinity];
  for (const s of [...level.solids.filter((q) => q.y === -8), ...level.ledges]) {
    const off = Math.max(s.x - x, x - s.x - s.w, 0);
    const top = s.y + ("h" in s ? (s.h as number) : 0);
    if (off < best || (off === best && top > y)) [y, best] = [top, off];
  }
  return y;
}

export function buildLight(kit: Kit, level: Level): (time: number, x: number) => void {
  const { engine } = kit;
  const { environment, lights, beams } = engine;
  const lean = isLean(engine.context.quality.tier);
  const l = Math.hypot(...SUN);
  environment.sun.direction = [SUN[0] / l, SUN[1] / l, SUN[2] / l];
  environment.sun.color = [17, 21.5, 26];
  environment.sky = 0;
  environment.ambient = [0.05, 0.05, 0.058];
  environment.fogColor = [0.01, 0.012, 0.016];
  environment.fogDensity = 0.013;
  environment.exposure = 1.15;
  environment.rain = 0;
  environment.wetness = 0.5;

  const point = (position: V3, color: Rgb, range: number, noAir = false): number =>
    addLight(lights, {
      kind: LightKind.point,
      position,
      direction: [0, 1, 0],
      color,
      range,
      noAir,
    });
  /** Lights that flicker: index, colour. */
  const flames: { at: number; color: Rgb; beat: number }[] = [];
  const flame = (at: V3, color: Rgb, range: number): void => {
    flames.push({
      at: point(at, color, range) * LIGHT_FLOATS + 4,
      color,
      beat: flames.length * 2.4,
    });
  };
  for (const [x, y, z] of CANDLES) flame([x, y + 1, z + 0.1], [16, 7.6, 2.6], 11);
  for (const [x, y, z] of SCONCES) flame([x, y + 1.1, z + 0.35], [46, 23, 8.6], 18);
  for (const [x, y] of level.candles) flame([x, y + 0.9, 0.7], [7, 3.3, 1.1], 8);
  // What the room throws back towards the wall: soft and warm, from beside the camera.
  for (let x = -4; x < 262; x += 10.5) {
    point([x, Math.min(14.5, floorAt(level, x) + 7), 8.6], [62, 44, 29], 20, true);
  }
  // A glimmer on the water in the drains, day down the flue.
  const floors = level.solids.filter((s) => s.y === -8).toSorted((a, b) => a.x - b.x);
  floors.forEach((s, i) => {
    const next = floors[i + 1];
    if (!next || next.x - s.x - s.w < 3) return;
    point([(s.x + s.w + next.x) / 2, WATER + 1.6, -6.2], [2.2, 5, 5], 10, true);
  });
  point([194.9, 16.2, -0.6], [9, 12, 15], 12);

  // Without a volume of fog the shafts are drawn as soft rays; with one these only help it.
  const windows = BAYS.filter((b) => b.window);
  const way: V3 = [-SUN[0] / l, -SUN[1] / l, -SUN[2] / l];
  const long = 17;
  const k = lean ? 1 : 0.45;
  beams.count = 0;
  for (const { x, y } of windows)
    for (const d of [-0.95, -0.3, 0.35, 1]) {
      const from: V3 = [x + d, y + PANE.y + 0.1 * d, BACK - 0.2];
      beams.data.set(
        [
          ...from,
          0.36,
          from[0] + way[0] * long,
          from[1] + way[1] * long,
          from[2] + way[2] * long,
          1,
          0.2 * k,
          0.26 * k,
          0.32 * k,
          0,
        ],
        beams.count++ * BEAM_FLOATS,
      );
    }

  // Dust, in the light only.
  const mote = new Model();
  ball(mote.round(kit.stuff.glow(0.55, 0.62, 0.68)), [0, 0, 0], [1, 1, 1], 5);
  const count = windows.length * MOTES;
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
      const { at, color, beat } = flames[i]!;
      const t = time + beat;
      const f =
        1 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 14.7 + 1) + 0.06 * Math.sin(t * 3.3);
      data[at] = color[0] * f;
      data[at + 1] = color[1] * f;
      data[at + 2] = color[2] * f * f;
    }
    for (let w = 0; w < windows.length; w++) {
      const { x, y } = windows[w]!;
      if (Math.abs(x - cx) > 24) continue;
      for (let i = w * MOTES; i < (w + 1) * MOTES; i++) {
        const s = i * 4;
        const along = 1 + 13 * ((seeds[s]! + time * 0.008 * (0.5 + seeds[s + 3]!)) % 1);
        const u = (seeds[s + 1]! - 0.5) * 2 * PANE.w + 0.3 * Math.sin(time * 0.3 + i);
        const v = (seeds[s + 2]! - 0.5) * 2 * PANE.h + 0.25 * Math.sin(time * 0.23 + i * 2);
        const o = i * 16;
        const size = 0.012 + 0.016 * seeds[s + 3]!;
        matrices[o] = matrices[o + 5] = matrices[o + 10] = size;
        matrices[o + 12] = x + u + way[0] * along;
        matrices[o + 13] = y + PANE.y + v + way[1] * along;
        matrices[o + 14] = BACK + way[2] * along;
        matrices[o + 15] = 1;
      }
    }
    dust.write(matrices);
  };
}
