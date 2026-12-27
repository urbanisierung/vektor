/** A woodlouse: eleven plates on a chain, which rolls up. Rolled up it is one ball. */
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { eyes, tones } from "./eyes";
import { limb, spike } from "./shape";
import { type Breed, hideAll } from "./types";

const PLATES = 11;
/** Half width and height of each plate, from head to tail. */
const WIDE = [0.25, 0.34, 0.4, 0.43, 0.45, 0.45, 0.43, 0.39, 0.32, 0.24, 0.16];
const HIGH = [0.32, 0.41, 0.48, 0.52, 0.54, 0.53, 0.5, 0.45, 0.37, 0.29, 0.2];
const LONG = 0.124;
/** The chain's height within the body, and where it is on the ball. */
const [BACK, TOP] = [0.3, 0.56];
/** Air under the flanks, for the legs. */
const LIFT = 0.13;
const LEGS = 3;

/** The ball: its radius, and a place on it, `a` around the axis and `side` towards an end of it. */
const R = 0.375;
const turn = (a: number, side: number, r: number): V3 => {
  const c = Math.cos(side);
  return [Math.sin(side) * r * 1.02, Math.cos(a) * c * r, Math.sin(a) * c * r];
};

export const louse: Breed = (kit, rig, count) => {
  const { stuff } = kit;
  const shell = stuff.of("clay", 0x84786c, { roughness: 0.62, tiling: 1.9, clearcoat: 0.12 });
  const dark = stuff.of("clay", 0x5f554e, { roughness: 0.62, tiling: 1.9, clearcoat: 0.12 });
  const edge = stuff.plain({ baseColor: [0.3, 0.235, 0.17], roughness: 0.5 });
  const fleck = stuff.plain({ baseColor: [0.5, 0.36, 0.17], roughness: 0.6 });
  const flesh = stuff.plain({ baseColor: [0.2, 0.17, 0.16], roughness: 0.6 });
  const limbs = stuff.plain({ baseColor: [0.13, 0.085, 0.065], roughness: 0.4 });
  const tone = tones(kit);

  /** An arch from flank to flank. */
  const plate = (model: Model, w: number, h: number, i: number): void => {
    const rows = (cuts: readonly (readonly [number, number])[]): V3[][] =>
      cuts.map(([z, s]) =>
        Array.from({ length: 23 }, (_, k): V3 => {
          const a = ((k / 22) * 2 - 1) * 1.6;
          // The flanks point backwards.
          const back = 0.05 * Math.abs(a / 1.6) ** 3;
          const y = Math.cos(a) * h * 0.95 * s;
          return [Math.sin(a) * w * s * (1 + 0.05 * Math.abs(a)), y - BACK, z - back];
        }),
      );
    const f = LONG * 0.5;
    model.round(i % 2 ? shell : dark).grid(
      rows([
        [f + 0.04, 0.88],
        [f, 0.95],
        [0, 1],
        [-f + 0.005, 1.025],
      ]),
    );
    model.round(edge).grid(
      rows([
        [-f + 0.005, 1.025],
        [-f - 0.012, 1.035],
        [-f - 0.022, 1.02],
        [-f - 0.018, 0.97],
      ]),
    );
    if (i > 0 && i < 9)
      for (const side of [-1, 1])
        for (const a of [0.42, 0.95])
          ball(
            model.round(fleck),
            [side * Math.sin(a) * w * 1.01, Math.cos(a) * h * 1.005 - BACK, 0],
            [0.026, 0.012, 0.018],
            7,
          );
  };
  const plates = WIDE.map((w, i) => {
    const model = new Model();
    plate(model, w, HIGH[i]!, i);
    if (i === 0) {
      // The head: its shield, eyes at the sides.
      ball(model.round(dark), [0, -0.05, 0.07], [0.215, 0.2, 0.15], 20);
      ball(model.round(flesh), [0, -0.16, 0.13], [0.12, 0.075, 0.08], 12);
      eyes(model, tone, [0.135, 0.0, 0.175], 0.068);
    }
    if (i === PLATES - 1)
      for (const side of [-1, 1])
        spike(model.round(edge), [side * 0.07, -0.14, -0.04], [side * 0.1, -0.17, -0.2], 0.035, 5);
    return kit.mover(model, count);
  });

  const belly = new Model();
  ball(belly.round(flesh), [0, 0.27, -0.02], [0.3, 0.13, 0.5], 14);
  const bellies = kit.mover(belly, count);

  const feelers = new Model();
  for (const side of [-1, 1])
    limb(
      feelers.round(limbs),
      [
        [side * 0.08, 0, 0],
        [side * 0.17, 0.09, 0.1],
        [side * 0.24, 0.07, 0.2],
        [side * 0.27, -0.04, 0.3],
        [side * 0.29, -0.1, 0.37],
      ],
      [0.017, 0.019, 0.013, 0.013, 0.003],
    );
  const antennae = kit.mover(feelers, count);

  // Three sets that step one after the other.
  const legs = Array.from({ length: LEGS }, (_, set) => {
    const model = new Model();
    for (let k = 0; k < 7; k++)
      for (const side of [-1, 1]) {
        if ((k + (side > 0 ? 1 : 0)) % LEGS !== set) continue;
        const z = 0.36 - k * 0.12;
        limb(
          model.round(limbs),
          [
            [side * 0.2, 0.26, z],
            [side * 0.41, 0.17, z * 1.08],
            [side * 0.5, 0.1, z * 1.14],
            [side * 0.54, 0, z * 1.2],
          ],
          [0.03, 0.03, 0.022, 0.008],
          6,
        );
      }
    return kit.mover(model, count);
  });

  // Rolled up: the plates again, as slices of a ball, with the head's shield closing the ring.
  const rolled = new Model();
  for (let i = 0; i < 10; i++) {
    const from = (i / 10) * Math.PI * 2;
    const band = (cuts: readonly (readonly [number, number])[]): V3[][] =>
      cuts.map(([t, r]) =>
        Array.from({ length: 23 }, (_, k) => {
          const side = ((k / 22) * 2 - 1) * 1.5;
          return turn(from - (t * Math.PI * 2) / 10, side, R * r);
        }),
      );
    rolled.round(i % 2 ? shell : dark).grid(
      band([
        [-0.1, 0.9],
        [0.1, 0.95],
        [0.35, 0.975],
        [0.7, 0.985],
        [0.92, 1],
      ]),
    );
    rolled.round(edge).grid(
      band([
        [0.92, 1],
        [0.98, 1.005],
        [1.01, 0.985],
        [1.02, 0.93],
      ]),
    );
    for (const side of [-0.85, -0.4, 0.4, 0.85]) {
      const at = turn(from - 0.3, side, R * 0.985);
      ball(rolled.round(fleck), at, [0.015, 0.015, 0.015], 7);
    }
  }
  for (const side of [-1, 1])
    ball(rolled.round(dark), [side * R * 0.9, 0, 0], [0.05, 0.12, 0.12], 12);
  const balls = kit.mover(rolled, count);

  const parts = [...plates, bellies, antennae, ...legs, balls].map((s) => [s, 1] as const);
  const curl = new Float32Array(count);
  const hide = (i: number): void => {
    hideAll(kit, parts, i);
    curl[i] = 0;
  };
  return {
    hide,
    pose(i, a) {
      const wanted = a.mood === 1 && !a.gone ? 1 : 0;
      // Before it opens it quivers and peeps out.
      const wakes = wanted && a.since < 80 ? 1 - a.since / 80 : 0;
      if (!a.gone) {
        const c = curl[i]! + (wanted ? a.dt * 7 : -a.dt * 3.2);
        curl[i] = Math.max(0, Math.min(1, c));
      }
      const c = curl[i]!;
      const shake = wakes > 0 ? Math.sin(a.time * 46) * 0.035 * (0.4 + wakes) : 0;
      const tuck = c * c * (3 - 2 * c);
      if (a.spin) rig.at(a.x, a.y + 0.35, a.z, a.yaw, a.spin, 0);
      else rig.at(a.x + shake, a.y, a.z, a.yaw, 0, shake * 1.6);
      const down = a.spin ? 0.35 : 0;
      if (tuck > 0.985) {
        for (const p of plates) kit.hide(p + i);
        kit.hide(bellies + i);
        kit.hide(antennae + i);
        for (const l of legs) kit.hide(l + i);
        const swell = 1 + 0.03 * wakes * Math.sin(a.time * 23);
        rig.part(balls + i, 0, 0.375 - down, 0, 0, wakes * 0.25 * Math.sin(a.time * 9), 0, swell);
        return;
      }
      kit.hide(balls + i);
      const phase = a.x * a.way * 7;
      const middle = 5;
      const bend = (tuck * Math.PI * 2 * 0.96) / PLATES;
      const height = LIFT + BACK + (TOP - LIFT - BACK) * tuck - down;
      const flat = 1 - 0.45 * tuck;
      for (const dir of [1, -1]) {
        let [y, z, turned] = [height, 0, 0];
        for (let k = middle; k >= 0 && k < PLATES; k -= dir) {
          if (k !== middle) {
            turned += bend * 0.5;
            y -= Math.sin(turned) * LONG;
            z += Math.cos(turned) * LONG * dir;
            turned += bend * 0.5;
          } else if (dir < 0) continue;
          // A wave runs along its back as it walks.
          const heave = 0.008 * Math.sin(phase * 0.5 - k * 0.9) * (1 - tuck);
          const nod = k === 0 ? 0.08 * Math.sin(a.time * 2.3 + a.seed) : 0;
          rig.part(plates[k]! + i, 0, y + heave, z, 0, turned * dir + nod, 0, 1, flat, 1);
          if (k === 0 && tuck < 0.5) {
            const feel = 0.22 * Math.sin(a.time * 5.1 + a.seed * 2);
            rig.part(antennae + i, 0, y - 0.03, z + 0.15, feel * 0.5, feel - 0.1, 0, 1 - tuck);
          } else if (k === 0) kit.hide(antennae + i);
        }
      }
      const out = 1 - tuck;
      rig.part(bellies + i, 0, -down, 0, 0, 0, 0, Math.max(0.01, out));
      legs.forEach((slot, set) => {
        const t = a.gone ? a.time * 40 + set * 2 : phase * 1.6 + (set * Math.PI * 2) / LEGS;
        const lift = Math.max(0, Math.cos(t)) * 0.05;
        rig.part(slot + i, 0, lift - down, Math.sin(t) * 0.05, 0, 0, 0, Math.max(0.01, out));
      });
    },
  };
};
