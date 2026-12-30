/** The ground of an island: a piece cut out of a garden, in a hoop of brass, on four threads. */
import type { Mesher, V3 } from "@vektor/shell";
import { HANG } from "../core/level";
import { ball, blade, limb, turned } from "../look/forms";
import { Model, random } from "../look/kit";
import { hills, smooth } from "../look/noise";
import type { Stock } from "./stock";

const TAU = Math.PI * 2;

export interface Shape {
  radius: number;
  deep: number;
  seed: number;
  /** How far the ground rises at the back. */
  hill: number;
}
/** How high the ground is. In front, where Pim walks and things lie, it is level. */
export const lift = (x: number, z: number, { hill, seed, radius }: Shape): number => {
  const back = smooth(1.5, 3.2, -z);
  const rim = smooth(radius, radius - 0.5, Math.hypot(x, z));
  return back * rim * hill * (0.7 + 0.5 * hills(x * 0.7, z * 0.7, seed));
};

export function ground(m: Model, s: Stock, shape: Shape, top = s.turf, sides = 72): void {
  const { radius: R, deep, seed } = shape;
  const ring = (r: number, y: (x: number, z: number) => number, rough: number, at: number): V3[] =>
    Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      const [sx, cz] = [Math.sin(a), Math.cos(a)];
      const n =
        1 +
        rough * hills(sx * 2.2 + 9, cz * 2.2 + at * 2.6, seed) +
        rough * 0.6 * hills(sx * 6, cz * 6 + at * 6, seed + 1);
      const [x, z] = [sx * r * n, cz * r * n];
      return [x, y(x, z), z];
    });
  const under: V3[][] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = 0.06 + (R - 0.06) * Math.pow(t, 0.62);
    const y = -deep * (1 - t) ** 0.85 - 0.16;
    under.push(ring(r, () => y - 0.14 * hills(i * 1.7, r * 3, seed), 0.16 * (1 - t) ** 0.6, t));
  }
  m.round(s.earth).grid(under, true);
  const rim = under.at(-1)!;
  const green: V3[][] = [rim];
  // The sod hangs over the rim a little.
  green.push(ring(R + 0.07, (x, z) => -0.13 + 0.04 * hills(x * 5, z * 5, seed), 0.006, 0));
  for (const r of [1.012, 0.985, 0.94, 0.86, 0.76, 0.64, 0.5, 0.36, 0.2, 0.002])
    green.push(ring(R * r, (x, z) => (r > 1 ? -0.035 : lift(x, z, shape)), 0, 0));
  m.round(top).grid(green, true);
}

/** Ivy over the rim, and roots that look out below. Little of it hangs in front of what lies behind. */
export function trails(m: Model, s: Stock, { radius: R, deep, seed }: Shape, many = 26): void {
  const luck = random(seed * 31 + 7);
  for (let i = 0; i < many; i++) {
    const a = (i + 0.8 * luck()) * (TAU / many);
    const long = 0.35 + 1.25 * luck() ** 2;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const sway = 0.2 * (luck() - 0.5);
    const at = (t: number): V3 => [
      sx * (R + 0.14 - 0.12 * t) + sway * t * cz,
      0.02 - 0.2 * Math.min(1, t * 6) - long * t,
      cz * (R + 0.14 - 0.12 * t) - sway * t * sx,
    ];
    limb(m.round(s.stalk), [at(0), at(0.2), at(0.6), at(1)], [0.014, 0.012, 0.009, 0.003], 5);
    const leaves = Math.round(6 + long * 13);
    for (let k = 0; k < leaves; k++) {
      const t = (k + luck()) / leaves;
      const p = at(t);
      const b = a + (luck() - 0.5) * 2.6;
      const size = (0.1 + 0.07 * luck()) * (1.1 - 0.5 * t);
      blade(
        m.round(luck() < 0.3 ? s.grassLight : s.vine),
        p,
        [p[0] + Math.sin(b) * size, p[1] - size * 0.7, p[2] + Math.cos(b) * size],
        [Math.sin(b) * 0.6, 1, Math.cos(b) * 0.6],
        size * 0.42,
      );
    }
  }
  for (let i = 0; i < 15; i++) {
    const a = luck() * TAU;
    const r = R * (0.15 + 0.6 * luck());
    const y = -deep * (1 - (r / R) ** 1.6) ** 0.85 - 0.02;
    const long = 0.4 + 0.9 * luck();
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const [dx, dz] = [(luck() - 0.3) * Math.sin(a), (luck() - 0.3) * Math.cos(a)];
    limb(
      m.round(s.rope),
      [
        [x, y, z],
        [x + dx * 0.4, y - long * 0.35, z + dz * 0.4],
        [x + dx * 0.3, y - long * 0.7, z + dz * 0.2],
        [x + dx * 0.7, y - long, z + dz * 0.6],
      ],
      [0.05, 0.034, 0.02, 0.004],
      6,
    );
  }
}

export function rig(m: Model, s: Stock, R: number, high = HANG): void {
  const hoop = Array.from({ length: 65 }, (_, k): V3 => {
    const a = (k / 64) * TAU;
    return [Math.sin(a) * (R + 0.1), -0.2, Math.cos(a) * (R + 0.1)];
  });
  m.round(s.brass).pipe(hoop, 0.075, 10);
  const hub: V3 = [0, high - 0.62, 0];
  for (let k = 0; k < 4; k++) {
    const a = TAU / 8 + (k / 4) * TAU;
    const foot: V3 = [Math.sin(a) * (R + 0.1), -0.14, Math.cos(a) * (R + 0.1)];
    ball(m.round(s.brassPlain), foot, [0.13, 0.13, 0.13], 14);
    m.round(s.silk).pipe([foot, hub], 0.022, 6);
    ball(m.round(s.brassPlain), [foot[0], 0.16, foot[2]], [0.05, 0.09, 0.05], 10);
  }
  turned(
    m.round(s.brass),
    [0, high - 0.8, 0],
    [
      [0, 0],
      [0.03, 0.12],
      [0.1, 0.17],
      [0.2, 0.12],
      [0.26, 0.05],
      [0.5, 0.035],
      [0.5, 0],
    ],
    20,
  );
  const eye = Array.from({ length: 21 }, (_, k): V3 => {
    const a = (k / 20) * TAU;
    return [Math.sin(a) * 0.17, high - 0.13 + Math.cos(a) * 0.17, 0];
  });
  m.round(s.brassPlain).pipe(eye, 0.035, 8);
}

/** Blades of grass, and flowers among them, outside the way (`free`). */
export function grass(
  m: Model,
  s: Stock,
  shape: Shape,
  many: number,
  free: (x: number, z: number) => boolean,
  flowers: readonly number[] = [],
): void {
  const luck = random(shape.seed * 77 + 5);
  const kinds: Mesher[] = [m.round(s.grass), m.round(s.grassLight)];
  for (let i = 0; i < many; i++) {
    const a = luck() * TAU;
    // Thicker towards the rim.
    const r = shape.radius * 0.99 * Math.sqrt(0.12 + 0.88 * luck());
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const path = Math.abs(z - 0.55) < 0.95;
    if (!free(x, z)) continue;
    const tall = (path ? 0.07 : 0.16 + 0.24 * luck()) * (0.75 + 0.5 * hills(x * 2, z * 2, 3));
    const y = lift(x, z, shape) - 0.015;
    const b = luck() * TAU;
    const lean = tall * (0.25 + 0.5 * luck());
    blade(
      kinds[luck() < 0.35 ? 1 : 0]!,
      [x, y, z],
      [x + Math.sin(b) * lean, y + tall, z + Math.cos(b) * lean],
      [Math.cos(b), 0.4, -Math.sin(b)],
      0.018 + 0.01 * luck(),
      [1, 0.75, 0.05],
      tall * 0.15,
    );
    if (flowers.length && !path && luck() < 0.07) {
      const top: V3 = [x + 0.03, y + tall * 1.25, z];
      limb(kinds[0]!, [[x, y, z], top], [0.009, 0.007], 4);
      const petals = m.round(flowers[Math.floor(luck() * flowers.length)]! as Stock["poppy"]);
      for (let k = 0; k < 5; k++) {
        const c = (k / 5) * TAU + b;
        blade(
          petals,
          top,
          [top[0] + Math.sin(c) * 0.07, top[1] + 0.025, top[2] + Math.cos(c) * 0.07],
          [0, 1, 0],
          0.035,
        );
      }
      ball(m.round(s.yellow), [top[0], top[1] + 0.012, top[2]], [0.02, 0.014, 0.02], 7);
    }
  }
}
