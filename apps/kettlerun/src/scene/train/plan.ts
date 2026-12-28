/** Where everything of the night train is, what it is made of, and the shapes that its parts share. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import type { Kit, Model } from "../../look/kit";
import type { Palette as Quay } from "../harbour/plan";
import { type P2, slab, TAU } from "../harbour/plan";
import { hoop, knob } from "../clock/plan";

export { chain, lantern, planksOf, slab, slack, TAU, X, Y, Z, type P2 } from "../harbour/plan";
export { hoop, knob } from "../clock/plan";

/** Top of the rails, and of the ballast. */
export const RAIL = -4;
export const BED = -4.75;
/** Half as wide as a coach is. */
export const HALF = 2.3;
/** How fast the land goes by near the train, units a second. */
export const SPEED = 15;
/** Radius of the wheels under the wagons. */
export const WHEEL = 1.25;

/** What stands on wheels of its own, from left to right. */
export type Kind = "goods" | "coach" | "tender" | "engine";
export interface Car {
  x: number;
  w: number;
  top: number;
  kind: Kind;
}
export const carsOf = (level: Level): Car[] =>
  level.solids
    .filter((s) => s.y === 0)
    .map((s) => ({
      x: s.x,
      w: s.w,
      top: s.h,
      kind:
        s.stuff === "engine"
          ? "engine"
          : s.stuff === "coach"
            ? "coach"
            : level.solids.some((c) => c.stuff === "coal" && c.x > s.x && c.x < s.x + s.w)
              ? "tender"
              : "goods",
    }));

export type Palette = ReturnType<typeof createPalette>;
export function createPalette({ stuff }: Kit) {
  const { of, plain, glow } = stuff;
  const wood = (colour: number, tiling = 0.32): MaterialId => of("board", colour, { tiling });
  const paint = (colour: number): MaterialId =>
    of("enamel", colour, { clearcoat: 0.75, tiling: 0.3 });
  const warm = (k: number): MaterialId => glow(4.2 * k, 1.95 * k, 0.58 * k);
  return {
    // What the chests of the harbour are made of, under the same names.
    chest: [wood(0xe0b27a, 0.42), wood(0xc89a64, 0.42), wood(0xd8a86c, 0.42)],
    batten: wood(0xf0cc94, 0.5),
    slat: wood(0xb98652, 0.5),
    core: plain({ baseColor: [0.012, 0.013, 0.015], roughness: 0.9 }),
    ink: plain({ baseColor: [0.018, 0.05, 0.03], roughness: 0.85 }),
    sack: of("cloth", 0xcaa878),
    rope: of("cloth", 0xc8a56c, { tiling: 1.6 }),
    tin: of("metal", 0xc4c3bd, { metallic: 0.8, roughness: 0.8, tiling: 0.6 }),
    iron: of("metal", 0x55524f, { metallic: 0.6, roughness: 0.75, tiling: 0.7 }),
    brass: plain({ baseColor: [0.83, 0.57, 0.24], roughness: 0.24, metallic: 1 }),
    lamp: glow(17, 8.6, 2.7),

    deck: wood(0xc99a68, 0.36),
    plank: wood(0x9a7050, 0.36),
    dark: wood(0x5a4334, 0.34),
    red: wood(0x9a4a34, 0.34),
    /** Seats, cases, straps. */
    leather: of("cloth", 0x7c4426, { roughness: 0.7, clearcoat: 0.2 }),
    canvas: of("cloth", 0x9fb0a4),
    /** The roofs: canvas under grey paint. */
    roof: of("cloth", 0x8f98a6, { tiling: 0.5, roughness: 0.72, clearcoat: 0.12 }),
    rib: plain({ baseColor: [0.16, 0.18, 0.21], roughness: 0.5, metallic: 0.3 }),
    wine: paint(0x9a2233),
    green: paint(0x2a7a5a),
    blue: paint(0x23489a),
    cream: paint(0xeadcb6),
    black: paint(0x1a1c21),
    gold: plain({ baseColor: [1.05, 0.62, 0.2], roughness: 0.3, metallic: 0.7 }),
    copper: plain({ baseColor: [0.92, 0.45, 0.27], roughness: 0.28, metallic: 1 }),
    steel: plain({ baseColor: [0.62, 0.65, 0.7], roughness: 0.24, metallic: 0.95 }),
    rubber: plain({ baseColor: [0.02, 0.02, 0.022], roughness: 0.55 }),
    coal: plain({ baseColor: [0.03, 0.031, 0.036], roughness: 0.34, clearcoat: 0.7 }),
    soot: plain({ baseColor: [0.006, 0.006, 0.008], roughness: 0.6 }),
    glass: plain({ baseColor: [0.02, 0.03, 0.05], roughness: 0.06, clearcoat: 1 }),
    /** Panes with lamps behind them. */
    pane: warm(1),
    warm: warm(0.72),
    deep: warm(0.36),
    low: warm(0.42),
    /** Folds of a curtain with light behind it, from bright to dark. */
    fold: glow(1.25, 0.12, 0.06),
    shade: glow(0.3, 0.022, 0.018),
    dusk: glow(0.5, 0.2, 0.06),
    curtain: glow(0.72, 0.06, 0.036),
    lace: glow(1.9, 1.02, 0.42),
    ember: glow(7, 1.9, 0.3),
    /** From the open door of the fire up to the roof. */
    fires: Array.from({ length: 8 }, (_, k) => {
      const f = (1 - k / 8.6) ** 1.7;
      return glow(6.5 * f, 1.9 * f * (1 - k * 0.05), 0.3 * f);
    }),
    alarm: glow(9, 0.5, 0.16),
  };
}
/** The chests of the harbour only ask for what stands at the top of our palette. */
export const tea = (p: Palette): Quay => p as unknown as Quay;

/** A skin along the way over an outline of z and height, from the back to the front. */
export function skin(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  outline: readonly P2[],
  lift = 0,
): void {
  const row = (x: number): V3[] => outline.map(([z, y]): V3 => [x, y + lift, z]);
  m.round(material).grid([row(x0), row(x1)]);
}

/** Across a roof: level where one walks, then down to the eaves on both sides. */
const SIDE: readonly P2[] = [
  [0.95, 0],
  [1.35, -0.03],
  [1.75, -0.11],
  [2.08, -0.25],
  [2.32, -0.44],
  [2.46, -0.66],
];
export const vault = (top: number, wide = 1): P2[] => {
  const right = SIDE.map(([z, y]): P2 => [z * wide, top + y * wide]);
  return [...right.toReversed().map(([z, y]): P2 => [-z, y]), ...right];
};

/** A roof from end to end, its ends closed down to `foot`. */
export function roofing(
  m: Model,
  p: Palette,
  [x0, x1]: P2,
  top: number,
  foot: number,
  wide = 1,
): void {
  const line = vault(top, wide);
  skin(m, p.roof, [x0, x1], line);
  // Ribs under the canvas, brass along the eaves.
  const n = Math.max(1, Math.round((x1 - x0) / 2.5));
  for (let i = 0; i <= n; i++) {
    const x = Math.max(x0 + 0.05, Math.min(x1 - 0.05, x0 + ((x1 - x0) * i) / n));
    skin(m, p.rib, [x - 0.05, x + 0.05], line, 0.012);
  }
  for (const s of [-1, 1]) {
    const [z, y] = [s * 2.47 * wide, top - 0.67 * wide];
    m.round(p.brass).pipe(
      [
        [x0, y, z],
        [x1, y, z],
      ],
      0.055,
      6,
    );
  }
  for (const [x, s] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    m.flat(p.black).face(
      [...line.map(([z, y]): V3 => [x, y, z]), [x, foot, 2.3 * wide], [x, foot, -2.3 * wide]],
      [s, 0, 0],
    );
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      m.flat(p.brass).face(
        [
          [x + s * 0.02, a[1] + 0.02, a[0]],
          [x + s * 0.02, b[1] + 0.02, b[0]],
          [x + s * 0.02, b[1] - 0.1, b[0]],
          [x + s * 0.02, a[1] - 0.1, a[0]],
        ],
        [s, 0, 0],
      );
    }
  }
}

/** A thin line of gold around a panel on the front. */
export function lining(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  [y0, y1]: P2,
  z: number,
  r = 0.025,
): void {
  for (const y of [y0, y1]) slab(m, material, [x0, x1], [y - r, y + r], [z, z + 0.02]);
  for (const x of [x0, x1]) slab(m, material, [x - r, x + r], [y0, y1], [z, z + 0.02]);
}

/** Two wheels on an axle, the origin in its middle. */
export function axle(m: Model, p: Palette, r: number, gauge: number, spokes: number): void {
  for (const s of [-1, 1]) {
    const z = s * gauge;
    hoop(m, p.steel, [0, 0], [r * 0.86, r], [z - 0.16, z + 0.16], 32);
    hoop(m, p.black, [0, 0], [r * 0.76, r * 0.88], [z - 0.11, z + 0.11], 28);
    knob(
      m,
      p.black,
      [0, 0],
      [
        [z - 0.2, r * 0.22],
        [z + 0.2, r * 0.22],
        [z + 0.26, r * 0.14],
        [z + 0.27, 0],
      ],
      14,
    );
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU;
      m.flat(p.black).prism(
        [
          [r * 0.15, -r * 0.055],
          [r * 0.8, -r * 0.035],
          [r * 0.8, r * 0.035],
          [r * 0.15, r * 0.055],
        ],
        [0, 0, z],
        [Math.cos(a), Math.sin(a), 0],
        [-Math.sin(a), Math.cos(a), 0],
        0.06,
      );
    }
  }
  m.round(p.iron).pipe(
    [
      [0, 0, -gauge],
      [0, 0, gauge],
    ],
    r * 0.09,
    8,
  );
}
