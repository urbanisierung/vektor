/** A spark from the chimney that did not go out: a coal in a crown of fire, with eyes that see fuel in everything. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { tones } from "./eyes";
import { limb } from "./shape";
import { type Breed, hideAll } from "./types";

const TAU = Math.PI * 2;
/** Height of its middle over its lowest point. */
const MID = 0.36;
const TONGUES = 7;

export const ember: Breed = (kit, rig, count) => {
  const { stuff, engine } = kit;
  const tone = tones(kit);
  const crust = stuff.plain({
    baseColor: [0.05, 0.016, 0.01],
    roughness: 0.85,
    emissive: [0.34, 0.03, 0.004],
  });
  const hot = stuff.glow(15, 4.4, 0.6);
  const white = stuff.plain({
    baseColor: [0.9, 0.86, 0.72],
    roughness: 0.25,
    emissive: [2.2, 1.9, 1.25],
  });

  // Glowing through and through; plates of crust drift on it.
  const body = new Model();
  ball(body.round(hot), [0, 0, 0], [0.285, 0.285, 0.285], 18);
  // The face is a plate of its own, dark, so that the eyes stand out.
  ball(body.round(crust), [0, 0.02, 0.035], [0.268, 0.25, 0.268], 22);
  const all = 34;
  for (let i = 0; i < all; i++) {
    const y = 1 - ((i + 0.5) / all) * 2;
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.4;
    const n: V3 = [Math.sin(a) * q, y, Math.cos(a) * q];
    // The face stays free.
    if (n[2] > 0.62 && n[1] > -0.55 && n[1] < 0.7) continue;
    const r = 0.088 + 0.03 * Math.sin(i * 5.1);
    ball(body.flat(crust), [n[0] * 0.27, n[1] * 0.27, n[2] * 0.27], [r, r, r], 6, 0.8);
  }
  const bodies = kit.mover(body, count, false);

  const face = new Model();
  for (const s of [-1, 1]) {
    ball(face.round(white), [s * 0.125, 0.06, 0.255], [0.105, 0.125, 0.07], 16);
    ball(face.round(tone.black), [s * 0.115, 0.045, 0.31], [0.05, 0.064, 0.03], 12);
    ball(face.round(tone.shine), [s * 0.115 + 0.018, 0.075, 0.338], [0.016, 0.018, 0.008], 6);
    // Brows of soot, drawn together.
    limb(
      face.round(tone.black),
      [
        [s * 0.03, 0.135, 0.325],
        [s * 0.12, 0.19, 0.325],
        [s * 0.23, 0.225, 0.27],
      ],
      [0.022, 0.032, 0.014],
      6,
    );
  }
  // A grin with two teeth.
  limb(
    face.round(tone.black),
    Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 4 - 1;
      return [t * 0.13, -0.12 + 0.045 * t * t, 0.3 - 0.03 * t * t];
    }),
    (t) => 0.012 + 0.024 * Math.sin(t * Math.PI),
    6,
  );
  for (const s of [-1, 1])
    ball(face.round(white), [s * 0.05, -0.1, 0.322], [0.018, 0.026, 0.012], 6);
  const faces = kit.mover(face, count, false);

  // Its hair: tongues of fire, each a mover, so that they lick.
  const flame = new Model();
  limb(
    flame.round(stuff.glow(13, 4.6, 0.65)),
    [
      [0, -0.06, 0],
      [0.02, 0.1, 0],
      [-0.03, 0.24, 0],
      [0.03, 0.4, 0],
    ],
    [0.09, 0.105, 0.06, 0.004],
    8,
  );
  const flames = kit.mover(flame, count * TONGUES, false);
  const lights = Array.from(
    { length: count },
    () =>
      addLight(engine.lights, {
        kind: LightKind.point,
        position: [0, -90, 0],
        direction: [0, 1, 0],
        color: [0, 0, 0],
        range: 8,
      }) * LIGHT_FLOATS,
  );
  const parts = [
    [bodies, 1],
    [faces, 1],
    [flames, TONGUES],
  ] as const;
  const { data } = engine.lights;
  return {
    hide(i) {
      hideAll(kit, parts, i);
      const o = lights[i]!;
      data[o + 4] = data[o + 5] = data[o + 6] = 0;
    },
    pose(i, a) {
      const t = a.time + a.seed;
      const pulse = 1 + 0.05 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 17);
      // It leans into its way; whoever is blown out goes dark and small.
      const size = a.gone ? Math.max(0.05, 1 - Math.abs(a.spin) * 0.09) : 1;
      const y = a.y + MID;
      rig.at(a.x, y, a.z, a.yaw, a.spin, 0, size);
      rig.part(bodies + i, 0, 0, 0, 0.3 * Math.sin(t * 0.9), 0, 0, pulse);
      const nod = Math.max(-0.4, Math.min(0.5, -a.ky * 0.12));
      rig.part(faces + i, 0, 0.01 * Math.sin(t * 5), 0.01, 0, a.gone ? 0 : nod);
      for (let k = 0; k < TONGUES; k++) {
        const b = (k / (TONGUES - 1)) * 2 - 1;
        const lick = 1 + 0.35 * Math.sin(t * (9 + k * 1.7) + k * 2);
        // Swept back by the wind of the ride, from the brow to the neck.
        rig.part(
          flames + i * TONGUES + k,
          0.13 * Math.sin(k * 2.4),
          0.24 - 0.1 * b * b,
          -0.16 * b - 0.02,
          0.4 * Math.sin(k * 2.4),
          -0.45 - 0.35 * b + 0.18 * Math.sin(t * 6.1 + k),
          0.3 * Math.sin(k * 2.4) + 0.15 * Math.sin(t * 8 + k * 1.3),
          0.9,
          lick * (1.1 - 0.35 * b * b),
          0.9,
        );
      }
      const o = lights[i]!;
      data[o] = a.x;
      data[o + 1] = y + 0.1;
      data[o + 2] = a.z + 0.9;
      const k = 9 * pulse * size;
      data[o + 4] = k;
      data[o + 5] = k * 0.36;
      data[o + 6] = k * 0.07;
      if (a.dt > 0)
        engine.effects.emit(
          1,
          a.x + 0.2 * Math.sin(t * 13),
          y + 0.2,
          a.z - 0.1,
          -2.6 - 1.5 * Math.sin(t * 7),
          1.2 + Math.cos((t * TAU) % 9),
          0,
          (a.gone ? 60 : 13) * a.dt,
        );
    },
  };
};
