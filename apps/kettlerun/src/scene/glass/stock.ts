/** Measures and stuffs of the glasshouse. */
import type { MaterialId } from "@vektor/engine";
import type { Level } from "../../core/level";
import type { Kit } from "../../look/kit";
import { smooth } from "../../look/noise";

/** Front and back of the beds, the water between them, how deep everything goes. */
export const FRONT = 1.7;
export const BACK = -11;
export const POOL = -3.3;
export const DEEP = -8;
/** The wall of glass and the row of columns before it. */
export const WALL = -28;
export const COLUMNS = -17.5;
export const BAY = 12;

export type Stock = ReturnType<typeof createStock>;
export function createStock({ stuff }: Kit) {
  const { of, plain, layer } = stuff;
  const leaf = (
    r: number,
    g: number,
    b: number,
    sway = 0,
    translucency = 0.8,
    clearcoat = 0,
  ): MaterialId =>
    plain({
      baseColor: [r, g, b],
      layer: layer("own_leaf"),
      roughness: 1,
      cutout: 0.02,
      translucency,
      clearcoat,
      sway,
    });
  const pinna = (r: number, g: number, b: number): MaterialId =>
    plain({
      baseColor: [r, g, b],
      layer: layer("own_pinna"),
      roughness: 1,
      cutout: 0.45,
      translucency: 0.85,
      sway: 0.25,
    });
  return {
    /** Paint on cast iron, and what is under it. */
    white: of("enamel", 0xe9ebe2, { tiling: 0.21 }),
    shade: of("enamel", 0xb9c2b8, { tiling: 0.21 }),
    far: plain({ baseColor: [0.62, 0.66, 0.62], roughness: 0.6 }),
    dark: of("metal", 0x34433c, { metallic: 0.3 }),
    pipe: of("metal", 0x4b6a5c, { metallic: 0.2 }),
    brass: plain({ baseColor: [0.83, 0.58, 0.24], roughness: 0.27, metallic: 1 }),
    copper: of("metal", 0xe29a6c, { metallic: 1 }),
    brick: of("brick", 0xc99a84),
    bricks: [0xc4694a, 0xb35a40, 0xd07d5c, 0x9c4c38, 0xba6b52].map((c) => of("clay", c)),
    clay: of("clay", 0xcc7448, { tiling: 0.42 }),
    clays: [0xcc7448, 0xb8623c, 0xd98f66].map((c) => of("clay", c, { tiling: 0.3 })),
    stone: of("limestone", 0xffffff, { baseColor: [1.3, 1.22, 1.05], porosity: 0.4 }),
    slab: of("limestone", 0xffffff, { baseColor: [0.6, 0.57, 0.49], porosity: 0.5 }),
    grey: of("limestone", 0xffffff, { baseColor: [1.02, 0.97, 0.86], porosity: 0.4 }),
    soil: of("trodden", 0x8a6a50, { porosity: 0.6 }),
    moss: of("turf", 0xc8e08c),
    lawn: of("turf", 0x9ab87c, { tiling: 0.09 }),
    wood: of("board", 0xc79a68, { tiling: 0.5 }),
    old: of("board", 0x8a6a4a, { tiling: 0.5 }),
    rope: of("clay", 0xa08258, { tiling: 0.9 }),
    trunk: of("clay", 0x8c7a55, { tiling: 0.35 }),
    fibre: of("trodden", 0xb8926a, { tiling: 0.8 }),
    sheath: of("clay", 0x8ea254, { tiling: 0.3, roughness: 0.75 }),
    stem: plain({ baseColor: [0.13, 0.25, 0.05], roughness: 0.55 }),
    stalk: of("clay", 0x7c9a44, { tiling: 0.8, roughness: 0.7 }),
    /** Leaves, from deep green to lime. */
    deep: leaf(0.06, 0.2, 0.065, 0.12),
    green: leaf(0.105, 0.29, 0.065, 0.2),
    lime: leaf(0.3, 0.5, 0.08, 0.2),
    wine: leaf(0.42, 0.06, 0.13, 0.15),
    pink: leaf(0.86, 0.26, 0.34, 0.15),
    /** What one stands on: brighter than all behind it, and still. */
    step: leaf(0.46, 0.74, 0.1, 0, 0.35, 0.35),
    give: leaf(0.95, 0.7, 0.62, 0, 0.35, 0.35),
    rim: leaf(0.36, 0.6, 0.1, 0, 0.35, 0.35),
    petal: leaf(0.85, 0.2, 0.62, 0, 0.3, 0.3),
    petalPale: leaf(1, 0.62, 0.8, 0, 0.3, 0.3),
    fern: pinna(0.17, 0.42, 0.07),
    palm: pinna(0.1, 0.27, 0.06),
    young: pinna(0.34, 0.56, 0.1),
    lilies: of("clay", 0x6f9a45, { tiling: 0.4, roughness: 0.6 }),
    liliesPale: of("clay", 0x93a852, { tiling: 0.4, roughness: 0.6 }),
    silver: plain({ baseColor: [0.42, 0.5, 0.36], roughness: 0.9, translucency: 0.4, sway: 0.1 }),
    creeper: plain({ baseColor: [0.14, 0.3, 0.05], roughness: 0.5, translucency: 0.4 }),
    orchid: plain({ baseColor: [0.82, 0.24, 0.55], roughness: 0.6, translucency: 0.5 }),
    pale: plain({ baseColor: [0.92, 0.86, 0.82], roughness: 0.6, translucency: 0.5 }),
    flame: plain({ baseColor: [0.92, 0.26, 0.03], roughness: 0.5, translucency: 0.4 }),
    gold: plain({ baseColor: [0.9, 0.55, 0.05], roughness: 0.6, translucency: 0.3 }),
    blood: plain({ baseColor: [0.4, 0.03, 0.05], roughness: 0.35, clearcoat: 0.4 }),
    jug: plain({ baseColor: [0.36, 0.42, 0.1], roughness: 0.3, clearcoat: 0.5 }),
    tag: plain({ baseColor: [0.8, 0.78, 0.7], roughness: 0.4 }),
    ink: plain({ baseColor: [0.03, 0.04, 0.05], roughness: 0.7 }),
    black: plain({ baseColor: [0.006, 0.006, 0.005], roughness: 1 }),
    bead: plain({ baseColor: [0.7, 0.88, 0.92], roughness: 0.04, opacity: 0.35 }),
    pane: plain({ baseColor: [0.16, 0.42, 0.85], roughness: 0.06, opacity: 0.2 }),
    mist: plain({ baseColor: [0.8, 0.88, 0.86], roughness: 0.5, opacity: 0.2 }),
    thin: plain({ baseColor: [0.8, 0.88, 0.86], roughness: 0.4, opacity: 0.09 }),
    water: plain({ baseColor: [0.012, 0.035, 0.028], roughness: 0.05 }),
  };
}

/** Tops of the beds along the way: from, to, height. */
export function terraces(level: Level): (readonly [number, number, number])[] {
  return level.solids
    .filter((s) => s.y === DEEP)
    .map((s) => [s.x, s.x + s.w, s.y + s.h] as const)
    .toSorted((a, b) => a[0] - b[0]);
}
/** How high the garden behind the beds lies: it follows the way, but softly. */
export function floorOf(level: Level): (x: number) => number {
  const beds = terraces(level);
  return (x) => {
    let [sum, all] = [0, 0];
    for (const [a, b, top] of beds) {
      const mid = Math.max(a, Math.min(b, x));
      const near = 1 - smooth(0, 26, Math.abs(mid - x));
      const weight = near * near * Math.min(24, b - a) + 1e-4;
      sum += top * weight;
      all += weight;
    }
    return -2.4 + (0.5 * sum) / all;
  };
}
