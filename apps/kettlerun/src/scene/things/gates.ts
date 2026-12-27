/** Doors that a pinwheel draws up. */
import type { V3 } from "@vektor/shell";
import type { Gate, Level } from "../../core/level";
import { S } from "../../core/world";
import { ball, sheet, turned } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "./types";

const TAU = Math.PI * 2;
/** Half the depth of a gate, and where its wheel stands. */
const DEEP = 0.75;
const BACK = -0.62;

/** A level with a door of its own brings it in `Theme.parts`. */
const LOOK: Partial<Record<Level["id"], "garden" | "roof">> = { garden: "garden", roof: "roof" };

/** Its origin is the middle of its foot. */
function door(kit: Kit, { w, h }: Gate, look: "garden" | "cellar" | "roof"): Model {
  const { stuff } = kit;
  const model = new Model();
  const r = w / 2;
  const iron = stuff.of("metal", 0x45403c, { metallic: 0.7, roughness: 1, tiling: 0.8 });
  const rivet = (x: number, y: number, z: number, size = 0.04): void =>
    ball(model.round(iron), [x, y, z], [size, size, size * 0.6], 9);
  if (look === "garden") {
    const wood = stuff.of("board", 0x9a6a42, { tiling: 0.5 });
    const other = stuff.of("board", 0x84583a, { tiling: 0.5 });
    for (let k = 0; k < 3; k++) {
      const wide = r / 3;
      const x = -r + wide * (2 * k + 1);
      model
        .flat(k % 2 ? other : wood)
        .box([x, h / 2 + 0.01 * k, k === 1 ? 0.012 : 0], [wide - 0.008, h / 2 - 0.02, DEEP], 0.025);
    }
    for (const t of [0.09, 0.5, 0.91]) {
      model.flat(iron).box([0, h * t, 0], [r + 0.015, 0.13, DEEP + 0.035], 0.015);
      for (const x of [-0.3, 0, 0.3]) rivet(x, h * t, DEEP + 0.045);
    }
    // A ring to pull at.
    const ring = Array.from({ length: 21 }, (_, i): V3 => {
      const a = (i / 20) * TAU;
      return [Math.sin(a) * 0.17, h * 0.33 + Math.cos(a) * 0.17, DEEP + 0.07];
    });
    limb(model.round(iron), ring, () => 0.028);
    rivet(0, h * 0.33 + 0.17, DEEP + 0.05, 0.065);
  } else if (look === "cellar") {
    for (const z of [-DEEP + 0.1, DEEP - 0.1])
      for (let k = 0; k < 4; k++) {
        const x = -r + 0.07 + (k * (w - 0.14)) / 3;
        limb(
          model.round(iron),
          [
            [x, 0.0, z],
            [x, 0.14, z],
            [x, h / 2, z],
            [x, h - 0.02, z],
          ],
          [0.012, 0.055, 0.055, 0.055],
          9,
        );
      }
    for (let k = 0; k < 6; k++) {
      const y = 0.35 + (k * (h - 0.6)) / 5;
      model.flat(iron).box([0, y, 0], [r + 0.01, 0.055, DEEP + 0.01], 0.012);
      for (let q = 0; q < 4; q++) rivet(-r + 0.07 + (q * (w - 0.14)) / 3, y, DEEP + 0.02, 0.045);
    }
  } else {
    // Slats of zinc, rolled at their lower edges.
    const zinc = stuff.of("metal", 0xa9b2b6, { metallic: 0.75, roughness: 1, tiling: 0.6 });
    const n = 15;
    const long = h / n;
    for (let k = 0; k < n; k++)
      for (const face of [-1, 1])
        sheet(model.round(zinc), 1, 8, (u, v): V3 => {
          const out = DEEP + 0.075 * Math.sin(v * Math.PI) ** 0.7 - 0.03 * v;
          return [(u * 2 - 1) * r * face, k * long + v * long, out * face];
        });
    for (const side of [-1, 1])
      model.flat(zinc).box([side * (r - 0.03), h / 2, 0], [0.028, h / 2, DEEP], 0.01);
    model.flat(iron).box([0, 0.09, 0], [r + 0.012, 0.09, DEEP + 0.07], 0.02);
    for (const x of [-0.25, 0.25]) rivet(x, 0.09, DEEP + 0.08, 0.05);
  }
  return model;
}

function pinwheel(kit: Kit): Model {
  const { stuff } = kit;
  const model = new Model();
  const colours = [
    stuff.of("enamel", 0xd8361f, { clearcoat: 0.6 }),
    stuff.of("enamel", 0xf4e7c8, { clearcoat: 0.6 }),
  ];
  const brass = stuff.plain({ baseColor: [0.85, 0.58, 0.24], roughness: 0.25, metallic: 1 });
  const VANES = 8;
  for (let k = 0; k < VANES; k++) {
    const a = (k / VANES) * TAU;
    // Tin, cut in and curled over, so that it scoops the wind.
    sheet(
      model.round(colours[k % 2]!),
      6,
      6,
      (u, v): V3 => {
        const turn = a + v * (0.72 - 0.1 * u);
        const q = (0.1 + 0.68 * u) * (1 - 0.13 * v * v * u);
        return [Math.cos(turn) * q, Math.sin(turn) * q, 0.02 + 0.24 * u * Math.sin(v * 1.6) ** 1.5];
      },
      true,
    );
  }
  ball(model.round(brass), [0, 0, 0.09], [0.11, 0.11, 0.08], 16);
  ball(model.round(brass), [0, 0, 0.17], [0.045, 0.045, 0.045], 10);
  return model;
}

export const gates: Make = (kit, world) => {
  const { level, at } = world;
  const { stuff, engine } = kit;
  const iron = stuff.of("metal", 0x45403c, { metallic: 0.7, roughness: 1, tiling: 0.8 });
  const brass = stuff.plain({ baseColor: [0.85, 0.58, 0.24], roughness: 0.25, metallic: 1 });
  const wood = stuff.of("board", 0xc89a66, { tiling: 0.6 });
  const cord = stuff.plain({ baseColor: [0.75, 0.6, 0.36], roughness: 0.9 });
  const still = new Model();
  const each = level.gates.map((g) => {
    const { wx, wy, x, y, w, h } = g;
    const foot = ground(level, wx, wy, wy - 1.3);
    // Ledges carry it, too.
    const low = level.ledges.reduce(
      (top, l) => (wx > l.x && wx < l.x + l.w && l.y < wy ? Math.max(top, l.y) : top),
      foot,
    );
    limb(
      still.round(wood),
      [
        [wx, low - (level.id === "roof" ? 0.8 : 0.02), BACK - 0.1],
        [wx + 0.015, (low + wy) / 2, BACK - 0.1],
        [wx, wy + 0.1, BACK - 0.1],
      ],
      [0.062, 0.055, 0.048],
      10,
    );
    if (level.id !== "roof")
      turned(
        still.round(iron),
        [wx, low, BACK - 0.1],
        [
          [0, 0.24],
          [0.045, 0.23],
          [0.07, 0.1],
          [0.16, 0.075],
          [0.17, 0.05],
        ],
        20,
      );
    // The cord: from the drum behind the wheel over a pulley to the head of the gate.
    const over = level.solids.find(
      (s) => x > s.x - 0.01 && x < s.x + s.w && Math.abs(s.y - (y + h)) < 0.6,
    );
    const eye: V3 = [(over?.x ?? x) - 0.16, y + h + 0.12, 0.35];
    const from: V3 = [wx, wy, BACK - 0.05];
    const path = Array.from({ length: 17 }, (_, i): V3 => {
      const t = i / 16;
      return [
        from[0] + (eye[0] - from[0]) * t,
        from[1] + (eye[1] - from[1]) * t - 0.3 * Math.sin(t * Math.PI) * (1 - t * 0.3),
        from[2] + (eye[2] - from[2]) * t,
      ];
    });
    limb(still.round(cord), path, () => 0.021, 6);
    limb(
      still.round(cord),
      [eye, [x + w * 0.3, y + h + 0.02, 0.45], [x + w * 0.5, y + h - 0.12, DEEP + 0.03]],
      () => 0.021,
      6,
    );
    for (const z of [-0.05, 0.05])
      ball(still.round(brass), [eye[0], eye[1] - 0.02, eye[2] + z], [0.12, 0.12, 0.022], 18);
    limb(
      still.round(iron),
      [
        [eye[0], eye[1] - 0.02, eye[2] - 0.12],
        [eye[0], eye[1] - 0.02, eye[2] + 0.12],
      ],
      [0.03, 0.03],
    );
    limb(
      still.round(iron),
      [
        [eye[0], eye[1] - 0.02, eye[2] - 0.1],
        [eye[0] + 0.1, eye[1] + 0.14, eye[2] - 0.1],
        [eye[0] + 0.4, eye[1] + 0.16, eye[2] - 0.1],
      ],
      [0.034, 0.034, 0.034],
    );
    return { g, slot: kit.mover(door(kit, g, LOOK[level.id] ?? "cellar")), angle: 0, speed: 0 };
  });
  if (each.length > 0) kit.place(still);
  const wheels = each.length > 0 ? kit.mover(pinwheel(kit), each.length) : 0;

  return {
    show({ kind, x, y }) {
      if (kind !== "wheel") return;
      for (let i = 0; i < 8; i++)
        engine.effects.emit(0, x, y, 0.1, Math.cos(i * 0.785) * 3, Math.sin(i * 0.785) * 3, 0.4, 1);
    },
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      each.forEach((e, i) => {
        const { g, slot } = e;
        const since = s[at.gates + i]!;
        const t = since === 0 ? 0 : (s[S.tick]! - since) / 60;
        // Fast at first, then the wind plays with it; before that it only trembles.
        const wanted = since === 0 ? 0.5 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle -= e.speed * dt;
        if (Math.abs(g.x - kx) > SEEN + 5) {
          kit.hide(slot);
          kit.hide(wheels + i);
          return;
        }
        kit.put(wheels + i, g.wx, g.wy, BACK + 0.06, 0.24, -0.06, e.angle);
        const k = Math.min(1, t);
        const up = k * k * (3 - 2 * k) * (g.h - 0.14);
        const shake = t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0;
        kit.put(slot, g.x + g.w / 2 + shake, g.y + up, 0);
        if (dt > 0 && t > 0 && t < 0.9)
          engine.effects.emit(0, g.x + g.w / 2, g.y + up, 0.6, 0, -0.5, 0.4, 14 * dt);
      });
    },
  };
};
