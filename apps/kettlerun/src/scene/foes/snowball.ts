/** A snowball that has got out of hand: rolls downhill with a face of coal that comes round and round. */
import type { V3 } from "@vektor/shell";
import { FOES } from "../../core/world";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice, hills } from "../../look/noise";
import { tones } from "./eyes";
import { limb } from "./shape";
import { type Breed, hideAll } from "./types";

const R = FOES.snowball[0];
const CRUMBS = 4;

const lump = (x: number, y: number, z: number): number =>
  1 + 0.055 * hills(x * 5, y * 5 + z * 3, 3) + 0.03 * hills(x * 11 + z * 6, y * 11, 8);
export const snowball: Breed = (kit, rig, count) => {
  const { stuff, engine } = kit;
  const own = "own_snow" as const;
  const snow = stuff.of(own, 0xf6f9ff, { tiling: 0.4 });
  const tone = tones(kit);
  const coal = stuff.plain({ baseColor: [0.014, 0.013, 0.016], roughness: 0.42, clearcoat: 0.3 });
  const carrot = stuff.of("clay", 0xf07a1c, { tiling: 1.4, roughness: 0.7 });
  const straw = stuff.plain({ baseColor: [0.4, 0.22, 0.08], roughness: 0.9 });
  const luck = dice(5);

  const model = new Model();
  ball(model.round(snow), [0, 0, 0], [R * 0.985, R * 0.985, R * 0.985], 40, 1, ([x, y, z]) => {
    const k = lump(x, y, z);
    return [x * k, y * k, z * k];
  });
  // The face looks out between the side we see and the way it turns, so it goes round like the hand of a clock.
  const tilt = 0.62;
  const on = (u: number, v: number, out = 1): V3 => {
    // u to the side, v up, both as angles from the middle of the face.
    const [cu, su, cv, sv] = [Math.cos(u), Math.sin(u), Math.cos(v + tilt), Math.sin(v + tilt)];
    const q = R * out;
    return [su * cv * q, sv * q, cu * cv * q];
  };
  for (const s of [-1, 1]) {
    ball(model.round(coal), on(s * 0.34, 0.1, 1), [0.088, 0.1, 0.07], 9, 0.8);
    ball(model.round(tone.shine), on(s * 0.34 + 0.04, 0.16, 1.1), [0.024, 0.026, 0.02], 7);
    // Brows of bark that say what it thinks of us.
    limb(
      model.round(coal),
      [on(s * 0.66, 0.58, 1.0), on(s * 0.4, 0.45, 1.03), on(s * 0.12, 0.3, 1.02)],
      [0.02, 0.043, 0.03],
      7,
    );
  }
  limb(
    model.round(carrot),
    [on(0, 0, 0.92), on(0.02, 0.0, 1.2), on(0.05, 0.03, 1.42)],
    [0.09, 0.066, 0.012],
    10,
  );
  for (let i = 0; i < 6; i++) {
    const t = i / 5 - 0.5;
    ball(
      model.round(coal),
      on(t * 0.86, -0.4 + 0.9 * t * t * -1 + 0.02, 1.005),
      [0.047, 0.045, 0.04],
      7,
      0.8,
    );
  }
  // Straw and a twig that it has picked up.
  for (let i = 0; i < 9; i++) {
    const [u, v] = [luck(1.2, 5), luck(-1.2, 1)];
    limb(
      model.round(straw),
      [on(u, v, 1), on(u + 0.12, v + 0.1, 1.05), on(u + 0.25, v + luck(0, 0.3), 1.02)],
      [0.012, 0.011, 0.006],
      4,
    );
  }
  const balls = kit.mover(model, count);
  const crumb = new Model();
  ball(crumb.round(snow), [0, 0, 0], [0.075, 0.06, 0.07], 8);
  const crumbs = kit.mover(crumb, count * CRUMBS);

  const angle = new Float32Array(count);
  const last = new Float32Array(count).fill(NaN);
  const [lastY, seen] = [new Float32Array(count), new Uint8Array(count)];
  const parts = [
    [balls, 1],
    [crumbs, CRUMBS],
  ] as const;
  return {
    hide(i) {
      // It vanishes where it burst.
      if (seen[i] === 1)
        for (let k = 0; k < 16; k++)
          engine.effects.emit(
            k % 4 === 3 ? 2 : 0,
            last[i]!,
            lastY[i]! + 0.5,
            0,
            Math.sin(k * 2.4) * 3,
            1.2 + (k % 5) * 0.8,
            Math.cos(k * 2.4) * 2.4,
            1.6,
          );
      seen[i] = 0;
      last[i] = NaN;
      hideAll(kit, parts, i);
    },
    pose(i, a) {
      const moved = a.x - last[i]!;
      // Over a slope it goes a little further than along x.
      if (!a.gone && Math.abs(moved) < 1)
        angle[i]! -= (Math.hypot(moved, a.y - lastY[i]!) * Math.sign(moved)) / R;
      else if (Number.isNaN(moved)) angle[i] = 0.35 * a.way;
      last[i] = a.x;
      lastY[i] = a.y;
      seen[i] = a.gone ? 2 : 1;
      const melt = a.gone ? Math.max(0.25, 1 - Math.abs(a.spin) * 0.05) : 1;
      rig.at(a.x, a.y + R, a.z);
      rig.part(balls + i, 0, 0, 0, 0, 0, angle[i]! + a.spin, melt);
      for (let k = 0; k < CRUMBS; k++) {
        const slot = crumbs + i * CRUMBS + k;
        if (a.gone) {
          kit.hide(slot);
          continue;
        }
        // Crumbs that jump behind it.
        const t = (a.time * 2.3 + k / CRUMBS) % 1;
        kit.put(
          slot,
          a.x - a.way * (0.3 + 1.15 * t),
          a.y + 0.05 + 1.5 * t * (1 - t) * (0.6 + 0.25 * k),
          0.45 - 0.3 * k,
          t * 5,
          t * 7,
          0,
          1.15 * (1 - t),
        );
      }
      if (a.dt > 0 && !a.gone)
        engine.effects.emit(
          0,
          a.x - a.way * 0.3,
          a.y + 0.08,
          0.2,
          -a.way * 1.6,
          0.9,
          0.2,
          9 * a.dt,
        );
    },
  };
};
