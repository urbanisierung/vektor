/** The held things of the wood: what Tam walks on, what hangs, and what stands still in the air. */
import type { V3 } from "@vektor/shell";
import type { Luck } from "../kit/props-wood";
import type { DrawThing } from "../kit/moving";
import { Stock } from "../kit/stock";
import { bend, foliage, TAU, tube } from "./shapes";

function dice(seed: number): Luck {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** A beech leaf as large as a table: flat on top, where she walks, with its stalk at +z. */
export function leaf(): { blade: Stock; veins: Stock } {
  const [blade, veins] = [new Stock(), new Stock()];
  const luck = dice(31);
  const n = 34;
  const edge = Array.from({ length: n }, (_, i): V3 => {
    const a = (i / n) * TAU;
    // Pointed at the tip (-z), round at the sides, a little toothed.
    const point = 1 + 0.16 * Math.max(0, Math.cos(a)) ** 12;
    const tooth = i % 2 === 0 ? 1.03 : 0.95;
    return [Math.sin(a) * 1.02 * point * tooth, 0.02 + 0.03 * luck(), -Math.cos(a) * point * tooth];
  });
  const top: V3 = [0, 0.065, 0];
  const bottom: V3 = [0, -0.07, 0];
  for (let i = 0; i < n; i++) {
    // Going round with the compass, seen from above.
    const [a, b] = [edge[i]!, edge[(i + 1) % n]!];
    blade.sheet([top, b, a], [1, 0, 0], [0, 0, 1], 2);
    blade.sheet([bottom, a, b], [1, 0, 0], [0, 0, 1], 2);
  }
  tube(
    veins,
    bend([0, 0.035, 1.12], [0, 0.04, -0.95], 5, -0.03, luck),
    (t) => 0.045 - 0.035 * t,
    5,
  );
  for (const z of [0.45, 0, -0.42])
    for (const side of [-1, 1])
      tube(
        veins,
        [
          [0, 0.05, z],
          [side * 0.42, 0.06, z - 0.22],
          [side * 0.8, 0.035, z - 0.5],
        ],
        (t) => 0.022 - 0.016 * t,
        4,
      );
  tube(veins, bend([0, 0, 1], [0, -0.45, 1.5], 4, -0.1, luck), () => 0.04, 5);
  return { blade, veins };
}

/** A torn root across the doorway. */
const root: DrawThing = (stock, [w, h]) => {
  const bark = stock("bark");
  const luck = dice(7);
  for (const [a, b, r] of [
    [[-w / 2, h / 2, 0], [w / 2 - 0.2, -h / 2, 0], 0.26],
    [[w / 2, h / 2 - 0.1, 0.05], [-w / 2 + 0.3, -h / 2, 0], 0.2],
    [[-w / 2 + 0.1, 0.2, -0.05], [w / 2, -0.3, 0.1], 0.14],
    [[0.1, h / 2, 0], [-0.2, -h / 2, 0.05], 0.17],
    [[-w / 2, -0.6, 0], [w / 2, 0.75, 0], 0.11],
  ] as const)
    tube(bark, bend(a, b, 6, 0.1, luck, 0.14), (t) => r * (1.1 - 0.45 * t), 7);
};

/** A dead limb, its broken end at -z. Level, she walks on its top. */
const limb: DrawThing = (stock, [w, h, long]) => {
  const dead = stock("barkPale");
  const luck = dice(19);
  const path = bend([0, -0.04, long / 2 + 0.2], [0, -0.04, -long / 2 - 0.2], 9, 0, luck, 0.08);
  tube(dead, path, (t) => w * (0.56 - 0.1 * t), 10, h / w);
  // Bark still hanging on in plates, and the splinters where it tore away.
  for (let i = 0; i < 14; i++) {
    const z = long / 2 - long * luck();
    const side = luck() < 0.5 ? -1 : 1;
    const from: V3 = [side * w * 0.45, -h * (0.2 + 0.5 * luck()), z];
    tube(
      stock("bark"),
      [from, [from[0], from[1], z - 0.5 - luck()]],
      () => 0.07 + 0.08 * luck(),
      5,
    );
  }
  for (let i = 0; i < 6; i++) {
    const from: V3 = [(luck() - 0.5) * w * 0.8, -h * 0.5 + (luck() - 0.5) * 0.3, -long / 2];
    const to: V3 = [from[0] * 1.2, from[1], -long / 2 - 0.5 - luck()];
    tube(dead, [from, to], (t) => 0.13 - 0.12 * t, 4);
  }
  for (const [at, side, far] of [
    [0.3, -1, 0.9],
    [0.52, 1, 0.7],
    [0.78, -1, 1.2],
    [0.9, 1, 0.8],
  ] as const) {
    const z = long / 2 - long * at;
    const from: V3 = [side * w * 0.42, -0.05, z];
    const to: V3 = [side * (w * 0.5 + far), -0.5 + far, z - 0.5];
    tube(dead, bend(from, to, 4, -0.1, luck, 0.12), (t) => 0.12 - 0.1 * t, 6);
  }
};

/** A young beech torn out of the bank: the root plate at +z, the crown at -z. */
const beech: DrawThing = (stock, [w, h, long]) => {
  const [bark, earth] = [stock("bark"), stock("floor")];
  const luck = dice(43);
  const path = bend([0, -0.05, long / 2 + 0.3], [0, -0.05, -long / 2], 10, 0, luck, 0.06);
  tube(bark, path, (t) => w * (0.55 - 0.2 * t), 11, h / w);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const to: V3 = [Math.cos(a) * 1.5, Math.sin(a) * 1.3, long / 2 + 0.5 + luck() * 0.5];
    tube(bark, bend([0, 0, long / 2], to, 4, 0.1, luck, 0.25), (t) => 0.22 - 0.19 * t, 6);
    tube(earth, [[0, 0, long / 2 + 0.2], to], (t) => 0.4 - 0.3 * t, 5);
  }
  for (let i = 0; i < 7; i++) {
    const z = -long / 2 + 0.3 + i * 0.5;
    const side = i % 2 === 0 ? 1 : -1;
    const to: V3 = [side * (1 + luck()), -0.3 + luck(), z - 1.2];
    tube(bark, bend([0, 0, z], to, 3, 0, luck, 0.15), (t) => 0.14 - 0.1 * t, 5);
    foliage(stock("leafDeep"), stock("leaf"), to, 0.8, 30, luck);
  }
};

/** Pit props, chained on their way down. */
const logs: DrawThing = (stock, [w, h, d]) => {
  const [timber, iron] = [stock("timber"), stock("iron")];
  const luck = dice(11);
  const r = 0.21;
  for (const [row, many] of [5, 4, 3].entries())
    for (let i = 0; i < many; i++) {
      const z = (i - (many - 1) / 2) * r * 2.15;
      const y = -h / 2 + r + row * r * 1.75;
      const [from, to] = [-w / 2 + luck() * 0.2, w / 2 - luck() * 0.2];
      tube(timber, bend([from, y, z], [to, y, z], 2, 0, luck, 0.03), () => r, 8);
    }
  for (const x of [-w * 0.3, w * 0.3]) {
    const ring: V3[] = [
      [x, -h / 2, -d / 2 + 0.1],
      [x, -0.1, -d * 0.4],
      [x, h / 2 + 0.03, 0],
      [x, -0.1, d * 0.4],
      [x, -h / 2, d / 2 - 0.1],
    ];
    for (let i = 1; i < ring.length; i++) tube(iron, [ring[i - 1]!, ring[i]!], () => 0.035, 5);
  }
};

/**
 * Smoke that was rising when the light stopped. The thing's middle is 9.3 m above the ground, the kiln's crown 2.6 m.
 */
const smoke: DrawThing = (stock) => {
  const grey = stock("smoke");
  for (const [wide, turn] of [
    [1, 0],
    [0.55, 2],
  ] as const) {
    const path = Array.from({ length: 19 }, (_, i): V3 => {
      const t = i / 18;
      const a = turn + t * 7;
      return [Math.sin(a) * t * 0.55, -6.8 + t * 13.2, Math.cos(a) * t * 0.55];
    });
    const swell = (t: number): number =>
      wide * (0.3 + 1.6 * t ** 0.8) * (1 + 0.22 * Math.sin(t * 23 + turn)) * (1 - t ** 6 * 0.7);
    tube(grey, path, swell, 12);
  }
};

/** By `look` in crates/longshadow/src/places/corrie.rs. */
export const THINGS: Readonly<Record<number, DrawThing>> = {
  30: root,
  32: limb,
  33: beech,
  34: logs,
  35: smoke,
};
