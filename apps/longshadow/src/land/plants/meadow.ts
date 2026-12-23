/** What grows on the valley's ground: the kinds of grass and how thick it stands, by `Cover`. */
import type { Engine, GrassKind } from "@vektor/engine";
import { Cover, PART_STRIDE, PartKind } from "@vektor/longshadow-wasm";

const WHITE = [0.78, 0.76, 0.66] as const;

/** A kind of grass, and how thick it stands, 0..255. */
type Growth = readonly [GrassKind, number];

const GROWTH: Readonly<Partial<Record<keyof typeof Cover, Growth>>> = {
  meadow: [
    { height: 0.36, color: [0.13, 0.19, 0.035], flowers: [0.85, 0.6, 0.04], dry: 0.22, reeds: 1.3 },
    255,
  ],
  // Nothing grows on the path itself; its kind lets the meadow beside it fade out over the edge.
  path: [{ height: 0.14, color: [0.13, 0.17, 0.04], dry: 0.4 }, 0],
  forest: [{ height: 0.24, color: [0.06, 0.11, 0.03], dry: 0.1, reeds: 1.1 }, 70],
  burnt: [{ height: 0.13, color: [0.2, 0.13, 0.06], dry: 1 }, 90],
  frost: [{ height: 0.24, color: [0.2, 0.25, 0.2], dry: 0.3, still: true }, 200],
  chalk: [{ height: 0.12, color: [0.17, 0.2, 0.07], flowers: WHITE, dry: 0.4 }, 60],
  redRock: [{ height: 0.2, color: [0.22, 0.17, 0.06], dry: 0.9 }, 25],
  alp: [{ height: 0.14, color: [0.16, 0.2, 0.045], flowers: [0.35, 0.3, 0.8], dry: 0.3 }, 220],
  marsh: [{ height: 0.42, color: [0.1, 0.15, 0.04], dry: 0.3, reeds: 1.8 }, 210],
};

interface Ground {
  side: number;
  spacing: number;
  cover: Uint8Array<ArrayBuffer>;
  parts: Float32Array;
}

/** Metres: as short as it gets up to the first, as tall as it grows from the second on. */
const YARD = { short: 14, tall: 26, least: 0.38 };
const VERGE = { short: 1, tall: 7, least: 0.45 };

/** How tall the grass stands, 0..255: people mow round their houses, and feet keep the paths' edges low. */
export function mown({ side, spacing, cover, parts }: Ground): Uint8Array<ArrayBuffer> {
  const height = new Uint8Array(side * side).fill(255);
  const from = (-(side - 1) * spacing) / 2;
  const near = (v: number): number =>
    Math.min(Math.max(Math.round((v - from) / spacing), 0), side - 1);
  const cut = (x: number, z: number, { short, tall, least }: typeof YARD): void => {
    for (let j = near(z - tall); j <= near(z + tall); j++) {
      for (let i = near(x - tall); i <= near(x + tall); i++) {
        const d = Math.hypot(from + i * spacing - x, from + j * spacing - z);
        const t = Math.min(Math.max((d - short) / (tall - short), 0), 1);
        const at = j * side + i;
        height[at] = Math.min(height[at]!, Math.round(255 * (least + (1 - least) * t)));
      }
    }
  };
  for (let k = 0; k < parts.length; k += PART_STRIDE) {
    if (parts[k] === PartKind.house) cut(parts[k + 2]!, parts[k + 4]!, YARD);
  }
  for (let i = 0; i < cover.length; i++) {
    if (cover[i] !== Cover.path) continue;
    cut(from + (i % side) * spacing, from + Math.floor(i / side) * spacing, VERGE);
  }
  return height;
}

/** Whether x, z is on the floor of a house, or a step from its wall. */
function indoors(parts: Float32Array, k: number, x: number, z: number): boolean {
  const [dx, dz] = [x - parts[k + 2]!, z - parts[k + 4]!];
  const [s, c] = [Math.sin(parts[k + 5]!), Math.cos(parts[k + 5]!)];
  const [across, along] = [Math.abs(c * dx - s * dz), Math.abs(s * dx + c * dz)];
  return across < parts[k + 6]! / 2 + 0.5 && along < parts[k + 8]! / 2 + 0.5;
}

/** Nothing grows through the floors. */
export function clearFloors({ side, spacing, parts }: Ground, density: Uint8Array): void {
  const from = (-(side - 1) * spacing) / 2;
  for (let k = 0; k < parts.length; k += PART_STRIDE) {
    if (parts[k] !== PartKind.house) continue;
    const reach = Math.hypot(parts[k + 6]!, parts[k + 8]!) / 2 + 1;
    const first = (v: number): number => Math.max(Math.ceil((v - reach - from) / spacing), 0);
    const last = (v: number): number =>
      Math.min(Math.floor((v + reach - from) / spacing), side - 1);
    for (let j = first(parts[k + 4]!); j <= last(parts[k + 4]!); j++) {
      for (let i = first(parts[k + 2]!); i <= last(parts[k + 2]!); i++) {
        if (indoors(parts, k, from + i * spacing, from + j * spacing)) density[j * side + i] = 0;
      }
    }
  }
}

export function createMeadow(engine: Engine, valley: Ground): void {
  const byCover = Object.entries(Cover)
    .toSorted(([, a], [, b]) => a - b)
    .map(([name]) => GROWTH[name as keyof typeof Cover]);
  const density = new Uint8Array(valley.side * valley.side);
  for (let i = 0; i < density.length; i++) density[i] = byCover[valley.cover[i]!]?.[1] ?? 0;
  clearFloors(valley, density);
  engine.setGrass({
    density,
    height: mown(valley),
    kinds: byCover.map((g) => g?.[0] ?? null),
  });
}
