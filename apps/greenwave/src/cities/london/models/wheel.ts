/** The great wheel on the South Bank: 135 m, 32 capsules, held from one side only. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { type V3 } from "@vektor/shell/shape";
import { spot } from "./kit";

const HUB = 70.5;
const RIM = 60;
const SEGMENTS = 64;

const turn = (i: number, n = SEGMENTS): number => (i / n) * Math.PI * 2;
/** Along a capsule: how far from its middle, and its radius there. */
const egg = (r: number, half: number): readonly (readonly [number, number])[] =>
  [0, 0.35, 0.7, 1, 1.3, 1.65, 2].map((t) => {
    const u = t - 1;
    return [u * half, r * Math.sqrt(Math.max(0, 1 - u ** 4))] as const;
  });

export const WHEEL: Model = {
  id: "great-wheel",
  marks: [5],
  // Over the river, its face to Westminster.
  at: [-532, 0, 462],
  bearing: 277.3,
  far: 1100,
  build(kit) {
    const s = spot(kit);
    const at = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, HUB + Math.sin(a) * r, z];
    for (let i = 0; i < SEGMENTS; i++) {
      const [a, b] = [turn(i), turn(i + 1)];
      // Two outer chords and an inner one, laced together.
      for (const z of [-2.6, 2.6]) {
        s.near("steelWhite").bar(at(a, RIM + 1.6, z), at(b, RIM + 1.6, z), 0.55);
        s.near("lineViolet").line([at(a, RIM + 1.2, z), at(b, RIM + 1.2, z)], 0.16);
        s.near("lineViolet").line([at(a, RIM + 1.6, z), at(b, RIM - 2, 0)], 0.13);
        s.near("lineViolet").line([at(a, RIM - 2, 0), at(b, RIM + 1.6, z)], 0.13);
      }
      s.near("steelWhite").bar(at(a, RIM - 2, 0), at(b, RIM - 2, 0), 0.6);
      s.near("lineLampRed").line([at(a, RIM - 2.45, 0), at(b, RIM - 2.45, 0)], 0.13);
      s.near("lineWhite").line([at(a, RIM + 1.6, -2.6), at(a, RIM + 1.6, 2.6)], 0.14);
      s.near("lineGrey").line([at(a, 1.6, i % 2 ? -3.4 : 3.4), at(a, RIM - 2, 0)], 0.045);
      s.far("lineViolet").line([at(a, RIM, 0), at(b, RIM, 0)], 0.9);
      if (i % 4 === 0) s.far("lineGrey").line([at(a, 2, 0), at(a, RIM - 2, 0)], 0.05);
    }
    for (let i = 0; i < 32; i++) {
      const [x, y] = at(turn(i, 32), RIM + 4.6, 0);
      // Eggs of glass, their floors level, their rings of steel.
      const rows = egg(1.95, 3.7).map(([z, r]) =>
        Array.from({ length: 11 }, (_, k): V3 => {
          const a = (k / 10) * Math.PI * 2;
          return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
        }),
      );
      s.near("clearGlass").grid(rows);
      s.near("steelPale").box([x, y - 1.35, 0], [2.6, 0.9, 5.6]);
      s.near("lampWarm").box([x, y + 1.55, 0], [0.9, 0.12, 3.6]);
      for (const z of [-1.5, 1.5]) {
        const ring = Array.from({ length: 13 }, (_, k): V3 => {
          const a = (k / 12) * Math.PI * 2;
          return [x + Math.cos(a) * 2.02, y + Math.sin(a) * 2.02, z];
        });
        s.near("lineWhite").line(ring, 0.12);
      }
      s.far("lampWarm").box([x, y, 0], [2, 2, 5]);
    }
    // Hub, axle, the two legs on the bank and the cables behind them.
    const spin = (z0: number, z1: number, r: number): V3[][] =>
      [z0, z1].map((z) =>
        Array.from({ length: 17 }, (_, k): V3 => {
          const a = (k / 16) * Math.PI * 2;
          return [Math.cos(a) * r, HUB + Math.sin(a) * r, z];
        }),
      );
    s.both("steelWhite").grid(spin(-4.6, 9, 1.7));
    for (const z of [-3.6, 3.6]) s.near("steelWhite").grid(spin(z - 0.4, z + 0.4, 2.5));
    s.near("steelWhite").facing(spin(-4.6, -4.6, 1.7)[0]!.slice(0, 16), [0, 0, -1]);
    for (const x of [-1, 1]) {
      s.both("floodSteelBright").pipe(
        [
          [x * 2, HUB + 1, 8.6],
          [x * 11, HUB / 2 + 6, 24],
          [x * 19, 3, 37],
        ],
        1.35,
        12,
      );
      for (const dx of [0, 1.2, 2.4])
        s.near("lineWhite").line(
          [
            [x * (1 + dx * 0.3), HUB, 9],
            [x * (5 + dx * 2), 4, 66],
          ],
          0.13,
        );
      s.near("concrete").box([x * 19, 2, 38], [7, 5, 7]);
    }
    s.near("floodSteelBright").bar([-11, HUB / 2 + 6, 24], [11, HUB / 2 + 6, 24], 1.1);
    // The landing stage in the river.
    s.near("steelWhite").box([0, 3.4, 1], [62, 0.8, 15]);
    for (let i = 0; i <= 20; i++) {
      s.near("lampWhite").box([-30 + i * 3, 4.6, -6.3], [0.16, 1.4, 0.16]);
      if (i % 5 === 0) s.near("steelDark").box([-30 + i * 3, 0.4, -5], [1, 6, 1]);
    }
    s.near("steelWhite").box([0, 5.4, 7.5], [22, 3.4, 3]);
    s.near("lampWindow").box([0, 5.6, 5.95], [20, 1.8, 0.1]);
  },
};
