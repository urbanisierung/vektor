/** What moves under the kettle: boats that rock, pallets on the hook of a crane, buoys. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Mover } from "../../core/level";
import { S } from "../../core/world";
import { ball, sheet } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import {
  chain,
  coil,
  createPalette,
  lantern,
  type Palette,
  planksOf,
  SEA,
  slab,
  strands,
  TAU,
} from "./plan";

const DEPTH = 3.3;

/** The middle of its deck is the origin. `way`: where its bow is. */
function boat(p: Palette, w: number, way: number, seed: number): Model {
  const m = new Model();
  const r = dice(seed + 3);
  const long = w / 2 + 0.55;
  const breadth = (x: number): number =>
    1.42 * Math.max(0, 1 - Math.abs(x / long) ** 4.5) ** 0.55 + 0.04;
  const rise = (x: number): number => 0.2 * Math.max(0, (Math.abs(x) - w / 2 + 0.1) / 0.6) ** 1.4;
  const paint = [p.oxblood, p.bottle, p.blue, p.oxblood, p.bottle][seed % 5]!;
  const strakes = 8;
  const at = (x: number, v: number, lip: number): V3 => [
    x * (1 - 0.13 * v * v),
    rise(x) - 0.05 - DEPTH * v,
    breadth(x) * Math.max(0, 1 - v ** 3.4) ** 0.5 + lip,
  ];
  for (let k = 0; k < strakes; k++) {
    const [a, b] = [k / strakes, (k + 1) / strakes];
    const material = k === 0 ? p.white : k < 4 ? paint : p.copper;
    // Each plank stands out over the next one, as such boats are built.
    for (const side of [1, -1])
      sheet(m.round(material), 26, 2, (u, t) => {
        const x = (u * 2 - 1) * long * side;
        const q = at(x, b + (a - b) * t, 0.055 * (1 - t) + 0.01);
        return [q[0], q[1], q[2] * side];
      });
  }
  // Deck and rail, a post at the bow.
  const n = Math.round(w / 0.44);
  for (let i = 0; i < n; i++) {
    const [a, b] = [-w / 2 + (w * i) / n, -w / 2 + (w * (i + 1)) / n];
    const z = Math.min(1.24, Math.min(breadth(a), breadth(b)) - 0.05);
    slab(m, p.deck, [a + 0.01, b - 0.01], [-0.13, -r(0, 0.01)], [-z, z], 0.02);
  }
  for (const side of [1, -1])
    limb(
      m.round(p.batten),
      Array.from({ length: 27 }, (_, i): V3 => {
        const x = ((i / 26) * 2 - 1) * long;
        return [x, rise(x) - 0.03, side * (breadth(x) + 0.02)];
      }),
      () => 0.075,
      8,
    );
  limb(
    m.round(p.batten),
    [
      [way * (long - 0.35), -1.8, 0],
      [way * (long + 0.02), -0.6, 0],
      [way * (long + 0.05), 0.36, 0],
    ],
    [0.1, 0.11, 0.08],
    8,
  );
  // At the back edge: oars, a coil, what was caught.
  for (const [z, d] of [
    [-1.02, 0],
    [-0.88, 0.18],
  ] as const)
    limb(
      m.round(p.batten),
      [
        [-w * 0.3 + d, 0.07, z],
        [w * 0.28 + d, 0.09, z],
      ],
      () => 0.045,
      7,
    );
  coil(m, p, [way * w * 0.3, 0, -0.85], 0.27, 3);
  // Its lantern on a crook at the stern.
  const x = -way * (w / 2 - 0.35);
  limb(
    m.round(p.iron),
    [
      [x, -0.1, -0.98],
      [x, 1.7, -0.98],
      [x + way * 0.08, 1.98, -0.98],
      [x + way * 0.32, 2.06, -0.98],
      [x + way * 0.5, 1.95, -0.98],
    ],
    () => 0.04,
    7,
  );
  lantern(m, p, [x + way * 0.5, 1.92, -0.98], 0.95);
  // Two fenders, made fast to the rail.
  for (const q of [-0.26, 0.24])
    ball(m.round(p.net), [q * w, -0.72, breadth(q * w) + 0.14], [0.19, 0.42, 0.17], 12, 0.8);
  strands(
    m,
    p,
    26,
    (d) => {
      const s = d(-0.85, 0.85) * long;
      const v = 0.62 + 0.1 * d();
      const q = at(s, v, 0.07);
      return q;
    },
    seed,
  );
  return m;
}

/** Slings come together at the hook; the chain goes up out of the picture. Its origin is the middle of its top. */
function pallet(p: Palette, w: number): Model {
  const m = new Model();
  planksOf(m, p.batten, [-w / 2, w / 2], 0, [-1.05, 1.05], 9, 0.5);
  for (const z of [-0.8, 0.8])
    slab(m, p.slat, [-w / 2 + 0.04, w / 2 - 0.04], [-0.36, -0.14], [z - 0.12, z + 0.12], 0.025);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
    slab(m, p.iron, [x - 0.045, x + 0.045], [-0.38, 0.004], [-1.07, 1.07], 0.02);
  const hook = 5.4;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      limb(
        m.round(p.rope),
        [
          [sx * (w / 2 - 0.05), -0.2, sz * 1.12],
          [sx * (w / 2 - 0.05), 0.1, sz * 1.1],
          [sx * 0.05, hook - 0.32, sz * 0.05],
        ],
        () => 0.04,
        6,
      );
  limb(
    m.round(p.iron),
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = -2.3 + (i / 12) * 4.5;
      return [Math.sin(a) * 0.24, hook - 0.12 - Math.cos(a) * 0.24, 0];
    }),
    (t) => 0.05 + 0.05 * Math.sin(t * 3),
    9,
  );
  ball(m.round(p.oxblood), [0, hook + 0.5, 0], [0.34, 0.44, 0.26], 16, 0.7);
  ball(m.round(p.brass), [0, hook + 0.5, 0.25], [0.12, 0.12, 0.05], 12);
  chain(m, p, [0, hook + 11, 0], 10.1, 1.25);
  lantern(m, p, [0, -0.4, 0], 0.8);
  return m;
}

/** Instead of springs, of which this level has none: draws the movers itself, because they tilt and carry light. */
export const afloat: Make = (kit, world) => {
  const { level } = world;
  const p = createPalette(kit);
  const { lights } = kit.engine;
  const each = level.movers.map((m: Mover, i) => {
    const floats = m.stuff === "boat";
    const way = i % 2 ? -1 : 1;
    return {
      m,
      floats,
      slot: kit.mover(floats ? boat(p, m.w, way, i) : pallet(p, m.w)),
      lx: floats ? -way * (m.w / 2 - 0.85) : 0,
      ly: floats ? 1.5 : -1.1,
      light:
        addLight(lights, {
          kind: LightKind.point,
          position: [m.x, m.y, 0],
          direction: [0, 1, 0],
          color: [13, 6.6, 2.3],
          range: 9,
        }) * LIGHT_FLOATS,
    };
  });
  return {
    update(_dt, time) {
      const tick = world.state[S.tick]!;
      const kx = world.state[S.x]!;
      for (let i = 0; i < each.length; i++) {
        const { m, slot, floats, light, lx, ly } = each[i]!;
        const x = world.moverX(i, tick) + m.w / 2;
        const y = world.moverY(i, tick);
        lights.data[light] = x + lx;
        lights.data[light + 1] = y + ly;
        lights.data[light + 2] = floats ? -0.7 : 0.5;
        if (Math.abs(x - kx) > SEEN + 6) {
          kit.hide(slot);
          continue;
        }
        const beat = (time * TAU) / m.period + i;
        if (floats) kit.put(slot, x, y, 0, 0, 0.05 * Math.sin(beat * 0.8), 0.011 * Math.sin(beat));
        else kit.put(slot, x, y, 0, 0.03 * Math.sin(time * 0.7 + i), 0, 0);
      }
    },
  };
};

/** Marks of the fairway, flat on top, that go under when one stands on them. */
export const buoys: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const { stuff, engine } = kit;
  const red = stuff.of("metal", 0xe0402c, { metallic: 0, clearcoat: 0.5, roughness: 0.9 });
  const green = stuff.of("metal", 0x2f9a6a, { metallic: 0, clearcoat: 0.5, roughness: 0.9 });
  const cream = stuff.of("metal", 0xf2e8d0, { metallic: 0, clearcoat: 0.5, roughness: 0.9 });
  const slots = level.pads.map((pad, i) => {
    const m = new Model();
    const r = pad.w / 2;
    const paint = i % 2 ? green : red;
    const foot = SEA - pad.y - 2.2;
    const sea = SEA - pad.y;
    const lathe = (
      material: Palette["core"],
      profile: readonly (readonly [number, number])[],
    ): void => m.round(material).lathe(profile, 40, [0, 0, 0], "y");
    lathe(p.weed, [
      [foot, r * 0.5],
      [sea - 0.4, r * 1.04],
      [sea + 0.12, r * 1.05],
    ]);
    // Bands of colour between sea and rim.
    const bands = [sea + 0.12, sea * 0.62, sea * 0.34, -0.2];
    for (let k = 0; k < 3; k++)
      lathe(k === 1 ? cream : paint, [
        [bands[k]!, r * (k === 0 ? 1.05 : 0.97)],
        [bands[k]! + 0.03, r * 0.97],
        [bands[k + 1]!, r * 0.97],
      ]);
    lathe(paint, [
      [-0.24, r * 0.97],
      [-0.22, r + 0.02],
      [-0.04, r + 0.02],
      [0, r - 0.03],
      [-0.012, r - 0.1],
      [-0.012, 0],
    ]);
    lathe(cream, [
      [-0.011, r * 0.72],
      [0.004, r * 0.7],
      [0.004, r * 0.56],
      [-0.011, r * 0.54],
    ]);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU;
      ball(
        m.round(paint),
        [Math.sin(a) * (r + 0.02), -0.13, Math.cos(a) * (r + 0.02)],
        [0.035, 0.035, 0.035],
        6,
      );
    }
    // A glass that throws light back, grips upright on both sides of it.
    ball(m.round(i % 2 ? p.green : p.red), [0, sea * 0.17, r * 0.97], [0.15, 0.1, 0.07], 12);
    for (const a of [-0.95, 0.95])
      limb(
        m.round(p.iron),
        [0, 0.12, 0.88, 1].map((t): V3 => {
          const out = r * 0.97 + (t === 0 || t === 1 ? 0 : 0.14);
          return [Math.sin(a) * out, sea * (0.36 + 0.24 * t), Math.cos(a) * out];
        }),
        () => 0.045,
        7,
      );
    strands(
      m,
      p,
      40,
      (d) => {
        const a = d(-1.7, 1.7);
        return [Math.sin(a) * r * 1.05, sea + d(0, 0.34), Math.cos(a) * r * 1.05];
      },
      i + 40,
    );
    return kit.mover(m);
  });
  return {
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const pad = level.pads[i]!;
        const x = pad.x + pad.w / 2;
        if (Math.abs(x - kx) > SEEN) {
          kit.hide(slots[i]!);
          continue;
        }
        // Trembles while it is stood on, the more the nearer it is to going down.
        const warned = Math.min(1, s[at.pads + i * 2]! / 50);
        const shake = warned < 1 ? warned * warned * 0.022 * Math.sin(time * 38) : 0;
        const stood = s[S.on] === 100 + i ? (kx - x) / pad.w : 0;
        const sway = 0.02 * Math.sin(time * 1.1 + i * 2);
        const down = world.sunk(i);
        kit.put(
          slots[i]!,
          x,
          pad.y - down,
          0,
          0,
          sway,
          0.012 * Math.sin(time * 1.4 + i) + shake - stood * 0.04,
        );
        if (dt > 0 && down > 0.36 && down < 3.9)
          for (const side of [-1, 1])
            engine.effects.emit(2, x + side * 1.1, SEA + 0.1, 0.8, side * 2.2, 2.4, 0.8, 20 * dt);
      }
    },
  };
};
