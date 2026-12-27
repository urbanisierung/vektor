/** The town by the warm sea, for `Look.city` "riviera": old houses of stucco under tiles, blocks of flats with balconies in bands. Same data as land/city.ts. */
import type { Material, Rgb } from "@vektor/engine";
import type { SurfaceSet } from "@vektor/shell/surfaces";
import { boxes, chance, type CityStyle, FLOOR } from "./city";
import { Mesher, type Point } from "./houses/plan";
import { HOUSES } from "./houses/surfaces";
import wgsl from "./riviera.wgsl?raw";

export const RIVIERA_SURFACES: SurfaceSet = { layers: HOUSES.layers, wgsl };

const STUCCO = {
  cream: [0.8, 0.66, 0.44],
  butter: [0.82, 0.62, 0.31],
  ochre: [0.72, 0.43, 0.17],
  rose: [0.76, 0.47, 0.36],
  coral: [0.68, 0.32, 0.2],
  white: [0.83, 0.79, 0.71],
} as const satisfies Record<string, Rgb>;
const FLATS = {
  chalk: [0.8, 0.78, 0.73],
  sand: [0.76, 0.66, 0.52],
  shell: [0.78, 0.62, 0.52],
} as const satisfies Record<string, Rgb>;
type Wall = keyof typeof STUCCO | keyof typeof FLATS;
const TRIMS = ["trim", "iron", "tiles", "slab", "cloth", "sail", "leaf", "pane", "dark"] as const;
type Stuff = Wall | (typeof TRIMS)[number];

const plain = (baseColor: Rgb, roughness = 0.9): Material => ({ baseColor, roughness });
function materials(surfaces: Readonly<Record<string, number>>): Record<Stuff, Material> {
  const wall = (layer: string, baseColor: Rgb): Material => ({
    baseColor,
    roughness: 1,
    layer: surfaces[layer]!,
    windows: [2, 2],
    atNight: true,
    emissive: [1.7, 1.2, 0.6],
  });
  const walls = (layer: string, set: Record<string, Rgb>) =>
    Object.fromEntries(Object.entries(set).map(([name, colour]) => [name, wall(layer, colour)]));
  return {
    ...(walls("facade", { ...STUCCO }) as Record<keyof typeof STUCCO, Material>),
    ...(walls("boards", { ...FLATS }) as Record<keyof typeof FLATS, Material>),
    trim: plain([0.74, 0.69, 0.59]),
    iron: plain([0.03, 0.035, 0.04], 0.5),
    tiles: { baseColor: [0.62, 0.27, 0.13], roughness: 1, layer: surfaces["tiles"]! },
    slab: {
      baseColor: [0.74, 0.68, 0.59],
      roughness: 1,
      layer: surfaces["concrete"]!,
      tiling: 1 / 3,
    },
    cloth: plain([0.7, 0.2, 0.05]),
    sail: plain([0.78, 0.72, 0.6]),
    leaf: plain([0.05, 0.105, 0.025], 1),
    pane: plain([0.035, 0.05, 0.065], 0.1),
    dark: plain([0.05, 0.045, 0.04], 0.6),
  };
}

interface Shape {
  wall: Wall;
  storeys: number;
  long: number;
  wide: number;
  roof: "hip" | "flat";
  /** Balconies all around in bands. */
  flats?: boolean;
  hall?: boolean;
  /** Awnings over shops. */
  shops?: boolean;
}
/** From p to q outwards, on the side `s` of a house. */
const span = (s: number, p: number, q: number): readonly [number, number] =>
  s > 0 ? [p, q] : [-q, -p];
/** Deep into the ground: on a slope the lower side has some storeys more. */
const ROOT = 15;

export function buildRiviera(shape: Shape, level: 0 | 1): Map<string, Mesher> {
  const { wall, storeys, long, wide, roof, flats, shops } = shape;
  const meshes = new Map<string, Mesher>();
  const of = (stuff: Stuff): Mesher => {
    let mesh = meshes.get(stuff);
    if (!mesh) meshes.set(stuff, (mesh = new Mesher()));
    return mesh;
  };
  const box = boxes(of);
  const high = storeys * FLOOR;
  const [l, w] = [long / 2, wide / 2];
  const near = level === 0;
  const flat4 = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  const ring = (stuff: Stuff, y0: number, y1: number, out: number): void =>
    box(stuff, [-l - out, l + out], [y0, y1], [-w - out, w + out], stuff);
  /** Cloth that slopes out over z = `z`, seen from above and below. */
  const awning = (
    stuff: Stuff,
    [x0, x1]: readonly [number, number],
    y: number,
    z: number,
    reach: number,
  ): void => {
    const s = Math.sign(z);
    const p: Point[] = [
      [x0, y, z],
      [x1, y, z],
      [x1, y - 0.55, z + s * reach],
      [x0, y - 0.55, z + s * reach],
    ];
    of(stuff).face(p, flat4, [0, 1, 0]);
    of(stuff).face(p, flat4, [0, -1, 0]);
    const [a, b] = [p[3]!, p[2]!];
    of(stuff).face([[a[0], a[1] - 0.22, a[2]], [b[0], b[1] - 0.22, b[2]], b, a], flat4, [0, 0, s]);
  };

  box(wall, [-l, l], [-ROOT, high], [-w, w], null, true);
  const top = high;
  if (roof === "hip") {
    const over = 0.55;
    if (near) ring("trim", top - 0.42, top - 0.05, 0.28);
    const [a, b] = [l + over, w + over];
    const rise = w * 0.42;
    const ridge = Math.max(0.2, l - w * 0.9);
    const y = top - 0.12;
    const run = Math.hypot(b, rise) / 3;
    for (const s of [-1, 1]) {
      of("tiles").face(
        [
          [-a, y, s * b],
          [a, y, s * b],
          [ridge, y + rise, 0],
          [-ridge, y + rise, 0],
        ],
        [
          [0, run],
          [(2 * a) / 3, run],
          [(a + ridge) / 3, 0],
          [(a - ridge) / 3, 0],
        ],
        [0, 1, s * 0.4],
      );
      const hip = Math.hypot(a - ridge, rise) / 3;
      of("tiles").face(
        [
          [s * a, y, -b],
          [s * a, y, b],
          [s * ridge, y + rise, 0],
        ],
        [
          [0, hip],
          [(2 * b) / 3, hip],
          [b / 3, 0],
        ],
        [s * 0.4, 1, 0],
      );
    }
    if (near)
      for (const x of [-l * 0.42, l * 0.3]) {
        box(wall, [x - 0.45, x + 0.45], [top, top + rise + 0.7], [w * 0.2, w * 0.2 + 0.7], "trim");
        box(
          "tiles",
          [x - 0.55, x + 0.55],
          [top + rise + 0.7, top + rise + 0.85],
          [w * 0.2 - 0.1, w * 0.2 + 0.8],
        );
      }
  } else {
    of("slab").face(
      [
        [-l, top - 0.7, -w],
        [l, top - 0.7, -w],
        [l, top - 0.7, w],
        [-l, top - 0.7, w],
      ],
      [
        [0, 0],
        [long / 3, 0],
        [long / 3, wide / 3],
        [0, wide / 3],
      ],
      [0, 1, 0],
    );
    // A flat on the roof behind its own terrace, with plants and a sail against the sun.
    box(
      flats ? wall : "trim",
      [-l * 0.62, l * 0.55],
      [top - 0.7, top + 2.6],
      [-w * 0.6, w * 0.6],
      "slab",
      true,
    );
    if (near) {
      ring("trim", top + 2.55, top + 2.75, -Math.min(l, w) * 0.34);
      for (const s of [-1, 1]) {
        box("trim", [-l, l], [top - 0.7, top + 0.12], [s * w - 0.12, s * w + 0.12]);
        box("trim", [s * l - 0.12, s * l + 0.12], [top - 0.7, top + 0.12], [-w, w]);
        for (let k = 0; k < 4; k++) {
          const x = -l * 0.85 + l * 0.5 * k + (s > 0 ? l * 0.1 : 0);
          const h = 0.45 + 0.5 * chance(k + long, s * wide);
          box(
            "leaf",
            [x, x + l * 0.3],
            [top, top + h],
            [s * (w - 0.55) - 0.3, s * (w - 0.55) + 0.3],
          );
        }
      }
      awning("sail", [-l * 0.35, l * 0.2], top + 2.4, w * 0.6, w * 0.3);
      box("dark", [l * 0.3, l * 0.42], [top + 2.6, top + 3.9], [-w * 0.2, w * 0.2]);
    }
  }

  if (flats) {
    const reach = 1.35;
    if (near) {
      const bays = Math.max(2, Math.round(long / 6));
      for (const s of [-1, 1]) {
        const at: readonly [number, number] = s > 0 ? [w, w + reach] : [-w - reach, -w];
        const edge: readonly [number, number] =
          s > 0 ? [w + reach - 0.1, w + reach] : [-w - reach, -w - reach + 0.1];
        for (let k = 1; k < storeys; k++) {
          const y = k * FLOOR;
          box("trim", [-l, l], [y - 0.22, y], at);
          // Every third band is of glass between steel.
          box(
            (k + storeys) % 3 === 0 && storeys < 12 ? "pane" : "trim",
            [-l, l],
            [y, y + 0.95],
            edge,
          );
          for (let b = 0; b < bays; b++) {
            const lucky = chance(b * 3.1 + k, s * storeys + long);
            const x = -l + (long * b) / bays;
            if (lucky < 0.26)
              awning(
                lucky < 0.12 ? "cloth" : "sail",
                [x + 0.5, x + long / bays - 0.5],
                y + FLOOR - 0.3,
                s * w,
                reach + 0.5,
              );
            else if (lucky > 0.6)
              box(
                "leaf",
                [x + 0.4, x + 0.4 + lucky * 3],
                [y + 0.85, y + 1.02 + 0.35 * lucky],
                [Math.min(...edge) - 0.12, Math.max(...edge) + 0.12],
              );
          }
        }
        for (let b = 0; b <= bays; b++) {
          const x = -l + (long * b) / bays;
          box(
            "trim",
            [Math.max(-l, x - 0.11), Math.min(l, x + 0.11)],
            [-2, high],
            s > 0 ? [w, w + reach - 0.15] : [-w - reach + 0.15, -w],
          );
        }
      }
    } else
      for (const s of [-1, 1])
        box(
          wall,
          [-l, l],
          [FLOOR - 0.2, high],
          s > 0 ? [w, w + reach] : [-w - reach, -w],
          "slab",
          true,
        );
  } else if (near) {
    if (storeys > 1) {
      // The ground floor is of stone; a course over it.
      ring("trim", FLOOR - 0.1, FLOOR + 0.14, 0.14);
      for (const s of [-1, 1]) {
        // One long balcony on the first floor, one short under the roof.
        const rail = (k: number, half: number): void => {
          const y = k * FLOOR;
          const [z0, z1] = [w, w + 0.85];
          box("trim", [-half, half], [y - 0.12, y + 0.04], span(s, z0, z1));
          box("iron", [-half, half], [y + 0.98, y + 1.03], span(s, z1 - 0.08, z1 - 0.02));
          for (const x of [-half, half - 0.05])
            box("iron", [x, x + 0.05], [y + 0.98, y + 1.03], span(s, z0, z1), null);
          const n = Math.round(half * 2 * 3.2);
          for (let i = 0; i <= n; i++) {
            const x = -half + (2 * half * i) / n;
            const z = s * (z1 - 0.05);
            const quad: Point[] = [
              [x - 0.018, y, z],
              [x + 0.018, y, z],
              [x + 0.018, y + 1, z],
              [x - 0.018, y + 1, z],
            ];
            of("iron").face(quad, flat4, [0, 0, 1]);
            of("iron").face(quad, flat4, [0, 0, -1]);
          }
        };
        rail(1, l * 0.72);
        if (storeys > 3) rail(storeys - 1, l * 0.36);
      }
    }
    if (shops)
      for (const s of [-1, 1])
        for (let b = 0; b < Math.round(long / 4.5); b++) {
          const x = -l + 0.5 + b * 4.5;
          if (x + 3.6 > l) break;
          box("dark", [x, x + 3.6], [-0.2, 2.35], s > 0 ? [w, w + 0.05] : [-w - 0.05, -w], null);
          box(
            "pane",
            [x + 0.12, x + 3.48],
            [0.4, 2.2],
            s > 0 ? [w, w + 0.09] : [-w - 0.09, -w],
            null,
          );
          awning(
            chance(b, s + long) < 0.4 ? "cloth" : "sail",
            [x - 0.1, x + 3.7],
            FLOOR - 0.15,
            s * w,
            1.5,
          );
        }
  }
  return meshes;
}

const old = (
  wall: Wall,
  storeys: number,
  long: number,
  wide = 10,
  more: Partial<Shape> = {},
): Shape => ({
  wall,
  storeys,
  long,
  wide,
  roof: "hip",
  ...more,
});
const flat = (wall: Wall, storeys: number, long: number, wide = 14): Shape => ({
  wall,
  storeys,
  long,
  wide,
  roof: "flat",
  flats: true,
});
const SHOPS = { shops: true };
const LOW: readonly Shape[] = [
  old("butter", 1, 9, 7),
  old("rose", 1, 12, 8),
  old("cream", 2, 9, 7),
  old("coral", 2, 12, 8),
  old("white", 2, 12, 8, { roof: "flat" }),
  old("ochre", 3, 9, 8, SHOPS),
  old("cream", 3, 12, 9),
  old("rose", 3, 12, 9, SHOPS),
  old("butter", 4, 12, 9, SHOPS),
];
/** By kind in `CITY` of country.py. */
export const RIVIERA_SHAPES: readonly (readonly Shape[])[] = [
  [
    old("white", 1, 15, 10, { roof: "flat" }),
    old("cream", 2, 15, 10),
    old("rose", 2, 15, 10),
    old("butter", 3, 15, 10, SHOPS),
    old("white", 3, 15, 11),
    old("coral", 3, 15, 11, SHOPS),
  ],
  LOW,
  LOW,
  [
    old("cream", 2, 36, 20, { roof: "flat" }),
    old("white", 3, 36, 20, { roof: "flat", shops: true }),
    old("butter", 4, 36, 18, SHOPS),
    flat("chalk", 5, 42, 20),
  ],
  [
    old("butter", 4, 15, 11, SHOPS),
    old("coral", 5, 15, 12, SHOPS),
    old("cream", 5, 24, 13, SHOPS),
    old("ochre", 5, 15, 12, SHOPS),
    old("rose", 5, 24, 13),
    old("cream", 6, 15, 12, SHOPS),
    old("butter", 6, 24, 13, SHOPS),
    old("white", 6, 24, 13, SHOPS),
    flat("chalk", 5, 24),
    flat("sand", 6, 24),
    flat("chalk", 7, 24),
    flat("shell", 7, 36),
    flat("chalk", 9, 24),
    flat("sand", 9, 36),
    flat("chalk", 12, 26, 16),
    flat("shell", 12, 26, 16),
    flat("sand", 16, 26, 18),
    flat("chalk", 16, 26, 18),
    flat("chalk", 22, 26, 20),
    flat("sand", 28, 26, 20),
  ],
];
const ALL = RIVIERA_SHAPES.flat();
const FIRST = RIVIERA_SHAPES.map((_, k) =>
  RIVIERA_SHAPES.slice(0, k).reduce((n, list) => n + list.length, 0),
);

export const RIVIERA: CityStyle = {
  shapes: ALL,
  materials,
  build: (shape, level) => buildRiviera(ALL[shape]!, level),
  shapeOf(kind, high, x, z, long) {
    const shapes = RIVIERA_SHAPES[kind]!;
    // Windows may be a little too wide or high, not twice.
    const off = (s: Shape): number =>
      Math.abs(Math.log((s.storeys * FLOOR) / high)) + 0.5 * Math.abs(Math.log(s.long / long));
    const best = Math.min(...shapes.map(off));
    const fits = shapes.flatMap((s, i) => (off(s) < best + 0.17 ? [i] : []));
    return FIRST[kind]! + fits[Math.floor(chance(x, z) * fits.length)]!;
  },
};
