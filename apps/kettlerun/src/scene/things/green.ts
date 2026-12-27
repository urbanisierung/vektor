/** Leaves of the lotus that give way, and brambles that do not. */
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, sheet } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { blade, LEAF, limb, smooth, spike } from "../foes/shape";
import { type Make, SEEN } from "./types";

const TAU = Math.PI * 2;

export const pads: Make = (kit, world) => {
  const { level, at } = world;
  const { stuff } = kit;
  const green = stuff.of("clay", 0x7ba04c, { tiling: 0.5, roughness: 0.62, translucency: 0.35 });
  const under = stuff.of("clay", 0x8a9a58, { tiling: 0.5, translucency: 0.35 });
  const rib = stuff.plain({ baseColor: [0.36, 0.5, 0.17], roughness: 0.55 });
  const edge = stuff.plain({ baseColor: [0.42, 0.24, 0.08], roughness: 0.6 });
  const stalk = stuff.of("clay", 0x7c9444, { tiling: 0.8, roughness: 0.7 });
  const slots = level.pads.map((p, i) => {
    const model = new Model();
    const [r, luck] = [p.w / 2 + 0.03, random(i * 31 + 5)];
    const [p1, p2] = [luck() * 6, luck() * 6];
    // Where it is cut in, away from the camera a little.
    const cut = 2.4 + luck() * 1.6;
    const height = (q: number, a: number): number => {
      const wave = 0.02 * Math.sin(a * 5 + p1) + 0.014 * Math.sin(a * 9 + p2);
      return -0.012 - 0.03 * Math.exp(-q * q * 9) + (wave + 0.03) * q ** 5;
    };
    const point = (q: number, t: number, down = 0): V3 => {
      // The slit is narrow at the middle and opens to the rim.
      const a = cut + 0.05 + t * (TAU - 0.1);
      const far = 1 + 0.012 * Math.sin(a * 7 + p2);
      const x = Math.sin(a) * q * r * far;
      return [x, height(q, a) - down, Math.cos(a) * q * r * far];
    };
    sheet(model.round(green), 72, 12, (u, v) => point(1 - v, u));
    sheet(model.round(under), 72, 8, (u, v) => point(v, u, 0.045));
    limb(
      model.round(edge),
      Array.from({ length: 73 }, (_, k) => {
        const [x, y, z] = point(1, k / 72);
        return [x, y - 0.022, z] as V3;
      }),
      () => 0.025,
      6,
    );
    // Ribs from the middle, forked near the rim.
    for (let k = 0; k < 17; k++) {
      const t = (k + 0.5) / 17;
      const path = [0.03, 0.3, 0.6].map((q): V3 => point(q, t, 0.004));
      limb(model.round(rib), path, [0.02, 0.014, 0.01], 5);
      for (const side of [-1, 1])
        limb(
          model.round(rib),
          [0.6, 0.78, 0.95].map((q, j): V3 => point(q, t + side * 0.0075 * j, 0.004)),
          [0.01, 0.008, 0.003],
          4,
        );
    }
    // Water that stayed in the hollow.
    const bead = stuff.plain({ baseColor: [0.6, 0.85, 0.9], roughness: 0.04, opacity: 0.35 });
    for (let k = 0; k < 5; k++) {
      const [x, y, z] = point(0.25 + luck() * 0.5, luck());
      const q = 0.035 + luck() * 0.045;
      ball(model.round(bead), [x, y + q * 0.45, z], [q, q * 0.6, q], 10);
    }
    // The stalk, in a bow out of the pond far below.
    const deep = -9 - p.y;
    const lean = (luck() - 0.5) * 2.4;
    const stem = smooth<V3>(
      [
        [0, -0.04, 0],
        [0.02, -0.5, -0.03],
        [lean * 0.22, -2.4, -0.2],
        [lean * 0.7, -5, -0.5],
        [lean, deep, -0.8],
      ],
      7,
    );
    limb(model.round(stalk), stem.toReversed(), (t) => 0.12 - 0.045 * t, 10);
    for (let k = 0; k < 60; k++) {
      const [x, y, z] = stem[Math.floor(luck() * (stem.length - 9)) + 2]!;
      const a = luck() * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      spike(
        model.flat(edge),
        [x + c * 0.07, y, z + s * 0.07],
        [x + c * 0.145, y + 0.02, z + s * 0.145],
        0.014,
      );
    }
    return kit.mover(model);
  });
  return {
    update(_, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const p = level.pads[i]!;
        const x = p.x + p.w / 2;
        if (Math.abs(x - kx) > SEEN) {
          kit.hide(slots[i]!);
          continue;
        }
        // Trembles while it is stood on, the more the nearer it is to going down.
        const warned = Math.min(1, s[at.pads + i * 2]! / 50);
        const shake = warned < 1 ? warned * warned * 0.02 * Math.sin(time * 38) : 0;
        const stood = s[S.on] === 100 + i ? (kx - x) / p.w : 0;
        const sway = 0.008 * Math.sin(time * 1.1 + i * 2);
        kit.put(slots[i]!, x, p.y - world.sunk(i), 0, 0, sway, shake - stood * 0.03);
      }
    },
  };
};

export const thorns: Make = (kit, { level }) => {
  const { stuff } = kit;
  const bark = [
    stuff.of("clay", 0x5c2628, { tiling: 0.9, roughness: 0.75 }),
    stuff.of("clay", 0x5e5a34, { tiling: 0.9, roughness: 0.75 }),
  ];
  const sharp = stuff.plain({ baseColor: [0.4, 0.045, 0.03], roughness: 0.35, clearcoat: 0.4 });
  const leaf = [
    stuff.of("clay", 0x4d7a30, { tiling: 1.4, translucency: 0.4 }),
    stuff.of("clay", 0x6f7a2c, { tiling: 1.4, translucency: 0.4 }),
    stuff.of("clay", 0x93422a, { tiling: 1.4, translucency: 0.4 }),
  ];
  const ripe = stuff.plain({ baseColor: [0.022, 0.008, 0.03], roughness: 0.16, clearcoat: 1 });
  const red = stuff.plain({ baseColor: [0.5, 0.02, 0.03], roughness: 0.2, clearcoat: 1 });
  const model = new Model();
  for (const [index, box] of level.thorns.entries()) {
    const luck = random(index * 17 + 41);
    const [left, right] = [box.x + 0.1, box.x + box.w - 0.1];
    const arches = Math.round(box.w * 3.4);
    for (let k = 0; k < arches; k++) {
      const z = 0.75 - (k / arches) * 1.7 + (luck() - 0.5) * 0.2;
      const span = 1.1 + luck() * 1.2;
      const from = left + luck() * (right - left - span);
      const way = luck() < 0.5 ? 1 : -1;
      const top = box.h * (0.62 + 0.33 * luck());
      const curve = Array.from({ length: 15 }, (_, i): V3 => {
        const t = i / 14;
        const x = way > 0 ? from + span * t : from + span * (1 - t);
        const high = Math.sin(Math.min(1, t * 1.12) * Math.PI) ** 0.75;
        return [
          x,
          box.y - 0.04 + top * high + 0.02 * Math.sin(i * 1.7 + k),
          z + 0.14 * Math.sin(t * 5 + k * 2),
        ];
      });
      limb(model.round(bark[k % 2]!), curve, (t) => 0.052 - 0.032 * t, 8);
      for (let i = 1; i < 13; i++)
        for (let q = 0; q < 2; q++) {
          const [p, n] = [curve[i]!, curve[i + 1]!];
          const t = q / 2 + luck() * 0.3;
          const at: V3 = [
            p[0] + (n[0] - p[0]) * t,
            p[1] + (n[1] - p[1]) * t,
            p[2] + (n[2] - p[2]) * t,
          ];
          const a = luck() * 2.6 - 1.3;
          const long = 0.13 + luck() * 0.09;
          // Broad at the root, bent back along the stem.
          const tip: V3 = [
            at[0] + Math.sin(a) * long * 0.7 - way * 0.045,
            Math.min(box.y + box.h, at[1] + Math.cos(a) * long),
            at[2] + (luck() - 0.35) * long,
          ];
          spike(model.round(sharp), at, tip, 0.034, 5);
        }
      // Leaves in threes, kept low so that the thorns are seen.
      for (let i = 2; i < 13; i += 4) {
        const at = curve[i]!;
        const a = luck() * TAU;
        const tint = leaf[Math.floor(luck() * 3)]!;
        for (const [turn, long] of [
          [0, 0.3],
          [1.25, 0.23],
          [-1.25, 0.23],
        ] as const) {
          const b = a + turn;
          const to: V3 = [
            Math.max(left, Math.min(right, at[0] + Math.cos(b) * long)),
            Math.max(box.y + 0.03, at[1] - 0.05 - luck() * 0.14),
            at[2] + Math.sin(b) * long,
          ];
          blade(model.round(tint), at, to, [0, 1, 0.25], 0.09, LEAF, 0.05);
        }
      }
      if (k % 3 === 0) {
        const p = curve[6 + (k % 4)]!;
        const at: V3 = [p[0], p[1] - 0.09, p[2] + 0.11];
        const skin = k % 2 ? red : ripe;
        limb(model.round(bark[1]!), [p, [p[0], p[1] - 0.01, p[2] + 0.08], at], () => 0.011, 5);
        for (let i = 0; i < 26; i++) {
          const b = 1 - (i / 25) * 2;
          const c = Math.sqrt(1 - b * b);
          const g = i * 2.4;
          const grain: V3 = [
            at[0] + Math.cos(g) * c * 0.066,
            at[1] - 0.055 + b * 0.08,
            at[2] + Math.sin(g) * c * 0.066,
          ];
          ball(model.round(skin), grain, [0.03, 0.03, 0.03], 7);
        }
      }
    }
  }
  if (model.parts.size > 0) kit.place(model);
  return { update() {} };
};
