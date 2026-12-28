/** Dew to gather, and lumps of sugar. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "./types";

const TAU = Math.PI * 2;

/** A sickle that faces the camera, thickest in its middle. */
function sickle(m: Mesher, z: number, r: number, thick: number, from: number, to: number): void {
  const arc = (inner: number): V3[] =>
    Array.from({ length: 15 }, (_, i): V3 => {
      const a = from + ((to - from) * i) / 14;
      const q = r - inner * thick * Math.sin((i / 14) * Math.PI);
      return [Math.cos(a) * q, Math.sin(a) * q, z];
    });
  m.grid([arc(0), arc(1)]);
}

/** Seconds from where it hangs into the kettle. */
const SIP = 0.16;

/** A ball that comes to a point above. */
const pointed = ([x, y, z]: V3): V3 => {
  const t = Math.max(0, y / 0.215);
  const w = 1 - 0.42 * t * t * t;
  return [x * w, y * (1 + 0.22 * t * t), z * w];
};

/** The camera always looks along -z, so the light in the water, its rim and its bright foot are simply modelled. */
export const drops: Make = (kit, world) => {
  const { level, at } = world;
  const { stuff } = kit;
  const water = stuff.plain({
    baseColor: [0.3, 0.72, 0.95],
    roughness: 0.05,
    opacity: 0.34,
    emissive: [0.03, 0.09, 0.13],
  });
  const rim = stuff.plain({
    baseColor: [0.02, 0.16, 0.3],
    roughness: 0.2,
    clearcoat: 1,
    emissive: [0.01, 0.06, 0.12],
  });
  const model = new Model();
  ball(model.round(water), [0, 0, 0], [0.205, 0.215, 0.17], 22, 1, pointed);
  const ring = Array.from({ length: 29 }, (_, i): V3 => {
    const a = (i / 28) * TAU + 0.3;
    const [x, y] = pointed([Math.cos(a) * 0.2, Math.sin(a) * 0.21, 0]);
    return [x, y, -0.05];
  });
  limb(model.round(rim), ring, () => 0.017, 6);
  sickle(model.flat(stuff.glow(1.3, 2.5, 3.1)), 0.03, 0.172, 0.06, -2.55, -0.35);
  ball(model.round(stuff.glow(6, 6.4, 6.6)), [-0.068, 0.085, 0.14], [0.036, 0.05, 0.02], 10);
  ball(model.round(stuff.glow(2, 2.2, 2.4)), [-0.022, 0.15, 0.11], [0.014, 0.018, 0.01], 7);
  const slots = kit.mover(model, level.drops.length, false);
  const { effects } = kit.engine;
  const sip = new Float32Array(level.drops.length);
  return {
    show({ kind, x, y, n }) {
      if (kind !== "drop") return;
      sip[n] = SIP;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        effects.emit(2, x, y, 0.1, Math.cos(a) * 1.6, 1.6 + Math.sin(a) * 1.4, 0.4, 1);
      }
    },
    update(dt, time) {
      const { state: s } = world;
      const [kx, ky] = [s[S.x]!, s[S.y]! + 0.75];
      for (let i = 0; i < level.drops.length; i++) {
        const [x, y] = level.drops[i]!;
        const slot = slots + i;
        if (Math.abs(x - kx) > SEEN) kit.hide(slot);
        else if (s[at.drops + i] === 0) {
          const t = time * 2.4 + x * 0.8;
          const wobble = 0.03 * Math.sin(time * 5.7 + x * 2);
          kit.put(slot, x, y + 0.055 * Math.sin(t), 0, 0, 0, 0, 1 + wobble, 1 - wobble, 1);
        } else if (sip[i]! > 0) {
          const t = 1 - sip[i]! / SIP;
          sip[i]! -= dt;
          kit.put(slot, x + (kx - x) * t, y + (ky - y) * t, 0.3 * t, 0, 0, 0, 1.15 - 0.8 * t);
        } else kit.hide(slot);
      }
    },
  };
};

/** Sparkles that fly when a lump is taken. */
const FLYING = 18;
const HALF = 0.235;

export const sugar: Make = (kit, world) => {
  const { level } = world;
  const { stuff } = kit;
  const luck = random(9);
  const white = stuff.plain({
    baseColor: [0.94, 0.91, 0.86],
    roughness: 0.55,
    emissive: [0.07, 0.055, 0.035],
  });
  const grain = stuff.plain({
    baseColor: [1, 0.98, 0.94],
    roughness: 0.12,
    clearcoat: 1,
    emissive: [0.08, 0.065, 0.045],
  });
  const model = new Model();
  // A lump pressed of grains: soft edges, a rough skin of small crystals.
  ball(model.round(white), [0, 0, 0], [HALF, HALF, HALF], 40, 0.22, ([x, y, z]) => {
    const n =
      0.007 * (Math.sin(x * 71 + y * 53) + Math.sin(z * 67 - y * 61) + Math.sin(x * 43 + z * 59));
    return [x + n, y + n, z - n];
  });
  const crystals = model.flat(grain);
  for (let i = 0; i < 520; i++) {
    const [a, b] = [(luck() * 2 - 1) * HALF * 0.96, (luck() * 2 - 1) * HALF * 0.96];
    const [axis, side] = [i % 3, luck() < 0.5 ? -1 : 1];
    const c = side * HALF * 0.985;
    const at: V3 = axis === 0 ? [c, a, b] : axis === 1 ? [a, c, b] : [a, b, c];
    const r = 0.007 + 0.009 * luck();
    crystals.box(at, [r, r * 0.8, r], 0, luck() * 1.5);
  }
  const lumps = kit.mover(model, 3);

  // A glint: a cross of thin rays that faces the camera.
  const glint = new Model();
  const ray = glint.flat(stuff.glow(7, 6, 4.4));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const w = 0.09;
    const p: V3 = [Math.cos(a + 0.785) * w, Math.sin(a + 0.785) * w, 0];
    const q: V3 = [Math.cos(a - 0.785) * w, Math.sin(a - 0.785) * w, 0];
    ray.tri(q, [c, s, 0], p);
    ray.tri([0, 0, 0], q, p);
  }
  const PER = 4;
  const glints = kit.mover(glint, 3 * PER, false);
  const sparks = kit.mover(glint, FLYING, false);
  const fly = new Float32Array(FLYING * 6);
  let left = 0;

  const { lights, effects } = kit.engine;
  const lamps = level.sugar.map(([x, y]) =>
    addLight(lights, {
      kind: LightKind.point,
      position: [x, y + 0.1, 0.7],
      direction: [0, -1, 0],
      color: [1.7, 1.35, 0.8],
      range: 2.6,
      noAir: true,
    }),
  );
  return {
    show({ kind, x, y }) {
      if (kind !== "sugar") return;
      left = 0.9;
      for (let i = 0; i < FLYING; i++) {
        const a = (i / FLYING) * TAU + luck();
        const v = 2.5 + luck() * 4;
        fly.set([x, y, 0.3, Math.cos(a) * v, Math.sin(a) * v + 1.5, 0.5 + luck()], i * 6);
      }
      for (let i = 0; i < 5; i++) effects.emit(0, x, y, 0, (i - 2) * 0.8, 0.6, 0.3, 1);
    },
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < 3; i++) {
        const [x, y] = level.sugar[i]!;
        const taken = (s[S.sugar]! & (1 << i)) !== 0;
        const o = lamps[i]! * LIGHT_FLOATS + 4;
        const glow = taken ? 0 : 1 + 0.12 * Math.sin(time * 2.1 + i);
        [lights.data[o], lights.data[o + 1], lights.data[o + 2]] = [
          1.7 * glow,
          1.35 * glow,
          0.8 * glow,
        ];
        if (taken || Math.abs(x - kx) > SEEN) {
          kit.hide(lumps + i);
          for (let k = 0; k < PER; k++) kit.hide(glints + i * PER + k);
          continue;
        }
        const high = y + 0.07 * Math.sin(time * 1.6 + i);
        const yaw = time * 0.75 + i;
        kit.put(lumps + i, x, high, 0, yaw, 0.38, 0.32);
        for (let k = 0; k < PER; k++) {
          const t = time * 0.55 + k / PER;
          const turn = Math.floor(t) * 2.4 + k * 1.9 + i;
          const size =
            0.2 * Math.max(0, Math.sin((t % 1) * Math.PI)) ** 6 * (1 + 0.4 * Math.sin(turn * 5));
          const r = 0.27 + 0.07 * Math.sin(turn * 3);
          kit.put(
            glints + i * PER + k,
            x + Math.cos(turn) * r,
            high + Math.sin(turn) * r,
            0.36,
            0,
            0,
            0.2,
            Math.max(0.0001, size),
          );
        }
      }
      left = Math.max(0, left - dt);
      for (let i = 0; i < FLYING; i++) {
        if (left === 0) {
          kit.hide(sparks + i);
          continue;
        }
        const o = i * 6;
        for (let c = 0; c < 3; c++) fly[o + c]! += fly[o + 3 + c]! * dt;
        fly[o + 4]! -= 7 * dt;
        const blink = 0.6 + 0.4 * Math.sin(time * 31 + i * 2);
        kit.put(
          sparks + i,
          fly[o]!,
          fly[o + 1]!,
          fly[o + 2]!,
          0,
          0,
          i,
          0.21 * left * blink + 0.0001,
        );
      }
    },
  };
};
