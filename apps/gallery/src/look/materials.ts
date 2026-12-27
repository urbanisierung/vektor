/** Every material of the gallery. The textures are painted in paint.wgsl, layer by layer. */
import type { Engine, Material, MaterialId } from "@vektor/engine";

/** Layers of the surface textures, in the order of `paint` in paint.wgsl, with the metres one repeat covers. */
const SURFACES = [
  ["polished", 4],
  ["oak", 2.4],
  ["herringbone", 2.16],
  ["plaster", 3],
  ["steel", 1],
  ["paint", 1],
  ["marble", 4],
  ["concrete", 4],
  ["fabric", 0.5],
  ["gilt", 0.6],
  ["canvas", 0.2],
  ["damask", 1.3],
  ["limestone", 2.4],
  // Only in the places that the lift goes to.
  ["sand", 3],
  ["rock", 5],
  ["hewn", 5],
  ["hull", 2.4],
  ["leather", 0.4],
  ["ripples", 5],
] as const;
export type Surface = (typeof SURFACES)[number][0];
/** What the museum needs. Each place paints its own few, which is what fits into a phone. */
export const MUSEUM: readonly Surface[] = SURFACES.slice(0, 13).map(([name]) => name);
/** The number that `paint` knows a surface by, and the metres that one repeat of it covers. */
export const paintOf = (surface: Surface): { index: number; size: number } => {
  const index = SURFACES.findIndex(([name]) => name === surface);
  return { index, size: SURFACES[index]![1] };
};

/** Where a surface lies in the textures of a world that has `surfaces`; nothing when it has not. */
export function weaveOf(
  surfaces: readonly Surface[],
  surface: Surface,
): { layer: number; tiling: number } | undefined {
  const layer = surfaces.indexOf(surface);
  return layer < 0 ? undefined : { layer, tiling: 1 / paintOf(surface).size };
}

/** Materials whose surface is not among `surfaces` are plain. */
export function createMaterials(engine: Engine, surfaces: readonly Surface[]) {
  const plain = (material: Material): MaterialId => engine.addMaterial(material);
  /** `roughness` multiplies the texture's own. */
  const tex = (
    surface: Surface,
    r: number,
    g: number,
    b: number,
    roughness = 1,
    metallic = 0,
  ): MaterialId => {
    const weave = weaveOf(surfaces, surface);
    // Without its texture: the average of what is painted there.
    return weave
      ? plain({ baseColor: [r, g, b], roughness, metallic, ...weave })
      : plain({ baseColor: [r * 0.85, g * 0.85, b * 0.85], roughness: 0.6 * roughness, metallic });
  };
  return {
    // Floors.
    limestone: tex("limestone", 0.6, 0.55, 0.47),
    limestoneDark: tex("limestone", 0.2, 0.185, 0.165),
    marbleFloor: tex("marble", 0.62, 0.6, 0.57, 0.9),
    marbleBlack: tex("marble", 0.035, 0.034, 0.036, 0.9),
    parquet: tex("herringbone", 0.27, 0.145, 0.068, 0.8),
    boards: tex("oak", 0.62, 0.48, 0.33, 1.1),
    concreteFloor: tex("polished", 0.085, 0.08, 0.075, 0.85),
    blackFloor: tex("polished", 0.014, 0.015, 0.018, 0.4),
    // Walls and ceilings.
    white: tex("plaster", 0.82, 0.81, 0.78),
    ivory: tex("plaster", 0.74, 0.69, 0.6),
    damask: tex("damask", 0.03, 0.062, 0.036),
    ink: tex("plaster", 0.03, 0.028, 0.03),
    black: tex("plaster", 0.008, 0.008, 0.01),
    lacquer: plain({ baseColor: [0.012, 0.009, 0.008], roughness: 0.32, clearcoat: 0.9 }),
    concrete: tex("concrete", 0.42, 0.41, 0.39),
    stone: tex("limestone", 0.68, 0.63, 0.55, 1.15),
    // Wood.
    oak: tex("oak", 0.46, 0.31, 0.18),
    walnut: tex("oak", 0.13, 0.066, 0.034, 0.9),
    // Metal.
    steel: tex("steel", 0.56, 0.57, 0.58, 1, 1),
    darkSteel: tex("steel", 0.1, 0.1, 0.105, 1, 1),
    brass: plain({ baseColor: [0.78, 0.56, 0.25], roughness: 0.24, metallic: 1 }),
    brassDull: tex("steel", 0.6, 0.42, 0.18, 1.1, 1),
    copper: plain({ baseColor: [0.9, 0.5, 0.36], roughness: 0.16, metallic: 1 }),
    paintBlack: tex("paint", 0.018, 0.018, 0.02),
    paintWhite: tex("paint", 0.74, 0.74, 0.72),
    paintRed: tex("paint", 0.5, 0.016, 0.012, 0.8),
    // Frames.
    gilt: tex("gilt", 0.95, 0.66, 0.3, 1, 1),
    giltDark: tex("gilt", 0.6, 0.38, 0.17, 1.15, 1),
    giltPale: tex("gilt", 0.92, 0.75, 0.48, 1, 1),
    // Cloth, leather, paper.
    velvet: tex("fabric", 0.19, 0.012, 0.016),
    linen: tex("fabric", 0.56, 0.5, 0.41),
    leather: plain({ baseColor: [0.075, 0.03, 0.014], roughness: 0.4 }),
    mat: tex("fabric", 0.03, 0.03, 0.032),
    paper: plain({ baseColor: [0.8, 0.78, 0.73], roughness: 0.85 }),
    rubber: plain({ baseColor: [0.02, 0.02, 0.022], roughness: 0.75 }),
    plasticWhite: plain({ baseColor: [0.74, 0.74, 0.73], roughness: 0.34 }),
    glass: plain({ baseColor: [0.72, 0.84, 0.82], roughness: 0.03, opacity: 0.06 }),
    glassCase: plain({ baseColor: [0.8, 0.9, 0.87], roughness: 0.02, opacity: 0.045 }),
    // Outside.
    grass: plain({ baseColor: [0.055, 0.105, 0.022], roughness: 0.95 }),
    hedge: plain({ baseColor: [0.028, 0.07, 0.018], roughness: 0.8 }),
    bark: plain({ baseColor: [0.1, 0.075, 0.055], roughness: 0.95 }),
    gravel: tex("concrete", 0.62, 0.56, 0.46),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
