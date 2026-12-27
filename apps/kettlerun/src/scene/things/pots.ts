/** What can be broken: flower pots upside down, jars and crocks, chimney pots; and their shards. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Pot } from "../../core/level";
import { S } from "../../core/world";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "./types";

type Kind = "clay" | "jar" | "crock";
const TAU = Math.PI * 2;

/** The origin of each is the middle of its foot. */
function terracotta(kit: Kit, w: number, h: number): Model {
  const model = new Model();
  const [r, clay] = [w / 2, kit.stuff.of("clay", 0xc06a3e, { tiling: 0.42 })];
  turned(
    model.round(clay),
    [0, 0, 0],
    [
      [0.01, r * 0.86],
      [0, r * 0.97],
      [0.03, r],
      [h * 0.27, r * 0.985],
      [h * 0.29, r * 0.96],
      [h * 0.292, r * 0.91],
      [h * 0.5, r * 0.88],
      [h * 0.75, r * 0.85],
      [h - 0.06, r * 0.82],
      [h - 0.015, r * 0.8],
      [h, r * 0.75],
      [h, r * 0.2],
      [h - 0.02, r * 0.16],
      [h - 0.1, r * 0.15],
    ],
    48,
  );
  const dark = kit.stuff.plain({ baseColor: [0.02, 0.012, 0.008], roughness: 1 });
  ball(model.round(dark), [0, h - 0.09, 0], [r * 0.16, 0.01, r * 0.16], 12);
  return model;
}

function chimneyPot(kit: Kit, w: number, h: number): Model {
  const model = new Model();
  const [r, clay] = [w / 2, kit.stuff.of("clay", 0xc98a58, { tiling: 0.42 })];
  const soot = kit.stuff.plain({ baseColor: [0.012, 0.01, 0.01], roughness: 1 });
  turned(
    model.round(clay),
    [0, 0, 0],
    [
      [0, r * 0.9],
      [0.02, r],
      [0.13, r],
      [0.17, r * 0.95],
      [0.2, r * 0.86],
      [h * 0.4, r * 0.8],
      [h * 0.68, r * 0.77],
      [h * 0.7, r * 0.84],
      [h * 0.74, r * 0.86],
      [h * 0.78, r * 0.82],
      [h * 0.8, r * 0.78],
      [h - 0.2, r * 0.8],
      [h - 0.17, r * 0.95],
      [h - 0.1, r],
      [h - 0.03, r * 0.98],
      [h, r * 0.9],
      [h - 0.01, r * 0.74],
      [h - 0.12, r * 0.68],
    ],
    48,
  );
  turned(
    model.round(soot),
    [0, 0, 0],
    [
      [h - 0.12, r * 0.69],
      [h - 0.3, r * 0.6],
      [h - 0.3, 0],
    ],
    32,
  );
  // Slots for the draught, dark within.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    const at: V3 = [Math.sin(a) * r * 0.775, h * 0.5, Math.cos(a) * r * 0.775];
    ball(model.round(soot), at, [0.075, 0.15, 0.075], 12, 0.7);
  }
  return model;
}

/** Salt glazed stoneware with a band of blue. */
function crockAt(kit: Kit, model: Model, y: number, w: number, h: number, seed: number): void {
  const { stuff } = kit;
  const r = w / 2;
  const glaze = stuff.of("clay", seed % 2 ? 0xb9a88c : 0xa89a86, {
    tiling: 0.42,
    roughness: 0.45,
    clearcoat: 0.55,
  });
  const brown = stuff.of("clay", 0x6a3f22, { tiling: 0.42, roughness: 0.35, clearcoat: 0.8 });
  const cobalt = stuff.plain({ baseColor: [0.03, 0.07, 0.24], roughness: 0.25, clearcoat: 0.7 });
  const at: V3 = [0, y, 0];
  turned(
    model.round(glaze),
    at,
    [
      [0, r * 0.84],
      [0.03, r * 0.88],
      [h * 0.2, r * 0.97],
      [h * 0.45, r],
      [h * 0.64, r * 0.985],
    ],
    48,
  );
  turned(
    model.round(brown),
    at,
    [
      [h * 0.64, r * 0.985],
      [h * 0.74, r * 0.95],
      [h * 0.82, r * 0.85],
      [h * 0.86, r * 0.78],
      [h * 0.88, r * 0.8],
      [h * 0.93, r * 0.83],
      [h * 0.945, r * 0.78],
    ],
    48,
  );
  // A lid with a flat knob: one stands on it.
  turned(
    model.round(brown),
    at,
    [
      [h * 0.93, r * 0.83],
      [h * 0.94, r * 0.87],
      [h * 0.975, r * 0.86],
      [h - 0.012, r * 0.78],
      [h - 0.002, r * 0.5],
      [h, 0],
    ],
    44,
  );
  for (const [low, high] of [
    [0.56, 0.585],
    [0.605, 0.615],
  ] as const)
    turned(
      model.round(cobalt),
      at,
      [
        [h * low, r * 0.99],
        [h * (low + high) * 0.5, r * 1.004],
        [h * high, r * 0.985],
      ],
      48,
    );
  // A sprig, painted with a quick brush.
  const on = (a: number, t: number): V3 => {
    const q = r * 0.985 + 0.012;
    return [Math.sin(a) * q, y + h * t, Math.cos(a) * q];
  };
  for (const turn of [0, 2.1, 4.2]) {
    limb(
      model.round(cobalt),
      Array.from({ length: 9 }, (_, i) => on(turn - 0.45 + i * 0.11, 0.3 + 0.05 * Math.sin(i))),
      (t) => 0.012 + 0.008 * Math.sin(t * 9),
      5,
    );
    for (let i = 0; i < 7; i++) {
      const a = turn - 0.4 + i * 0.13;
      const up = i % 2 ? 0.1 : -0.09;
      limb(
        model.round(cobalt),
        [on(a, 0.3), on(a + 0.05, 0.3 + up * 0.6), on(a + 0.09, 0.3 + up)],
        [0.008, 0.028, 0.004],
        5,
      );
    }
  }
  for (const side of [-1, 1])
    limb(
      model.round(brown),
      Array.from({ length: 9 }, (_, i): V3 => {
        const t = (i / 8) * Math.PI;
        const a = side * Math.PI * 0.5 + 0.35 * Math.cos(t);
        const q = r * 0.86 + 0.09 * Math.sin(t);
        return [Math.sin(a) * q, y + h * 0.77, Math.cos(a) * q];
      }),
      () => 0.045,
      9,
    );
}

function jar(kit: Kit, w: number, h: number, seed: number): Model {
  const { stuff } = kit;
  const model = new Model();
  const r = w / 2;
  const luck = random(seed + 3);
  const glass = stuff.plain({ baseColor: [0.55, 0.75, 0.68], roughness: 0.05, opacity: 0.22 });
  const syrup = stuff.plain({
    baseColor: seed % 2 ? [0.3, 0.035, 0.02] : [0.42, 0.17, 0.02],
    roughness: 0.15,
    clearcoat: 1,
  });
  const fruit = stuff.plain({
    baseColor: seed % 2 ? [0.5, 0.02, 0.03] : [0.85, 0.42, 0.04],
    roughness: 0.2,
    clearcoat: 1,
  });
  const tin = stuff.of("metal", 0xcfcac0, { metallic: 0.9, roughness: 0.8, tiling: 0.8 });
  const rubber = stuff.plain({ baseColor: [0.62, 0.17, 0.05], roughness: 0.6 });
  turned(
    model.round(glass),
    [0, 0, 0],
    [
      [0, 0],
      [0, r * 0.82],
      [0.03, r * 0.93],
      [0.09, r],
      [h * 0.7, r],
      [h * 0.8, r * 0.93],
      [h * 0.85, r * 0.8],
    ],
    44,
  );
  turned(
    model.round(syrup),
    [0, 0, 0],
    [
      [0.05, 0],
      [0.05, r * 0.76],
      [0.12, r * 0.84],
      [h * 0.66, r * 0.84],
      [h * 0.67, 0],
    ],
    32,
  );
  for (let i = 0; i < 64; i++) {
    const a = i * 2.4;
    const y = 0.17 + (i / 64) * (h * 0.66 - 0.2);
    const q = 0.1 + 0.022 * luck();
    ball(model.round(fruit), [Math.sin(a) * r * 0.83, y, Math.cos(a) * r * 0.83], [q, q, q], 10);
  }
  turned(
    model.round(rubber),
    [0, 0, 0],
    [
      [h * 0.84, r * 0.8],
      [h * 0.845, r * 0.88],
      [h * 0.87, r * 0.88],
      [h * 0.875, r * 0.8],
    ],
    36,
  );
  turned(
    model.round(tin),
    [0, 0, 0],
    [
      [h * 0.875, r * 0.8],
      [h * 0.88, r * 0.86],
      [h * 0.97, r * 0.86],
      [h - 0.015, r * 0.82],
      [h - 0.004, r * 0.72],
      [h - 0.03, r * 0.68],
      [h - 0.03, r * 0.3],
      [h - 0.002, r * 0.24],
      [h, 0],
    ],
    36,
  );
  // The clasp of wire.
  limb(
    model.round(tin),
    [
      [-0.05, h * 0.62, r * 1.02],
      [-0.06, h * 0.86, r * 0.95],
      [0, h * 0.95, r * 0.92],
      [0.06, h * 0.86, r * 0.95],
      [0.05, h * 0.62, r * 1.02],
    ],
    () => 0.017,
    6,
  );
  const label = stuff.plain({ baseColor: [0.86, 0.79, 0.62], roughness: 0.9 });
  const rows = [0.28, 0.54].map((t) =>
    Array.from({ length: 11 }, (_, i): V3 => {
      const a = -0.62 + i * 0.1;
      return [Math.sin(a) * r * 1.008, h * t, Math.cos(a) * r * 1.008];
    }),
  );
  model.round(label).grid(rows);
  const ink = stuff.plain({ baseColor: [0.1, 0.07, 0.12], roughness: 0.8 });
  for (let line = 0; line < 2; line++)
    limb(
      model.round(ink),
      Array.from({ length: 26 }, (_, i): V3 => {
        const a = -0.46 + i * (line ? 0.017 : 0.026);
        const y =
          h * (0.45 - line * 0.09) + 0.022 * Math.sin(i * 1.9 + line) * (1 + Math.sin(i * 0.7));
        return [Math.sin(a) * r * 1.012, y, Math.cos(a) * r * 1.012];
      }),
      () => 0.006,
      4,
    );
  return model;
}

/** A broken piece of a wall: bent, with raw edges. */
function shard(
  material: MaterialId,
  raw: MaterialId,
  seed: number,
  r: number,
  thick: number,
): Model {
  const model = new Model();
  const luck = random(seed * 91 + 7);
  const n = 7;
  const rim = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const q = 0.17 + 0.13 * luck();
    return [Math.cos(a) * q, Math.sin(a) * q * 0.8] as const;
  });
  const bend = (x: number, y: number, z: number): V3 => {
    const a = x / r;
    return [Math.sin(a) * (r + z), y, Math.cos(a) * (r + z) - r];
  };
  const [front, back] = [thick, 0].map((z) => rim.map(([x, y]) => bend(x, y, z)));
  const [cf, cb] = [bend(0, 0, thick), bend(0, 0, 0)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    model.flat(material).tri(cf, front![i]!, front![j]!);
    model.flat(material).tri(cb, back![j]!, back![i]!);
    model.flat(raw).tri(front![i]!, back![i]!, back![j]!);
    model.flat(raw).tri(front![i]!, back![j]!, front![j]!);
  }
  return model;
}

/** Shards of a kind that there are, and how long they lie, in seconds. */
const SHAPES = 3;
const EACH = 6;
const LIE = 7;
/** Per shard: place, speed, angles, spin, seconds left. */
const STATE = 13;

export const pots: Make = (kit, world) => {
  const { level, at } = world;
  const { stuff } = kit;
  const kindOf = (p: Pot, i: number): Kind =>
    level.id !== "cellar" ? "clay" : p.wall || i % 2 === 1 ? "crock" : "jar";
  const slots = level.pots.map((p, i) => {
    const kind = kindOf(p, i);
    let model: Model;
    if (level.id === "garden") model = terracotta(kit, p.w, p.h);
    else if (level.id === "roof") model = chimneyPot(kit, p.w, p.h);
    else if (kind === "jar") model = jar(kit, p.w, p.h, i);
    else {
      model = new Model();
      if (p.wall) {
        crockAt(kit, model, 0, p.w, p.h * 0.54, 0);
        crockAt(kit, model, p.h * 0.54, p.w * 0.93, p.h * 0.46, 1);
      } else crockAt(kit, model, 0, p.w, p.h, i);
    }
    return kit.mover(model);
  });
  const looks: Readonly<Record<Kind, () => [MaterialId, MaterialId, number]>> = {
    clay: () => [
      stuff.of("clay", level.id === "roof" ? 0xc98a58 : 0xc06a3e, { tiling: 0.42 }),
      stuff.of("clay", 0xd88a58, { tiling: 1.3 }),
      0.07,
    ],
    crock: () => [
      stuff.of("clay", 0xb9a88c, { tiling: 0.42, roughness: 0.45, clearcoat: 0.55 }),
      stuff.of("clay", 0xd8ccb8, { tiling: 1.3 }),
      0.07,
    ],
    jar: () => [
      stuff.plain({ baseColor: [0.5, 0.72, 0.64], roughness: 0.05, opacity: 0.4 }),
      stuff.plain({ baseColor: [0.35, 0.65, 0.55], roughness: 0.1, opacity: 0.75 }),
      0.025,
    ],
  };
  const pools = new Map<Kind, { first: number; state: Float32Array }>();
  const COUNT = SHAPES * EACH;
  level.pots.forEach((p, i) => {
    const kind = kindOf(p, i);
    if (pools.has(kind)) return;
    const [skin, raw, thick] = looks[kind]();
    let first = -1;
    for (let k = 0; k < SHAPES; k++) {
      const slot = kit.mover(shard(skin, raw, k, 0.7, thick), EACH);
      if (first < 0) first = slot;
    }
    pools.set(kind, { first, state: new Float32Array(COUNT * STATE) });
  });
  const all = [...pools.values()];
  const luck = random(123);
  const { effects } = kit.engine;

  return {
    show({ kind, x, y, n }) {
      if (kind !== "crash") return;
      const p = level.pots[n]!;
      const { state } = pools.get(kindOf(p, n))!;
      const way = Math.sign(world.state[S.vx]!) * 2.2;
      for (let i = 0; i < COUNT; i++) {
        const a = i * 2.4;
        const q = 0.35 + 0.65 * luck();
        state.set(
          [
            x + Math.sin(a) * p.w * 0.42,
            p.y + 0.15 + luck() * (p.h - 0.2),
            Math.cos(a) * p.w * 0.42,
            Math.sin(a) * 4.4 * q + way,
            3 + luck() * 6,
            Math.cos(a) * 2.4 * q,
            a,
            luck() * 6,
            luck() * 6,
            (luck() - 0.5) * 20,
            (luck() - 0.5) * 20,
            LIE + luck(),
            0.75 + luck() * 0.8,
          ],
          i * STATE,
        );
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        effects.emit(0, x, y, 0, Math.sin(a) * 3, 0.6, Math.cos(a) * 2, 1.5);
        if (p.drops > 0) effects.emit(2, x, y, 0.2, Math.sin(a) * 3, 4.5, Math.cos(a) * 2, 2);
      }
    },
    update(dt) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const p = level.pots[i]!;
        if (s[at.pots + i] !== 0 || Math.abs(p.x - kx) > SEEN) kit.hide(slots[i]!);
        else kit.put(slots[i]!, p.x + p.w / 2, p.y, 0, i * 1.3);
      }
      for (const { first, state } of all)
        for (let i = 0; i < COUNT; i++) {
          const o = i * STATE;
          if (state[o + 11]! <= 0) {
            kit.hide(first + i);
            continue;
          }
          state[o + 11]! -= dt;
          state[o + 4]! -= 24 * dt;
          const before = state[o + 1]!;
          for (let c = 0; c < 3; c++) state[o + c]! += state[o + 3 + c]! * dt;
          state[o + 7]! += state[o + 9]! * dt;
          state[o + 8]! += state[o + 10]! * dt;
          if (state[o + 4]! < 0) {
            const floor = ground(level, state[o]!, before + 0.1, -99) + 0.06;
            if (state[o + 1]! < floor) {
              // Bounces once or twice, then lies flat.
              state[o + 1] = floor;
              const rests = state[o + 4]! > -4;
              state[o + 4]! *= -0.28;
              state[o + 3]! *= rests ? 0.2 : 0.6;
              state[o + 5]! *= rests ? 0.2 : 0.6;
              state[o + 9] = state[o + 10] = 0;
              state[o + 7] = -Math.PI / 2 + 0.16 * Math.sin(i * 7);
              state[o + 8] = 0.2 * Math.sin(i * 5);
            }
          }
          const size = state[o + 12]! * Math.min(1, state[o + 11]! * 2);
          kit.put(
            first + i,
            state[o]!,
            state[o + 1]!,
            state[o + 2]!,
            state[o + 6]!,
            state[o + 7]!,
            state[o + 8]!,
            size,
          );
        }
    },
  };
};
