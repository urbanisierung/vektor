/** The end of the way: a brass burner let into the bed, and the gardener's bench behind it. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, turned } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { slab } from "./house";
import { Grown } from "./leaf";
import { can, tag, terracotta } from "./props";
import { createStock } from "./stock";

const TAU = Math.PI * 2;

export const stove: Make = (kit, world) => {
  const { level } = world;
  const [x, y] = level.goal;
  const s = createStock(kit);
  const red = kit.stuff.of("enamel", 0xb8322a, { clearcoat: 0.6 });
  const still = new Grown();
  // A dish of brass with a crown of burners and a trivet as good as level.
  turned(
    still.round(s.brass),
    [x, y, 0],
    [
      [-0.02, 1.08],
      [0.04, 1.06],
      [0.05, 1.0],
      [0.02, 0.94],
      [0.006, 0.8],
      [0.006, 0],
    ],
    56,
  );
  turned(
    still.round(s.copper),
    [x, y, 0],
    [
      [0.004, 0.72],
      [0.05, 0.7],
      [0.055, 0.64],
      [0.05, 0.58],
      [0.004, 0.56],
    ],
    48,
  );
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.26;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    limb(
      still.round(s.dark),
      [
        [x + c * 0.16, y + 0.035, d * 0.16],
        [x + c * 0.8, y + 0.045, d * 0.8],
        [x + c * 1.0, y + 0.045, d * 1.0],
        [x + c * 1.04, y - 0.02, d * 1.04],
      ],
      [0.026, 0.03, 0.03, 0.03],
    );
  }
  // Its tank stands behind, with a gauge and a pump, and a pipe leads over.
  const [bx, bz] = [x - 2, -1.9];
  turned(
    still.round(red),
    [bx, y, bz],
    [
      [0, 0.62],
      [0.05, 0.7],
      [0.85, 0.7],
      [1.05, 0.62],
      [1.18, 0.4],
      [1.22, 0.2],
    ],
    40,
  );
  for (const h of [0.12, 0.82])
    turned(
      still.round(s.brass),
      [bx, y, bz],
      [
        [h - 0.05, 0.7],
        [h - 0.04, 0.735],
        [h + 0.04, 0.735],
        [h + 0.05, 0.7],
      ],
      40,
    );
  turned(
    still.round(s.brass),
    [bx, y, bz],
    [
      [1.2, 0.21],
      [1.3, 0.21],
      [1.33, 0.09],
      [1.7, 0.08],
      [1.72, 0.16],
      [1.8, 0.16],
      [1.82, 0],
    ],
    20,
  );
  limb(
    still.round(s.brass),
    [
      [bx + 0.05, y + 1.5, bz],
      [bx + 0.6, y + 1.5, bz + 0.1],
      [bx + 0.95, y + 1.2, bz + 0.3],
      [bx + 1.0, y + 0.5, bz + 0.6],
      [bx + 1.05, y + 0.1, bz + 0.95],
      [bx + 1.35, y + 0.04, bz + 1.4],
    ],
    () => 0.055,
    10,
  );
  ball(still.round(s.tag), [bx + 0.1, y + 0.5, bz + 0.69], [0.2, 0.2, 0.04], 18);
  limb(
    still.round(s.ink),
    [
      [bx + 0.1, y + 0.5, bz + 0.735],
      [bx + 0.2, y + 0.6, bz + 0.735],
    ],
    [0.018, 0.008],
    4,
  );

  // The bench: planks on turned legs, and what somebody was just doing there.
  const luck = random(6);
  const [bl, br, bt, z] = [x + 2.6, x + 11, y + 3.3, -4.6];
  for (let i = 0; i < 4; i++)
    slab(
      still,
      s.wood,
      [bl, br],
      [bt - 0.22, bt - 0.01 * luck()],
      [z - 1.6 + i * 0.8, z - 0.83 + i * 0.8],
      0.04,
    );
  for (const px of [bl + 0.5, br - 0.5])
    for (const pz of [z - 1.2, z + 1.2])
      slab(still, s.old, [px - 0.17, px + 0.17], [y - 0.3, bt - 0.2], [pz - 0.17, pz + 0.17], 0.04);
  slab(still, s.old, [bl + 0.3, br - 0.3], [bt - 0.75, bt - 0.3], [z + 1.1, z + 1.25], 0.03);
  slab(still, s.old, [bl + 0.3, br - 0.3], [y + 0.7, y + 0.85], [z - 1.3, z + 1.3], 0.03);
  slab(still, s.old, [bl, br], [bt, bt + 0.9], [z - 1.75, z - 1.6], 0.03);
  terracotta(still, s, [bl + 1, bt, z], 0.62, 1.05, 0);
  terracotta(still, s, [bl + 2.4, bt, z - 0.5], 0.5, 0.85, 1);
  // A stack of them, one in the other.
  for (let i = 0; i < 4; i++)
    terracotta(still, s, [bl + 3.6, bt + i * 0.3, z + 0.2], 0.48, 0.8, i % 3);
  can(still, s, [bl + 6.1, bt, z], 1.15);
  for (let i = 0; i < 5; i++)
    terracotta(still, s, [bl + 1 + i * 1.4, y + 0.85, z], 0.6, 0.95, (i * 2) % 3);
  // A trowel in a heap of soil, a ball of string.
  ball(still.round(s.soil), [bl + 4.8, bt, z + 0.7], [0.6, 0.3, 0.5], 16);
  limb(
    still.round(s.copper),
    [
      [bl + 4.8, bt + 0.15, z + 0.75],
      [bl + 4.95, bt + 0.75, z + 0.85],
    ],
    [0.16, 0.05],
    8,
  );
  limb(
    still.round(s.old),
    [
      [bl + 4.95, bt + 0.75, z + 0.85],
      [bl + 5.1, bt + 1.35, z + 0.95],
    ],
    [0.07, 0.09],
    8,
  );
  ball(still.round(s.rope), [bl + 7.7, bt + 0.27, z + 0.7], [0.3, 0.28, 0.3], 14);
  tag(still, s, [x - 3.4, y, -1.7], 0.3);
  kit.place(still);

  const burning = (r: number, g: number, b: number) =>
    kit.stuff.plain({ baseColor: [0, 0, 0], roughness: 2, opacity: 0.35, emissive: [r, g, b] });
  const [blue, warm] = [burning(0.3, 1.2, 5), burning(4, 1.7, 0.6)];
  const halves = [0, 1].map((half) => {
    const model = new Model();
    for (let k = half; k < 28; k += 2) {
      const a = (k / 28) * TAU;
      const at: V3 = [Math.cos(a) * 0.7, 0.045, Math.sin(a) * 0.7];
      turned(
        model.round(blue),
        at,
        [
          [0, 0.028],
          [0.05, 0.055],
          [0.13, 0.042],
          [0.22, 0.014],
          [0.26, 0],
        ],
        8,
      );
      turned(
        model.round(warm),
        [at[0] * 1.03, 0.2, at[2] * 1.03],
        [
          [0, 0.014],
          [0.05, 0.022],
          [0.16, 0],
        ],
        6,
      );
    }
    return kit.mover(model, 1, false);
  });
  const { lights } = kit.engine;
  const lamp = addLight(lights, {
    kind: LightKind.point,
    position: [x, y + 0.5, 0.85],
    direction: [0, -1, 0],
    color: [3, 2.2, 3],
    range: 5,
  });
  const o = lamp * LIGHT_FLOATS + 4;
  let high = 1;
  return {
    update(dt, time) {
      const { state } = world;
      if (Math.abs(state[S.x]! - x) > SEEN + 4) {
        for (const slot of halves) kit.hide(slot);
        return;
      }
      high += ((state[S.done]! > 0 ? 1.9 : 1) - high) * (1 - Math.exp(-4 * dt));
      for (let i = 0; i < 2; i++) {
        const f = 1 + 0.13 * Math.sin(time * 17 + i * 2.6) + 0.08 * Math.sin(time * 41 + i);
        kit.put(halves[i]!, x, y, 0, 0.02 * Math.sin(time * 13 + i), 0, 0, 1, f * high, 1);
      }
      const glow = high * (1 + 0.06 * Math.sin(time * 19));
      lights.data[o] = 3 * glow;
      lights.data[o + 1] = 2.2 * glow;
      lights.data[o + 2] = 3 * glow;
    },
  };
};
