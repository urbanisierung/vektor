/** Noon through a thousand panes: the sun, its shafts in the damp, butterflies, a breath of mist over the water. */
import { addLight, BEAM_FLOATS, isLean, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball, sheet } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import type { Backdrop } from "../types";
import { BACK, POOL, type Stock, terraces } from "./stock";

/** From the ground to the sun: high, from the left and a little behind, so that leaves glow and ribs draw their shadows. */
const SUN: V3 = [-0.5, 0.8, -0.3];
const FLIES = 3;

export function buildLight(
  kit: Kit,
  level: Level,
  s: Stock,
  floor: (x: number) => number,
): Backdrop {
  const { engine } = kit;
  const { environment, lens, lights, beams, effects } = engine;
  const lean = isLean(engine.context.quality.tier);
  const l = Math.hypot(...SUN);
  environment.sun.direction = [SUN[0] / l, SUN[1] / l, SUN[2] / l];
  environment.sun.color = [10.5, 9.4, 7.2];
  environment.sky = 4.4;
  environment.exposure = 1;
  environment.fogColor = [0, 0, 0];
  environment.fogDensity = 0.0021;
  environment.rain = 0;
  environment.wetness = 0.35;
  environment.clouds = 0.16;
  environment.wind = [0.7, 0.2];
  lens.lit = [0.03, 0.02, -0.03];
  lens.shade = [-0.01, 0.01, 0.01];
  lens.saturation = 0.2;
  lens.contrast = 0.08;

  // White iron and wet stone throw light back at the side that one sees; it goes along.
  const fill =
    addLight(lights, {
      kind: LightKind.point,
      position: [0, 0, 14],
      direction: [0, 1, 0],
      color: [150, 152, 128],
      range: 44,
      noAir: true,
    }) * LIGHT_FLOATS;

  // Shafts between the ribs.
  const luck = random(12);
  const k = lean ? 0.3 : 0.34;
  beams.count = 0;
  for (let x = level.left - 10; x < level.right + 12; x += 8 + luck() * 7)
    for (let i = 0; i < 3; i++) {
      const to: V3 = [x + i * 1.9 + luck(), floor(x) - 2, -4 - luck() * 9];
      const long = 23 + 5 * luck();
      const from: V3 = [
        to[0] + (SUN[0] / l) * long,
        to[1] + (SUN[1] / l) * long,
        to[2] + (SUN[2] / l) * long,
      ];
      if (beams.count >= 200) break;
      beams.data.set(
        [...from, 0.5 + 0.7 * luck(), ...to, 1, k * 1.15, k * 1.1, k * 0.8, 0],
        beams.count++ * BEAM_FLOATS,
      );
    }

  // Butterflies: two wings and a body each.
  const blue = kit.stuff.plain({
    baseColor: [0.05, 0.3, 0.75],
    roughness: 0.35,
    translucency: 0.35,
    clearcoat: 0.3,
  });
  const wing = (side: number): Model => {
    const m = new Model();
    const shape =
      (q: number, out: number): ((u: number, v: number) => V3) =>
      (u, v) => {
        const a = -0.35 + u * 2.7;
        const r = q * (0.62 + 0.3 * Math.sin(a * 2 + 0.6) + 0.1 * Math.cos(a * 3)) * v;
        return [side * Math.sin(a) * r, out, Math.cos(a) * r];
      };
    sheet(m.round(s.ink), 14, 2, shape(0.52, 0), true);
    sheet(m.round(blue), 14, 2, shape(0.42, 0.012), true);
    sheet(m.round(blue), 14, 2, shape(0.42, -0.012), true);
    return m;
  };
  const wings = [kit.mover(wing(-1), FLIES, false), kit.mover(wing(1), FLIES, false)];
  const body = new Model();
  ball(body.round(s.ink), [0, 0, 0], [0.035, 0.035, 0.2], 8);
  const bodies = kit.mover(body, FLIES, false);

  const motes = lean ? 10 : 30;
  const mote = new Model();
  ball(
    mote.round(
      kit.stuff.plain({ baseColor: [0.9, 0.9, 0.8], roughness: 1, emissive: [0.5, 0.5, 0.36] }),
    ),
    [0, 0, 0],
    [0.022, 0.022, 0.022],
    5,
  );
  const dust = kit.mover(mote, motes, false);

  effects.plumes([
    {
      form: 0,
      color: [0.82, 0.88, 0.86],
      thick: 0.09,
      size: 0.9,
      grows: 0.5,
      life: 7,
      rise: 0.03,
      drag: 0.4,
      carry: 1,
      spread: 0.1,
    },
  ]);
  const beds = terraces(level);
  const gaps = beds.slice(1).map(([a], i) => [beds[i]![1], a] as const);
  const mist = (dt: number, x: number, time: number): void => {
    for (let i = 0; i < gaps.length; i++) {
      const [a, b] = gaps[i]!;
      if (b < x - 16 || a > x + 16) continue;
      const at = a + (b - a) * ((time * 0.37 + i * 0.3) % 1);
      effects.plume(0, at, POOL + 0.4, BACK + 1 + ((time * 3.7) % 9), 0.25, 0.02, 0, 3 * dt, POOL);
    }
  };
  let fresh = true;
  return {
    update(dt, time, x, y) {
      if (fresh) {
        fresh = false;
        for (let i = 0; i < 90; i++) {
          mist(0.08, x, time + i * 0.21);
          effects.undrawn(0.08);
        }
      }
      mist(dt, x, time);
      lights.data[fill] = x + 5;
      lights.data[fill + 1] = y + 4;
      for (let i = 0; i < FLIES; i++) {
        const t = time * (0.33 + 0.05 * i) + i * 2.1;
        // Each keeps to a stretch of 60 units and comes past there.
        const home = Math.round((x - i * 20) / 60) * 60 + i * 20;
        const [px, py, pz] = [
          home + 9 * Math.sin(t) + 3 * Math.sin(t * 2.3 + i),
          floor(home) * 1.9 + 9 + 1.6 * Math.sin(t * 1.7) + 0.35 * Math.sin(time * 5 + i),
          -3.4 + 1.6 * Math.cos(t * 1.3 + i),
        ];
        const yaw = Math.atan2(
          9 * Math.cos(t) + 6.9 * Math.cos(t * 2.3 + i),
          -2.1 * Math.sin(t * 1.3 + i),
        );
        const flap = 0.15 + 0.95 * Math.abs(Math.sin(time * 9 + i * 1.3));
        kit.put(bodies + i, px, py, pz, yaw, -0.35);
        kit.put(wings[0]! + i, px, py, pz, yaw, -0.35, -flap);
        kit.put(wings[1]! + i, px, py, pz, yaw, -0.35, flap);
      }
      for (let i = 0; i < motes; i++) {
        const drift = (i * 7.31 + time * (0.16 + 0.03 * (i % 5)) - x + 1e4) % 26;
        kit.put(
          dust + i,
          x - 13 + drift,
          y - 4.5 + ((i * 3.77) % 10) + 0.4 * Math.sin(time * 0.5 + i),
          -6 + ((i * 1.93) % 8),
        );
      }
    },
  };
}
