/** What moves, throws, hurts and breaks at the market. */
import { addLight, LIGHT_FLOATS, LightKind, type MaterialId } from "@vektor/engine";
import { add, cross, scale, unit, type V3 } from "@vektor/shell";
import type { Mover } from "../../core/level";
import { S } from "../../core/world";
import { ball, sheet, star } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb, spike } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { candle } from "./goods";
import { blanket, createPalette, FOOT, fringe, slab, TAU, X } from "./plan";

/** A sled on ropes: runners with horns, slats, a little snow on it. */
export function sled(kit: Kit, { w }: Mover): Model {
  const p = createPalette(kit);
  const m = new Model();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const z = -0.86 + (1.72 * i) / (n - 1);
    slab(m, i % 2 ? p.pale : p.oak, [0, w], [-0.13, 0], [z - 0.17, z + 0.17], 0.04);
  }
  for (const x of [0.45, w / 2, w - 0.45])
    slab(m, p.dark, [x - 0.1, x + 0.1], [-0.27, -0.12], [-0.98, 0.98], 0.03);
  for (const z of [-0.78, 0.78]) {
    for (const x of [0.45, w - 0.55])
      slab(m, p.oak, [x - 0.07, x + 0.07], [-0.72, -0.2], [z - 0.06, z + 0.06], 0.02);
    // Ash wood bent up in front, iron beneath.
    for (const [mat, d, r] of [
      [p.enamelRed, 0, 0.075],
      [p.tin, -0.075, 0.035],
    ] as const)
      limb(
        m.round(mat),
        [
          [0.05, -0.72 + d, z],
          [w * 0.5, -0.74 + d, z],
          [w - 0.25, -0.72 + d, z],
          [w + 0.12, -0.6 + d * 0.8, z],
          [w + 0.36, -0.34, z],
          [w + 0.36 - d, -0.08, z],
          [w + 0.2, 0.06 - d * 0.5, z],
        ],
        () => r,
        8,
      );
  }
  limb(
    m.round(p.enamelRed),
    [
      [w + 0.22, 0.05, -0.8],
      [w + 0.22, 0.05, 0.8],
    ],
    [0.06, 0.06],
    8,
  );
  blanket(m, p.snow, [0.1, w * 0.42], () => 0.012, [-0.95, -0.35], {
    deep: 0.06,
    lip: 0.05,
    bank: 0.12,
    step: 0.2,
  });
  // Four ropes meet over it in a ring.
  const ring: V3 = [w / 2, 5.4, -0.5];
  for (const x of [0.2, w - 0.2])
    for (const z of [-0.9, 0.9]) {
      limb(m.round(p.rope), [[x, -0.2, z], [x, 0.2, z], ring], () => 0.034, 6);
      m.round(p.rope).lathe(
        [
          [-0.05, 0.1],
          [0, 0.14],
          [0.07, 0.1],
          [0.1, 0.03],
        ],
        8,
        [x, 0, z],
        "y",
      );
    }
  limb(
    m.round(p.iron),
    Array.from({ length: 13 }, (_, i): V3 => [
      ring[0] + Math.sin((i / 12) * TAU) * 0.17,
      ring[1] + 0.12 + Math.cos((i / 12) * TAU) * 0.17,
      ring[2],
    ]),
    () => 0.035,
    6,
  );
  limb(
    m.round(p.rope),
    [
      [ring[0], ring[1] + 0.25, ring[2]],
      [ring[0], 22, ring[2]],
    ],
    () => 0.05,
    6,
  );
  return m;
}

/** Drums of the band: a skin that gives way, on a post in the gap. */
export const drums: Make = (kit, world) => {
  const all = world.level.springs ?? [];
  const p = createPalette(kit);
  const hide = kit.stuff.of("cloth", 0xf6e6c4, { tiling: 0.35 });
  const HIGH = 1.35;
  const slots = all.map(({ x, y, w }) => {
    const r = w / 2;
    const at: V3 = [x + r, y, 0];
    const m = new Model();
    m.round(p.enamelRed).lathe(
      [
        [-HIGH + 0.1, r * 0.93],
        [-HIGH * 0.5, r * 0.965],
        [-0.12, r * 0.93],
      ],
      40,
      at,
      "y",
    );
    for (const q of [-HIGH + 0.02, -0.26])
      m.round(p.enamelGold).lathe(
        [
          [q, r * 0.92],
          [q + 0.02, r * 1.0],
          [q + 0.21, r * 1.0],
          [q + 0.24, r * 0.92],
        ],
        40,
        at,
        "y",
      );
    m.round(p.brass).lathe(
      [
        [-0.03, r * 1.0],
        [0.0, r * 1.0],
        [0.0, r * 0.95],
        [-0.05, r * 0.94],
      ],
      40,
      at,
      "y",
    );
    m.round(p.enamelRed).lathe(
      [
        [-HIGH, 0],
        [-HIGH + 0.02, r * 0.92],
      ],
      30,
      at,
      "y",
    );
    // Cords to and fro, with a tongue of leather at each.
    const n = 12;
    for (let k = 0; k < n; k++) {
      const p3 = (a: number, h: number, q: number): V3 => [
        at[0] + Math.sin(a) * r * q,
        y + h,
        Math.cos(a) * r * q,
      ];
      const [a, b, c] = [(k / n) * TAU, ((k + 0.5) / n) * TAU, ((k + 1) / n) * TAU];
      limb(m.round(p.cream), [p3(a, -0.22, 1.0), p3(b, -HIGH + 0.2, 1.0)], [0.026, 0.026], 5);
      limb(m.round(p.cream), [p3(b, -HIGH + 0.2, 1.0), p3(c, -0.22, 1.0)], [0.026, 0.026], 5);
      ball(m.round(p.dark), p3(a, -0.46, 0.99), [0.07, 0.11, 0.06], 8);
      ball(m.round(p.brass), p3(b, -HIGH + 0.13, 1.0), [0.05, 0.05, 0.04], 7);
    }
    // A star on its front.
    star(m.flat(p.enamelGold), [at[0], y - 0.78, r * 0.95], X, [0, 1, 0], 0.27, 0.05);
    // What it stands on: a barrel on a pile, snow around its foot.
    m.round(p.oak).lathe(
      [
        [FOOT, 0.5],
        [-HIGH - 0.62 + y, 0.46],
      ].map(([h, q]) => [h! - y, q!] as const),
      14,
      at,
      "y",
    );
    m.round(p.dark).lathe(
      [
        [-HIGH - 0.62, 0.45],
        [-HIGH - 0.5, r * 0.9],
        [-HIGH - 0.28, r * 0.96],
        [-HIGH - 0.26, 0],
      ],
      24,
      at,
      "y",
    );
    m.round(p.snow).lathe(
      [
        [-HIGH - 0.34, r * 0.98],
        [-HIGH - 0.22, r * 1.1],
        [-HIGH - 0.08, r * 1.02],
        [-HIGH + 0.02, r * 0.88],
      ],
      28,
      at,
      "y",
    );
    kit.place(m);
    // One unit deep: how far it gives way is its scale.
    const skin = new Model();
    const ring = (q: number): V3[] =>
      Array.from({ length: 36 }, (_, k): V3 => [
        Math.sin((k / 36) * TAU) * r * 0.965 * q,
        -((1 - q * q) ** 2),
        Math.cos((k / 36) * TAU) * r * 0.965 * q,
      ]);
    skin.round(hide).grid([1, 0.85, 0.7, 0.55, 0.4, 0.2, 0.001].map(ring), true);
    skin.round(p.cream).grid(
      [0.36, 0.335].map((q) => ring(q).map(([a, b, c]): V3 => [a, b + 0.012, c])),
      true,
    );
    return kit.mover(skin, 1, true, 80);
  });
  const since = new Float32Array(all.length).fill(9);
  return {
    show({ kind, x, y, n }) {
      if (kind !== "spring") return;
      since[n] = 0;
      for (let k = 0; k < 10; k++)
        kit.engine.effects.emit(0, x, y, 0, Math.sin(k * 2.4) * 3, 0.8, Math.cos(k * 2.4) * 2, 1);
    },
    update(dt) {
      for (let i = 0; i < all.length; i++) {
        const { x, y, w } = all[i]!;
        const t = (since[i]! += dt);
        if (Math.abs(world.state[S.x]! - x) > SEEN + 2) kit.hide(slots[i]!);
        else
          kit.put(
            slots[i]!,
            x + w / 2,
            y + 0.012,
            0,
            0,
            0,
            0,
            1,
            0.03 + 0.42 * Math.exp(-5.5 * t) * Math.abs(Math.cos(t * 20)),
            1,
          );
      }
    },
  };
};

/** A leaf of holly from `at` along `out`, a thorn at each of its lobes. */
const hooks = (
  m: Model,
  [mat, point, rib]: readonly [MaterialId, MaterialId, MaterialId],
  at: V3,
  out: V3,
  up: V3,
  long: number,
): void => {
  const side = unit(cross(up, out));
  const face = unit(cross(out, side));
  const wide = [0.02, 0.2, 0.27, 0.27, 0.2, 0];
  const spine = wide.map((_, i): V3 => {
    const t = i / 5;
    return add(add(at, scale(out, t * long)), scale(face, 0.1 * long * Math.sin(t * 3)));
  });
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const edge = (k: number): V3 =>
        add(add(spine[k]!, scale(side, s * wide[k]! * long * 0.72)), scale(face, 0.05 * long));
      const [a, b, c, d] = [spine[i]!, spine[i + 1]!, edge(i + 1), edge(i)];
      for (const o of [face, scale(face, -1)] as const) {
        m.flat(mat).face([a, b, c], o);
        m.flat(mat).face([a, c, d], o);
      }
      // A hook at each lobe.
      if (i < 4)
        spike(
          m.flat(point),
          edge(i + 1),
          add(
            add(edge(i + 1), scale(side, s * 0.17 * long)),
            add(scale(out, 0.1 * long), scale(face, 0.09)),
          ),
          0.018,
          4,
        );
    }
  spike(m.flat(point), spine[5]!, add(spine[5]!, scale(out, 0.17 * long)), 0.02, 4);
  limb(
    m.round(rib),
    spine.map((q) => add(q, scale(face, 0.012))),
    (t) => 0.013 * (1 - t) + 0.004,
    4,
  );
};

/** Holly: leaves like hooks, berries like warnings. */
export const holly: Make = (kit, { level }) => {
  const { stuff } = kit;
  const p = createPalette(kit);
  const leaf = [0x2f7a3a, 0x24642f, 0x43893a].map((c) =>
    stuff.of("enamel", c, { tiling: 0.6, clearcoat: 0.7 }),
  );
  const rib = stuff.plain({ baseColor: [0.5, 0.66, 0.25], roughness: 0.5 });
  const point = stuff.plain({ baseColor: [0.85, 0.8, 0.5], roughness: 0.4 });
  const berry = stuff.plain({
    baseColor: [0.8, 0.02, 0.02],
    roughness: 0.15,
    clearcoat: 1,
    emissive: [0.12, 0.002, 0.002],
  });
  const m = new Model();
  level.thorns.forEach((box, n) => {
    const r = dice(n * 9 + 21);
    const [x0, x1] = [box.x + 0.12, box.x + box.w - 0.12];
    for (let k = 0; k < 7; k++) {
      const z = -0.95 + k * 0.3;
      const a: V3 = [r(x0, x0 + 0.5), box.y + 0.06, z];
      const b: V3 = [r(x1 - 0.5, x1), box.y + 0.1, z + r(-0.2, 0.2)];
      limb(
        m.round(p.bark),
        [a, [(a[0] + b[0]) / 2, box.y + r(0.18, 0.36), z], b],
        [0.05, 0.045, 0.03],
        6,
      );
    }
    for (let k = 0; k < 62; k++) {
      const at: V3 = [r(x0 + 0.12, x1 - 0.12), box.y + r(0.05, 0.38), r(-1, 1.05)];
      const a = r(0, TAU);
      const rise = r(0.35, 1.5);
      const out = unit([Math.sin(a), rise, Math.cos(a)]);
      const long = Math.min(r(0.34, 0.5), (box.y + box.h - at[1]) / Math.max(0.2, out[1] * 1.12));
      hooks(
        m,
        [leaf[k % 3]!, point, rib],
        at,
        out,
        unit([-Math.sin(a) * rise * 0.8, 1, 0.6 - Math.cos(a) * 0.5]),
        long,
      );
    }
    for (let k = 0; k < 9; k++) {
      const at: V3 = [x0 + 0.2 + ((x1 - x0 - 0.4) * k) / 8, box.y + r(0.42, 0.62), r(-0.2, 0.9)];
      for (let i = 0; i < 4; i++)
        ball(
          m.round(berry),
          [
            at[0] + Math.sin(i * 1.9) * 0.085,
            at[1] + Math.cos(i * 1.9) * 0.07,
            at[2] + (i % 2) * 0.08,
          ],
          [0.08, 0.08, 0.08],
          12,
        );
    }
    for (let k = 0; k < 5; k++)
      ball(m.round(p.snow), [r(x0, x1), box.y + 0.04, r(-1, 1)], [0.3, 0.1, 0.25], 10, 0.8);
  });
  if (m.parts.size > 0) kit.place(m);
  return { update() {} };
};

/** Each piece: place, speed, angles, spin, seconds left, size. */
const PIECE = 13;
const PIECES = 18;

/** Lanterns under snow that burst, and a wall of ice that only steam breaks. */
export const lanterns: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const { stuff, engine } = kit;
  const glass = stuff.plain({
    baseColor: [0.95, 0.72, 0.42],
    roughness: 0.06,
    opacity: 0.24,
    emissive: [0.4, 0.16, 0.04],
  });
  const slots = level.pots.map((pot) => {
    const m = new Model();
    const [r, h] = [pot.w / 2, pot.h];
    if (pot.wall) {
      const cuts = [0, 1.02, 2.0, h - 0.16];
      for (let i = 0; i < 3; i++) {
        const [a, b, e] = [cuts[i]!, cuts[i + 1]!, 0.03 * (i % 2)];
        slab(
          m,
          i === 1 ? p.iceDark : p.ice,
          [-r + e, r - 0.02 - e * 0.4],
          [a + 0.02, b - 0.02],
          [-1.25, 1.25 - e],
          0.1,
        );
      }
      m.flat(p.rime).box([0, h / 2 - 0.1, -0.05], [r - 0.1, h / 2 - 0.12, 1.1]);
      // A star was frozen into it: one sees it through the ice.
      star(m.flat(p.paper), [0, 1.52, 1.21], X, [0, 1, 0], 0.4, 0.06);
      // Veins that already run through it: it will not hold for ever.
      for (const [k, way] of [
        [0, 1],
        [1, -1],
        [2, 1],
      ] as const)
        limb(
          m.round(p.icing),
          Array.from({ length: 6 }, (_, i): V3 => [
            way * (-0.1 + i * 0.14),
            0.4 + k * 0.9 + 0.13 * Math.sin(i * 2.7 + k) + i * 0.08,
            1.262,
          ]),
          (t) => 0.022 * (1 - t) + 0.004,
          4,
        );
      blanket(m, p.snow, [-r + 0.02, r - 0.02], () => h, [-1.25, 1.22], {
        deep: 0.22,
        lip: 0.16,
        bank: 0,
        seed: 4,
        step: 0.25,
      });
      fringe(m, p, [-r + 0.1, h - 0.2, 1.3], [r - 0.1, h - 0.2, 1.3], 3, 0.5, 0.24);
      return kit.mover(m);
    }
    const q = r * 0.8;
    slab(m, p.iron, [-r * 0.98, r * 0.98], [0, 0.16], [-r * 0.98, r * 0.98], 0.04);
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        slab(
          m,
          p.iron,
          [a * q - 0.06, a * q + 0.06],
          [0.14, h - 0.5],
          [b * q - 0.06, b * q + 0.06],
          0.015,
        );
    for (const y of [0.52, h - 0.58])
      for (const a of [-1, 1]) {
        slab(m, p.iron, [-q, q], [y - 0.022, y + 0.022], [a * q - 0.03, a * q + 0.03]);
        slab(m, p.iron, [a * q - 0.03, a * q + 0.03], [y - 0.022, y + 0.022], [-q, q]);
      }
    for (const a of [-1, 1]) {
      slab(m, glass, [-q + 0.05, q - 0.05], [0.16, h - 0.5], [a * q - 0.008, a * q + 0.008]);
      slab(m, glass, [a * q - 0.008, a * q + 0.008], [0.16, h - 0.5], [-q + 0.05, q - 0.05]);
    }
    candle(m, p, [0, 0.16, 0], 0.2, 0.42, true);
    candle(m, p, [0.3, 0.16, -0.18], 0.13, 0.28, false);
    slab(m, p.iron, [-r * 0.98, r * 0.98], [h - 0.52, h - 0.4], [-r * 0.98, r * 0.98], 0.03);
    m.flat(p.iron).box([0, h - 0.3, 0], [r * 0.7, 0.14, r * 0.7], 0.05);
    blanket(m, p.snow, [-r * 0.95, r * 0.95], () => h, [-r * 0.95, r * 0.95], {
      deep: 0.36,
      lip: 0.13,
      bank: 0,
      seed: 2,
      step: 0.18,
    });
    // Frost flowers in the corners of the pane.
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        spike(
          m.flat(p.icing),
          [s * (q - 0.06), 0.18, q + 0.012],
          [s * (q - 0.1 - 0.3 * Math.cos(i * 0.36)), 0.2 + 0.34 * Math.sin(i * 0.36), q + 0.012],
          0.024,
          3,
        );
    return kit.mover(m);
  });
  const lamps = level.pots.map((pot) =>
    pot.wall
      ? -1
      : addLight(engine.lights, {
          kind: LightKind.point,
          position: [pot.x + pot.w / 2, pot.y + 0.8, 1.35],
          direction: [0, 1, 0],
          color: [0, 0, 0],
          range: 6,
        }) *
          LIGHT_FLOATS +
        4,
  );
  const luck = dice(8);
  const shapes = [p.ice, p.snow, glass].map((mat, k) => {
    const m = new Model();
    if (k === 1) ball(m.round(mat), [0, 0, 0], [0.2, 0.15, 0.18], 9, 0.85);
    else
      m.flat(mat).prism(
        Array.from(
          { length: 5 },
          (_, i) =>
            [
              Math.cos((i / 5) * TAU) * (0.16 + 0.1 * (i % 2)),
              Math.sin((i / 5) * TAU) * 0.24,
            ] as const,
        ),
        [0, 0, 0],
        X,
        [0, 1, 0],
        k ? 0.02 : 0.11,
      );
    return kit.mover(m, PIECES / 2);
  });
  const state = new Float32Array(PIECES * PIECE);
  let walled = false;
  return {
    show({ kind, x, y, n }) {
      if (kind !== "crash") return;
      const pot = level.pots[n]!;
      walled = !!pot.wall;
      const way = Math.sign(world.state[S.vx]!) * 2.2;
      for (let i = 0; i < PIECES; i++) {
        const a = i * 2.4;
        const q = luck(0.4, 1);
        const o = i * PIECE;
        state[o] = x + Math.sin(a) * pot.w * 0.4;
        state[o + 1] = pot.y + luck(0.2, pot.h);
        state[o + 2] = Math.cos(a) * pot.w * 0.4;
        state[o + 3] = Math.sin(a) * 4.6 * q + way;
        state[o + 4] = luck(3, 9);
        state[o + 5] = Math.cos(a) * 2.6 * q;
        state[o + 6] = a;
        state[o + 7] = luck(0, 6);
        state[o + 8] = luck(0, 6);
        state[o + 9] = luck(-10, 10);
        state[o + 10] = luck(-10, 10);
        state[o + 11] = luck(5, 6);
        state[o + 12] = luck(0.7, 1.4) * (walled ? 1.35 : 1);
      }
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        engine.effects.emit(0, x, y, 0, Math.sin(a) * 3, 0.8, Math.cos(a) * 2, 1.6);
        engine.effects.emit(2, x, y, 0.2, Math.sin(a) * 3, 4.5, Math.cos(a) * 2, 2);
      }
    },
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const pot = level.pots[i]!;
        const there = s[at.pots + i] === 0;
        if (!there || Math.abs(pot.x - kx) > SEEN) kit.hide(slots[i]!);
        else kit.put(slots[i]!, pot.x + pot.w / 2, pot.y, 0);
        const o = lamps[i]!;
        if (o < 0) continue;
        const f = there
          ? 1 + 0.06 * Math.sin(time * 8.7 + i * 2) + 0.05 * Math.sin(time * 21 + i)
          : 0;
        engine.lights.data[o] = 9 * f;
        engine.lights.data[o + 1] = 4.4 * f;
        engine.lights.data[o + 2] = 1.4 * f;
      }
      for (let i = 0; i < PIECES; i++) {
        const o = i * PIECE;
        const half = PIECES / 2;
        // One half is snow, the other what stood under it.
        const [slot, other] =
          i < half
            ? [shapes[1]! + i, -1]
            : [shapes[walled ? 0 : 2]! + i - half, shapes[walled ? 2 : 0]! + i - half];
        if (other >= 0) kit.hide(other);
        if (state[o + 11]! <= 0) {
          kit.hide(slot);
          continue;
        }
        state[o + 11]! -= dt;
        state[o + 4]! -= 24 * dt;
        const before = state[o + 1]!;
        for (let c = 0; c < 3; c++) state[o + c]! += state[o + 3 + c]! * dt;
        state[o + 7]! += state[o + 9]! * dt;
        state[o + 8]! += state[o + 10]! * dt;
        const floor = ground(level, state[o]!, before + 0.1, -99) + 0.06;
        if (state[o + 4]! < 0 && state[o + 1]! < floor) {
          state[o + 1] = floor;
          const rests = state[o + 4]! > -4;
          state[o + 4]! *= -0.24;
          state[o + 3]! *= rests ? 0.2 : 0.6;
          state[o + 5]! *= rests ? 0.2 : 0.6;
          state[o + 9] = state[o + 10] = 0;
          state[o + 7] = -Math.PI / 2 + 0.1 * Math.sin(i * 7);
          state[o + 8] = 0;
        }
        kit.put(
          slot,
          state[o]!,
          state[o + 1]!,
          state[o + 2]!,
          state[o + 6]!,
          state[o + 7]!,
          state[o + 8]!,
          state[o + 12]! * Math.min(1, state[o + 11]! * 2),
        );
      }
    },
  };
};

const DEEP = 0.82;
/** A portcullis of oak with ice on it, and the paper windmill that draws it up. */
export const portcullis: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const still = new Model();
  const back = -0.75;
  const each = level.gates.map((g) => {
    const m = new Model();
    const r = g.w / 2;
    for (const z of [-DEEP, DEEP])
      for (const x of [-r + 0.11, 0, r - 0.11]) {
        slab(m, p.oak, [x - 0.11, x + 0.11], [0.32, g.h], [z - 0.09, z + 0.09], 0.025);
        m.round(p.iron).lathe(
          [
            [0, 0],
            [0.32, 0.12],
            [0.44, 0.13],
            [0.45, 0.09],
          ],
          8,
          [x, 0, z],
          "y",
        );
      }
    for (const x of [-r + 0.05, r - 0.05])
      for (let k = 1; k < 4; k++)
        slab(
          m,
          p.oak,
          [x - 0.07, x + 0.07],
          [0.35, g.h],
          [-DEEP + (2 * DEEP * k) / 4 - 0.1, -DEEP + (2 * DEEP * k) / 4 + 0.1],
          0.02,
        );
    for (let y = 0.7, k = 0; y < g.h; y += 0.92, k++) {
      slab(m, p.dark, [-r - 0.02, r + 0.02], [y - 0.1, y + 0.1], [-DEEP - 0.1, DEEP + 0.12], 0.025);
      for (const x of [-r + 0.11, 0, r - 0.11])
        ball(m.round(p.iron), [x, y, DEEP + 0.13], [0.055, 0.055, 0.035], 8);
      fringe(m, p, [-r, y - 0.1, DEEP + 0.12], [r, y - 0.1, DEEP + 0.12], k, 0.4, 0.17);
      ball(m.round(p.snow), [0, y + 0.1, DEEP + 0.06], [r, 0.05, 0.1], 10, 0.8);
    }
    const foot = level.ledges.reduce(
      (top, l) => (g.wx > l.x && g.wx < l.x + l.w && l.y < g.wy ? Math.max(top, l.y) : top),
      ground(level, g.wx, g.wy, g.wy - 1.3),
    );
    limb(
      still.round(p.oak),
      [
        [g.wx, foot - 0.05, back - 0.12],
        [g.wx, g.wy + 0.12, back - 0.12],
      ],
      [0.09, 0.07],
      10,
    );
    ball(still.round(p.snow), [g.wx, foot + 0.02, back - 0.1], [0.3, 0.14, 0.25], 12);
    // The cord goes over a roller on the wall.
    const eye: V3 = [g.x - 1.35, g.y + g.h + 0.5, -1.5];
    limb(
      still.round(p.rope),
      [
        [g.wx, g.wy, back - 0.16],
        [(g.wx + eye[0]) / 2, (g.wy + eye[1]) / 2 - 0.35, -1.2],
        eye,
        [g.x, g.y + g.h + 0.6, -1.4],
      ],
      () => 0.035,
      6,
    );
    for (const z of [-0.07, 0.07])
      ball(still.round(p.brass), [eye[0], eye[1], eye[2] + z], [0.19, 0.19, 0.03], 18);
    limb(still.round(p.iron), [eye, [g.x - 0.9, eye[1] + 0.25, eye[2]]], [0.05, 0.05], 7);
    return { g, slot: kit.mover(m), angle: 0, speed: 0 };
  });
  kit.place(still);
  const mill = new Model();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    sheet(
      mill.round(k % 2 ? p.enamelCream : p.enamelRed),
      6,
      6,
      (u, v): V3 => {
        const turn = a + v * (0.72 - 0.1 * u);
        const q = (0.1 + 0.72 * u) * (1 - 0.13 * v * v * u);
        return [Math.cos(turn) * q, Math.sin(turn) * q, 0.02 + 0.24 * u * Math.sin(v * 1.6) ** 1.5];
      },
      true,
    );
  }
  ball(mill.round(p.brass), [0, 0, 0.09], [0.12, 0.12, 0.09], 16);
  const mills = kit.mover(mill, each.length);
  const { effects } = kit.engine;
  return {
    show({ kind, x, y }) {
      if (kind !== "wheel") return;
      for (let i = 0; i < 8; i++)
        effects.emit(0, x, y, 0.1, Math.cos(i * 0.785) * 3, Math.sin(i * 0.785) * 3, 0.4, 1);
    },
    update(dt, time) {
      const { state: s } = world;
      for (let i = 0; i < each.length; i++) {
        const e = each[i]!;
        const { g, slot } = e;
        const since = s[at.gates + i]!;
        const t = since === 0 ? 0 : (s[S.tick]! - since) / 60;
        const wanted = since === 0 ? 0.5 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle -= e.speed * dt;
        if (Math.abs(g.x - s[S.x]!) > SEEN + 5) {
          kit.hide(slot);
          kit.hide(mills + i);
          continue;
        }
        kit.put(mills + i, g.wx, g.wy, back + 0.06, 0.24, -0.06, e.angle);
        const k = Math.min(1, t);
        const up = k * k * (3 - 2 * k) * (g.h + 0.1);
        const shake = t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0;
        kit.put(slot, g.x + g.w / 2 + shake, g.y + up, 0);
        // The ice on it cracks off.
        if (dt > 0 && t > 0 && t < 0.9)
          effects.emit(2, g.x + g.w / 2, g.y + g.h, 0.8, 0, -0.5, 0.4, 24 * dt);
      }
    },
  };
};
