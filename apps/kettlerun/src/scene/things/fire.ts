/** What burns: tea lights where one comes back, and the camping stove at the end of the way. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, sheet, turned } from "../../look/forms";
import { Model } from "../../look/kit";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "./types";

const TAU = Math.PI * 2;
const LIGHT = [5.2, 2.7, 0.95] as const;
/** Behind the way. */
const Z = -0.9;

export const candles: Make = (kit, world) => {
  const { level } = world;
  const { stuff } = kit;
  const tin = stuff.of("metal", 0xd8d6d0, { metallic: 0.9, roughness: 0.75, tiling: 0.8 });
  const wax = stuff.plain({ baseColor: [0.9, 0.84, 0.7], roughness: 0.4, clearcoat: 0.3 });
  const wick = stuff.plain({ baseColor: [0.03, 0.025, 0.02], roughness: 0.9 });
  const still = new Model();
  for (const [x, y] of level.candles) {
    // Pressed tin: fluted sides, a rolled rim.
    sheet(still.round(tin), 72, 4, (u, v): V3 => {
      const a = u * TAU;
      const r = 0.42 + 0.03 * v + 0.007 * Math.cos(a * 24);
      return [x + Math.sin(a) * r, y + 0.33 * v, Z + Math.cos(a) * r];
    });
    turned(
      still.round(tin),
      [x, y, Z],
      [
        [0.32, 0.45],
        [0.325, 0.475],
        [0.345, 0.478],
        [0.35, 0.455],
        [0.33, 0.44],
        [0.2, 0.43],
      ],
      40,
    );
    turned(
      still.round(wax),
      [x, y, Z],
      [
        [0.22, 0.435],
        [0.275, 0.425],
        [0.27, 0.36],
        [0.245, 0.2],
        [0.25, 0.05],
        [0.26, 0],
      ],
      32,
    );
    limb(
      still.round(wick),
      [
        [x, y + 0.24, Z],
        [x, y + 0.34, Z],
        [x + 0.025, y + 0.4, Z],
      ],
      [0.018, 0.016, 0.012],
    );
  }
  // On a ridge there is nothing to stand on beside the way: a holder of iron, hooked over the tiles.
  const iron = stuff.of("metal", 0x4a4644, { metallic: 0.7, roughness: 0.9, tiling: 0.9 });
  for (const [x, y] of level.id === "roof" ? level.candles : []) {
    turned(
      still.round(iron),
      [x, y, Z],
      [
        [-0.05, 0],
        [-0.05, 0.5],
        [0.03, 0.53],
        [0.03, 0.5],
        [-0.005, 0.46],
        [-0.005, 0],
      ],
      36,
    );
    for (const side of [-1, 1])
      limb(
        still.round(iron),
        [
          [x + side * 0.2, y + 0.03, 0.05],
          [x + side * 0.2, y + 0.02, -0.3],
          [x + side * 0.16, y - 0.05, Z + 0.4],
          [x + side * 0.08, y - 0.3, Z],
          [x, y - 0.62, -0.5],
        ],
        () => 0.026,
      );
  }
  kit.place(still);

  const flame = new Model();
  turned(
    flame.round(stuff.glow(13, 6.6, 1.7)),
    [0, 0, 0],
    [
      [0.03, 0.02],
      [0.08, 0.062],
      [0.15, 0.085],
      [0.24, 0.075],
      [0.36, 0.045],
      [0.47, 0.017],
      [0.55, 0],
    ],
    16,
  );
  turned(
    flame.round(stuff.glow(0.6, 1.1, 3.4)),
    [0, 0, 0],
    [
      [-0.03, 0],
      [-0.02, 0.028],
      [0.03, 0.05],
      [0.085, 0.066],
    ],
    14,
  );
  const n = level.candles.length;
  const flames = kit.mover(flame, n, false);
  // The wax shines through where the flame is.
  const pool = new Model();
  turned(
    pool.round(stuff.glow(1.5, 0.72, 0.2)),
    [0, 0, 0],
    [
      [0.002, 0.4],
      [0.001, 0.37],
      [-0.024, 0.2],
      [-0.02, 0.05],
      [-0.02, 0],
    ],
    28,
  );
  const pools = kit.mover(pool, n, false);
  const { lights, effects } = kit.engine;
  const lamps = level.candles.map(([x, y]) =>
    addLight(lights, {
      kind: LightKind.point,
      position: [x, y + 0.95, Z + 0.35],
      direction: [0, -1, 0],
      color: [0, 0, 0],
      range: 7,
    }),
  );
  const grown = new Float32Array(n);
  return {
    show({ kind, x, y }) {
      if (kind !== "candle") return;
      for (let i = 0; i < 4; i++) effects.emit(1, x, y + 0.5, Z, (i - 1.5) * 0.8, 2, 0.6, 3);
      effects.emit(0, x, y + 0.7, Z, 0, 1.4, 0, 2);
    },
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < n; i++) {
        const [x, y] = level.candles[i]!;
        const lit = s[S.candle]! >= i;
        grown[i] = lit ? Math.min(1, grown[i]! + dt * 2.6) : 0;
        const flicker =
          1 +
          0.09 * Math.sin(time * 9.1 + i * 2) +
          0.06 * Math.sin(time * 23.7 + i) * Math.sin(time * 3.1);
        const o = lamps[i]! * LIGHT_FLOATS + 4;
        for (let c = 0; c < 3; c++) lights.data[o + c] = LIGHT[c]! * flicker * grown[i]!;
        if (!lit || Math.abs(x - kx) > SEEN) {
          kit.hide(flames + i);
          kit.hide(pools + i);
          continue;
        }
        // It flares up when it catches.
        const g = grown[i]!;
        const tall = g * (1 + 0.7 * Math.sin(g * Math.PI)) * flicker;
        const lean = 0.07 * Math.sin(time * 2.3 + i) + 0.04 * Math.sin(time * 7.9);
        kit.put(
          flames + i,
          x + 0.02,
          y + 0.385,
          Z,
          0,
          0,
          lean,
          0.6 + 0.4 * g,
          tall + 0.001,
          0.6 + 0.4 * g,
        );
        kit.put(pools + i, x, y + 0.275, Z, 0, 0, 0, g + 0.001);
      }
    },
  };
};

/** Pieces of the pennant, one hanging on the other. */
const PIECES = 7;
const PIECE = 0.32;

export const stove: Make = (kit, world) => {
  const { level } = world;
  const [x, y] = level.goal;
  const { stuff } = kit;
  const iron = stuff.of("metal", 0x3a3836, { metallic: 0.6, roughness: 1, tiling: 0.9 });
  const steel = stuff.of("metal", 0xc9c5bd, { metallic: 0.95, roughness: 0.7, tiling: 0.9 });
  const brass = stuff.plain({ baseColor: [0.82, 0.56, 0.24], roughness: 0.28, metallic: 1 });
  const paint = stuff.of("enamel", 0x2c6a78, { clearcoat: 0.6 });
  const band = stuff.of("enamel", 0xe8dcc0, { clearcoat: 0.6 });
  const rubber = stuff.plain({ baseColor: [0.6, 0.19, 0.06], roughness: 0.6 });

  const still = new Model();
  // A pan that lies in the ground, the ring with its burners, a grate that is as good as level.
  turned(
    still.round(steel),
    [x, y, 0],
    [
      [-0.02, 1.02],
      [0.03, 1],
      [0.045, 0.97],
      [0.02, 0.92],
      [0.006, 0.8],
      [0.006, 0],
    ],
    56,
  );
  turned(
    still.round(brass),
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
    const [c, s] = [Math.cos(a), Math.sin(a)];
    limb(
      still.round(iron),
      [
        [x + c * 0.18, y + 0.035, s * 0.18],
        [x + c * 0.8, y + 0.045, s * 0.8],
        [x + c * 0.98, y + 0.045, s * 0.98],
        [x + c * 1.02, y - 0.02, s * 1.02],
      ],
      [0.026, 0.03, 0.03, 0.03],
    );
  }
  const loop = Array.from({ length: 25 }, (_, i): V3 => {
    const a = (i / 24) * TAU;
    return [x + Math.cos(a) * 0.2, y + 0.035, Math.sin(a) * 0.2];
  });
  limb(still.round(iron), loop, () => 0.026);
  if (level.id === "roof") {
    // A roofer's deck beside the ridge carries bottle and pole, a stump of brick the pan.
    const planks = still.flat(stuff.of("board", 0x9a7650, { tiling: 0.4 }));
    for (let k = 0; k < 4; k++)
      planks.box([x - 0.15 + 0.06 * (k % 2), y - 0.09, -0.95 - k * 0.42], [2.45, 0.06, 0.2], 0.02);
    for (const side of [-1, 1])
      planks.box([x - 0.15 + side * 1.9, y - 0.28, -1.5], [0.09, 0.13, 0.95], 0.02);
    for (const side of [-1, 1])
      limb(
        still.round(iron),
        [
          [x - 0.15 + side * 1.9, y - 0.3, -2.3],
          [x - 0.15 + side * 1.9, y - 2.4, -1.6],
        ],
        [0.05, 0.05],
      );
    turned(
      still.round(stuff.of("brick", 0xb0785c)),
      [x, y, 0],
      [
        [-2.2, 0.97],
        [-0.14, 0.97],
        [-0.12, 1.04],
        [-0.02, 1.04],
        [-0.005, 1.0],
      ],
      40,
    );
  }
  // Gas: a painted bottle behind, with valve and hose.
  const [bx, bz] = [x - 1.9, -1.75];
  turned(
    still.round(paint),
    [bx, y, bz],
    [
      [0, 0.5],
      [0.03, 0.56],
      [0.08, 0.6],
      [0.62, 0.6],
      [0.9, 0.6],
      [1.06, 0.55],
      [1.17, 0.42],
      [1.22, 0.24],
      [1.26, 0.15],
    ],
    40,
  );
  turned(
    still.round(band),
    [bx, y, bz],
    [
      [0.4, 0.6],
      [0.402, 0.606],
      [0.7, 0.606],
      [0.702, 0.6],
    ],
    40,
  );
  turned(
    still.round(brass),
    [bx, y, bz],
    [
      [1.22, 0.13],
      [1.27, 0.16],
      [1.33, 0.16],
      [1.34, 0.08],
      [1.5, 0.08],
      [1.51, 0],
    ],
    20,
  );
  ball(still.round(iron), [bx, y + 1.54, bz], [0.17, 0.045, 0.17], 18);
  limb(
    still.round(brass),
    [
      [bx, y + 1.42, bz],
      [bx + 0.24, y + 1.42, bz + 0.04],
    ],
    [0.05, 0.05],
    10,
  );
  limb(
    still.round(rubber),
    [
      [bx + 0.22, y + 1.42, bz + 0.04],
      [bx + 0.5, y + 1.36, bz + 0.1],
      [bx + 0.72, y + 0.95, bz + 0.2],
      [bx + 0.76, y + 0.4, bz + 0.35],
      [bx + 0.86, y + 0.09, bz + 0.62],
      [bx + 1.08, y + 0.05, bz + 1.0],
      [bx + 1.28, y + 0.05, bz + 1.3],
    ],
    () => 0.045,
    10,
  );
  // The pole of the pennant.
  const [px, pz, top] = [x + 1.75, -1.15, 4.3];
  const wood = stuff.of("board", 0xb98a58, { tiling: 0.5 });
  limb(
    still.round(wood),
    [
      [px, y - 0.1, pz],
      [px + 0.02, y + 1.5, pz],
      [px - 0.01, y + 3, pz],
      [px, y + top, pz],
    ],
    [0.06, 0.055, 0.05, 0.042],
    12,
  );
  ball(still.round(brass), [px, y + top + 0.05, pz], [0.085, 0.085, 0.085], 14);
  kit.place(still);

  // Flames: every other one belongs to the other half, so that they dance.
  const burning = (r: number, g: number, b: number) =>
    stuff.plain({ baseColor: [0, 0, 0], roughness: 2, opacity: 0.3, emissive: [r, g, b] });
  const blue = burning(0.12, 0.55, 2.6);
  const tip = burning(1.5, 0.7, 0.6);
  const halves = [0, 1].map((half) => {
    const model = new Model();
    for (let k = half; k < 28; k += 2) {
      const a = (k / 28) * TAU;
      const at: V3 = [Math.cos(a) * 0.7, 0.045, Math.sin(a) * 0.7];
      turned(
        model.round(blue),
        at,
        [
          [0, 0.025],
          [0.05, 0.05],
          [0.12, 0.038],
          [0.2, 0.012],
          [0.23, 0],
        ],
        8,
      );
      turned(
        model.round(tip),
        [at[0] * 1.03, 0.19, at[2] * 1.03],
        [
          [0, 0.012],
          [0.04, 0.018],
          [0.13, 0],
        ],
        6,
      );
    }
    return kit.mover(model, 1, false);
  });

  const cloth = stuff.plain({
    baseColor: [0.72, 0.075, 0.05],
    roughness: 0.85,
    translucency: 0.45,
  });
  const seam = stuff.plain({ baseColor: [0.9, 0.8, 0.6], roughness: 0.85, translucency: 0.45 });
  const pieces = Array.from({ length: PIECES }, (_, k) => {
    const model = new Model();
    const [a, b] = [0.6 * (1 - k / PIECES), 0.6 * (1 - (k + 1) / PIECES)];
    const strip = (from: number, to: number, seamed: boolean): void =>
      sheet(
        model.round(seamed ? seam : cloth),
        3,
        2,
        (u, v): V3 => {
          const h = a + (b - a) * u;
          return [u * PIECE * 1.03, h * (from + (to - from) * v), 0.012 * Math.sin(u * 3.1)];
        },
        true,
      );
    strip(-1, -0.72, false);
    strip(-0.72, -0.42, true);
    strip(-0.42, 1, false);
    return kit.mover(model);
  });

  const { lights } = kit.engine;
  const lamp = addLight(lights, {
    kind: LightKind.point,
    position: [x, y + 0.45, 0.85],
    direction: [0, -1, 0],
    color: [1.6, 1.5, 2.4],
    range: 5,
  });
  const o = lamp * LIGHT_FLOATS + 4;
  let high = 1;
  return {
    update(dt, time) {
      const { state: s } = world;
      if (Math.abs(s[S.x]! - x) > SEEN + 4) {
        for (const slot of halves) kit.hide(slot);
        for (const slot of pieces) kit.hide(slot);
        return;
      }
      // Turned up when the kettle stands on it.
      high += ((s[S.done]! > 0 ? 1.9 : 1) - high) * (1 - Math.exp(-4 * dt));
      halves.forEach((slot, i) => {
        const f = 1 + 0.13 * Math.sin(time * 17 + i * 2.6) + 0.08 * Math.sin(time * 41 + i);
        kit.put(slot, x, y, 0, 0.02 * Math.sin(time * 13 + i), 0, 0, 1, f * high, 1);
      });
      const warm = high * (1 + 0.06 * Math.sin(time * 19));
      lights.data[o] = 1.6 * warm;
      lights.data[o + 1] = 1.5 * warm;
      lights.data[o + 2] = 2.4 * warm;
      let [cx, cy, cz] = [px + 0.03, y + top - 0.68, pz];
      for (let k = 0; k < PIECES; k++) {
        const grip = 0.25 + k * 0.13;
        const yaw = 0.35 + 0.8 * grip * Math.sin(time * 4.6 - k * 0.85);
        const roll = -0.1 + 0.16 * grip * Math.sin(time * 3.1 - k * 0.7) - 0.02 * k;
        kit.put(pieces[k]!, cx, cy, cz, yaw, 0, roll);
        const c = Math.cos(roll) * PIECE;
        cx += Math.cos(yaw) * c;
        cy += Math.sin(roll) * PIECE;
        cz -= Math.sin(yaw) * c;
      }
    },
  };
};
