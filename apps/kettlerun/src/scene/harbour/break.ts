/** What gives way: kegs that burst into staves, and the grating that a wheel draws up. */
import type { V3 } from "@vektor/shell";
import type { Gate } from "../../core/level";
import { S } from "../../core/world";
import { ball, sheet } from "../../look/forms";
import { Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { ground } from "../foes/perch";
import { limb } from "../foes/shape";
import { type Make, SEEN } from "../things/types";
import { chain, createPalette, leafMark, type Palette, slab, TAU } from "./plan";

/** Staves and hoops, `base` its foot. */
function keg(
  m: Model,
  p: Palette,
  r: number,
  h: number,
  base: number,
  hoop: Palette["core"],
): void {
  const staves = 16;
  const at = (t: number): number => r * (0.84 + 0.16 * (1 - (2 * t - 1) ** 2));
  const rows = 8;
  m.round(p.core).lathe(
    Array.from(
      { length: rows + 1 },
      (_, j) => [base + 0.03 + (h - 0.08) * (j / rows), at(j / rows) - 0.05] as const,
    ),
    20,
    [0, 0, 0],
    "y",
  );
  for (let k = 0; k < staves; k++) {
    const grid: V3[][] = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      grid.push(
        (
          [
            [0.02, 0.045],
            [0.08, 0],
            [0.5, -0.008],
            [0.92, 0],
            [0.98, 0.045],
          ] as const
        ).map(([u, d]): V3 => {
          const a = ((k + u) / staves) * TAU;
          const q = at(t) - d;
          return [Math.sin(a) * q, base + h * t, Math.cos(a) * q];
        }),
      );
    }
    m.round(p.chest[k % 3]!).grid(grid);
  }
  for (const [t, material] of [
    [0.06, p.iron],
    [0.27, hoop],
    [0.73, hoop],
    [0.94, p.iron],
  ] as const) {
    const y = base + h * t;
    m.round(material).lathe(
      [
        [y - 0.055, at(t) - 0.02],
        [y - 0.05, at(t) + 0.024],
        [y + 0.05, at(t) + 0.024],
        [y + 0.055, at(t) - 0.02],
      ],
      32,
      [0, 0, 0],
      "y",
    );
  }
  m.round(p.batten).lathe(
    [
      [base + h - 0.05, r * 0.82],
      [base + h - 0.05, 0],
    ],
    28,
    [0, 0, 0],
    "y",
  );
  ball(m.round(p.slat), [0, base + h * 0.5, r + 0.005], [0.1, 0.1, 0.05], 12);
  leafMark(m, p, [r * 0.42, base + h * 0.52, r * 0.915], [0.9, 0, -0.43], h * 0.12, 0.4);
}

/** Per piece: place, speed, angles, spin, seconds left, size. */
const PIECE = 13;
const PIECES = 20;

export const kegs: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const slots = level.pots.map((pot) => {
    const m = new Model();
    const n = pot.wall ? 2 : 1;
    for (let i = 0; i < n; i++)
      keg(
        m,
        p,
        (pot.w / 2) * (i ? 0.94 : 1),
        pot.h / n - (i + 1 < n ? 0.02 : 0),
        (pot.h / n) * i,
        pot.wall ? p.ochre : p.oxblood,
      );
    return kit.mover(m);
  });
  const stave = new Model();
  sheet(
    stave.round(p.chest[0]!),
    2,
    5,
    (u, v): V3 => [
      (u - 0.5) * 0.26,
      (v - 0.5) * 1.2,
      0.12 * (1 - (2 * v - 1) ** 2) + 0.02 * Math.sin(u * 3),
    ],
    true,
  );
  const lid = new Model();
  slab(lid, p.batten, [-0.3, 0.3], [-0.2, 0.2], [-0.03, 0.03], 0.01);
  const first = kit.mover(stave, PIECES - 5);
  kit.mover(lid, 5);
  const state = new Float32Array(PIECES * PIECE);
  const luck = dice(8);
  const { effects } = kit.engine;
  return {
    show({ kind, x, y, n }) {
      if (kind !== "crash") return;
      const pot = level.pots[n]!;
      const way = Math.sign(world.state[S.vx]!) * 2.2;
      for (let i = 0; i < PIECES; i++) {
        const a = i * 2.4;
        const q = luck(0.4, 1);
        const o = i * PIECE;
        state[o] = x + Math.sin(a) * pot.w * 0.4;
        state[o + 1] = pot.y + luck(0.3, pot.h);
        state[o + 2] = Math.cos(a) * pot.w * 0.4;
        state[o + 3] = Math.sin(a) * 4.6 * q + way;
        state[o + 4] = luck(3, 9);
        state[o + 5] = Math.cos(a) * 2.6 * q;
        state[o + 6] = a;
        state[o + 7] = luck(0, 6);
        state[o + 8] = luck(0, 6);
        state[o + 9] = luck(-10, 10);
        state[o + 10] = luck(-10, 10);
        state[o + 11] = luck(6, 7);
        state[o + 12] = luck(0.7, 1.15);
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        effects.emit(0, x, y, 0, Math.sin(a) * 3, 0.6, Math.cos(a) * 2, 1.2);
        if (pot.drops > 0) effects.emit(2, x, y, 0.2, Math.sin(a) * 3, 4.5, Math.cos(a) * 2, 2);
      }
    },
    update(dt) {
      const { state: s } = world;
      const kx = s[S.x]!;
      for (let i = 0; i < slots.length; i++) {
        const pot = level.pots[i]!;
        if (s[at.pots + i] !== 0 || Math.abs(pot.x - kx) > SEEN) kit.hide(slots[i]!);
        else kit.put(slots[i]!, pot.x + pot.w / 2, pot.y, 0, 0.12 * i);
      }
      for (let i = 0; i < PIECES; i++) {
        const o = i * PIECE;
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
        const floor = ground(level, state[o]!, before + 0.1, -99) + 0.05;
        if (state[o + 4]! < 0 && state[o + 1]! < floor) {
          // Bounces once or twice, then lies flat.
          state[o + 1] = floor;
          const rests = state[o + 4]! > -4;
          state[o + 4]! *= -0.28;
          state[o + 3]! *= rests ? 0.2 : 0.6;
          state[o + 5]! *= rests ? 0.2 : 0.6;
          state[o + 9] = state[o + 10] = 0;
          state[o + 7] = -Math.PI / 2 + 0.1 * Math.sin(i * 7);
          state[o + 8] = 0;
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

/** Cages that go up into each other, the lowest pulls the others along: so the whole hides in what stands over it. */
const CAGES = 3;
const DEEP = 0.86;

function cage(p: Palette, { w }: Gate, high: number, k: number): Model {
  const m = new Model();
  const [r, deep] = [w / 2 - 0.07, DEEP - k * 0.12];
  const bar = (a: V3, b: V3, q: number): void => limb(m.round(p.grate), [a, b], [q, q], 8);
  for (const z of [-deep, deep]) {
    for (let i = 0; i < 4; i++) {
      const x = -r + (2 * r * i) / 3;
      bar([x, 0.02, z], [x, high, z], 0.07);
      if (k === 0)
        limb(
          m.round(p.grate),
          [
            [x, 0.22, z],
            [x, 0.01, z],
          ],
          [0.085, 0.01],
          8,
        );
    }
    for (const y of [0.3, high * 0.62]) {
      slab(m, p.grate, [-r - 0.05, r + 0.05], [y - 0.05, y + 0.05], [z - 0.06, z + 0.06], 0.015);
      for (let i = 0; i < 4; i++)
        ball(m.round(p.grate), [-r + (2 * r * i) / 3, y, z + 0.07], [0.045, 0.045, 0.03], 8);
    }
  }
  slab(
    m,
    k === 0 ? p.ochre : p.grate,
    [-r - 0.06, r + 0.06],
    [high - 0.16, high - 0.02],
    [-deep - 0.05, deep + 0.05],
    0.02,
  );
  for (const x of [-r, r])
    for (let i = 1; i < 4; i++)
      bar([x, 0.02, -deep + (2 * deep * i) / 4], [x, high, -deep + (2 * deep * i) / 4], 0.04);
  return m;
}

function wheel(p: Palette, red: Palette["core"], cream: Palette["core"]): Model {
  const m = new Model();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    sheet(
      m.round(k % 2 ? cream : red),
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
  ball(m.round(p.brass), [0, 0, 0.09], [0.12, 0.12, 0.09], 16);
  ball(m.round(p.brass), [0, 0, 0.18], [0.05, 0.05, 0.05], 10);
  return m;
}

export const grating: Make = (kit, world) => {
  const { level, at } = world;
  const p = createPalette(kit);
  const still = new Model();
  const back = -0.62;
  const each = level.gates.map((g) => {
    const foot = ground(level, g.wx, g.wy, g.wy - 1.3);
    // A capstan's post carries the wheel; the chain runs from its drum over the frame.
    still.round(p.pile).lathe(
      [
        [0, 0.2],
        [0.12, 0.2],
        [0.16, 0.13],
        [g.wy - foot + 0.16, 0.1],
        [g.wy - foot + 0.2, 0],
      ],
      16,
      [g.wx, foot, back - 0.16],
      "y",
    );
    const eye: V3 = [g.x - 1.75, g.y + g.h + 0.3, -1.6];
    still
      .round(p.rope)
      .pipe([[g.wx, g.wy, back - 0.2], eye, [g.x + g.w / 2, g.y + g.h + 0.4, -1.55]], 0.04, 7);
    for (const z of [-0.07, 0.07])
      ball(still.round(p.brass), [eye[0], eye[1], eye[2] + z], [0.2, 0.2, 0.03], 18);
    limb(still.round(p.iron), [eye, [g.x - 1.2, eye[1] + 0.35, eye[2]]], [0.05, 0.05], 7);
    chain(still, p, [g.x + g.w / 2, g.y + g.h + 0.35, 1.62], 0.7);
    const high = g.h / CAGES;
    return {
      g,
      high,
      slots: Array.from({ length: CAGES }, (_, k) => kit.mover(cage(p, g, high, k))),
      angle: 0,
      speed: 0,
    };
  });
  kit.place(still);
  const enamel = (c: number) => kit.stuff.of("enamel", c, { clearcoat: 0.6 });
  const wheels = kit.mover(wheel(p, enamel(0xd8361f), enamel(0xf4e7c8)), each.length);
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
        const { g, slots, high } = e;
        const since = s[at.gates + i]!;
        const t = since === 0 ? 0 : (s[S.tick]! - since) / 60;
        const wanted = since === 0 ? 0.5 * Math.sin(time * 1.3) : 2.2 + 30 * Math.exp(-t * 1.1);
        e.speed += (wanted - e.speed) * (1 - Math.exp(-14 * dt));
        e.angle -= e.speed * dt;
        if (Math.abs(g.x - s[S.x]!) > SEEN + 5) {
          for (const slot of slots) kit.hide(slot);
          kit.hide(wheels + i);
          continue;
        }
        kit.put(wheels + i, g.wx, g.wy, back + 0.06, 0.24, -0.06, e.angle);
        const k = Math.min(1, t);
        const up = k * k * (3 - 2 * k) * (g.h + 0.12);
        const shake = t > 0 && t < 1 ? 0.012 * Math.sin(time * 70) : 0;
        for (let c = 0; c < CAGES; c++)
          kit.put(slots[c]!, g.x + g.w / 2 + shake, g.y + Math.max(up, high * c), 0);
        if (dt > 0 && t > 0 && t < 0.9)
          effects.emit(2, g.x + g.w / 2, g.y + up, 0.6, 0, -0.5, 0.4, 14 * dt);
      }
    },
  };
};
