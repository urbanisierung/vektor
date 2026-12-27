/** A date palm: a trunk with the stumps of old leaves and a crown of feathers, made of plain triangles. Cheap enough for rows along a road. */
import type { Shape, V3 } from "@vektor/shell/shape";
import type { Rgb } from "@vektor/engine";
import { type Kit, type Model, paint, type Stuff } from "../kit";

/** Lamps in the ground shine up at them at night. */
const shone = (stuff: Stuff, emissive: Rgb): Stuff => ({
  ...stuff,
  lit: true,
  atNight: true,
  emissive,
});
const LEAF = shone(paint([0.075, 0.115, 0.035], 0.75), [1.2, 1.15, 0.95]);
const TRUNK = shone(paint([0.19, 0.135, 0.085], 0.95), [0.9, 0.85, 0.65]);
const DRY = paint([0.24, 0.17, 0.08], 0.9);
/** Metres to the heart of the crown, and of a leaf. */
const HIGH = 8.4;
const LONG = 3.9;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** Seen from both sides. */
function leaf(shape: Shape, a: V3, b: V3, c: V3): void {
  shape.face([a, b, c]);
  shape.face([c, b, a]);
}

/** One feather: it rises, bends over and hangs; `n` leaflets on each side. */
function feather(shape: Shape, turn: number, rise: number, long: number, n: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (t: number): V3 => {
    const out = long * t * (1 - 0.18 * t);
    const up = HIGH + long * (rise * t - (0.55 + 0.45 * rise) * 1.25 * t * t);
    return [c * out, up, s * out];
  };
  const side: V3 = [-s, 0, c];
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (0.88 * i) / n;
    const next = t + (n > 6 ? 0.62 : 1.1) / n;
    const wide = long * 0.24 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86));
    for (const hand of [-1, 1]) {
      // Leaflets point forward and hang a little from the rib.
      const tip = add(
        at(Math.min(1, t + 0.16)),
        add(scale(side, hand * wide), [0, -wide * 0.42, 0]),
      );
      leaf(shape, at(t), at(Math.min(1, next)), tip);
    }
  }
}

const palm =
  (level: 0 | 1 | 2) =>
  (kit: Kit): void => {
    const trunk = kit.of(TRUNK);
    const rings = level === 0 && !kit.lean ? 9 : 2;
    const profile: [number, number][] = [[-0.4, 0.34]];
    for (let i = 0; i < rings; i++) {
      const y = (HIGH * (i + 1)) / rings;
      const r = 0.25 - 0.05 * (y / HIGH);
      if (rings > 2) profile.push([y - 0.12, r + 0.045]);
      profile.push([y, r]);
    }
    trunk.lathe([0, 0, 0], profile, level === 0 ? 7 : 4);
    const [feathers, leaflets] = kit.lean
      ? (
          [
            [15, 5],
            [11, 3],
            [8, 2],
          ] as const
        )[level]
      : (
          [
            [24, 13],
            [16, 5],
            [9, 2],
          ] as const
        )[level];
    for (let i = 0; i < feathers; i++) {
      // By the golden angle, the inner ones steep, the outer ones hanging.
      const t = i / feathers;
      feather(kit.of(LEAF), i * 2.39996, 1.25 - 1.45 * t, LONG * (0.86 + 0.14 * t), leaflets);
    }
    if (level === 0 && !kit.lean)
      for (let i = 0; i < 6; i++) feather(kit.of(DRY), i * 1.1 + 0.4, -0.75, LONG * 0.55, 4);
  };

export const PALM: Readonly<Record<string, Model>> = {
  palm: {
    levels: [
      { to: 60, build: palm(0) },
      { to: 190, build: palm(1) },
      { to: 900, build: palm(2) },
    ],
  },
};
