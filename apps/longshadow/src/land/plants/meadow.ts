/** What grows on the valley's ground: the kinds of grass and how thick it stands, by `Cover`. */
import type { Engine, GrassKind } from "@vektor/engine";
import { Cover } from "@vektor/longshadow-wasm";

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

export function createMeadow(
  engine: Engine,
  valley: { side: number; cover: Uint8Array<ArrayBuffer> },
): void {
  const byCover = Object.entries(Cover)
    .toSorted(([, a], [, b]) => a - b)
    .map(([name]) => GROWTH[name as keyof typeof Cover]);
  const density = new Uint8Array(valley.side * valley.side);
  for (let i = 0; i < density.length; i++) density[i] = byCover[valley.cover[i]!]?.[1] ?? 0;
  engine.setGrass({ density, kinds: byCover.map((g) => g?.[0] ?? null) });
}
