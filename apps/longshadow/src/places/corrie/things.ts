/** The held things of the wood: what Tam walks on, what hangs, and what stands still in the air. */
import type { V3 } from "@vektor/shell";
import type { Luck } from "../kit/props-wood";
import type { DrawThing } from "../kit/moving";
import { Stock } from "../kit/stock";
import { plume } from "./ground";
import { bend, flake, spray, steps, TAU, tube } from "./shapes";

function dice(seed: number): Luck {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/**
 * A beech leaf as large as a table: flat on top, where she walks, its rim curled up a little, with the stalk at +z and
 * the twig that carries it below.
 */
export function leaf(): { blade: Stock; veins: Stock; twig: Stock } {
  const [blade, veins, twig] = [new Stock(), new Stock(), new Stock()];
  const luck = dice(31);
  const n = 40;
  // Egg-shaped, pointed at the tip (-z), its edge wavy where the side veins end.
  const rings = steps(0, 1, 4).map((out) =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = ((i % n) / n) * TAU;
      const point = 1 + 0.22 * Math.max(0, Math.cos(a)) ** 14;
      const wave = 1 + 0.035 * Math.cos(a * 14) * out;
      const x = Math.sin(a) * 0.96 * point * wave * out;
      const z = -Math.cos(a) * 1.04 * point * wave * out;
      const curl = 0.11 * out ** 3 * (x * x + 0.25 * z * z);
      return [x, 0.05 + curl + 0.012 * Math.sin(a * 5) * out, z];
    }),
  );
  blade.grid(
    rings.map((row) => row.toReversed()),
    (row, i) => [(i / n) * 2, row / 4],
  );
  const under = rings.map((row) => row.map(([x, y, z]): V3 => [x, y - 0.035, z]));
  blade.grid(under, (row, i) => [(i / n) * 2, row / 4]);
  tube(
    veins,
    bend([0, 0.035, 1.1], [0, 0.055, -0.98], 6, -0.012, luck),
    (t) => 0.04 - 0.032 * t,
    4,
  );
  for (const z of [0.62, 0.3, -0.04, -0.38, -0.66])
    for (const side of [-1, 1])
      tube(
        veins,
        [
          [0, 0.05, z],
          [side * 0.4, 0.052, z - 0.16],
          [side * (0.8 - 0.3 * Math.max(0, -z - 0.3)), 0.085, z - 0.38],
        ],
        (t) => 0.016 - 0.012 * t,
        3,
      );
  // The twig comes from under the stalk's end, with two small leaves on it.
  tube(twig, bend([0, 0, 1.04], [0.05, -0.42, 1.55], 4, -0.08, luck), () => 0.045, 6);
  const on = bend([0.05, -0.42, 1.55], [-0.15, -1.25, 1.95], 4, -0.1, luck, 0.1);
  tube(twig, on, (t) => 0.075 + 0.03 * t, 6);
  for (const [at, side] of [
    [1, 1],
    [3, -1],
  ] as const) {
    const from = on[at]!;
    const to: V3 = [from[0] + side * 0.42, from[1] + 0.2, from[2] - 0.12];
    tube(twig, [from, to], (t) => 0.03 - 0.02 * t, 4);
    const tip: V3 = [to[0] + side * 0.4, to[1] + 0.05, to[2] - 0.2];
    const mid: V3 = [(to[0] + tip[0]) / 2, to[1] + 0.03, (to[2] + tip[2]) / 2];
    for (const turn of [1, -1]) {
      const edge: V3 = [mid[0], mid[1], mid[2] + 0.16 * turn];
      flake(veins, to, edge, tip, [0, 1, 0], [0, 1, 0]);
      flake(veins, to, edge, tip, [0, 1, 0], [0, -1, 0]);
    }
  }
  return { blade, veins, twig };
}

/** A torn root across the doorway. */
const root: DrawThing = (stock, [w, h]) => {
  const bark = stock("beech");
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
  const dead = stock("beechPale");
  const luck = dice(19);
  const path = bend([0, -0.04, long / 2 + 0.2], [0, -0.04, -long / 2 - 0.2], 9, 0, luck, 0.08);
  // Gnarled: swellings where boughs left it, and ridges of the bark that is gone.
  const gnarl = (t: number): number =>
    w * (0.56 - 0.1 * t) * (1 + 0.09 * Math.sin(t * 31) * Math.sin(t * 13 + 1));
  tube(dead, path, gnarl, 10, h / w);
  for (const turn of [0.4, 2.1, 3.9, 5.2]) {
    const ridge = path.map(([x, y, z], i): V3 => {
      const a = turn + i * 0.13;
      return [x + Math.cos(a) * w * 0.49, y + Math.sin(a) * h * 0.4, z];
    });
    tube(stock("beech"), ridge, (t) => 0.1 - 0.06 * t, 4);
  }
  // Bark still hanging on in plates, and the splinters where it tore away.
  for (let i = 0; i < 14; i++) {
    const z = long / 2 - long * luck();
    const side = luck() < 0.5 ? -1 : 1;
    const from: V3 = [side * w * 0.45, -h * (0.2 + 0.5 * luck()), z];
    tube(
      stock("beech"),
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
  const [bark, earth] = [stock("beech"), stock("earth")];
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
    const out: V3 = [to[0], 0, -0.6];
    const heart: V3 = [0, to[1] - 2, z];
    const green = stock(i % 2 ? "beechLeaf" : "beechLeafDeep");
    const tip = { at: to, out, radius: 0.95, leaves: 90, heart, high: false };
    spray(stock("beech"), green, tip, luck);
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

/** Smoke over a kiln. */
const smoke: DrawThing = (stock) => plume(stock("smokeThin"), dice(53));

/** By `look` in crates/longshadow/src/places/corrie.rs. */
export const THINGS: Readonly<Record<number, DrawThing>> = {
  30: root,
  32: limb,
  33: beech,
  34: logs,
  35: smoke,
};
