/** What stands in the second half of every hall, as `core/wings.ts` has them: x from the seam between the two. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { HallId } from "../core/hall";
import { Model } from "./kit";
import { barrel, candle, cloth, column, crystals, drift, fir, gear, KEPT, kept, pan, tower, tracery, wall, type Bay } from "./parts"; // prettier-ignore
import type { Builder } from "./set";
import { lathe, lift, TAU } from "./shapes";

const { sin, cos } = Math;
const WARM = [9, 4.4, 1.5] as const;
const COLD = [1.2, 2.6, 4.6] as const;
const ROSE = [13, 4, 6] as const;
const GREEN = [3.4, 12, 7] as const;
const VIOLET = [7, 4, 15] as const;
type Three = readonly [number, number, number];

/** A sledge from the side: runners bent up in front, a box with cushions. */
function sledge(b: Builder, x: number, y: number, z: number, cloak: MaterialId): void {
  const { m, s } = b;
  for (const k of [-0.42, 0.42]) {
    m.round(s.gold).pipe([[x - 1.3, y + 0.06, z + k], [x + 1, y + 0.06, z + k], [x + 1.55, y + 0.3, z + k], [x + 1.6, y + 0.75, z + k], [x + 1.3, y + 0.85, z + k]], 0.045, 7); // prettier-ignore
    for (const q of [-0.8, 0.6]) m.round(s.iron).pipe([[x + q, y + 0.08, z + k], [x + q * 0.9, y + 0.5, z + k * 0.9]], 0.035, 5); // prettier-ignore
  }
  m.flat(cloak).prism([[-1.2, 0.5], [0.95, 0.5], [1.25, 1.05], [0.85, 0.95], [-0.5, 0.9], [-0.95, 1.6], [-1.35, 1.65]], [x, y, z], [1, 0, 0], [0, 1, 0], 0.42); // prettier-ignore
  m.round(s.gold).pipe([[x + 1.25, y + 1.05, z + 0.43], [x + 0.85, y + 0.95, z + 0.43], [x - 0.5, y + 0.9, z + 0.43], [x - 0.95, y + 1.6, z + 0.43], [x - 1.35, y + 1.65, z + 0.43]], 0.035, 6); // prettier-ignore
  drift(m, s.snow, b.chance, x - 0.7, x + 0.7, y + 0.88, z - 0.4, z + 0.4, 0.22);
}
/** Lanterns on a line that hangs from post to post, each of another colour. */
function garland(b: Builder, x0: number, x1: number, y: number, z: number, sag: number): void {
  const { m, s } = b;
  const at = (t: number): V3 => [x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t), z];
  m.round(s.iron).pipe(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.018, 4); // prettier-ignore
  const n = Math.max(2, Math.round((x1 - x0) / 1.5));
  for (let i = 1; i < n; i++) {
    const [x, h] = at(i / n);
    const glass = [s.lampRose, s.emberSoft, s.lampGreen][i % 3]!;
    lathe(m.round(glass), [[-0.42, 0], [-0.38, 0.1], [-0.24, 0.15], [-0.1, 0.1], [-0.06, 0]], 9, lift(x, h, z)); // prettier-ignore
    lathe(
      m.round(s.gold),
      [
        [-0.08, 0.07],
        [-0.02, 0.04],
        [0, 0],
      ],
      8,
      lift(x, h, z),
    );
  }
  const [x, h] = at(0.5);
  b.lamp(x, h - 0.5, z + 0.7, ([ROSE, WARM, GREEN] as const)[Math.round(x0) % 3]!, 9);
}
/** Something of the Host's under glass, on a foot. */
function exhibit(
  b: Builder,
  x: number,
  y: number,
  z: number,
  i: number,
  glass: MaterialId,
  size = 1,
): void {
  // prettier-ignore
  const { m, s } = b;
  lathe(m.flat(s.iceBright), [[0, 0.55 * size], [0.12, 0.55 * size], [0.2, 0.36 * size], [0.8 * size, 0.3 * size], [0.95 * size, 0.5 * size], [1.05 * size, 0.5 * size], [1.05 * size, 0]], 8, lift(x, y, z)); // prettier-ignore
  const h = y + 1.05 * size;
  lathe(m.flat(glass), [[0, 0.44 * size], [1.3 * size, 0.44 * size], [1.75 * size, 0.02]], 6, lift(x, h, z)); // prettier-ignore
  m.round(s.gold).pipe(Array.from({ length: 13 }, (_, k): V3 => [x + sin((k / 12) * TAU) * 0.47 * size, h + 0.03, z + cos((k / 12) * TAU) * 0.47 * size]), 0.03, 5); // prettier-ignore
  const what = new Model();
  kept(what, s, KEPT[i % KEPT.length]!);
  b.kit.copies(what, [{ x, y: h + 0.75 * size, z, roll: 0.3 * sin(i * 2.3), s: 1.5 * size }], false); // prettier-ignore
}
const bays = (from: number, to: number, step: number, y: number, w: number, h: number, top: number, round = false): Bay[] => // prettier-ignore
  Array.from({ length: Math.floor((to - from) / step) }, (_, i) => ({ x: from + (i + 0.5) * step, y, w, h, top, round })); // prettier-ignore

export const WINGSET: Readonly<Partial<Record<HallId, (b: Builder, x: number) => void>>> = {
  gate(b, o) {
    const { m, far, s, chance } = b;
    // A yard under the open sky, with arches around it and the sledges of the guests.
    const own = bays(o + 2, o + 82, 6.6, 9.6, 3.4, 1.6, 1.5);
    wall(m, s.stone, o + 2, o + 84, 2, 14.4, -5.6, 0.9, own);
    m.flat(s.snow).box([o + 43, 14.5, -6], [41, 0.14, 0.7], 0.08);
    for (const [i, bay] of own.entries()) {
      tracery(
        m,
        i % 2 ? s.iron : s.woodDark,
        i % 2 ? s.pane : null,
        bay,
        -5.9,
        i % 2 ? 2 : 4,
        0.06,
      );
      if (i % 2 === 0)
        for (let k = 0; k < 4; k++)
          m.flat(k === 1 ? s.emberSoft : s.glowWarm).box(
            [bay.x - 1.28 + k * 0.85, 10.9, -6.6],
            [0.42, 1.6, 0.05],
          );
      if (i % 2 === 0) b.lamp(bay.x, 11.2, -4.6, WARM, 9);
    }
    for (const [i, x] of [29.5, 44, 63].entries()) sledge(b, o + x, 9, -2.1, [s.velvet, s.bookGreen, s.velvetDark][i]!); // prettier-ignore
    for (const [a, z] of [[2, 26], [27, 40], [52, 68]] as const) garland(b, o + a, o + z, 14.6, -2.6, 1.3); // prettier-ignore
    for (const x of [2, 26, 40, 52, 68]) m.round(s.woodDark).pipe([[o + x, 9, -2.7], [o + x, 14.7, -2.7]], 0.09, 7); // prettier-ignore
    for (let i = 0; i < 12; i++) fir(far, s, chance, o + i * 6.4 + chance.next() * 3, 8, -9 - chance.next() * 12, 6 + chance.next() * 5); // prettier-ignore
    for (const [x, z, r, h] of [[14, -26, 3.6, 30], [34, -32, 4.8, 38], [58, -27, 3.2, 28], [76, -30, 4, 34]] as const) tower(far, s, s.block, o + x, 0, z, r, h, r * 3.4); // prettier-ignore
    for (const x of [56, 57.1]) barrel(m, s, o + x, 9, -2.2);
  },
  gallery(b, o) {
    const { m, s } = b;
    // One pane behind the other, each of another colour, and what one sees through them.
    const glass = [s.glassRose, s.glassGold, s.glassGreen, s.glassViolet];
    const light: Three[] = [ROSE, WARM, GREEN, VIOLET];
    for (let i = 0; i < 9; i++) {
      const x = o + 6 + i * 7.6;
      exhibit(b, x, 3, -4.2, i, glass[i % 4]!, 1.15);
      if (i % 2 === 0) b.lamp(x, 5.6, -5.6, light[(i / 2) % 4]!, 10, { always: true, flicker: 0.03 }); // prettier-ignore
      const p = x + 3.8;
      const h = 5.2 + (i % 3);
      m.flat(glass[(i + 2) % 4]!).box([p, 3 + h / 2, -5.4], [1.1, h / 2, 0.03]);
      const f = m.flat(s.gold);
      for (const k of [-1, 1]) f.box([p + k * 1.15, 3 + h / 2, -5.4], [0.07, h / 2, 0.09], 0.02);
      f.box([p, 3 + h, -5.4], [1.25, 0.09, 0.12], 0.03);
      crystals(m, s.iceBright, b.chance, p, 3 + h, -5.4, 0.5, 5, 0.9);
    }
  },
  ball(b, o) {
    const { m, s } = b;
    // The stage: a painted night, waves that somebody would push along, a moon, curtains stiff with frost.
    const far = m.flat(s.bookBlue);
    far.box([o + 48, 10.5, -8.2], [22, 6.2, 0.1]);
    lathe(m.round(s.pearl), [[0, 0], [0, 1.9], [0.08, 1.8], [0.1, 0]], 26, ([a, c, d]) => [o + 53 + a, 13 + d, -8 + c]); // prettier-ignore
    for (let i = 0; i < 26; i++) lathe(m.flat(s.cold), [[0, 0.05], [0.03, 0]], 4, ([a, c, d]) => [o + 28 + ((i * 7.3) % 40) + a, 9.5 + ((i * 3.7) % 6.4) + d, -8.05 + c]); // prettier-ignore
    for (const [z, y, mat, k] of [
      [-7.2, 7.4, s.glassGreenDeep, 0],
      [-6.4, 6.6, s.iceDark, 1.2],
      [-5.6, 5.9, s.ice, 2.6],
    ] as const) {
      // prettier-ignore
      const top = Array.from({ length: 89 }, (_, i): [number, number] => [o + 26 + i * 0.5, y + 0.35 * Math.abs(sin(i * 0.5 * 0.9 + k)) + 0.2]); // prettier-ignore
      m.flat(mat).prism([[o + 70, 4.9], ...top.toReversed(), [o + 26, 4.9]], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.04); // prettier-ignore
    }
    // A boat with a sail between them.
    m.flat(s.wood).prism([[-1.5, 0.7], [-1.1, 0], [1.1, 0], [1.7, 0.8]], [o + 41, 6.7, -6], [1, 0, 0], [0, 1, 0], 0.25); // prettier-ignore
    m.round(s.wood).pipe(
      [
        [o + 41, 7, -6],
        [o + 41, 10.6, -6],
      ],
      0.05,
      6,
    );
    m.flat(s.linen).face([[o + 41.1, 10.4, -5.95], [o + 41.1, 7.7, -5.95], [o + 43, 7.7, -5.95]], [0, 0, 1]); // prettier-ignore
    for (const x of [27, 69]) for (const k of [0, 1.5]) cloth(m, k ? s.velvetDark : s.velvet, s.gold, o + x + (x < 40 ? k : -k), 18.6, -4.4 - k * 0.3, 2.2, 13, 4, 0); // prettier-ignore
    for (let i = 0; i < 8; i++)
      cloth(m, s.velvet, s.gold, o + 28 + i * 5.6, 18.9, -4, 5.8, 2.6, 5, -1);
    for (let i = 0; i < 24; i++) {
      const x = o + 26 + i * 1.8;
      lathe(
        m.round(s.gold),
        [
          [0, 0.1],
          [0.16, 0.13],
          [0.17, 0.09],
        ],
        8,
        lift(x, 5.02, -2.4),
      );
      lathe(
        m.round(s.emberSoft),
        [
          [0.08, 0],
          [0.14, 0.07],
          [0.24, 0],
        ],
        6,
        lift(x, 5.02, -2.4),
      );
      if (i % 5 === 2) b.lamp(x, 5.6, -2.9, i % 2 ? WARM : ROSE, 8);
    }
    // The musicians went home and left their stands.
    for (let i = 0; i < 6; i++) {
      const x = o + 6 + i * 2.6;
      m.round(s.gold).pipe(
        [
          [x, 3, -4],
          [x, 4.3, -4],
        ],
        0.03,
        5,
      );
      m.flat(s.linen).box([x, 4.45, -4.05], [0.32, 0.22, 0.015], 0, 0.2);
      if (i % 2) candle(m, s, x + 0.4, 4.3, -4, 0.18);
    }
    lathe(m.round(s.wood), [[0, 0.3], [0.25, 0.42], [0.55, 0.26], [0.85, 0.34], [1.05, 0.1], [1.9, 0.05], [2, 0]], 14, ([a, c, d]) => [o + 14 + a, 3.1 + c, -5.4 + d * 0.4]); // prettier-ignore
    b.lamp(o + 14, 5, -4, WARM, 8);
  },
  kitchen(b, o) {
    const { m, s, chance } = b;
    // Blocks for a whole summer, in straw, under hooks.
    for (let i = 0; i < 22; i++) {
      const x = o + 13 + i * 1.75;
      const high = 1 + ((i * 5) % 4);
      for (let k = 0; k < high; k++) m.flat(k % 3 === 2 ? s.iceDark : k % 2 ? s.ice : s.iceBright).box([x + 0.1 * sin(k * 3 + i), 1.42 + k * 0.88, -2.35], [0.8, 0.41, 0.55], 0.07, 0.12 * sin(i * 2 + k)); // prettier-ignore
      if (i % 3 === 0) for (let k = 0; k < 9; k++) m.round(s.leafGold).pipe([[x + chance.next() * 1.6, 1.05, -1.7], [x + chance.next() * 1.6, 1.2 + chance.next() * 0.2, -1.5]], 0.014, 3); // prettier-ignore
      if (i % 4 === 1) b.lamp(x, 5.4, -1.2, i % 8 === 1 ? [6, 13, 20] : [7, 19, 13], 13, { always: true, flicker: 0 }); // prettier-ignore
    }
    m.flat(s.woodDark).box([o + 31, 12.9, -3.6], [23, 0.2, 0.2], 0.03);
    for (let i = 0; i < 9; i++) {
      const x = o + 11 + i * 5;
      const y = 9.6 - 1.6 * (i % 2);
      m.round(s.iron).pipe([[x, 12.8, -3.6], [x, y, -3.6], [x + 0.2, y - 0.25, -3.6], [x + 0.35, y, -3.6]], 0.035, 5); // prettier-ignore
      if (i % 3 === 0) m.flat(s.iceBright).box([x + 0.2, y - 0.8, -3.6], [0.7, 0.5, 0.45], 0.07);
      else pan(m, s, x + 0.35, y + 0.1, -3.6, 0.3, i % 2 === 0);
    }
  },
  organ(b) {
    const { m, s } = b;
    // The bellows, three storeys of them, and the wheel that would press them.
    for (const [i, [x, y, w, n]] of (
      [
        [9, 3, 3.4, 8],
        [25, 3, 3, 6],
        [34, 8, 2.8, 7],
        [9, 15, 3, 6],
      ] as const
    ).entries()) {
      // prettier-ignore
      const z = -5.4;
      for (let k = 0; k <= n; k++) {
        const q = y + 0.5 + k * 0.62;
        m.flat(s.wood).box([x, q, z], [w, 0.06, 1.1], 0.03);
        if (k < n) {
          const f = m.flat(k % 2 ? s.velvetDark : s.bookBrown);
          const ring = (d: number, h: number): V3[] => [[x - w + d, h, z + 1.05 - d], [x + w - d, h, z + 1.05 - d]]; // prettier-ignore
          f.grid([ring(0.02, q + 0.06), ring(0.34, q + 0.31), ring(0.02, q + 0.56)]);
        }
      }
      m.flat(s.gold).box([x, y + 0.9 + n * 0.62, z], [w * 0.5, 0.14, 0.6], 0.05);
      m.round(s.iron).pipe(
        [
          [x, y + 1 + n * 0.62, z],
          [x, 29, z],
        ],
        0.05,
        6,
      );
      b.lamp(x + w + 0.8, y + 3, -3.6, i % 2 ? ROSE : WARM, 9);
    }
    const g = new Model();
    gear(g, s.copper, s.iron, 2.4, 22, 6);
    b.turning(g, 18, 11, -5.8, 0.03);
    column(m, s.iceBright, s.gold, 41.6, 3, 28, -4.2, 0.5, true);
  },
  library(b, o) {
    const { m, s } = b;
    // The heavens in brass, the earth on linen.
    const [x, y, z] = [o + 21, 7.4, -5.2];
    lathe(m.round(s.emberSoft), [[-0.42, 0], [-0.3, 0.3], [0, 0.42], [0.3, 0.3], [0.42, 0]], 14, lift(x, y, z)); // prettier-ignore
    b.lamp(x, y, z + 1.6, WARM, 11, { always: true });
    m.round(s.gold).pipe(
      [
        [x, 3, z],
        [x, y - 0.4, z],
      ],
      0.07,
      7,
    );
    lathe(
      m.round(s.gold),
      [
        [0, 1],
        [0.1, 0.9],
        [0.3, 0.2],
        [0.5, 0.08],
      ],
      14,
      lift(x, 3, z),
    );
    for (const [i, r] of [1.1, 1.75, 2.5, 3.2].entries()) {
      const g = new Model();
      g.round(s.gold).pipe(Array.from({ length: 41 }, (_, k): V3 => [sin((k / 40) * TAU) * r, cos((k / 40) * TAU) * r, 0.24 * sin((k / 40) * TAU * 2) * (i % 2 ? 1 : -1)]), 0.035, 6); // prettier-ignore
      const q = 0.14 + 0.07 * ((i * 2) % 3);
      lathe(g.round([s.copper, s.pearl, s.leaf, s.velvet][i]!), [[-q, 0], [-q * 0.7, q * 0.7], [0, q], [q * 0.7, q * 0.7], [q, 0]], 12, ([a, c, d]) => [a, r + c, d]); // prettier-ignore
      b.turning(g, x, y, z, 0.06 / (i + 1));
    }
    for (const [i, at] of [37, 47, 57].entries()) {
      cloth(m, s.linen, s.wood, o + at, 10.4, -5, 4.6, 4.8, 1, 0);
      for (let k = 0; k < 4; k++) m.round([s.bookBlue, s.velvet, s.bookGreen][(i + k) % 3]!).pipe(Array.from({ length: 11 }, (_, q): V3 => [o + at - 1.9 + q * 0.38, 6.6 + k * 0.8 + 0.34 * sin(q * 0.9 + k * 2 + i), -4.84]), 0.035, 4); // prettier-ignore
      b.lamp(o + at, 9.4, -3.6, i === 1 ? GREEN : WARM, 8);
    }
  },
  bears(b, o) {
    const { m, s, chance } = b;
    // Cages without anybody, and a waterfall that stopped on its way.
    const own = bays(o + 9, o + 44, 5.8, 3, 4.2, 3, 2, true);
    wall(m, s.rock, o + 9, o + 44, 2, 13.5, -3.6, 0.9, own);
    for (const [i, bay] of own.entries()) {
      for (let k = 0; k < 8; k++) m.round(s.iron).pipe([[bay.x - 1.85 + k * 0.53, 3, -4], [bay.x - 1.85 + k * 0.53, 8.1, -4]], 0.05, 6); // prettier-ignore
      b.lamp(bay.x, 5, -5.2, i % 2 ? GREEN : VIOLET, 7, { always: true, flicker: 0 });
      crystals(m, i % 2 ? s.leaf : s.iceDark, chance, bay.x + 1, 3, -5, 1.6, 6, 0.8);
    }
    for (let i = 0; i < 26; i++) {
      const x = o + 45 + chance.next() * 14;
      const y = 15 + chance.next() * 2;
      m.round(i % 3 ? s.ice : s.iceBright).pipe([[x, y, -4.6], [x + 0.1, y - 1.2, -3.9], [x, 9 + chance.next() * 1.5, -3.6]], 0.16 + 0.22 * chance.next(), 7); // prettier-ignore
    }
    b.lamp(o + 52, 11, -5.6, COLD, 12, { always: true, flicker: 0 });
    b.lamp(o + 58, 11, -2.6, WARM, 9);
  },
  aqueduct(b, o) {
    const { m, s, chance } = b;
    // The mill and its wheel, which begins to turn when the race thaws.
    const g = new Model();
    const [r, n] = [5, 16];
    for (const z of [-0.5, 0.5]) for (const q of [r, r * 0.72]) g.round(s.woodDark).pipe(Array.from({ length: 33 }, (_, i): V3 => [sin((i / 32) * TAU) * q, cos((i / 32) * TAU) * q, z]), 0.13, 6); // prettier-ignore
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      g.flat(s.wood).box([sin(a) * r * 0.9, cos(a) * r * 0.9, 0], [0.7, 0.05, 0.6], 0, 0);
      if (i % 2 === 0) for (const z of [-0.5, 0.5]) g.round(s.woodDark).pipe([[0, 0, z], [sin(a) * r, cos(a) * r, z]], 0.09, 5); // prettier-ignore
      if (i % 3 === 0) crystals(g, s.iceBright, chance, sin(a) * r, cos(a) * r, 0.4, 0.8, 3, 1);
    }
    lathe(g.round(s.iron), [[-0.9, 0], [-0.9, 0.4], [0.9, 0.4], [1, 0]], 12, ([a, c, d]) => [a, d, c]); // prettier-ignore
    b.wheels.push({ slot: b.kit.mover(g), x: o + 24, y: 8.6, z: -5.2, speed: -0.045, after: 28 });
    m.flat(s.linen).box([o + 36, 9.6, -9], [7, 5.6, 2.4], 0.05);
    const beam = m.flat(s.woodDark);
    for (const y of [4.6, 7, 10.4, 13.7, 15]) beam.box([o + 36, y, -6.56], [7.1, 0.14, 0.08], 0.02);
    for (let i = 0; i <= 6; i++)
      beam.box([o + 29.1 + i * 2.3, 9.6, -6.55], [0.14, 5.5, 0.08], 0.02);
    for (const [x, k] of [[29.1, 1], [42.9, -1]] as const) for (const y of [7, 10.4]) m.round(s.woodDark).pipe([[o + x, y, -6.55], [o + x + k * 2.2, y + 3.3, -6.55]], 0.12, 5); // prettier-ignore
    m.flat(s.stone).box([o + 36, -4, -9], [7.4, 8.4, 2.8], 0.1);
    m.flat(s.snow).prism(
      [
        [-8, 0],
        [8, 0],
        [0, 6],
      ],
      [o + 36, 15, -9],
      [1, 0, 0],
      [0, 1, 0],
      3.1,
    );
    for (let i = 0; i < 6; i++) {
      const [x, y] = [o + 31.4 + (i % 3) * 4.4, 8.6 + Math.floor(i / 3) * 3.4];
      m.flat(s.emberSoft).box([x, y, -6.58], [0.7, 0.85, 0.02]);
      for (const k of [-0.7, 0, 0.7]) m.flat(s.woodDark).box([x + k, y, -6.54], [0.06, 0.95, 0.05]);
      m.flat(s.woodDark).box([x, y, -6.54], [0.75, 0.05, 0.05]);
      m.flat(s.snow).box([x, y - 0.98, -6.45], [0.95, 0.09, 0.2], 0.05);
    }
    b.lamp(o + 33, 10, -4.6, WARM, 11, { always: true });
    b.lamp(o + 40, 10, -4.6, WARM, 11, { always: true });
    b.lamp(o + 60, 11, -2.4, WARM, 9);
  },
  garden(b, o) {
    const { m, s, chance } = b;
    // The rink, with its lights still up from last night.
    for (const [a, z] of [[10, 22], [22, 34], [34, 46], [46, 58]] as const) garland(b, o + a, o + z, 9.4, -3.4, 1.1); // prettier-ignore
    for (const x of [10, 22, 34, 46, 58]) m.round(s.gold).pipe([[o + x, 3, -3.5], [o + x, 9.6, -3.5]], 0.07, 7); // prettier-ignore
    const [x, z, h] = [o + 33, -6.6, 11];
    fir(m, s, chance, x, 3, z, h);
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      const [a, r] = [i * 2.4, h * 0.235 * (1 - t * 0.9)];
      candle(m, s, x + sin(a) * r, 4.1 + t * h * 0.82, z + Math.abs(cos(a)) * r, 0.2);
      if (i % 3 === 0) lathe(m.round(i % 2 ? s.lampRose : s.gold), [[-0.32, 0], [-0.2, 0.13], [-0.08, 0.1], [0, 0]], 9, lift(x + sin(a + 1) * r, 4 + t * h * 0.82, z + Math.abs(cos(a + 1)) * r)); // prettier-ignore
    }
    b.lamp(x, 7, z + 3, [14, 7, 3], 12);
    // Benches under snow, with a pair of skates that somebody forgot.
    for (const q of [14, 26, 42, 51]) {
      m.flat(s.wood).box([o + q, 3.5, -4.4], [1.1, 0.05, 0.25], 0.02);
      for (const k of [-0.9, 0.9])
        m.flat(s.iron).box([o + q + k, 3.24, -4.4], [0.05, 0.24, 0.22], 0.01);
      drift(m, s.snow, chance, o + q - 1, o + q + 1, 3.53, -4.65, -4.15, 0.22);
    }
  },
  clock(b) {
    const { m, s } = b;
    // Windows as narrow as a hand, a stair of them, each with its own piece of the morning.
    const own = [5, 12.6, 20, 27.4, 35].map((x, i): Bay => ({ x, y: 5 + ((i * 5) % 3) * 5.5, w: 2, h: 4.4, top: 1.6 })); // prettier-ignore
    wall(m, s.stone, -9, 41, 2, 29, -8.4, 1, own);
    for (const [i, bay] of own.entries()) {
      tracery(m, s.gold, null, bay, -8.9, 2, 0.06);
      m.flat([s.dial, s.glowRose, s.pearl][i % 3]!).box(
        [bay.x, bay.y + 2.9, -9.6],
        [1.1, 3.2, 0.05],
      );
      b.lamp(bay.x, bay.y + 3, -7, ([[16, 10, 4], ROSE, [5, 9, 14]] as const)[i % 3]!, 12, { always: true, flicker: 0 }); // prettier-ignore
    }
    // The weights on their chains, and what they drive.
    for (const [i, [x, y, r]] of (
      [
        [8, 13, 0.8],
        [17, 21, 1],
        [23, 9.6, 1.1],
        [33, 14, 0.9],
      ] as const
    ).entries()) {
      // prettier-ignore
      m.round(s.iron).pipe([[x, 28, -4.8], [x, y, -4.8]], 0.07, 6);
      for (let k = y; k < 28; k += 0.5) m.flat(s.iron).box([x, k, -4.8], [0.1, 0.13, 0.05], 0.04);
      lathe(m.round(i % 2 ? s.copper : s.gold), [[-3.4, 0], [-3.4, r * 0.8], [-3.2, r], [-0.5, r], [-0.3, r * 0.8], [0, 0.12]], 20, lift(x, y, -4.8)); // prettier-ignore
      b.lamp(x + 1.8, y - 1, -3.4, i % 2 ? WARM : ROSE, 9);
    }
    for (const [x, y, r, teeth, speed] of [
      [12, 22, 2.6, 24, 0.04],
      [28.4, 21, 3.2, 30, -0.03],
      [38, 10.4, 2.2, 20, 0.05],
      [3, 17, 2, 18, -0.06],
    ] as const) {
      // prettier-ignore
      const g = new Model();
      gear(g, r > 2.4 ? s.copper : s.gold, s.iron, r, teeth, 6);
      b.turning(g, x, y, -6.4, speed);
    }
    for (const x of [6, 20, 36]) m.flat(s.woodDark).box([x, 14, -5.6], [0.28, 15, 0.28], 0.04);
    for (const y of [9, 17, 25]) m.flat(s.woodDark).box([20, y, -5.8], [24, 0.24, 0.2], 0.04);
  },
  roofs(b, o) {
    const { m, s } = b;
    // The belfry: arches with the morning in them.
    const own = [31, 38].map((x): Bay => ({ x: o + x - 1.5, y: 13.4, w: 4.6, h: 4.4, top: 2.6 }));
    wall(m, s.block, o + 25, o + 41, 11, 22.4, -3.4, 0.9, own);
    for (const x of [25.2, 33, 40.8]) column(m, s.iceBright, s.gold, o + x, 13, 21.4, -3, 0.34, true); // prettier-ignore
    m.flat(s.roof).prism([[-9.4, 0], [9.4, 0], [0, 6.4]], [o + 33, 22.4, -4.4], [1, 0, 0], [0, 1, 0], 2.3); // prettier-ignore
    m.flat(s.snow).prism([[-9.7, 0.1], [-9.2, 0], [0, 6.3], [9.2, 0], [9.7, 0.1], [0, 6.9]], [o + 33, 22.4, -4.4], [1, 0, 0], [0, 1, 0], 2.36); // prettier-ignore
    lathe(m.round(s.gold), [[0, 0.16], [0.4, 0.08], [0.7, 0.24], [0.95, 0.07], [2.2, 0]], 10, lift(o + 33, 29.1, -4.4)); // prettier-ignore
    b.lamp(o + 29, 18, -4.6, ROSE, 10);
    b.lamp(o + 37, 18, -4.6, WARM, 10);
    for (const [x, z, r, h] of [[6, -13, 2.4, 25], [52, -14, 3, 30], [66, -20, 4, 36]] as const) tower(m, s, s.block, o + x, -12, z, r, h, r * 3.2); // prettier-ignore
  },
  heart(b) {
    const { m, s } = b;
    // What he took out of other winters: each in ice of its own colour.
    const glass = [s.glassViolet, s.glassGreen, s.glassRose, s.glassGold];
    const light: Three[] = [VIOLET, GREEN, ROSE, WARM];
    const own = bays(2, 54, 6.5, 3.6, 3.8, 3.2, 2.4);
    wall(m, s.block, -9, 56, 2, 21, -6, 0.9, own);
    for (const [i, bay] of own.entries()) {
      exhibit(b, bay.x, 3, -7.2, i + 2, glass[i % 4]!, 1.9);
      b.lamp(bay.x, 7.4, -7.6, light[i % 4]!, 8, { always: true, flicker: 0.02 });
      m.flat(s.gold).box([bay.x, 3.35, -5.96], [0.8, 0.2, 0.04], 0.02);
      column(m, s.iceBright, s.gold, bay.x - 3.25, 3, 14, -5.5, 0.3, true);
    }
  },
};
