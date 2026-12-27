/** What gives way, throws, snaps and slides in the glasshouse. */
import type { V3 } from "@vektor/shell";
import { S, type World } from "../../core/world";
import { ball, sheet, turned } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { smooth as ease } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb, smooth, spike } from "../foes/shape";
import { pots as usualPots } from "../things/pots";
import { type Make, SEEN } from "../things/types";
import { Grown, heart, oval, ribbon } from "./leaf";
import { createStock, DEEP } from "./stock";

const TAU = Math.PI * 2;

/** Pots of clay, as in the garden. */
export const pots: Make = (kit, world) =>
  usualPots(
    kit,
    Object.create(world, { level: { value: { ...world.level, id: "garden" } } }) as World,
  );

/** Pale leaves with a green rim that sink under a kettle. */
export const pads: Make = (kit, world) => {
  const { level, at } = world;
  const s = createStock(kit);
  const slots = level.pads.map((p, i) => {
    const model = new Grown();
    const luck = random(i * 37 + 9);
    const half = p.w / 2;
    const way = i % 2 ? 1 : -1;
    const seat = (grow: number, drop: number) => ({
      at: [-way * half * (0.84 + 0.1 * grow), -drop, 0] as V3,
      way: [way, 0, 0] as V3,
      face: [0, 1, 0.16] as V3,
      long: p.w * (0.9 + 0.08 * grow),
      wide: 1.12 + 0.2 * grow,
      droop: 0.03,
      lobe: 0.1,
    });
    heart(model, s.rim, seat(1, 0.035), 1.4);
    heart(model, s.give, seat(0, 0), 1.4);
    const deep = -9 - p.y;
    const lean = (luck() - 0.5) * 2.2;
    const joint: V3 = [-way * half * 0.7, -0.05, 0];
    const stem = smooth<V3>(
      [
        joint,
        [joint[0] - way * 0.1, -0.5, -0.2],
        [joint[0] + lean * 0.2, -2.2, -0.8],
        [lean * 0.7, -5, -1.1],
        [lean, deep, -1.2],
      ],
      6,
    );
    limb(model.round(s.stalk), stem.toReversed(), (t) => 0.14 - 0.06 * t, 9);
    limb(
      model.round(s.stalk),
      [stem[4]!, [-way * half * 0.2, -0.42, -0.2], [way * half * 0.25, -0.08, 0]],
      [0.07, 0.06, 0.03],
      7,
    );
    for (let k = 0; k < 4; k++) {
      const q = 0.045 + luck() * 0.045;
      ball(
        model.round(s.bead),
        [(luck() - 0.5) * half, q * 0.4 - 0.05, 0.3 + luck() * 0.4],
        [q, q * 0.6, q],
        9,
      );
    }
    return kit.mover(model);
  });
  return {
    update(_, time) {
      const { state } = world;
      const kx = state[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const p = level.pads[i]!;
        const x = p.x + p.w / 2;
        if (Math.abs(x - kx) > SEEN) {
          kit.hide(slots[i]!);
          continue;
        }
        const warned = Math.min(1, state[at.pads + i * 2]! / 50);
        const shake = warned < 1 ? warned * warned * 0.022 * Math.sin(time * 38) : 0;
        const stood = state[S.on] === 100 + i ? (kx - x) / p.w : 0;
        kit.put(
          slots[i]!,
          x,
          p.y - world.sunk(i),
          0,
          0,
          0.01 * Math.sin(time * 1.1 + i * 2),
          shake - stood * 0.04,
        );
      }
    },
  };
};

/** Fat buds, shut tight: they squash and throw. */
export const springs: Make = (kit, world) => {
  const { level } = world;
  const all = level.springs ?? [];
  const s = createStock(kit);
  const petal = s.petal;
  const inner = s.petalPale;
  const still = new Grown();
  const highs = all.map(({ x, y, w }) => {
    const foot = ground(level, x + w / 2, y - 0.5, DEEP);
    return y - foot > 2 ? 1.15 : y - foot;
  });
  const slots = all.map(({ x, y, w }, i) => {
    const model = new Grown();
    const [r, h] = [w / 2, highs[i]!];
    // One petal laid over the next, all turned the same way, closed in a whorl.
    const side = (a: number, v: number, out: number): V3 => {
      const q = Math.sin(Math.PI * (0.2 + 0.8 * v) ** 0.95) ** 0.62;
      const rad = r * (0.98 * q + 0.03) * (1 + out);
      const top = h * (1 - (1 - Math.min(1, v * 1.04)) ** 1.75);
      const turn = a + v * v * 0.9;
      return [Math.sin(turn) * rad, top, Math.cos(turn) * rad];
    };
    turned(
      model.round(s.orchid),
      [0, 0, 0],
      Array.from({ length: 11 }, (_, k): [number, number] => {
        const [px, py, pz] = side(0, k / 10, -0.03);
        return [py - 0.015, Math.hypot(px, pz)];
      }),
      30,
    );
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      const wide = 0.5;
      const rows = Array.from({ length: 12 }, (_, j) =>
        Array.from({ length: 9 }, (__, q): V3 => {
          const [u, v] = [q / 8, j / 11];
          const c = u * 2 - 1;
          const span = wide * (1 - 0.5 * v ** 3) * (0.75 + 0.25 * Math.sin(v * 3));
          return side(a + c * span, v, 0.012 + 0.05 * u + 0.05 * Math.max(0, 1 - c * c));
        }),
      );
      model.sheet(k % 3 === 1 ? inner : petal, rows, (q, j) => [q / 8, 1 - j / 11], [
        Math.sin(a),
        0.3,
        Math.cos(a),
      ]);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      const path = Array.from({ length: 6 }, (_, j): V3 => {
        const v = (j / 5) * 0.42;
        const p = side(a, v, 0.08 + (j === 5 ? 0.12 : 0));
        return [p[0], p[1] - 0.02, p[2]];
      });
      ribbon(model, s.lime, path, [Math.sin(a), 0.2, Math.cos(a)], 0.3, oval, { cup: -0.2 });
    }
    // What bears it stands still.
    const cx = x + w / 2;
    const foot = y - h;
    const on = ground(level, cx, y - 0.5, DEEP);
    if (foot - on > 1) {
      limb(
        still.round(s.stalk),
        smooth<V3>(
          [
            [cx + 0.7, on, -1.6],
            [cx + 0.35, on + (foot - on) * 0.5, -1.2],
            [cx, foot - 1, -0.15],
            [cx, foot + 0.12, 0],
          ],
          6,
        ),
        (t) => 0.3 - 0.06 * t,
        12,
      );
      ball(still.round(s.stalk), [cx, foot + 0.02, 0], [0.42, 0.16, 0.42], 16);
      for (const q of [-1, 1])
        ribbon(
          still,
          s.green,
          Array.from({ length: 8 }, (_, k): V3 => {
            const t = k / 7;
            return [cx + q * 2.6 * t, foot - 2.1 + 2.2 * t * (1 - t) + 0.6 * t, -0.5 - 0.5 * t];
          }),
          [0, 1, 0.5],
          0.5,
          oval,
          { cup: 0.3 },
        );
    } else
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + 0.2;
        ribbon(
          still,
          k % 2 ? s.green : s.lime,
          Array.from({ length: 6 }, (_, j): V3 => {
            const t = j / 5;
            const q = r * 0.6 + 0.85 * t;
            return [
              cx + Math.sin(a) * q,
              foot + 0.05 + 0.22 * Math.sin(t * 2.6),
              Math.cos(a) * q * 0.8,
            ];
          }),
          [0, 1, 0.2],
          0.26,
          oval,
          { cup: 0.3 },
        );
      }
    return kit.mover(model, 1, true, 60);
  });
  if (all.length > 0) kit.place(still);
  const since = new Float32Array(all.length).fill(9);
  const { effects } = kit.engine;
  return {
    show({ kind, x, y, n }) {
      if (kind !== "spring") return;
      since[n] = 0;
      for (let k = 0; k < 10; k++)
        effects.emit(2, x, y, 0.1, Math.sin(k * 2.4) * 3, 4 + (k % 3), Math.cos(k * 2.4) * 2, 1);
    },
    update(dt, time) {
      for (let i = 0; i < all.length; i++) {
        const { x, y, w } = all[i]!;
        const t = (since[i]! += dt);
        if (Math.abs(world.state[S.x]! - x) > SEEN + 2) {
          kit.hide(slots[i]!);
          continue;
        }
        const swing = -0.5 * Math.exp(-5 * t) * Math.cos(t * 24);
        const breath = 0.012 * Math.sin(time * 2.2 + i);
        const tall = 1 + swing + breath;
        kit.put(
          slots[i]!,
          x + w / 2,
          y - highs[i]!,
          0,
          0,
          0,
          0,
          1 - swing * 0.45,
          tall,
          1 - swing * 0.45,
        );
      }
    },
  };
};

const HINGE = { y: 0.3, z: -0.86 } as const;
/** Seconds before it opens in which one is warned. */
const WARN = 0.6;

/** Big snapping plants: shut they stand behind the way, open their red jaw lies across it. */
export const thorns: Make = (kit, world) => {
  const { level } = world;
  const s = createStock(kit);
  const skin = kit.stuff.of("clay", 0x86b04a, { tiling: 0.5, roughness: 0.6 });
  const throat = kit.stuff.plain({
    baseColor: [0.75, 0.025, 0.045],
    roughness: 0.28,
    clearcoat: 0.8,
  });
  const lip = kit.stuff.plain({ baseColor: [0.9, 0.42, 0.1], roughness: 0.45, clearcoat: 0.3 });
  const tooth = kit.stuff.plain({ baseColor: [0.93, 0.88, 0.66], roughness: 0.35, clearcoat: 0.4 });
  const still = new Grown();
  /** A jaw that stands on its hinge; its hollow side looks back (`face` -1) or ahead (1). */
  const jaw = (w: number, face: number, shift: number): Model => {
    const model = new Model();
    const [half, high, deep] = [w / 2 - 0.06, 1.62, face < 0 ? 0.2 : 0.4];
    const point = (u: number, v: number, off: number): V3 => {
      const round = (1 - Math.abs(u) ** 2.6) ** 0.5;
      const y = high * v * (0.3 + 0.7 * round);
      const x = u * half * (0.62 + 0.38 * Math.sin(Math.min(1, v * 1.5) * 1.57));
      const bulge =
        deep * Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.03)) ** 0.8 * (1 - u * u * 0.75);
      return [x, y, -face * (bulge + off)];
    };
    const skinned = (m: typeof skin, off: number, out: number): void => {
      const rows = Array.from({ length: 11 }, (_, j) =>
        Array.from({ length: 19 }, (__, i) => point((i / 18) * 2 - 1, j / 10, off)),
      );
      model.round(m).grid(out > 0 ? rows : rows.toReversed());
    };
    skinned(skin, 0.055, -face);
    skinned(throat, 0, face);
    const rim = Array.from({ length: 27 }, (_, i): V3 => point((i / 26) * 1.98 - 0.99, 1, 0.027));
    limb(model.round(lip), rim, () => 0.062, 7);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const u = ((i + shift) / n) * 1.9 - 0.92;
      const p = point(u, 1, 0.03);
      const lean = u * 0.32;
      const long = 0.42 + 0.16 * (1 - u * u);
      limb(
        model.round(tooth),
        [
          p,
          [p[0] + lean * 0.5, p[1] + long * 0.5, p[2] + face * (face < 0 ? 0.24 : 0.05)],
          [p[0] + lean * 0.8, p[1] + long * 0.72, p[2] + face * (face < 0 ? 0.62 : 0.22)],
        ],
        [0.055, 0.036, 0.004],
        6,
      );
    }
    // Hairs that feel, and beads of nectar.
    for (const [u, v] of [
      [-0.4, 0.45],
      [0.4, 0.45],
      [0, 0.62],
    ] as const) {
      const p = point(u, v, 0);
      spike(model.round(lip), p, [p[0], p[1] + 0.05, p[2] + face * 0.24], 0.022, 5);
    }
    return model;
  };
  const each = level.thorns.map((t, i) => {
    const cx = t.x + t.w / 2;
    const luck = random(i * 13 + 5);
    limb(
      still.round(s.stalk),
      [
        [cx - 0.5, t.y - 0.1, HINGE.z - 0.9],
        [cx - 0.3, t.y + 0.22, HINGE.z - 0.5],
        [cx, t.y + 0.2, HINGE.z],
      ],
      [0.14, 0.17, 0.16],
      10,
    );
    for (const side of [-1, 1])
      limb(
        still.round(skin),
        [
          [cx + side * 0.1, t.y + 0.16, HINGE.z],
          [cx + side * (t.w / 2 - 0.3), t.y + 0.2, HINGE.z],
          [cx + side * (t.w / 2 - 0.12), t.y + 0.16, HINGE.z],
        ],
        [0.17, 0.13, 0.04],
        10,
      );
    for (let k = 0; k < 8; k++) {
      const a = Math.PI * (0.55 + (k / 7) * 0.9);
      const long = 1.2 + luck() * 0.7;
      ribbon(
        still,
        k % 3 ? s.green : s.lime,
        Array.from({ length: 7 }, (_, j): V3 => {
          const q = j / 6;
          return [
            cx + Math.sin(a) * long * q * 1.15,
            t.y + 0.05 + 0.2 * Math.sin(q * 2.7),
            HINGE.z - 0.75 + Math.cos(a) * long * q,
          ];
        }),
        [0, 1, 0.3],
        0.24,
        oval,
        { cup: 0.35 },
      );
    }
    return { front: kit.mover(jaw(t.w, -1, 0.2)), back: kit.mover(jaw(t.w, 1, 0.7)), cx };
  });
  if (each.length > 0) kit.place(still);
  return {
    update(_, time) {
      const { state } = world;
      const now = state[S.tick]! / 60;
      for (let i = 0; i < each.length; i++) {
        const t = level.thorns[i]!;
        const { front, back, cx } = each[i]!;
        if (Math.abs(cx - state[S.x]!) > SEEN) {
          kit.hide(front);
          kit.hide(back);
          continue;
        }
        let open = 1;
        let shiver = 0;
        if (t.beat && !world.bites(i)) {
          const at = ((now + (t.lead ?? 0)) % (t.beat * 2)) - t.beat;
          const left = t.beat - at;
          const warned = ease(WARN, 0.1, left);
          open = Math.max(1 - at / 0.18, 0.2 * warned, 1 - left / 0.07);
          shiver = warned * 0.055 * Math.sin(time * 52);
        }
        const o = Math.max(0, Math.min(1, open));
        const breath = 0.02 * Math.sin(time * 1.7 + i * 2);
        kit.put(
          front,
          cx,
          t.y + HINGE.y,
          HINGE.z + 0.03,
          0,
          -0.2 + 1.66 * o + breath * o + shiver,
          shiver * 0.6,
        );
        kit.put(
          back,
          cx,
          t.y + HINGE.y,
          HINGE.z - 0.03,
          0,
          -0.34 - 0.22 * o - shiver,
          shiver * 0.5,
        );
      }
    },
  };
};

const DEPTH = 0.75;
/** A narrow glasshouse door of iron that a wheel draws up. */
export const gates: Make = (kit, world) => {
  const { level, at } = world;
  const { stuff, engine } = kit;
  const s = createStock(kit);
  const teal = stuff.of("enamel", 0x1f7f86, { clearcoat: 0.6 });
  const cream = stuff.of("enamel", 0xf6e6c4, { clearcoat: 0.6 });
  const still = new Model();
  const each = level.gates.map((g) => {
    const door = new Model();
    const [r, h] = [g.w / 2, g.h];
    const m = door.flat(s.white);
    for (const z of [-DEPTH + 0.07, DEPTH - 0.07])
      for (const x of [-r + 0.09, r - 0.09]) m.box([x, h / 2, z], [0.09, h / 2 - 0.01, 0.07], 0.02);
    for (const y of [0.14, h * 0.5, h - 0.14]) m.box([0, y, 0], [r, 0.14, DEPTH], 0.025);
    // Slats, one over the other, in the colour of the wheel that lifts them.
    const slats = 15;
    for (let k = 0; k < slats; k++) {
      const y = 0.3 + ((h - 0.6) * (k + 0.5)) / slats;
      if (Math.abs(y - h * 0.5) < 0.15) continue;
      door.flat(k % 5 === 2 ? cream : teal).prism(
        [
          [-DEPTH + 0.1, 0.02],
          [DEPTH - 0.1, -0.2],
          [DEPTH - 0.06, -0.15],
          [-DEPTH + 0.14, 0.07],
        ],
        [0, y + 0.08, 0],
        [0, 0, 1],
        [0, 1, 0],
        r - 0.08,
      );
      door.flat(k % 5 === 2 ? cream : teal).box([0, y, DEPTH - 0.12], [r - 0.12, 0.15, 0.03], 0.02);
    }
    ball(door.round(s.brass), [r - 0.12, h * 0.42, DEPTH + 0.08], [0.09, 0.09, 0.09], 12);
    // The wheel's post, and the chain from its drum to the head of the door.
    const low = level.ledges.reduce(
      (top, l) => (g.wx > l.x && g.wx < l.x + l.w && l.y < g.wy ? Math.max(top, l.y) : top),
      ground(level, g.wx, g.wy, g.wy - 1.3),
    );
    const z = -0.72;
    turned(
      still.round(s.white),
      [g.wx, low, z],
      [
        [0, 0.3],
        [0.06, 0.29],
        [0.12, 0.14],
        [0.2, 0.09],
        [g.wy - low - 0.2, 0.07],
        [g.wy - low - 0.15, 0.13],
        [g.wy - low + 0.15, 0.13],
        [g.wy - low + 0.17, 0],
      ],
      16,
    );
    const over = level.solids.find((q) => g.x > q.x && g.x < q.x + q.w && q.y >= g.y + g.h - 0.6);
    const eye: V3 = [(over?.x ?? g.x) - 0.2, g.y + h + 1.1, 0.2];
    const chain = Array.from({ length: 21 }, (_, i): V3 => {
      const t = i / 20;
      return [
        g.wx + (eye[0] - g.wx) * t,
        g.wy + (eye[1] - g.wy) * t - 0.55 * Math.sin(t * Math.PI),
        z + (eye[2] - z) * t,
      ];
    });
    limb(still.round(s.brass), chain, () => 0.03, 6);
    limb(still.round(s.brass), [eye, [eye[0] + 0.35, eye[1] - 0.1, eye[2]]], [0.03, 0.03], 6);
    ball(still.round(s.brass), eye, [0.17, 0.17, 0.06], 16);
    return { g, slot: kit.mover(door), angle: 0, speed: 0 };
  });
  if (each.length > 0) kit.place(still);
  const wheel = new Model();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    sheet(
      wheel.round(k % 2 ? cream : teal),
      6,
      6,
      (u, v): V3 => {
        const turn = a + v * (0.72 - 0.1 * u);
        const q = (0.1 + 0.7 * u) * (1 - 0.13 * v * v * u);
        return [Math.cos(turn) * q, Math.sin(turn) * q, 0.02 + 0.24 * u * Math.sin(v * 1.6) ** 1.5];
      },
      true,
    );
  }
  limb(
    wheel.round(s.brass),
    Array.from({ length: 33 }, (_, i): V3 => {
      const a = (i / 32) * TAU;
      return [Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.06];
    }),
    () => 0.045,
    7,
  );
  ball(wheel.round(s.brass), [0, 0, 0.1], [0.13, 0.13, 0.1], 16);
  const wheels = each.length > 0 ? kit.mover(wheel, each.length) : 0;
  return {
    show({ kind, x, y }) {
      if (kind !== "wheel") return;
      for (let i = 0; i < 8; i++)
        engine.effects.emit(0, x, y, 0.1, Math.cos(i * 0.785) * 3, Math.sin(i * 0.785) * 3, 0.4, 1);
    },
    update(dt, time) {
      const { state } = world;
      for (let i = 0; i < each.length; i++) {
        const e = each[i]!;
        const { g, slot } = e;
        const since = state[at.gates + i]!;
        const t = since === 0 ? 0 : (state[S.tick]! - since) / 60;
        const wanted = since === 0 ? 0.5 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle -= e.speed * dt;
        if (Math.abs(g.x - state[S.x]!) > SEEN + 5) {
          kit.hide(slot);
          kit.hide(wheels + i);
          continue;
        }
        kit.put(wheels + i, g.wx, g.wy, -0.55, 0.24, -0.06, e.angle);
        const k = Math.min(1, t);
        const shake = t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0;
        kit.put(slot, g.x + g.w / 2 + shake, g.y + k * k * (3 - 2 * k) * (g.h - 0.14), 0);
      }
    },
  };
};
