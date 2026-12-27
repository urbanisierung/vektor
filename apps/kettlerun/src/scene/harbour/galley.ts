/** The goal: the galley of the tea clipper, its hob level with the deck. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball } from "../../look/forms";
import { Model } from "../../look/kit";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { createPalette, slab, TAU, X, Y, type P2 } from "./plan";

export const galley: Make = (kit, world) => {
  const { level } = world;
  const [x, y] = level.goal;
  const p = createPalette(kit);
  const { stuff, engine } = kit;
  const cast = stuff.of("metal", 0x3b3a3c, { metallic: 0.7, roughness: 0.8, tiling: 0.6 });
  const enamel = stuff.of("enamel", 0x1f4a48, { clearcoat: 0.8 });
  const tile = stuff.of("enamel", 0xf0e6cc, { clearcoat: 0.7 });
  const still = new Model();
  const m = still;
  // The hob: a plate let into the planks, rings of iron, a rim of brass.
  slab(m, p.brass, [x - 1.5, x + 1.5], [y - 0.2, y + 0.014], [-1.2, 1.2], 0.04);
  slab(m, cast, [x - 1.42, x + 1.42], [y - 0.2, y + 0.02], [-1.12, 1.12], 0.02);
  for (const r of [0.42, 0.72, 1])
    m.round(cast).lathe(
      [
        [0.018, r],
        [0.034, r - 0.015],
        [0.034, r - 0.13],
        [0.018, r - 0.145],
      ],
      44,
      [x, y, 0],
      "y",
    );
  // Behind it the stove: enamel, brass, a door with the fire behind its bars.
  const z = -2.35;
  slab(m, enamel, [x - 1.75, x + 1.75], [y + 0.24, y + 2.5], [z - 0.8, z + 0.8], 0.09);
  slab(m, cast, [x - 1.95, x + 1.95], [y + 2.5, y + 2.68], [z - 0.98, z + 0.98], 0.05);
  slab(m, cast, [x - 1.85, x + 1.85], [y + 0.12, y + 0.26], [z - 0.88, z + 0.88], 0.04);
  for (const sx of [-1.55, 1.55])
    ball(m.round(p.brass), [x + sx, y + 0.07, z + 0.7], [0.13, 0.11, 0.13], 12);
  const f = z + 0.8;
  slab(m, p.brass, [x - 1.3, x + 0.1], [y + 0.62, y + 1.92], [f, f + 0.05], 0.02);
  slab(m, p.pane, [x - 1.2, x], [y + 0.72, y + 1.82], [f + 0.04, f + 0.06]);
  for (let i = 0; i < 6; i++) {
    const q = x - 1.2 + (i * 1.2) / 5;
    slab(m, cast, [q - 0.045, q + 0.045], [y + 0.72, y + 1.82], [f + 0.05, f + 0.11], 0.015);
  }
  slab(m, cast, [x - 1.2, x], [y + 1.24, y + 1.32], [f + 0.05, f + 0.12], 0.015);
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 3; k++) {
      const [cx, cy] = [x + 0.6 + i * 0.52, y + 0.8 + k * 0.52];
      slab(m, tile, [cx - 0.24, cx + 0.24], [cy - 0.24, cy + 0.24], [f, f + 0.04], 0.015);
      const petals: P2[] = Array.from({ length: 8 }, (_, j): P2 => {
        const a = (j / 8) * TAU;
        const q = j % 2 ? 0.05 : 0.16;
        return [Math.cos(a) * q, Math.sin(a) * q];
      });
      for (let j = 0; j < 8; j += 2)
        m.flat(p.blue).prism(
          [[0, 0], petals[(j + 7) % 8]!, petals[j]!, petals[j + 1]!],
          [cx, cy, f + 0.045],
          X,
          Y,
          0.006,
        );
    }
  // The rail that keeps the pots on it at sea, and pots.
  for (const sx of [-1.8, -0.6, 0.6, 1.8])
    limb(
      m.round(p.brass),
      [
        [x + sx, y + 2.68, z + 0.86],
        [x + sx, y + 3.04, z + 0.86],
      ],
      [0.04, 0.04],
      8,
    );
  limb(
    m.round(p.brass),
    [
      [x - 1.86, y + 3.04, z + 0.86],
      [x + 1.86, y + 3.04, z + 0.86],
    ],
    [0.05, 0.05],
    9,
  );
  const pan = (px: number, r: number, h: number, material: Parameters<Model["round"]>[0]): void => {
    m.round(material).lathe(
      [
        [0, r * 0.9],
        [0.05, r],
        [h, r],
        [h + 0.03, r * 1.05],
        [h + 0.1, r * 0.8],
        [h + 0.2, 0.1],
        [h + 0.3, 0.12],
        [h + 0.32, 0],
      ],
      30,
      [px, y + 2.68, z],
      "y",
    );
    limb(
      m.round(p.brass),
      [
        [px + r, y + 2.68 + h * 0.7, z + 0.1],
        [px + r + 0.75, y + 2.68 + h * 0.8, z + 0.4],
      ],
      [0.05, 0.035],
      8,
    );
  };
  pan(
    x - 0.95,
    0.52,
    0.6,
    stuff.of("metal", 0xe08a5c, { metallic: 1, roughness: 0.6, tiling: 0.6 }),
  );
  pan(x + 0.3, 0.36, 0.42, tile);
  // Its pipe with a cowl.
  m.round(cast).lathe(
    [
      [2.68, 0.38],
      [2.8, 0.3],
      [5, 0.3],
      [5.02, 0.36],
      [5.2, 0.36],
      [5.22, 0.3],
      [6.6, 0.3],
      [6.6, 0.62],
      [6.72, 0.62],
      [7.05, 0.12],
      [7.05, 0],
    ],
    26,
    [x + 1.3, y, z],
    "y",
  );
  kit.place(still);

  // Fire under the rings: seen through the gaps, livelier when the kettle has come.
  const gleam = new Model();
  for (const r of [0.2, 0.5, 0.8, 1.06])
    gleam.round(stuff.glow(3.4, 0.95, 0.15)).lathe(
      [
        [0, r],
        [0.002, r - 0.07],
      ],
      40,
      [0, 0, 0],
      "y",
    );
  const glow = kit.mover(gleam, 1, false);
  const burning = stuff.plain({
    baseColor: [0, 0, 0],
    roughness: 2,
    opacity: 0.25,
    emissive: [2.6, 1, 0.24],
  });
  const tongue = new Model();
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU;
    tongue.round(burning).lathe(
      [
        [0, 0.02],
        [0.04, 0.05],
        [0.1, 0.042],
        [0.2, 0],
      ],
      8,
      [Math.cos(a) * 1.02, 0.02, Math.sin(a) * 1.02],
      "y",
    );
  }
  const flames = kit.mover(tongue, 2, false);
  const { lights, effects } = engine;
  const add = (at: V3, range: number): number =>
    addLight(lights, {
      kind: LightKind.point,
      position: at,
      direction: [0, 1, 0],
      color: [0, 0, 0],
      range,
    }) *
      LIGHT_FLOATS +
    4;
  const [near, door] = [add([x, y + 0.5, 1.1], 5), add([x - 0.6, y + 1.3, f + 0.6], 7)];
  let high = 1;
  return {
    update(dt, time) {
      const { state: s } = world;
      if (Math.abs(s[S.x]! - x) > SEEN + 4) {
        kit.hide(glow);
        kit.hide(flames);
        kit.hide(flames + 1);
        return;
      }
      const done = s[S.done]! > 0;
      high += ((done ? 1.8 : 1) - high) * (1 - Math.exp(-4 * dt));
      const dance = 1 + 0.12 * Math.sin(time * 11) + 0.08 * Math.sin(time * 27 + 1);
      kit.put(glow, x, y + 0.024, 0);
      for (let i = 0; i < 2; i++)
        kit.put(
          flames + i,
          x,
          y,
          0,
          i * 0.17 + 0.03 * Math.sin(time * 9 + i),
          0,
          0,
          1,
          high * (1 + 0.2 * Math.sin(time * 17 + i * 2.6)),
          1,
        );
      for (const [o, k] of [
        [near, 1],
        [door, 2.2],
      ] as const) {
        lights.data[o] = 3.2 * k * dance * high;
        lights.data[o + 1] = 1.3 * k * dance * high;
        lights.data[o + 2] = 0.36 * k * dance * high;
      }
      if (dt === 0) return;
      effects.emit(0, x + 1.3, y + 7, z, 0.6, 1.6, 0, 7 * dt);
      if (done) effects.emit(1, x, y + 0.3, 0.8, Math.sin(time * 13), 3, 0.5, 24 * dt);
    },
  };
};
