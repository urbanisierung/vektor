/** The colours of the world, once for all islands. */
import type { Kit } from "../look/kit";

export type Stock = ReturnType<typeof createStock>;
export function createStock({ stuff }: Kit) {
  const matt = (r: number, g: number, b: number) =>
    stuff.plain({ baseColor: [r, g, b], roughness: 0.85 });
  const leaf = (r: number, g: number, b: number) =>
    stuff.plain({ baseColor: [r, g, b], roughness: 0.7, translucency: 0.45, sway: 0.03 });
  return {
    turf: stuff.of("turf", 0xeaf2d0),
    path: stuff.of("trodden", 0xe8d8bc),
    earth: stuff.of("earth", 0xffffff),
    rock: stuff.of("limestone", 0xe6dccb),
    plaster: stuff.of("limestone", 0xfff1da, { tiling: 0.4 }),
    brass: stuff.of("brass", 0xe2ab54, { metallic: 1 }),
    brassPlain: stuff.plain({ baseColor: [0.83, 0.53, 0.2], roughness: 0.25, metallic: 1 }),
    silk: stuff.plain({ baseColor: [0.86, 0.74, 0.56], roughness: 0.45, metallic: 0.3 }),
    wood: stuff.of("board", 0xc89a6a),
    dark: stuff.of("board", 0x7a5238),
    blue: stuff.of("board", 0x4f8fa6),
    red: stuff.of("clay", 0xc85a3a),
    tile: stuff.of("clay", 0xd0714a),
    slate: stuff.of("clay", 0x6a7d92),
    linen: stuff.of("cloth", 0xfff4e0, { translucency: 0.5 }),
    pink: stuff.of("cloth", 0xe88f86, { translucency: 0.5 }),
    sky: stuff.of("cloth", 0x7fb2c8, { translucency: 0.5 }),
    bark: stuff.of("beechbark", 0xc9a98c, { tiling: 1.4 }),
    crown: stuff.plain({
      baseColor: [0.62, 0.7, 0.34],
      layer: stuff.layer("twigs"),
      roughness: 1,
      cutout: 0.5,
      translucency: 0.55,
    }),
    brush: stuff.plain({
      baseColor: [0.7, 0.78, 0.45],
      layer: stuff.layer("brush"),
      roughness: 1,
      cutout: 0.5,
      translucency: 0.5,
    }),
    grass: leaf(0.17, 0.27, 0.05),
    grassLight: leaf(0.33, 0.4, 0.1),
    wheat: leaf(0.72, 0.47, 0.14),
    cabbage: leaf(0.2, 0.36, 0.16),
    cabbageLight: leaf(0.42, 0.56, 0.26),
    vine: leaf(0.12, 0.26, 0.05),
    apple: stuff.plain({ baseColor: [0.62, 0.05, 0.03], roughness: 0.3, clearcoat: 0.5 }),
    pumpkin: stuff.plain({ baseColor: [0.85, 0.27, 0.03], roughness: 0.42, clearcoat: 0.35 }),
    stalk: matt(0.22, 0.26, 0.1),
    sack: stuff.of("cloth", 0xb98d5c, { tiling: 1.6 }),
    rope: matt(0.55, 0.36, 0.18),
    acorn: stuff.plain({ baseColor: [0.42, 0.2, 0.06], roughness: 0.32, clearcoat: 0.5 }),
    cap: matt(0.2, 0.12, 0.06),
    white: matt(0.9, 0.87, 0.78),
    poppy: leaf(0.8, 0.07, 0.03),
    corn: leaf(0.13, 0.22, 0.75),
    yellow: leaf(0.9, 0.6, 0.06),
    straw: stuff.of("cloth", 0xe3b866, { tiling: 2.2 }),
    glass: stuff.plain({ baseColor: [0.75, 0.88, 0.9], roughness: 0.06, opacity: 0.28 }),
    pool: stuff.plain({ baseColor: [0.05, 0.19, 0.22], roughness: 0.04, clearcoat: 1 }),
    /** Burns as far as `environment.lamps` says. */
    window: stuff.plain({
      baseColor: [0.12, 0.08, 0.05],
      roughness: 0.2,
      emissive: [9, 4.4, 1.3],
      atNight: true,
    }),
    flame: stuff.plain({
      baseColor: [0.9, 0.7, 0.4],
      roughness: 0.4,
      emissive: [26, 13, 4],
      atNight: true,
    }),
  };
}
