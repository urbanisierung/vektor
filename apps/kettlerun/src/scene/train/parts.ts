/** What this train has in its own way: valves that blow off, gangways, churns, a door of iron, the fire on the boiler. */
import { addLight, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { S } from "../../core/world";
import { ball, sheet, turned } from "../../look/forms";
import { Model, random } from "../../look/kit";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { gallows, jib, ringOf } from "./carriers";
import { BIG, living } from "./engine";
import { PUFF } from "./light";
import { createPalette, hoop, knob, type P2, type Palette, slab, SPEED, TAU } from "./plan";

/** One unit up from the origin: chains and ropes that get longer. */
function strand(p: Palette, links: boolean): Model {
  const m = new Model();
  if (!links) {
    m.round(p.iron).pipe(
      [
        [0, 0, 0],
        [0, 1, 0],
      ],
      0.045,
      7,
    );
    return m;
  }
  for (let i = 0; i < 6; i++)
    ball(
      m.round(p.iron),
      [0, (i + 0.5) / 6, 0],
      [i % 2 ? 0.035 : 0.06, 0.1, i % 2 ? 0.06 : 0.035],
      7,
    );
  return m;
}

/** Boards over the couplings. They hold for a moment, then the chains run out. */
export const gangways: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const still = new Model();
  gallows(still, p, level);
  kit.place(still);
  const boards = level.pads.map(({ w }) => {
    const m = new Model();
    const n = Math.round(w / 0.4);
    for (let i = 0; i < n; i++) {
      const [a, b] = [-w / 2 + (w * i) / n, -w / 2 + (w * (i + 1)) / n];
      slab(m, i % 2 ? p.deck : p.batten, [a + 0.02, b - 0.02], [-0.12, 0], [-1.15, 1.15], 0.025);
    }
    // Red edges say that it is not to be trusted.
    for (const z of [-1.2, 1.2]) {
      slab(m, p.wine, [-w / 2, w / 2], [-0.2, 0.012], [z - 0.07, z + 0.07], 0.03);
      for (let x = -w / 2 + 0.2; x < w / 2; x += 0.5)
        slab(m, p.cream, [x, x + 0.22], [-0.14, -0.05], [z - 0.075, z + 0.077], 0.01);
    }
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05])
      slab(m, p.brass, [x - 0.06, x + 0.06], [-0.2, 0.012], [-1.2, 1.2], 0.03);
    // The spring under it.
    limb(
      m.round(p.steel),
      Array.from({ length: 61 }, (_, i): V3 => {
        const a = (i / 60) * TAU * 5;
        const r = 0.34 - 0.1 * (i / 60);
        return [Math.sin(a) * r, -0.2 - (i / 60) * 1.05, Math.cos(a) * r];
      }),
      () => 0.045,
      6,
    );
    return kit.mover(m);
  });
  const chains = kit.mover(strand(p, true), Math.max(1, level.pads.length * 4));
  const hooks = level.movers.flatMap((m, i) => (m.stuff === "hook" ? [i] : []));
  const ropes = kit.mover(strand(p, false), Math.max(1, hooks.length));
  return {
    update(_dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < boards.length; i++) {
        const { x, y, w } = level.pads[i]!;
        const c = x + w / 2;
        if (Math.abs(c - kx) > SEEN) {
          kit.hide(boards[i]!);
          for (let k = 0; k < 4; k++) kit.hide(chains + i * 4 + k);
          continue;
        }
        const warned = Math.min(1, s[at.pads + i * 2]! / 50);
        const shake = warned < 1 ? warned * warned * 0.02 * Math.sin(time * 41) : 0;
        const stood = s[S.on] === 100 + i ? (kx - c) / w : 0;
        const top = y - world.sunk(i);
        const roll = shake - stood * 0.03 + 0.004 * Math.sin(time * 2.9 + i);
        kit.put(boards[i]!, c, top, 0, 0, 0, roll);
        for (let k = 0; k < 4; k++) {
          const side = k % 2 ? 1 : -1;
          const z = k < 2 ? 1.28 : -1.28;
          const [ax, ay] = [c + side * (w / 2 + 0.75), y - 0.05];
          const [bx, by] = [c + side * (w / 2 - 0.05), top - 0.05 + side * (w / 2) * roll];
          const [dx, dy] = [bx - ax, by - ay];
          kit.put(
            chains + i * 4 + k,
            ax,
            ay,
            z,
            0,
            0,
            Math.atan2(-dx, dy),
            1,
            Math.hypot(dx, dy),
            1,
          );
        }
      }
      for (let k = 0; k < hooks.length; k++) {
        const i = hooks[k]!;
        const m = level.movers[i]!;
        const low = world.moverY(i, s[S.tick]!) + ringOf;
        kit.put(ropes + k, m.x + m.w / 2, low, 0, 0, 0, 0, 1, jib(m) - low, 1);
      }
    },
  };
};

/** Seconds in which a valve says that it will blow. */
const WARNS = 0.5;
const PUFFS = 13;

/** Steam that comes out of the roof in a jet as large as the rules say. */
export const valves: Make = (kit, world) => {
  const { level } = world;
  const { stuff, engine } = kit;
  const { effects } = engine;
  const p = createPalette(kit);
  const still = new Model();
  for (const { x, y, w } of level.thorns) {
    const c = x + w / 2;
    const at: V3 = [c, y, 0];
    turned(
      still.round(p.brass),
      at,
      [
        [-0.12, 0.92],
        [0.03, 0.9],
        [0.055, 0.86],
        [0.06, 0.7],
        [0.03, 0.66],
      ],
      36,
    );
    turned(
      still.round(p.soot),
      at,
      [
        [0.03, 0.66],
        [0.005, 0.6],
        [0.005, 0],
      ],
      28,
    );
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.2;
      ball(
        still.round(p.steel),
        [c + Math.sin(a) * 0.79, y + 0.06, Math.cos(a) * 0.79],
        [0.05, 0.03, 0.05],
        7,
      );
    }
    // The pipe that feeds it, with a tap of red.
    limb(
      still.round(p.copper),
      [
        [c, y - 0.1, -0.8],
        [c, y + 0.2, -1.05],
        [c + 0.1, y + 0.3, -1.3],
        [c + 1, y + 0.3, -1.32],
        [c + 1.3, y + 0.14, -1.34],
        [c + 1.34, y - 0.3, -1.36],
      ],
      () => 0.12,
      10,
    );
    hoop(still, p.red, [c + 0.55, y + 0.62], [0.13, 0.2], [-1.36, -1.29], 20);
    still.round(p.steel).pipe(
      [
        [c + 0.55, y + 0.35, -1.32],
        [c + 0.55, y + 0.6, -1.32],
      ],
      0.04,
      6,
    );
  }
  kit.place(still);

  const n = level.thorns.length;
  // Six leaves that close it like an iris; they stand up when it blows.
  const leaf = new Model();
  leaf.flat(p.brass).prism(
    [
      [-0.33, 0.6],
      [0, 0],
      [0.33, 0.6],
      [0.14, 0.66],
      [-0.14, 0.66],
    ],
    [0, 0, 0],
    [1, 0, 0],
    [0, 0, 1],
    0.018,
  );
  const leaves = kit.mover(leaf, n * 6);
  const ring = new Model();
  turned(
    ring.round(stuff.glow(8, 1.1, 0.16)),
    [0, 0, 0],
    [
      [0.055, 0.72],
      [0.085, 0.7],
      [0.085, 0.64],
      [0.05, 0.62],
    ],
    32,
  );
  const rings = kit.mover(ring, n, false);
  // The body of the jet: soft lumps that shoot up one after the other, and grow on their way.
  const puff = new Model();
  for (const [r, opacity] of [
    [1, 0.1],
    [0.8, 0.16],
    [0.56, 0.24],
  ] as const)
    ball(
      puff.round(
        stuff.plain({
          baseColor: [0.86, 0.9, 1],
          roughness: 1,
          opacity,
          emissive: [0.3, 0.34, 0.42],
        }),
      ),
      [0, 0, 0],
      [r, r, r],
      18,
      1,
      ([u, v, w]) => {
        const k = 1 + 0.09 * Math.sin(u * 6 + v * 4) + 0.08 * Math.sin(w * 7 - v * 6 + r * 9);
        return [u * k, v * k, w * k];
      },
    );
  const puffs = kit.mover(puff, n * PUFFS, false);
  return {
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < n; i++) {
        const t = level.thorns[i]!;
        const c = t.x + t.w / 2;
        if (Math.abs(c - kx) > SEEN) {
          for (let k = 0; k < 6; k++) kit.hide(leaves + i * 6 + k);
          for (let k = 0; k < PUFFS; k++) kit.hide(puffs + i * PUFFS + k);
          kit.hide(rings + i);
          continue;
        }
        const beat = t.beat!;
        const u = (s[S.tick]! / 60 + (t.lead ?? 0)) % (beat * 2);
        const bites = world.bites(i);
        const left = beat * 2 - u;
        // From 0 to 1 as it is about to open; how far it is open.
        const warn = bites ? 1 : Math.max(0, 1 - left / WARNS);
        const open = bites ? Math.min(1, u / 0.07) : Math.max(0, 1 - (u - beat) / 0.16);
        const lift = Math.max(open, warn * 0.16 * (0.6 + 0.4 * Math.sin(time * 60)));
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          const [sa, ca] = [Math.sin(a), Math.cos(a)];
          // Hinged at the rim.
          kit.put(
            leaves + i * 6 + k,
            c + sa * 0.66,
            t.y + 0.05,
            ca * 0.66,
            a + Math.PI,
            -lift * 1.75,
          );
        }
        if (warn > 0) {
          const beatOf = bites ? 1 : 0.55 + 0.45 * Math.sin(time * 34);
          kit.put(
            rings + i,
            c,
            t.y + 0.01,
            0,
            0,
            0,
            0,
            1 + 0.05 * beatOf,
            0.4 + 1.2 * beatOf,
            1 + 0.05 * beatOf,
          );
        } else kit.hide(rings + i);
        for (let k = 0; k < PUFFS; k++) {
          const slot = puffs + i * PUFFS + k;
          if (open < 0.03) {
            kit.hide(slot);
            continue;
          }
          const f = (time * 2.6 + k / PUFFS) % 1;
          // Narrow where it comes out, as wide as the box where it ends.
          const r = (0.26 + (t.w / 2 - 0.32) * f ** 0.6) * (0.55 + 0.45 * open);
          const high = bites ? open : 1;
          const y = 0.1 + (t.h - 0.1 - r) * f * high + (bites ? 0 : (1 - open) * 1.2);
          const [a, side] = [k * 2.4 + time, (t.w / 2 - r) * 0.75];
          kit.put(
            slot,
            c + Math.sin(a) * side,
            t.y + y,
            Math.cos(a) * side,
            a,
            k,
            0,
            r * (bites ? 1 : open),
          );
        }
        if (dt === 0) continue;
        if (bites)
          for (let k = 0; k < 3; k++)
            effects.plume(
              PUFF.jet,
              c + (k - 1) * 0.36,
              t.y + 0.25 + 0.35 * k,
              0.2 * Math.sin(i + k * 2),
              (k - 1) * 0.55,
              t.h * 2.75,
              0,
              42 * dt,
              t.y,
            );
        else if (warn > 0)
          effects.plume(
            PUFF.wisp,
            c + 0.4 * Math.sin(time * 23),
            t.y + 0.1,
            0.4 * Math.cos(time * 19),
            0.5 * Math.sin(time * 31),
            1.8 + 1.6 * warn,
            0.2,
            46 * dt,
            t.y,
          );
      }
    },
  };
};

/** A churn of milk: tin, two handles, a lid like a mushroom. */
function churn(p: Palette, w: number, h: number): Model {
  const m = new Model();
  const r = w / 2;
  turned(
    m.round(p.tin),
    [0, 0, 0],
    [
      [0, r * 0.9],
      [0.03, r * 0.97],
      [0.08, r * 0.95],
      [h * 0.52, r * 0.95],
      [h * 0.62, r * 0.88],
      [h * 0.7, r * 0.68],
      [h * 0.75, r * 0.58],
      [h * 0.84, r * 0.58],
      [h * 0.86, r * 0.7],
    ],
    40,
  );
  turned(
    m.round(p.tin),
    [0, 0, 0],
    [
      [h * 0.85, r * 0.6],
      [h * 0.86, r * 0.76],
      [h * 0.9, r * 0.79],
      [h * 0.95, r * 0.74],
      [h * 0.985, r * 0.6],
      [h, r * 0.42],
      [h, 0],
    ],
    36,
  );
  for (const y of [0.05, h * 0.27, h * 0.52])
    turned(
      m.round(p.brass),
      [0, 0, 0],
      [
        [y - 0.045, r * 0.95],
        [y - 0.03, r * 0.995],
        [y + 0.03, r * 0.995],
        [y + 0.045, r * 0.95],
      ],
      36,
    );
  // A band of blue, and a drop on it.
  turned(
    m.round(p.blue),
    [0, 0, 0],
    [
      [h * 0.33, r * 0.95],
      [h * 0.335, r * 0.965],
      [h * 0.465, r * 0.965],
      [h * 0.47, r * 0.95],
    ],
    36,
  );
  ball(m.round(p.cream), [0, h * 0.39, r * 0.955], [0.09, 0.085, 0.03], 14);
  ball(m.round(p.cream), [0, h * 0.435, r * 0.955], [0.045, 0.08, 0.025], 10);
  for (const s of [-1, 1])
    limb(
      m.round(p.iron),
      Array.from({ length: 9 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI;
        return [s * (r * 0.72 + 0.17 * Math.sin(a)), h * 0.71 - 0.17 * Math.cos(a), 0];
      }),
      () => 0.04,
      7,
    );
  return m;
}

/** Per piece: place, speed, yaw, tilt, spin, seconds left, size. */
const [PIECES, STATE] = [15, 11] as const;
export const churns: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const slots = level.pots.map((q) => kit.mover(churn(p, q.w, q.h)));
  const tin = new Model();
  sheet(
    tin.round(p.tin),
    5,
    3,
    (u, v): V3 => [
      (u - 0.5) * 0.5 + 0.08 * v,
      (v - 0.5) * 0.55 * (1 - 0.5 * u),
      0.12 * Math.sin(u * 2.6),
    ],
    true,
  );
  const lid = new Model();
  turned(
    lid.round(p.tin),
    [0, 0, 0],
    [
      [-0.05, 0.3],
      [0.02, 0.5],
      [0.09, 0.46],
      [0.15, 0.28],
      [0.15, 0],
    ],
    24,
  );
  const band = new Model();
  sheet(
    band.round(p.brass),
    12,
    1,
    (u, v): V3 => [Math.sin(u * 3.6) * 0.5, (v - 0.5) * 0.09, Math.cos(u * 3.6) * 0.5],
    true,
  );
  const first = kit.mover(tin, PIECES - 5);
  kit.mover(lid, 2);
  kit.mover(band, 3);
  const state = new Float32Array(PIECES * STATE);
  const luck = random(57);
  const { effects } = kit.engine;
  return {
    show({ kind, x, y, n }) {
      if (kind !== "crash") return;
      const q = level.pots[n]!;
      const way = Math.sign(world.state[S.vx]!) * 2.2;
      for (let i = 0; i < PIECES; i++) {
        const [a, o, f] = [i * 2.4, i * STATE, 0.4 + 0.6 * luck()];
        state[o] = x + Math.sin(a) * q.w * 0.42;
        state[o + 1] = q.y + 0.2 + luck() * (q.h - 0.3);
        state[o + 2] = Math.cos(a) * q.w * 0.42;
        state[o + 3] = Math.sin(a) * 4.6 * f + way;
        state[o + 4] = 3 + luck() * 6;
        state[o + 5] = Math.cos(a) * 2.4 * f;
        state[o + 6] = a;
        state[o + 7] = luck() * 6;
        state[o + 8] = (luck() - 0.5) * 20;
        state[o + 9] = 6 + luck();
        state[o + 10] = 0.75 + luck() * 0.5;
      }
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        effects.emit(2, x, y, 0.2, Math.sin(a) * 3, 4.6, Math.cos(a) * 2, 2);
      }
    },
    update(dt) {
      const { state: s } = world;
      for (let i = 0; i < slots.length; i++) {
        const q = level.pots[i]!;
        if (s[at.pots + i] !== 0 || Math.abs(q.x - s[S.x]!) > SEEN) kit.hide(slots[i]!);
        else kit.put(slots[i]!, q.x + q.w / 2, q.y, 0, 0.15);
      }
      for (let i = 0; i < PIECES; i++) {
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
        const floor = ground(level, state[o]!, before + 0.1, -99) + 0.06;
        if (state[o + 4]! < 0 && state[o + 1]! < floor) {
          state[o + 1] = floor;
          state[o + 4]! *= -0.3;
          state[o + 3]! *= 0.45;
          state[o + 5]! *= 0.45;
          state[o + 8] = 0;
          state[o + 7] = (i < PIECES - 5 ? -Math.PI / 2 : 0) + 0.14 * Math.sin(i * 7);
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

/** Half the depth of the door. */
const DOOR = 0.8;
function plateDoor(p: Palette, w: number, h: number): Model {
  const m = new Model();
  const r = w / 2 - 0.03;
  slab(m, p.black, [-r, r], [0.02, h], [-DOOR, DOOR], 0.04);
  for (const y of [0.12, h * 0.36, h * 0.68, h - 0.18]) {
    slab(m, p.brass, [-r - 0.03, r + 0.03], [y - 0.1, y + 0.1], [-DOOR - 0.04, DOOR + 0.05], 0.03);
    for (const x of [-0.26, 0, 0.26])
      ball(m.round(p.steel), [x, y, DOOR + 0.06], [0.05, 0.05, 0.035], 8);
    for (let k = 0; k < 5; k++)
      ball(m.round(p.steel), [-r - 0.04, y, -0.6 + k * 0.3], [0.035, 0.05, 0.05], 8);
  }
  // A lamp of red behind a grille: shut.
  slab(m, p.alarm, [-0.2, 0.2], [h * 0.46, h * 0.58], [DOOR - 0.02, DOOR + 0.015]);
  for (const x of [-0.1, 0, 0.1])
    slab(m, p.black, [x - 0.02, x + 0.02], [h * 0.45, h * 0.59], [DOOR, DOOR + 0.05]);
  // Stripes on the side that meets whoever comes.
  for (let k = 0; k < 6; k++) {
    const y = 0.4 + k * 0.24;
    m.flat(k % 2 ? p.cream : p.wine).face(
      [
        [-r - 0.012, y, -DOOR + 0.06],
        [-r - 0.012, y + 0.24, -DOOR + 0.06],
        [-r - 0.012, y + 0.24, DOOR - 0.06],
        [-r - 0.012, y, DOOR - 0.06],
      ],
      [-1, 0, 0],
    );
  }
  return m;
}
export const door: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const still = new Model();
  const each = level.gates.map((g) => {
    const low = level.ledges.reduce(
      (top, l) => (g.wx > l.x && g.wx < l.x + l.w && l.y < g.wy ? Math.max(top, l.y) : top),
      ground(level, g.wx, g.wy, g.wy - 1.3),
    );
    turned(
      still.round(p.brass),
      [g.wx, low, -0.85],
      [
        [0, 0.34],
        [0.07, 0.32],
        [0.12, 0.15],
        [0.24, 0.085],
        [g.wy - low + 0.1, 0.075],
        [g.wy - low + 0.16, 0],
      ],
      18,
    );
    const top = g.y + g.h;
    limb(
      still.round(p.iron),
      Array.from({ length: 13 }, (_, i): V3 => {
        const t = i / 12;
        return [
          g.wx + (g.x - 0.4 - g.wx) * t,
          g.wy + (top + 0.25 - g.wy) * t - 0.4 * Math.sin(t * Math.PI),
          -0.85 - 0.4 * t,
        ];
      }),
      () => 0.034,
      6,
    );
    knob(
      still,
      p.brass,
      [g.x - 0.35, top + 0.1],
      [
        [-1.35, 0.1],
        [-1.32, 0.24],
        [-1.12, 0.24],
        [-1.1, 0],
      ],
      18,
    );
    return { g, slot: kit.mover(plateDoor(p, g.w, g.h)), angle: 0, speed: 0 };
  });
  if (each.length > 0) kit.place(still);
  // A ventilator: red sails in a ring of brass.
  const fan = new Model();
  const red = kit.stuff.of("enamel", 0xd8361f, { clearcoat: 0.6 });
  const cream = kit.stuff.of("enamel", 0xf4e7c8, { clearcoat: 0.6 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    sheet(
      fan.round(k % 2 ? cream : red),
      5,
      5,
      (u, v): V3 => {
        const [q, t] = [0.13 + 0.6 * u, a + (v - 0.5) * (0.62 - 0.1 * u)];
        return [Math.cos(t) * q, Math.sin(t) * q, 0.05 + 0.18 * (v - 0.5) * u];
      },
      true,
    );
  }
  hoop(fan, p.brass, [0, 0], [0.74, 0.82], [-0.05, 0.12], 40);
  knob(
    fan,
    p.brass,
    [0, 0],
    [
      [0, 0.17],
      [0.14, 0.16],
      [0.22, 0.08],
      [0.25, 0],
    ],
    16,
  );
  const fans = kit.mover(fan, Math.max(1, each.length));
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
        const { g } = e;
        const since = s[at.gates + i]!;
        const t = since === 0 ? 0 : (s[S.tick]! - since) / 60;
        const wanted = since === 0 ? 0.6 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle = (e.angle - e.speed * dt) % TAU;
        if (Math.abs(g.x - s[S.x]!) > SEEN + 5) {
          kit.hide(e.slot);
          kit.hide(fans + i);
          continue;
        }
        kit.put(fans + i, g.wx, g.wy, -0.62, 0.2, -0.05, e.angle);
        const k = Math.min(1, t);
        const up = k * k * (3 - 2 * k) * (g.h - 0.1);
        kit.put(
          e.slot,
          g.x + g.w / 2 + (t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0),
          g.y + up,
          0,
        );
        if (dt > 0 && t > 0 && t < 0.9)
          effects.emit(1, g.x, g.y + up + 0.4, 0.7, -1.4, 1.4, 0.6, 24 * dt);
      }
    },
  };
};

/** The goal: a hob of brass on the boiler, right before the biggest kettle of all, which is glad about the visit. */
export const plate: Make = (kit, world) => {
  const [x, y] = world.level.goal;
  const { stuff, engine } = kit;
  const p = createPalette(kit);
  const still = new Model();
  turned(
    still.round(p.brass),
    [x, y, 0],
    [
      [-0.3, 1.34],
      [-0.06, 1.24],
      [0.03, 1.18],
      [0.045, 1.1],
      [0.02, 1.02],
      [0.008, 0.96],
      [0.008, 0],
    ],
    56,
  );
  for (const r of [0.34, 0.66])
    turned(
      still.round(p.black),
      [x, y, 0],
      [
        [0.008, r + 0.12],
        [0.035, r + 0.1],
        [0.035, r + 0.02],
        [0.008, r],
      ],
      44,
    );
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    ball(
      still.round(p.copper),
      [x + Math.sin(a) * 1.16, y + 0.04, Math.cos(a) * 1.16],
      [0.06, 0.04, 0.06],
      8,
    );
  }
  // Two whistles beside it, a lamp on a crook.
  for (const [dx, h] of [
    [-2.5, 1.5],
    [-1.95, 1.05],
  ] as const) {
    const at: V3 = [x + dx, y - 0.3, -1.5];
    turned(
      still.round(p.brass),
      at,
      [
        [0, 0.24],
        [0.12, 0.22],
        [0.18, 0.09],
        [0.5, 0.09],
        [0.54, 0.2],
        [0.62, 0.21],
        [0.64, 0.1],
      ],
      20,
    );
    turned(
      still.round(p.copper),
      at,
      [
        [0.74, 0.14],
        [0.74, 0.2],
        [0.74 + h, 0.2],
        [0.8 + h, 0.12],
        [0.9 + h, 0.07],
        [1 + h, 0.09],
        [1.05 + h, 0],
      ],
      20,
    );
  }
  kit.place(still);
  const gleam = new Model();
  for (const r of [0.22, 0.55, 0.88])
    gleam.round(stuff.glow(4, 1.05, 0.16)).lathe(
      [
        [0, r],
        [0.002, r - 0.09],
      ],
      40,
      [0, 0, 0],
      "y",
    );
  const glow = kit.mover(gleam, 1, false);
  const burning = stuff.plain({
    baseColor: [0, 0, 0],
    roughness: 2,
    opacity: 0.28,
    emissive: [1.7, 0.62, 0.13],
  });
  const tongue = new Model();
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU;
    tongue.round(burning).lathe(
      [
        [0, 0.02],
        [0.05, 0.055],
        [0.12, 0.045],
        [0.25, 0],
      ],
      8,
      [Math.cos(a) * 0.9, 0.02, Math.sin(a) * 0.9],
      "y",
    );
  }
  const flames = kit.mover(tongue, 2, false);
  const { lights, effects } = engine;
  const lamp =
    addLight(lights, {
      kind: LightKind.point,
      position: [x + 1.6, y + 1.5, 2.6],
      direction: [0, 1, 0],
      color: [0, 0, 0],
      range: 9,
    }) *
      LIGHT_FLOATS +
    4;
  const alive = living(kit, p);
  let glad = 0;
  return {
    update(dt, time) {
      const { state: s } = world;
      const kx = s[S.x]!;
      const done = s[S.done]! > 0;
      const near = Math.max(0, 1 - Math.abs(kx - x) / 9) * 0.35;
      glad += ((done ? 1 : near) - glad) * (1 - Math.exp(-4 * dt));
      alive(time * SPEED, time, kx, 34, kx, s[S.y]!, glad);
      if (Math.abs(kx - x) > SEEN + 6) {
        kit.hide(glow);
        kit.hide(flames);
        kit.hide(flames + 1);
        return;
      }
      const dance = 1 + 0.12 * Math.sin(time * 11) + 0.08 * Math.sin(time * 27 + 1);
      kit.put(glow, x, y + 0.016, 0);
      for (let i = 0; i < 2; i++)
        kit.put(
          flames + i,
          x,
          y,
          0,
          i * 0.157 + 0.03 * Math.sin(time * 9 + i),
          0,
          0,
          1,
          (1 + glad) * (1 + 0.2 * Math.sin(time * 17 + i * 2.6)),
          1,
        );
      const k = 13 * dance * (1 + 0.6 * glad);
      lights.data[lamp] = k;
      lights.data[lamp + 1] = k * 0.5;
      lights.data[lamp + 2] = k * 0.17;
      if (dt === 0) return;
      const spout: P2 = [BIG[0] - 2.84, BIG[1] + 2.75];
      if (done) {
        // All whistles at once.
        effects.plume(PUFF.jet, spout[0], spout[1], BIG[2] + 0.5, -2.2, 7.5, 0, 90 * dt, 0);
        for (const [dx, h] of [
          [-2.5, 2.2],
          [-1.95, 1.8],
        ] as const)
          effects.plume(PUFF.jet, x + dx, y + h - 0.7, -1.5, -1.5, 6, 0, 60 * dt, 0);
        effects.emit(1, x, y + 0.3, 0.8, Math.sin(time * 13), 3, 0.5, 26 * dt);
      } else effects.plume(PUFF.wisp, spout[0], spout[1], BIG[2] + 0.5, -1.4, 1.6, 0, 16 * dt, 0);
    },
  };
};
