/** Where everything of the harbour is, what it is made of, and the shapes that its parts share. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import type { Kit, Model } from "../../look/kit";
import { dice } from "../../look/noise";
import { limb } from "../foes/shape";

/** Height of the water. */
export const SEA = -1;
/** Front of the quays, their back, and how deep down one still sees something. */
export const FRONT = 1.8;
export const BACK = -5.2;
export const FOOT = -4.2;

export type P2 = readonly [number, number];
export const X: V3 = [1, 0, 0];
export const Y: V3 = [0, 1, 0];
export const Z: V3 = [0, 0, 1];
export const TAU = Math.PI * 2;

/** Solids that are the decks of ships, not quays, by their left end. */
export const DECKS: ReadonlySet<number> = new Set([158, 238]);

/** Where low lanterns stand on a solid, at its back edge. */
export const stumps = (s: { x: number; w: number }): number[] =>
  Array.from({ length: Math.ceil((s.w - 2.3) / 6.2) }, (_, i) => s.x + 1.7 + i * 6.2);

export type Palette = ReturnType<typeof createPalette>;
export function createPalette({ stuff }: Kit) {
  const { of, plain, glow } = stuff;
  const wood = (colour: number, tiling = 0.32): MaterialId =>
    of("board", colour, { tiling, porosity: 0.75 });
  const paint = (colour: number): MaterialId =>
    of("board", colour, { tiling: 0.3, porosity: 0.6, clearcoat: 0.35 });
  return {
    granite: [0xc9c4bc, 0xb4b1b0, 0xd2c8b8, 0xa5a3a5].map((c) =>
      of("own_granite", c, { porosity: 0.7 }),
    ),
    coping: [0xe6dfd2, 0xd8d3ca].map((c) => of("own_granite", c, { porosity: 0.8 })),
    /** Where the tide goes up and down. */
    tide: of("own_granite", 0x55604a, { porosity: 1, roughness: 0.6 }),
    setts: of("own_setts", 0xb4aea6, { porosity: 1, roughness: 0.8 }),
    wet: plain({ baseColor: [0.06, 0.056, 0.052], roughness: 0.09, porosity: 1 }),
    core: plain({ baseColor: [0.012, 0.013, 0.015], roughness: 0.9 }),
    weed: plain({ baseColor: [0.03, 0.055, 0.014], roughness: 0.35 }),
    chest: [wood(0xe0b27a, 0.42), wood(0xc89a64, 0.42), wood(0xd8a86c, 0.42)],
    batten: wood(0xf0cc94, 0.5),
    slat: wood(0xb98652, 0.5),
    deck: wood(0xe4b67e, 0.36),
    plank: wood(0xc79a68, 0.4),
    pile: of("board", 0x6e5842, { tiling: 0.3, porosity: 0.8 }),
    slime: of("board", 0x3c4228, { tiling: 0.3, porosity: 1, roughness: 0.6 }),
    tar: of("board", 0x2a2c31, { tiling: 0.26, porosity: 0.8, roughness: 0.7, clearcoat: 0.3 }),
    ochre: paint(0xd9a03c),
    white: paint(0xe9e2d0),
    oxblood: paint(0x9c3026),
    bottle: paint(0x2c6a58),
    blue: paint(0x2f5f94),
    copper: of("metal", 0xa65a44, { metallic: 0.4 }),
    iron: of("metal", 0x55524f, { metallic: 0.6, roughness: 0.75, tiling: 0.7 }),
    grate: of("metal", 0xa39a8e, { metallic: 0.4, roughness: 0.85, tiling: 0.7 }),
    tin: of("metal", 0xc4c3bd, { metallic: 0.8, roughness: 0.8, tiling: 0.6 }),
    brass: plain({ baseColor: [0.83, 0.57, 0.24], roughness: 0.24, metallic: 1 }),
    rope: of("cloth", 0xc8a56c, { tiling: 1.6 }),
    net: of("cloth", 0xd8bb82, { tiling: 1.6 }),
    sack: of("cloth", 0xcaa878),
    canvas: of("cloth", 0xe08a34),
    teal: of("cloth", 0x3f8f8c),
    sail: of("cloth", 0xd8c8a4, { tiling: 0.3 }),
    ink: plain({ baseColor: [0.018, 0.05, 0.03], roughness: 0.85 }),
    paper: plain({ baseColor: [0.8, 0.72, 0.54], roughness: 0.85 }),
    black: plain({ baseColor: [0.006, 0.006, 0.008], roughness: 0.6 }),
    rubber: plain({ baseColor: [0.02, 0.02, 0.022], roughness: 0.55 }),
    lamp: glow(17, 8.6, 2.7),
    pane: glow(3.4, 1.65, 0.5),
    dimpane: glow(1.5, 0.66, 0.2),
    spark: glow(9, 5, 1.8),
    red: glow(7, 0.5, 0.2),
    green: glow(0.3, 4.4, 1.6),
  };
}

/** A box by its ends. */
export function slab(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  [y0, y1]: P2,
  [z0, z1]: P2,
  bevel = 0,
): void {
  m.flat(material).box(
    [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
    bevel,
  );
}

/** Half as wide as a leaf is at a height from -1 to 1. */
const half = (y: number): number => 0.5 * Math.sin(Math.PI * ((y + 1) / 2) ** 0.8) ** 0.85;

/** A leaf of tea with its rib and veins cut out: the mark on every chest, flat on what faces `u` x `v`. */
export function leafMark(m: Model, p: Palette, at: V3, u: V3, r: number, tilt = 0.5): void {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const put = ([a, b]: P2): P2 => [(a * c - b * s) * r, (a * s + b * c) * r];
  const n = 6;
  for (const side of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [a, b] = [-1 + (2 * i) / n + 0.035, -1 + (2 * (i + 1)) / n - 0.035];
      const [i0, i1] = [0.05, 0.05];
      const lean = 0.16;
      const quad: P2[] = [
        [side * i0, a],
        [side * Math.max(i0, half(a)), Math.min(1, a + lean * half(a) * 2)],
        [side * Math.max(i1, half(b)), Math.min(1, b + lean * half(b) * 2)],
        [side * i1, b],
      ];
      m.flat(p.ink).prism(quad.map(put), at, u, Y, 0.012);
    }
  const stem: P2[] = [
    [-0.045, -1.02],
    [0.045, -1.02],
    [0.045, -1.42],
    [-0.045, -1.42],
  ];
  m.flat(p.ink).prism(stem.map(put), at, u, Y, 0.012);
}

/** Between two points a rope that sags. */
export function slack(m: Model, material: MaterialId, a: V3, b: V3, sag: number, r = 0.05): void {
  const n = 10;
  limb(
    m.round(material),
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n;
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
    }),
    () => r,
    6,
  );
}

/** Rope laid down in rings. */
export function coil(m: Model, p: Palette, [x, y, z]: V3, r: number, rings = 4): void {
  const n = rings * 18;
  limb(
    m.round(p.rope),
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (i / 18) * TAU;
      const q = r * (1 - 0.1 * Math.sin(i * 0.31) * 0.5) - (i % 36 > 18 ? 0.1 : 0);
      return [x + Math.sin(a) * q, y + 0.07 + 0.1 * Math.floor(i / 18), z + Math.cos(a) * q];
    }),
    () => 0.062,
    6,
  );
}

/** Links one below the other, from `at` down. */
export function chain(m: Model, p: Palette, at: V3, length: number, size = 1): void {
  const step = 0.3 * size;
  for (let i = 0; i * step < length; i++) {
    const y = at[1] - (i + 0.5) * step;
    const ring = Array.from({ length: 9 }, (_, k): V3 => {
      const a = (k / 8) * TAU;
      const [s, c] = [Math.sin(a) * 0.09 * size, Math.cos(a) * 0.19 * size];
      return i % 2 ? [at[0] + s, y + c, at[2]] : [at[0], y + c, at[2] + s];
    });
    limb(m.round(p.iron), ring, () => 0.034 * size, 5);
  }
}

/** A ship's lantern: brass, glass, a flame; `at` is the hook on top. */
export function lantern(m: Model, p: Palette, [x, y, z]: V3, size = 1): void {
  const s = size;
  const at: V3 = [x, y, z];
  m.round(p.brass).lathe(
    [
      [-0.98 * s, 0],
      [-0.98 * s, 0.24 * s],
      [-0.84 * s, 0.27 * s],
      [-0.8 * s, 0.2 * s],
    ],
    18,
    at,
    "y",
  );
  m.round(p.brass).lathe(
    [
      [-0.36 * s, 0.2 * s],
      [-0.33 * s, 0.3 * s],
      [-0.27 * s, 0.29 * s],
      [-0.16 * s, 0.13 * s],
      [-0.07 * s, 0.11 * s],
      [-0.03 * s, 0],
    ],
    18,
    at,
    "y",
  );
  ball(m.round(p.lamp), [x, y - 0.58 * s, z], [0.165 * s, 0.22 * s, 0.165 * s], 14, 0.8);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.35;
    const [c, q] = [Math.sin(a) * 0.225 * s, Math.cos(a) * 0.225 * s];
    limb(
      m.round(p.brass),
      [
        [x + c, y - 0.86 * s, z + q],
        [x + c * 1.08, y - 0.58 * s, z + q * 1.08],
        [x + c, y - 0.33 * s, z + q],
      ],
      () => 0.018 * s,
      5,
    );
  }
}

/** The mark of the tide on a pile or a wall: strands that hang down. */
export function strands(
  m: Model,
  p: Palette,
  n: number,
  place: (r: ReturnType<typeof dice>) => V3,
  seed: number,
): void {
  const r = dice(seed);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = place(r);
    const [long, wide, lean] = [r(0.25, 0.85), r(0.03, 0.07), r(-0.09, 0.09)];
    const f = m.flat(p.weed);
    f.tri([x - wide, y, z], [x + lean, y - long, z + 0.07], [x + wide, y, z]);
    f.tri([x - wide, y, z + 0.03], [x + wide, y + 0.05, z + 0.03], [x, y + 0.14, z]);
  }
}

/** Planks across the way, one beside the other: their tops at `y`. */
export function planksOf(
  m: Model,
  material: MaterialId,
  [x0, x1]: P2,
  y: number,
  z: P2,
  seed: number,
  wide = 0.46,
): void {
  const r = dice(seed);
  const n = Math.round((x1 - x0) / wide);
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++)
    slab(
      m,
      material,
      [x0 + w * i + 0.012, x0 + w * (i + 1) - 0.012],
      [y - 0.15, y - r(0, 0.012)],
      [z[0] - r(0, 0.09), z[1] + r(0, 0.09)],
      0.022,
    );
}
