/** What this level has in its own way: a shutter of clockwork, saws of steel, jars of oil, the clockmaker's burner. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, sheet, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { gear } from "./gears";
import { chain, createPalette, hoop, knob, type P2, type Palette, slab, TAU } from "./plan";

/** Half the depth of the shutter. */
const DOOR = 0.78;

/** Its origin is the middle of its foot: plates of brass on oak, a rack up its edge. */
function shutter(p: Palette, w: number, h: number): Model {
  const model = new Model();
  const r = w / 2;
  slab(model, p.dark, [-r + 0.05, r - 0.05], [0.02, h], [-DOOR, DOOR], 0.03);
  slab(model, p.brass, [-r, r], [0, 0.42], [-DOOR - 0.05, DOOR + 0.06], 0.05);
  slab(model, p.brass, [-r, r], [h - 0.3, h - 0.02], [-DOOR - 0.05, DOOR + 0.06], 0.04);
  for (const s of [-1, 1])
    slab(
      model,
      p.brass,
      [s * (r - 0.09) - 0.09, s * (r - 0.09) + 0.09],
      [0.42, h - 0.3],
      [-DOOR - 0.04, DOOR + 0.05],
      0.03,
    );
  const n = Math.floor((h - 0.9) / 0.26);
  for (let i = 0; i < n; i++) {
    // The teeth of the rack: they look at whoever comes from the left.
    const y = 0.5 + i * 0.26;
    model.flat(p.steel).prism(
      [
        [-r - 0.09, y + 0.05],
        [-r, y],
        [-r, y + 0.2],
        [-r - 0.09, y + 0.15],
      ],
      [0, 0, DOOR - 0.3],
      [1, 0, 0],
      [0, 1, 0],
      0.2,
    );
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.9 + (i * (h - 1.7)) / 3;
    knob(
      model,
      p.gold,
      [0, y],
      [
        [DOOR, 0.2],
        [DOOR + 0.07, 0.19],
        [DOOR + 0.09, 0.12],
        [DOOR + 0.09, 0.05],
        [DOOR + 0.1, 0],
      ],
      18,
    );
    if (i < 3)
      slab(
        model,
        p.old,
        [-0.05, 0.05],
        [y + 0.26, y + (h - 1.7) / 3 - 0.26],
        [DOOR, DOOR + 0.05],
        0.015,
      );
  }
  for (const y of [0.21, h - 0.16])
    for (const x of [-0.28, 0, 0.28])
      knob(
        model,
        p.steel,
        [x, y],
        [
          [DOOR + 0.05, 0.06],
          [DOOR + 0.1, 0.05],
          [DOOR + 0.11, 0],
        ],
        8,
      );
  return model;
}

/** A fly: sails of red enamel on a hub of brass. */
function fly(kit: Kit, p: Palette): Model {
  const model = new Model();
  const red = kit.stuff.of("enamel", 0xd8361f, { clearcoat: 0.6 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    sheet(
      model.round(red),
      5,
      5,
      (u, v): V3 => {
        const [q, t] = [0.2 + 0.56 * u, a + (v - 0.5) * (0.72 - 0.12 * u)];
        return [Math.cos(t) * q, Math.sin(t) * q, 0.05 + 0.16 * (v - 0.5) * u];
      },
      true,
    );
    model.round(p.gold).pipe(
      [
        [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.07],
        [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.07],
      ],
      0.022,
      6,
    );
  }
  hoop(model, p.gold, [0, 0], [0.76, 0.81], [0.03, 0.11], 40);
  knob(
    model,
    p.gold,
    [0, 0],
    [
      [0, 0.16],
      [0.14, 0.16],
      [0.18, 0.1],
      [0.26, 0.07],
      [0.3, 0],
    ],
    16,
  );
  return model;
}

export const gates: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const still = new Model();
  const each = level.gates.map((g) => {
    const { wx, wy, x, y, w, h } = g;
    const low = level.ledges.reduce(
      (top, l) => (wx > l.x && wx < l.x + l.w && l.y < wy ? Math.max(top, l.y) : top),
      ground(level, wx, wy, wy - 1.3),
    );
    // A stand of brass for the fly, with the wheel that winds the chain.
    turned(
      still.round(p.brass),
      [wx, low, -0.8],
      [
        [0, 0.34],
        [0.06, 0.33],
        [0.1, 0.16],
        [0.2, 0.09],
        [wy - low + 0.05, 0.075],
        [wy - low + 0.1, 0],
      ],
      18,
    );
    const small = new Model();
    gear(small, 18, 0.055, { rim: p.brass, hub: p.gold, spokes: 5, half: 0.05 });
    const top = y + h;
    const drum: V3 = [wx, wy, -0.74];
    const eye: V3 = [x - 2.1, top + 0.6, -0.4];
    limb(
      still.round(p.iron),
      Array.from({ length: 15 }, (_, i): V3 => {
        const t = i / 14;
        return [
          drum[0] + (eye[0] - drum[0]) * t,
          drum[1] + (eye[1] - drum[1]) * t - 0.35 * Math.sin(t * Math.PI),
          drum[2] + (eye[2] - drum[2]) * t,
        ];
      }),
      () => 0.028,
      6,
    );
    knob(
      still,
      p.brass,
      [eye[0], eye[1] - 0.1],
      [
        [-0.5, 0.17],
        [-0.3, 0.17],
        [-0.28, 0],
      ],
      18,
    );
    // Rails of iron that the shutter runs on; behind it only, or it would seem shut for ever.
    for (const z of [-DOOR - 0.12])
      for (const s of [0, 1])
        slab(still, p.iron, [x + s * w - 0.05, x + s * w + 0.05], [y, top], [z - 0.04, z + 0.04]);
    return { g, slot: kit.mover(shutter(p, w, h)), cog: kit.mover(small), angle: 0, speed: 0 };
  });
  if (each.length > 0) kit.place(still);
  const flies = each.length > 0 ? kit.mover(fly(kit, p), each.length) : 0;
  const { effects } = kit.engine;
  return {
    show({ kind, x, y }) {
      if (kind !== "wheel") return;
      for (let i = 0; i < 8; i++)
        effects.emit(0, x, y, 0.1, Math.cos(i * 0.785) * 3, Math.sin(i * 0.785) * 3, 0.4, 1);
    },
    update(dt, time) {
      const { state: s } = world;
      each.forEach((e, i) => {
        const { g } = e;
        const since = s[at.gates + i]!;
        const t = since === 0 ? 0 : (s[S.tick]! - since) / 60;
        const wanted = since === 0 ? 0.5 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle = (e.angle - e.speed * dt) % TAU;
        if (Math.abs(g.x - s[S.x]!) > SEEN + 5) {
          for (const slot of [e.slot, e.cog, flies + i]) kit.hide(slot);
          return;
        }
        kit.put(flies + i, g.wx, g.wy, -0.6, 0.2, -0.05, e.angle);
        kit.put(e.cog, g.wx, g.wy, -0.98, 0, 0, e.angle);
        const k = Math.min(1, t);
        // It comes up in steps, tooth by tooth.
        const steps = 9;
        const up =
          Math.min(1, (Math.floor(k * steps) + Math.min(1, ((k * steps) % 1) * 2)) / steps) *
          (g.h - 0.14);
        kit.put(
          e.slot,
          g.x + g.w / 2 + (t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0),
          g.y + up,
          0,
        );
        if (dt > 0 && t > 0 && t < 0.9)
          effects.emit(1, g.x, g.y + up + 0.5, 0.7, -1.5, 1.5, 0.6, 20 * dt);
      });
    },
  };
};

/** Ratchets on edge, one behind the other, sharp and wet with oil. */
export const thorns: Make = (kit, { level }) => {
  const p = createPalette(kit);
  const blade = kit.stuff.plain({ baseColor: [0.62, 0.64, 0.66], roughness: 0.22, metallic: 0.75 });
  const oil = kit.stuff.plain({ baseColor: [0.012, 0.009, 0.006], roughness: 0.06, clearcoat: 1 });
  const red = kit.stuff.of("enamel", 0xb8301c, { clearcoat: 0.5 });
  const model = new Model();
  for (const box of level.thorns) {
    const [l, h] = [box.x + 0.06, box.x + box.w - 0.06];
    slab(model, red, [l, h], [box.y, box.y + 0.17], [-1.25, 1.3], 0.04);
    slab(model, p.iron, [l - 0.05, h + 0.05], [box.y, box.y + 0.06], [-1.35, 1.42], 0.02);
    const n = Math.round((h - l) / 0.42);
    const step = (h - l) / n;
    for (let row = 0; row < 5; row++) {
      const z = -1 + row * 0.52;
      const tall = box.h - 0.02 - 0.09 * (row % 2);
      for (let i = 0; i < n; i++) {
        const x = l + step * i + (row % 2 ? step * 0.4 : 0);
        if (x + step > h + 0.03) continue;
        const [y0, y1] = [box.y + 0.15, box.y + tall];
        // Dark at the foot, bright where it cuts.
        const mid = y0 + (y1 - y0) * 0.45;
        const at = (t: number): [number, number] => [
          x + step * 0.72 * t + 0.02,
          x + step - 0.03 - step * 0.02 * t,
        ];
        const [a, b] = [at(0), at(0.45)];
        model.flat(p.iron).prism(
          [
            [a[0], y0],
            [a[1], y0],
            [b[1], mid],
            [b[0], mid],
          ],
          [0, 0, z],
          [1, 0, 0],
          [0, 1, 0],
          0.075,
        );
        const tip = x + step * 0.86;
        for (const s of [-1, 1]) {
          model.flat(blade).face(
            [
              [b[0], mid, z + s * 0.075],
              [b[1], mid, z + s * 0.075],
              [tip, y1, z],
            ],
            [0, 0.1, s],
          );
          model.flat(blade).face(
            [
              [s < 0 ? b[0] : b[1], mid, z - 0.075],
              [s < 0 ? b[0] : b[1], mid, z + 0.075],
              [tip, y1, z],
            ],
            [s, 0.2, 0],
          );
        }
      }
    }
    const r = random(Math.round(box.x));
    for (let i = 0; i < 4; i++) {
      const q = 0.16 + 0.2 * r();
      ball(
        model.round(oil),
        [l + 0.4 + r() * (box.w - 0.8), box.y + 0.17, -0.7 + 1.9 * r()],
        [q, 0.022, q * 0.7],
        14,
      );
    }
  }
  if (model.parts.size > 0) kit.place(model);
  return { update() {} };
};

/** A jar of oil with a lid of brass and a label without words. */
function jar(kit: Kit, p: Palette, w: number, h: number): Model {
  const model = new Model();
  const r = w / 2;
  const glass = kit.stuff.plain({ baseColor: [0.95, 0.8, 0.5], roughness: 0.05, opacity: 0.2 });
  const oil = kit.stuff.plain({
    baseColor: [0.62, 0.27, 0.03],
    roughness: 0.12,
    clearcoat: 1,
    emissive: [0.42, 0.17, 0.02],
  });
  const profile = (d: number): P2[] => [
    [d, 0],
    [d, r * 0.86 - d],
    [0.06 + d, r * 0.97 - d],
    [h * 0.3, r - d],
    [h * 0.66, r - d],
    [h * 0.8, r * 0.9 - d],
    [h * 0.86, r * 0.78 - d],
  ];
  turned(model.round(glass), [0, 0, 0], profile(0), 40);
  turned(
    model.round(oil),
    [0, 0, 0],
    [...profile(0.05).slice(0, 4), [h * 0.64, r - 0.05], [h * 0.645, r - 0.1], [h * 0.64, 0]],
    36,
  );
  turned(
    model.round(p.brass),
    [0, 0, 0],
    [
      [h * 0.84, r * 0.78],
      [h * 0.85, r * 0.86],
      [h - 0.07, r * 0.86],
      [h - 0.02, r * 0.82],
      [h, r * 0.76],
      [h, 0],
    ],
    40,
  );
  for (const y of [h * 0.88, h * 0.93])
    turned(
      model.round(p.gold),
      [0, 0, 0],
      [
        [y - 0.015, r * 0.85],
        [y, r * 0.885],
        [y + 0.015, r * 0.85],
      ],
      40,
    );
  const paper = kit.stuff.of("clay", 0xeadfbe, { roughness: 0.9 });
  const label = (material: typeof paper, [u0, u1]: P2, [v0, v1]: P2, out: number): void =>
    sheet(model.round(material), 10, 2, (u, v): V3 => {
      const a = u0 + (u1 - u0) * u;
      return [Math.sin(a) * (r + out), h * (v0 + (v1 - v0) * v), Math.cos(a) * (r + out)];
    });
  label(paper, [-0.62, 0.62], [0.24, 0.6], 0.008);
  label(p.gold, [-0.56, 0.56], [0.55, 0.565], 0.013);
  label(p.gold, [-0.56, 0.56], [0.275, 0.29], 0.013);
  // A drop, drawn: what is in it.
  turned(
    model.round(oil),
    [0, h * 0.34, r + 0.005],
    [
      [0, 0],
      [0.03, 0.085],
      [0.09, 0.1],
      [0.17, 0.06],
      [0.27, 0],
    ],
    14,
  );
  return model;
}

const [PIECES, EACH, LIE, STATE] = [3, 6, 6, 12] as const;
export const pots: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const slots = level.pots.map((q) => kit.mover(jar(kit, p, q.w, q.h)));
  const glass = kit.stuff.plain({ baseColor: [0.85, 0.5, 0.12], roughness: 0.05, opacity: 0.55 });
  const shard = (k: number): Model => {
    const model = new Model();
    const r = random(k * 7 + 3);
    const rim = Array.from({ length: 5 }, (_, i): V3 => {
      const a = (i / 5) * TAU;
      const q = 0.16 + 0.2 * r();
      return [Math.cos(a) * q, Math.sin(a) * q, 0.06 * Math.cos(a)];
    });
    for (let i = 0; i < 5; i++) {
      const [a, b] = [rim[i]!, rim[(i + 1) % 5]!];
      model.flat(glass).tri([0, 0, 0.05], a, b);
      model.flat(glass).tri([0, 0, 0.02], b, a);
    }
    return model;
  };
  const first = Array.from({ length: PIECES }, (_, k) => kit.mover(shard(k), EACH))[0]!;
  const COUNT = PIECES * EACH;
  const state = new Float32Array(COUNT * STATE);
  const luck = random(123);
  const { effects } = kit.engine;
  return {
    show({ kind, x, y, n }) {
      if (kind !== "crash") return;
      const q = level.pots[n]!;
      const way = Math.sign(world.state[S.vx]!) * 2.2;
      for (let i = 0; i < COUNT; i++) {
        const [a, o, f] = [i * 2.4, i * STATE, 0.35 + 0.65 * luck()];
        state[o] = x + Math.sin(a) * q.w * 0.42;
        state[o + 1] = q.y + 0.15 + luck() * (q.h - 0.2);
        state[o + 2] = Math.cos(a) * q.w * 0.42;
        state[o + 3] = Math.sin(a) * 4.4 * f + way;
        state[o + 4] = 3 + luck() * 6;
        state[o + 5] = Math.cos(a) * 2.4 * f;
        state[o + 6] = a;
        state[o + 7] = luck() * 6;
        state[o + 8] = (luck() - 0.5) * 20;
        state[o + 9] = LIE + luck();
        state[o + 10] = 0.7 + luck() * 0.8;
      }
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        effects.emit(2, x, y, 0.2, Math.sin(a) * 3, 4.5, Math.cos(a) * 2, 2);
      }
    },
    update(dt) {
      const { state: s } = world;
      for (let i = 0; i < slots.length; i++) {
        const q = level.pots[i]!;
        if (s[at.pots + i] !== 0 || Math.abs(q.x - s[S.x]!) > SEEN) kit.hide(slots[i]!);
        else kit.put(slots[i]!, q.x + q.w / 2, q.y, 0, 0.12);
      }
      for (let i = 0; i < COUNT; i++) {
        const o = i * STATE;
        if (state[o + 9]! <= 0) {
          kit.hide(first + i);
          continue;
        }
        state[o + 9]! -= dt;
        state[o + 4]! -= 24 * dt;
        const before = state[o + 1]!;
        for (let c = 0; c < 3; c++) state[o + c]! += state[o + 3 + c]! * dt;
        state[o + 7]! += state[o + 8]! * dt;
        const floor = ground(level, state[o]!, before + 0.1, -99) + 0.05;
        if (state[o + 4]! < 0 && state[o + 1]! < floor) {
          state[o + 1] = floor;
          state[o + 4]! *= -0.25;
          state[o + 3]! *= 0.4;
          state[o + 5]! *= 0.4;
          state[o + 8] = 0;
          state[o + 7] = -Math.PI / 2 + 0.16 * Math.sin(i * 7);
        }
        kit.put(
          first + i,
          state[o]!,
          state[o + 1]!,
          state[o + 2]!,
          state[o + 6]!,
          state[o + 7]!,
          0,
          state[o + 10]! * Math.min(1, state[o + 9]! * 2),
        );
      }
    },
  };
};

/** A burner for spirit, sunk into the stone, under an arch of brass with a bell that rings when the kettle is there. */
export const stove: Make = (kit, world) => {
  const [x, y] = world.level.goal;
  const { stuff } = kit;
  const p = createPalette(kit);
  const still = new Model();
  turned(
    still.round(p.brass),
    [x, y, 0],
    [
      [-0.02, 1.08],
      [0.035, 1.05],
      [0.05, 1],
      [0.03, 0.95],
      [0.006, 0.86],
      [0.006, 0],
    ],
    56,
  );
  turned(
    still.round(p.gold),
    [x, y, 0],
    [
      [0.004, 0.76],
      [0.05, 0.73],
      [0.055, 0.66],
      [0.05, 0.6],
      [0.004, 0.57],
    ],
    48,
  );
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    limb(
      still.round(p.steel),
      [
        [x + c * 0.15, y + 0.035, s * 0.15],
        [x + c * 0.98, y + 0.045, s * 0.98],
        [x + c * 1.03, y - 0.02, s * 1.03],
      ],
      () => 0.032,
    );
  }
  // The flask it drinks from, on a foot behind, and its pipe.
  const [bx, bz] = [x + 2, -1.7];
  turned(
    still.round(p.brass),
    [bx, y, bz],
    [
      [0, 0.42],
      [0.05, 0.42],
      [0.1, 0.14],
      [0.55, 0.1],
      [0.62, 0.3],
      [0.66, 0.32],
    ],
    24,
  );
  turned(
    still.round(
      stuff.plain({
        baseColor: [0.1, 0.018, 0.16],
        roughness: 0.05,
        clearcoat: 1,
        emissive: [0.015, 0.003, 0.03],
      }),
    ),
    [bx, y, bz],
    [
      [0.66, 0.3],
      [0.8, 0.5],
      [1.1, 0.6],
      [1.35, 0.52],
      [1.36, 0],
    ],
    28,
  );
  turned(
    still.round(p.brass),
    [bx, y, bz],
    [
      [1.3, 0.55],
      [1.36, 0.56],
      [1.42, 0.5],
      [1.54, 0.24],
      [1.66, 0.16],
      [1.86, 0.15],
    ],
    28,
  );
  ball(still.round(p.gold), [bx, y + 1.92, bz], [0.17, 0.13, 0.17], 14);
  limb(
    still.round(p.old),
    [
      [bx - 0.06, y + 0.4, bz],
      [bx - 0.4, y + 0.36, bz + 0.1],
      [bx - 0.7, y + 0.1, bz + 0.5],
      [x + 0.95, y + 0.04, -0.4],
    ],
    () => 0.045,
    9,
  );
  // The arch.
  const [half, foot, rise] = [1.75, 2.9, 1.5];
  for (const s of [-1, 1])
    turned(
      still.round(p.brass),
      [x + s * half, y, -1.05],
      [
        [0, 0.24],
        [0.1, 0.24],
        [0.16, 0.12],
        [0.3, 0.08],
        [foot - 0.1, 0.07],
        [foot, 0.13],
        [foot + 0.08, 0.07],
      ],
      16,
    );
  still.round(p.brass).pipe(
    Array.from({ length: 25 }, (_, i): V3 => {
      const a = Math.PI * (1 - i / 24);
      return [x + Math.cos(a) * half, y + foot + Math.sin(a) * rise, -1.05];
    }),
    0.075,
    10,
  );
  for (const s of [-1, 1]) {
    // Scrolls that hold it.
    still.round(p.gold).pipe(
      Array.from({ length: 22 }, (_, i): V3 => {
        const t = i / 21;
        const a = -Math.PI / 2 + t * 7;
        const q = 0.42 * (1 - t * 0.8);
        return [x + s * (half - 0.52 + Math.cos(a) * q), y + foot + 0.2 + Math.sin(a) * q, -1.05];
      }),
      0.032,
      6,
    );
  }
  chain(still, p.gold, [x, y + foot + rise, -1.05], 0.3, 0.5);
  kit.place(still);

  const bell = new Model();
  turned(
    bell.round(p.gold),
    [0, -0.66, 0],
    [
      [0, 0.4],
      [0.03, 0.42],
      [0.1, 0.36],
      [0.26, 0.28],
      [0.48, 0.22],
      [0.58, 0.14],
      [0.62, 0],
    ],
    28,
  );
  turned(
    bell.round(p.old),
    [0, -0.66, 0],
    [
      [0.5, 0],
      [0.4, 0.18],
      [0.1, 0.33],
      [0, 0.4],
    ],
    28,
  );
  ball(bell.round(p.iron), [0, -0.68, 0], [0.08, 0.1, 0.08], 12);
  const ringing = kit.mover(bell);

  const burning = (r: number, g: number, b: number) =>
    stuff.plain({ baseColor: [0, 0, 0], roughness: 2, opacity: 0.3, emissive: [r, g, b] });
  const [blue, tip] = [burning(0.16, 0.5, 2.6), burning(2.6, 1.1, 0.4)];
  const halves = [0, 1].map((side) => {
    const model = new Model();
    for (let k = side; k < 28; k += 2) {
      const a = (k / 28) * TAU;
      const at: V3 = [Math.cos(a) * 0.72, 0.045, Math.sin(a) * 0.72];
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
        [at[0] * 1.03, 0.17, at[2] * 1.03],
        [
          [0, 0.014],
          [0.05, 0.026],
          [0.17, 0],
        ],
        6,
      );
    }
    return kit.mover(model, 1, false);
  });
  const { lights } = kit.engine;
  const o =
    addLight(lights, {
      kind: LightKind.point,
      position: [x, y + 0.5, 0.95],
      direction: [0, -1, 0],
      color: [2.6, 1.8, 2.2],
      range: 5.5,
    }) *
      LIGHT_FLOATS +
    4;
  let [high, rings] = [1, 0];
  return {
    update(dt, time) {
      const { state: s } = world;
      if (Math.abs(s[S.x]! - x) > SEEN + 4) {
        for (const slot of halves) kit.hide(slot);
        kit.hide(ringing);
        return;
      }
      const done = s[S.done]! > 0;
      high += ((done ? 1.9 : 1) - high) * (1 - Math.exp(-4 * dt));
      rings += ((done ? 1 : 0) - rings) * (1 - Math.exp(-(done ? 9 : 2) * dt));
      halves.forEach((slot, i) => {
        const f = 1 + 0.13 * Math.sin(time * 17 + i * 2.6) + 0.08 * Math.sin(time * 41 + i);
        kit.put(slot, x, y, 0, 0.02 * Math.sin(time * 13 + i), 0, 0, 1, f * high, 1);
      });
      kit.put(
        ringing,
        x,
        y + foot + rise - 0.28,
        -1.05,
        0,
        0,
        0.05 * Math.sin(time * 1.7) + 0.6 * rings * Math.sin(time * 11),
      );
      const warm = high * (1 + 0.06 * Math.sin(time * 19));
      lights.data[o] = 2.6 * warm;
      lights.data[o + 1] = 1.8 * warm;
      lights.data[o + 2] = 2.2 * warm;
    },
  };
};
