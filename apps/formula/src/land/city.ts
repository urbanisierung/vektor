/**
 * A city: tens of thousands of buildings out of the map, each one an instance of a few dozen houses, stretched to its size. So a building costs
 * a matrix. What it is made of: city.wgsl. How the list comes about: `crowd` in crates/formula/tool/country.py.
 */
import { type Engine, isLean, type Material, type MaterialId, type Rgb } from "@vektor/engine";
import type { SurfaceSet } from "@vektor/shell/surfaces";
import type { Towers } from "../circuits/circuit";
import wgsl from "./city.wgsl?raw";
import { Mesher, type Point } from "./houses/plan";
import { HOUSES } from "./houses/surfaces";
import type { Buildings } from "./read";

/** In place of `HOUSES`, layer by layer. */
export const CITY_SURFACES: SurfaceSet = { layers: HOUSES.layers, wgsl };

const PLASTER = {
  white: [0.8, 0.79, 0.75],
  cream: [0.78, 0.67, 0.46],
  ochre: [0.72, 0.47, 0.2],
  rose: [0.72, 0.47, 0.38],
  sky: [0.47, 0.6, 0.66],
  green: [0.5, 0.62, 0.45],
  mortar: [0.47, 0.44, 0.4],
} as const satisfies Record<string, Rgb>;
/** By their place in `Towers`: a skin of glass, a line of light. */
type Glass = `glass${number}`;
type Edge = `edge${number}`;
export type Town = Partial<Record<keyof typeof PLASTER | "tank", Rgb>> & { flat?: boolean };
type Paint = keyof typeof PLASTER | "brick" | Glass;
type Stuff = Paint | Edge | "tiles" | "slab" | "tin" | "rust" | "tank" | "dark" | "metal";

function materials(
  surfaces: Readonly<Record<string, number>>,
  { windows = [1.5, 1.1, 0.6], glass = [], edges = [] }: Towers,
  town: Town,
): Record<Stuff, Material> {
  const wall = (layer: string, baseColor: Rgb): Material => ({
    baseColor,
    roughness: 1,
    layer: surfaces[layer]!,
    windows: [2, 2],
    atNight: true,
    emissive: windows,
  });
  const plain = (layer: string, baseColor: Rgb, more: Partial<Material> = {}): Material => ({
    baseColor,
    roughness: 1,
    layer: surfaces[layer]!,
    ...more,
  });
  return {
    ...(Object.fromEntries(
      (Object.keys(PLASTER) as (keyof typeof PLASTER)[]).map((name) => [
        name,
        wall("facade", [...(town[name] ?? PLASTER[name])]),
      ]),
    ) as Record<keyof typeof PLASTER, Material>),
    ...Object.fromEntries(
      glass.map((colour, i): [Glass, Material] => [
        `glass${i}`,
        { ...wall("glass", colour), windows: [8, 4] },
      ]),
    ),
    ...Object.fromEntries(
      edges.map((colour, i): [Edge, Material] => [
        `edge${i}`,
        { baseColor: [0.3, 0.3, 0.3], atNight: true, emissive: colour },
      ]),
    ),
    brick: wall("boards", [1, 1, 1]),
    tiles: plain("tiles", [0.38, 0.175, 0.105]),
    slab: plain("concrete", [0.72, 0.68, 0.62], { tiling: 1 / 3 }),
    tin: plain("sheet", [0.5, 0.5, 0.49], { metallic: 0.2 }),
    rust: plain("sheet", [0.36, 0.25, 0.18]),
    tank: { baseColor: town.tank ?? [0.03, 0.16, 0.42], roughness: 0.55 },
    dark: { baseColor: [0.05, 0.055, 0.06], roughness: 0.5 },
    metal: plain("sheet", [0.62, 0.63, 0.62], { metallic: 0.3 }),
  };
}

type Roof = "tiles" | "slab" | "tin" | "rust";
interface Shape {
  wall: Paint;
  roof: Roof;
  /** Of which it is built; an instance is stretched from there. */
  storeys: number;
  long: number;
  wide: number;
  /** A tower with this many storeys of balconies on its long sides. */
  balconies?: boolean;
  hall?: boolean;
  /** A line of light along the edge of its roof. */
  edge?: Edge;
  /** Of a tower of glass: twice set back, cut like a blade, or a crown over an open gap. */
  top?: Top;
}
const TOPS = ["steps", "blade", "crown"] as const;
type Top = (typeof TOPS)[number];

type Meshes = Map<Stuff, Mesher>;
export const FLOOR = 2.8;
/** Metres that walls reach into the ground: on a slope one side of a house has a storey more. */
const ROOT = 5;

/** Two slopes and their gables: half its length and width, height of the walls, how far the ridge rises, how far the eaves reach out. */
function pitched(
  cover: Mesher,
  gable: Mesher,
  a: number,
  b: number,
  y: number,
  rise: number,
  over: number,
): void {
  const low = y - (rise * over) / b;
  const slope = Math.hypot(b + over, rise) / 3;
  for (const s of [-1, 1]) {
    cover.face(
      [
        [-a - over, low, s * (b + over)],
        [a + over, low, s * (b + over)],
        [a + over, y + rise, 0],
        [-a - over, y + rise, 0],
      ],
      [
        [0, slope],
        [(2 * a) / 3, slope],
        [(2 * a) / 3, 0],
        [0, 0],
      ],
      [0, 1, s * 0.3],
    );
    gable.face(
      [
        [s * a, y, -b],
        [s * a, y, b],
        [s * a, y + rise, 0],
      ],
      // A blank pier of the facade.
      [
        [0.005, 0],
        [0.03, 0],
        [0.015, -0.03],
      ],
      [s, 0, 0],
    );
  }
}

/** The upright boxes of a tower with a `top`, by half its length and width and its height. */
function crowned(
  top: Top,
  l: number,
  w: number,
  high: number,
  box: (a: number, b: number, from: number, to: number, lid?: Stuff | null, stuff?: Stuff) => void,
): void {
  if (top === "steps") {
    box(l, w, -ROOT, high * 0.66);
    box(l * 0.8, w * 0.8, high * 0.66 - 1, high * 0.88);
    box(l * 0.5, w * 0.55, high * 0.88 - 1, high);
  } else if (top === "blade") box(l, w, -ROOT, high * 0.84, null);
  else {
    box(l, w, -ROOT, high * 0.9);
    box(l * 0.86, w * 0.86, high * 0.9 - 1, high * 0.93, null, "dark");
    box(l, w, high * 0.93, high);
  }
}

/** Four walls and a lid, in metres. `windows`: u and v count bays and storeys, those of a `skin` of glass or of a wall. */
export const boxes =
  <Name extends string>(of: (stuff: Name) => Mesher, skin = false) =>
  (
    stuff: Name,
    [x0, x1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    [z0, z1]: readonly [number, number],
    lid: Name | null = stuff,
    windows = false,
  ): void => {
    const mesh = of(stuff);
    const sides: readonly (readonly [Point, Point, Point])[] = [
      [
        [x0, 0, z1],
        [x1, 0, z1],
        [0, 0, 1],
      ],
      [
        [x1, 0, z0],
        [x0, 0, z0],
        [0, 0, -1],
      ],
      [
        [x1, 0, z1],
        [x1, 0, z0],
        [1, 0, 0],
      ],
      [
        [x0, 0, z0],
        [x0, 0, z1],
        [-1, 0, 0],
      ],
    ];
    for (const [i, [a, b, out]] of sides.entries()) {
      const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
      // Panes of 1.5 by 4.1 m, eight by four to a picture; or bays of 3 m, two by two.
      const u = !windows
        ? run / 3
        : skin
          ? Math.max(1, Math.round(run / 1.5)) / 8
          : Math.max(1, Math.round(run / 3)) / 2;
      const shift = windows ? (i % 2) / 2 : 0;
      const v = (y: number): number => -y / (!windows ? 3 : skin ? 16.4 : 2 * FLOOR);
      mesh.face(
        [
          [a[0], y0, a[2]],
          [b[0], y0, b[2]],
          [b[0], y1, b[2]],
          [a[0], y1, a[2]],
        ],
        [
          [shift, v(y0)],
          [shift + u, v(y0)],
          [shift + u, v(y1)],
          [shift, v(y1)],
        ],
        out,
      );
    }
    if (lid)
      of(lid).face(
        [
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        [
          [x0 / 3, z0 / 3],
          [x1 / 3, z0 / 3],
          [x1 / 3, z1 / 3],
          [x0 / 3, z1 / 3],
        ],
        [0, 1, 0],
      );
  };

/** A shape by its stuffs, in metres, standing on y = 0. */
export function buildShape(
  { wall, roof, storeys, long, wide, balconies, hall, edge, top }: Shape,
  level: 0 | 1,
): Meshes {
  const meshes: Meshes = new Map();
  const of = (stuff: Stuff): Mesher => {
    let mesh = meshes.get(stuff);
    if (!mesh) meshes.set(stuff, (mesh = new Mesher()));
    return mesh;
  };
  const high = storeys * FLOOR;
  const [l, w] = [long / 2, wide / 2];
  const skin = wall.startsWith("glass");
  const box = boxes(of, skin);

  if (top) {
    crowned(top, l, w, high, (a, b, from, to, lid = "slab", stuff = wall) =>
      box(stuff, [-a, a], [from, to], [-b, b], lid, stuff === wall),
    );
    if (top === "blade") {
      // The cut: glass on both cheeks and a roof of panes that looks to the front.
      const foot = high * 0.84;
      for (const s of [-1, 1])
        of(wall).face(
          [
            [s * l, foot, w],
            [s * l, foot, -w],
            [s * l, high, -w],
          ],
          [
            [0, 0],
            [wide / 12, 0],
            [wide / 12, (foot - high) / 16.4],
          ],
          [s, 0, 0],
        );
      for (const [z, y, out] of [
        [w, foot, [0, 1, 1]],
        [-w, foot, [0, 0, -1]],
      ] as const)
        of(wall).face(
          [
            [-l, y, z],
            [l, y, z],
            [l, high, -w],
            [-l, high, -w],
          ],
          [
            [0, 0],
            [long / 12, 0],
            [long / 12, (foot - high) / 16.4],
            [0, (foot - high) / 16.4],
          ],
          out,
        );
    }
  } else if (hall) {
    box("metal", [-l, l], [-ROOT, high], [-w, w], null);
    pitched(of(roof), of("metal"), l, w, high, w * 0.16, 0.3);
  } else if (roof === "tiles") {
    box(wall, [-l, l], [-ROOT, high], [-w, w], null, true);
    pitched(of(roof), of(wall), l, w, high, w * 0.36, level ? 0.4 : 0.55);
  } else {
    // Walls go on over the roof: a parapet, higher in front where the roof is of tin.
    box(wall, [-l, l], [-ROOT, high], [-w, w], null, true);
    const low = high - (roof === "slab" ? 0.55 : 0.35);
    of(roof).face(
      [
        [-l, low, -w],
        [l, low, -w],
        [l, roof === "slab" ? low : low - 0.5, w],
        [-l, roof === "slab" ? low : low - 0.5, w],
      ],
      [
        [0, 0],
        [long / 2, 0],
        [long / 2, wide / 2],
        [0, wide / 2],
      ],
      [0, 1, 0],
    );
    if (level === 0) {
      // The inner side and the top of the parapet.
      const t = 0.18;
      const rim = (a: Point, b: Point, c: Point, d: Point): void => {
        of("slab").face(
          [a, b, c, d],
          [
            [0, 0],
            [1, 0],
            [1, 0.1],
            [0, 0.1],
          ],
          [0, 1, 0],
        );
      };
      for (const s of [-1, 1]) {
        rim([-l, high, s * w], [l, high, s * w], [l, high, s * (w - t)], [-l, high, s * (w - t)]);
        rim([s * l, high, -w], [s * l, high, w], [s * (l - t), high, w], [s * (l - t), high, -w]);
        of("slab").face(
          [
            [-l, low - 0.5, s * (w - t)],
            [l, low - 0.5, s * (w - t)],
            [l, high, s * (w - t)],
            [-l, high, s * (w - t)],
          ],
          [
            [0, 0],
            [2, 0],
            [2, 0.3],
            [0, 0.3],
          ],
          [0, 0, -s],
        );
        of("slab").face(
          [
            [s * (l - t), low - 0.5, -w],
            [s * (l - t), low - 0.5, w],
            [s * (l - t), high, w],
            [s * (l - t), high, -w],
          ],
          [
            [0, 0],
            [2, 0],
            [2, 0.3],
            [0, 0.3],
          ],
          [-s, 0, 0],
        );
      }
    }
  }

  if (edge) {
    // It stands a hand off the wall. Far away it must be thick, or it falls between the pixels.
    const thick = level ? 1.1 : 0.45;
    const [a, b] = [l + 0.14, w + 0.14];
    box(edge, [-a, a], [high - thick, high + 0.06], [-b, b], null);
  }
  if (storeys >= 4 && !top) {
    // Lifts and water over the stairs.
    box("slab", [-l * 0.32, l * 0.3], [high - 1, high + 3.2], [-w * 0.45, w * 0.45]);
    if (balconies)
      for (const s of [-1, 1]) {
        const reach = s > 0 ? ([w, w + 1.3] as const) : ([-w - 1.3, -w] as const);
        if (level === 0)
          for (let k = 1; k < storeys; k++)
            for (const x of [-l * 0.55, l * 0.55])
              box(
                "slab",
                [x - l * 0.28, x + l * 0.28],
                [k * FLOOR - 0.15, k * FLOOR + 0.95],
                reach,
              );
        else
          for (const x of [-l * 0.55, l * 0.55])
            box(wall, [x - l * 0.28, x + l * 0.28], [FLOOR, high - 0.4], reach, "slab", true);
      }
  } else if (level === 0 && !hall) {
    // The blue tank that every house has, a gate of steel, a little roof over the door.
    if (roof !== "tiles") {
      const at = [l * 0.45, -w * 0.4] as const;
      const [r, brim] = [0.62, high + 1.35];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
        const on = (angle: number, y: number, k: number): Point => [
          at[0] + Math.cos(angle) * r * k,
          y,
          at[1] + Math.sin(angle) * r * k,
        ];
        const m = (a + b) / 2;
        const flat = [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ] as const;
        of("tank").face(
          [on(a, high - 0.6, 0.85), on(b, high - 0.6, 0.85), on(b, brim, 1), on(a, brim, 1)],
          flat,
          [Math.cos(m), 0, Math.sin(m)],
        );
        of("tank").face(
          [on(a, brim, 1), on(b, brim, 1), [at[0], brim + 0.22, at[1]]],
          flat.slice(0, 3),
          [0, 1, 0],
        );
      }
    }
    box("dark", [-l * 0.75, -l * 0.75 + 2.6], [-0.5, 2.25], [w, w + 0.06], null);
    box("slab", [-l * 0.85, l * 0.2], [2.45, 2.57], [w - 0.1, w + 0.9]);
  }

  return meshes;
}

const house = (wall: Paint, roof: Roof, storeys: number, long = 9, wide = 6): Shape => ({
  wall,
  roof,
  storeys,
  long,
  wide,
});
const tower = (wall: Paint, storeys: number, long = 24, wide = 14): Shape => ({
  wall,
  roof: "slab",
  storeys,
  long,
  wide,
  balconies: storeys > 6,
});
/** Which shapes a building may have, by its kind in `CITY` of country.py. The one whose height is nearest is taken. */
export const SHAPES: readonly (readonly Shape[])[] = [
  // villa
  [
    house("white", "tiles", 1, 15, 10),
    house("mortar", "tin", 1, 15, 10),
    house("cream", "slab", 1, 15, 10),
    house("white", "tiles", 2, 15, 10),
    house("cream", "tin", 2, 15, 10),
    house("rose", "slab", 2, 15, 10),
    house("mortar", "tin", 2, 15, 10),
    house("white", "slab", 3, 15, 10),
    house("ochre", "tin", 3, 15, 10),
  ],
  // house
  [
    house("cream", "tiles", 1, 12, 7),
    house("white", "slab", 1, 12, 7),
    house("mortar", "tin", 1, 12, 7),
    house("brick", "tin", 1, 12, 7),
    house("ochre", "tiles", 2, 12, 7),
    house("white", "tin", 2, 12, 7),
    house("sky", "slab", 2, 12, 7),
    house("brick", "slab", 2, 12, 7),
    house("brick", "slab", 3, 12, 7),
    house("green", "slab", 3, 12, 7),
  ],
  // bare
  [
    house("brick", "rust", 1),
    house("mortar", "tin", 1),
    house("cream", "tiles", 1),
    house("brick", "slab", 2),
    house("brick", "tin", 2),
    house("mortar", "slab", 2),
    house("rose", "slab", 2),
    house("brick", "slab", 3),
    house("white", "slab", 3),
  ],
  // hall
  [
    { ...house("mortar", "tin", 2, 40, 22), hall: true },
    { ...house("mortar", "rust", 2, 40, 22), hall: true },
    house("mortar", "tin", 2, 40, 22),
    house("white", "slab", 3, 40, 22),
  ],
  // flats
  [
    tower("cream", 5),
    tower("white", 5),
    tower("white", 9),
    tower("mortar", 9),
    tower("cream", 14, 26, 18),
    tower("white", 14, 26, 18),
    tower("white", 20, 26, 20),
    tower("rose", 20, 26, 20),
    tower("cream", 27, 28, 22),
    tower("white", 27, 28, 22),
  ],
];
type Shapes = readonly (readonly Shape[])[];
/** The same with what `Towers` says: from nine storeys on blocks of glass, lines of light on every second high roof and on halls. */
export function dressed({ glass = [], edges = [], tops = false }: Towers): Shapes {
  let [n, k] = [0, 0];
  const lined = (shape: Shape, often: number): Shape =>
    edges.length && ++n % often === 0
      ? { ...shape, edge: `edge${(n / often) % edges.length}` }
      : shape;
  return SHAPES.map((shapes, kind) => {
    if (kind === FLATS)
      return shapes
        .flatMap((shape) =>
          shape.storeys < 9 || !glass.length
            ? [shape, shape]
            : glass.map((_, i): Shape => ({
                ...shape,
                wall: `glass${i}`,
                balconies: false,
                // Every fourth stays flat.
                ...(tops && shape.storeys >= 14 && k++ % 4 < 3 && { top: TOPS[k % 3]! }),
              })),
        )
        .map((shape) => lined(shape, 2));
    if (kind !== HALL) return shapes;
    // Large and high: stretched from a hall its windows would be as high as houses.
    const slabs = glass.flatMap((_, i) =>
      [8, 16, 30].map((storeys): Shape => ({
        ...tower("white", storeys, 60, 40),
        wall: `glass${i}`,
        balconies: false,
      })),
    );
    return [...shapes, ...slabs].map((shape) => lined(shape, 2));
  });
}
const [HALL, FLATS] = [3, 4];
/** Of all shapes one after the other, the first of each kind. */
const firsts = (all: Shapes): number[] =>
  all.map((_, k) => all.slice(0, k).reduce((n, list) => n + list.length, 0));
const FIRST = firsts(SHAPES);

/** 0..1, by where it stands, so that it stays when the list changes. */
export const chance = (x: number, z: number): number => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
export function shapeOf(
  kind: number,
  high: number,
  x: number,
  z: number,
  all: Shapes = SHAPES,
  first: readonly number[] = FIRST,
): number {
  const shapes = all[kind]!;
  const off = (s: Shape): number => Math.abs(Math.log((s.storeys * FLOOR) / high));
  const best = Math.min(...shapes.map(off));
  const fits = shapes.flatMap((s, i) => (off(s) < best + 0.02 ? [i] : []));
  return first[kind]! + fits[Math.floor(chance(x, z) * fits.length)]!;
}

/** What a city is built of; `kinds` in the order of `CITY` of country.py. */
export interface CityStyle {
  readonly shapes: readonly {
    readonly storeys: number;
    readonly long: number;
    readonly wide: number;
    readonly hall?: boolean;
  }[];
  shapeOf(kind: number, high: number, x: number, z: number, long: number): number;
  build(shape: number, level: 0 | 1): Map<string, Mesher>;
  materials(surfaces: Readonly<Record<string, number>>): Readonly<Record<string, Material>>;
}
/** São Paulo's houses, with what a circuit's `Look` says about its towers and its colours. */
export function cityOf(towers: Towers = {}, town: Town = {}): CityStyle {
  const styles = towers.glass || towers.edges ? dressed(towers) : SHAPES;
  const all = town.flat
    ? styles.map((list) => list.filter(({ roof }) => roof !== "tiles"))
    : styles;
  const first = firsts(all);
  const shapes = all.flat();
  return {
    shapes,
    shapeOf: (kind, high, x, z) => shapeOf(kind, high, x, z, all, first),
    build: (shape, level) => buildShape(shapes[shape]!, level),
    materials: (surfaces) => materials(surfaces, towers, town),
  };
}

/** Metres where the plain shape takes over from the detailed one. Towers keep theirs longer. */
const NEAR = { house: 230, tower: 700 } as const;
/** How far off small houses are drawn. On a phone they end sooner. */
const FAR = { house: 3600, lean: 1900 } as const;

export function createCity(
  engine: Engine,
  city: Buildings,
  heightAt: (x: number, z: number) => number,
  free: (x: number, z: number, reach: number) => boolean,
  surfaces: Readonly<Record<string, number>>,
  style: CityStyle = cityOf(),
): void {
  const lean = isLean(engine.context.quality.tier);
  const flat = style.shapes;
  const groups = flat.map((): number[] => []);
  // The list begins with what shows most.
  const count = lean ? Math.min(city.count, 13000) : city.count;
  for (let i = 0; i < count; i++) {
    const [x, z] = [city.x[i]!, city.z[i]!];
    if (Number.isNaN(city.y[i]!) && !free(x, z, Math.min(city.long[i]!, 9) + 3)) continue;
    groups[style.shapeOf(city.kind[i]!, city.high[i]!, x, z, 2 * city.long[i]!)]!.push(i);
  }
  const standing = groups.reduce((n, g) => n + g.length, 0);
  const transforms = engine.createTransforms(standing);
  const matrices = new Float32Array(standing * 16);
  const stuffs = style.materials(surfaces);
  const ids = new Map<string, MaterialId>();
  const idOf = (stuff: string): MaterialId => {
    let id = ids.get(stuff);
    if (id === undefined) ids.set(stuff, (id = engine.addMaterial(stuffs[stuff]!)));
    return id;
  };
  let next = 0;
  groups.forEach((which, k) => {
    if (!which.length) return;
    const shape = flat[k]!;
    const instances = new Uint32Array(which.length);
    which.forEach((i, n) => {
      const [x, z, l, w] = [city.x[i]!, city.z[i]!, city.long[i]!, city.wide[i]!];
      // Fronts to both sides: every second house is turned round.
      const angle = city.angle[i]! + (chance(z, x) < 0.5 ? Math.PI : 0);
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      let y = city.y[i]!;
      if (Number.isNaN(y)) {
        const corners = [-1, 1].flatMap((a) =>
          [-1, 1].map((b) => heightAt(x + a * l * c - b * w * s, z + a * l * s + b * w * c)),
        );
        y = Math.max(Math.min(...corners), Math.max(...corners) - 2.2);
      }
      const [a, b, h] = [
        (2 * l) / shape.long,
        (2 * w) / shape.wide,
        city.high[i]! / (shape.storeys * FLOOR),
      ];
      matrices.set([a * c, 0, a * s, 0, 0, h, 0, 0, -b * s, 0, b * c, 0, x, y, z, 1], next * 16);
      instances[n] = next++;
    });
    const isTower = shape.storeys >= 4;
    const near = (isTower ? NEAR.tower : NEAR.house) * (lean ? 0.5 : 1);
    const far = isTower || shape.hall ? undefined : lean ? FAR.lean : FAR.house;
    for (const level of [0, 1] as const)
      for (const [stuff, mesher] of style.build(k, level))
        engine.addBatch({
          mesh: engine.addMesh(mesher.build([0, 0, 0])),
          material: idOf(stuff),
          transforms,
          instances,
          ...(level === 0 ? { far: near } : { near, ...(far && { far }) }),
        });
  });
  transforms.write(matrices);
}
