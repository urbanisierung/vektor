/** Every material of the building. The textures are painted in paint.wgsl, layer by layer. */
import type { Engine, Material, MaterialId } from "@vektor/engine";

/** Layers of the surface textures, in the order of `paint` in paint.wgsl, with the metres one repeat covers. */
const SURFACES = [
  /** Ground and polished concrete: aggregate, hairline cracks, saw cuts every 4 m. */
  ["polished", 4],
  /** Oak boards along u. */
  ["oak", 2.4],
  /** Carpet tiles of 50 cm, each turned against the next. */
  ["carpet", 2],
  /** Perforated sheet steel: round holes of 5 mm in staggered rows. */
  ["perforated", 0.32],
  /** Data centre floor: panels of 60 cm, one of the four perforated for the air. */
  ["raised", 1.2],
  /** Mineral fibre ceiling tiles of 60 cm in a white grid. */
  ["acoustic", 1.2],
  /** Rolled paint on plaster. */
  ["plaster", 3],
  /** Brushed steel, along u. */
  ["steel", 1],
  /** Galvanised sheet with spangle and dust. */
  ["duct", 1.5],
  /** Painted metal, scuffed through at places. */
  ["paint", 1],
  /** Marble with veins, polished, joints every metre. */
  ["marble", 4],
  /** Glazed wall tiles, 20 x 10 cm in running bond. */
  ["tiles", 1.2],
  /** Cast concrete with board marks and tie holes. */
  ["concrete", 4],
  /** Woven fabric. */
  ["fabric", 0.5],
  /** Bricks in running bond. */
  ["brick", 2],
  /** Old linoleum in a check of 50 cm, worn along the ways. */
  ["lino", 2],
  /** Wallpaper with small flowers and stripes. */
  ["wallpaper", 0.64],
  /** Quilted white padding with snaps, for the space module. */
  ["padding", 1],
] as const;
export type Surface = (typeof SURFACES)[number][0];
export const SIZES: readonly number[] = SURFACES.map(([, size]) => size);
export const layerOf = (surface: Surface): number =>
  SURFACES.findIndex(([name]) => name === surface);

export function createMaterials(engine: Engine) {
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
    const layer = layerOf(surface);
    return plain({ baseColor: [r, g, b], roughness, metallic, layer, tiling: 1 / SIZES[layer]! });
  };
  return {
    // Bread, at the scale of architecture: the pores are the ones of concrete.
    crust: tex("plaster", 0.36, 0.145, 0.04, 0.8),
    crumb: tex("concrete", 0.86, 0.6, 0.31, 1.2),
    // Floors.
    polished: tex("polished", 0.36, 0.35, 0.335),
    polishedDark: tex("polished", 0.13, 0.13, 0.135),
    oakFloor: tex("oak", 0.5, 0.33, 0.19),
    carpetGrey: tex("carpet", 0.085, 0.09, 0.1),
    carpetBlue: tex("carpet", 0.035, 0.06, 0.12),
    carpetRed: tex("carpet", 0.16, 0.022, 0.02),
    carpetCream: tex("carpet", 0.5, 0.42, 0.3),
    raised: tex("raised", 0.42, 0.44, 0.46),
    lino: tex("lino", 0.34, 0.3, 0.2),
    // Walls.
    white: tex("plaster", 0.7, 0.69, 0.66),
    warm: tex("plaster", 0.58, 0.5, 0.4),
    grey: tex("plaster", 0.34, 0.35, 0.36),
    dark: tex("plaster", 0.07, 0.078, 0.09),
    navy: tex("plaster", 0.03, 0.055, 0.12),
    green: tex("plaster", 0.05, 0.16, 0.105),
    terracotta: tex("plaster", 0.42, 0.13, 0.065),
    plum: tex("plaster", 0.16, 0.06, 0.15),
    mustard: tex("plaster", 0.55, 0.33, 0.06),
    concrete: tex("concrete", 0.34, 0.335, 0.325),
    concreteDark: tex("concrete", 0.12, 0.12, 0.12),
    brick: tex("brick", 0.4, 0.16, 0.1),
    brickWhite: tex("brick", 0.62, 0.6, 0.56),
    tilesWhite: tex("tiles", 0.72, 0.73, 0.71),
    tilesGreen: tex("tiles", 0.05, 0.2, 0.15),
    wallpaper: tex("wallpaper", 0.62, 0.52, 0.42),
    padding: tex("padding", 0.74, 0.75, 0.76),
    // Ceilings.
    acoustic: tex("acoustic", 0.72, 0.72, 0.7),
    ceilingWhite: tex("plaster", 0.6, 0.6, 0.59),
    ceilingDark: tex("concrete", 0.09, 0.09, 0.092),
    // Metal.
    steel: tex("steel", 0.56, 0.57, 0.58, 1, 1),
    darkSteel: tex("steel", 0.12, 0.125, 0.135, 1, 1),
    perforated: tex("perforated", 0.2, 0.21, 0.22, 1, 1),
    duct: tex("duct", 0.6, 0.62, 0.64, 1, 1),
    brass: plain({ baseColor: [0.72, 0.5, 0.2], roughness: 0.28, metallic: 1 }),
    copper: plain({ baseColor: [0.75, 0.33, 0.2], roughness: 0.3, metallic: 1 }),
    chrome: plain({ baseColor: [0.75, 0.76, 0.78], roughness: 0.12, metallic: 1 }),
    // Painted metal: racks, doors, lockers, machines.
    paintBlack: tex("paint", 0.025, 0.026, 0.03),
    paintGrey: tex("paint", 0.25, 0.26, 0.27),
    paintWhite: tex("paint", 0.7, 0.7, 0.68),
    paintYellow: tex("paint", 0.68, 0.4, 0.02),
    paintRed: tex("paint", 0.42, 0.02, 0.015),
    paintBlue: tex("paint", 0.03, 0.1, 0.32),
    paintGreen: tex("paint", 0.05, 0.2, 0.1),
    paintBeige: tex("paint", 0.42, 0.36, 0.24),
    // Furniture.
    oak: tex("oak", 0.46, 0.29, 0.16),
    walnut: tex("oak", 0.16, 0.08, 0.042),
    marble: tex("marble", 0.72, 0.7, 0.67),
    marbleDark: tex("marble", 0.055, 0.055, 0.06),
    fabricGrey: tex("fabric", 0.14, 0.15, 0.16),
    fabricBlue: tex("fabric", 0.035, 0.09, 0.2),
    fabricGreen: tex("fabric", 0.05, 0.14, 0.08),
    fabricRed: tex("fabric", 0.3, 0.03, 0.03),
    fabricOrange: tex("fabric", 0.55, 0.18, 0.03),
    fabricCream: tex("fabric", 0.58, 0.5, 0.38),
    leather: plain({ baseColor: [0.05, 0.022, 0.012], roughness: 0.42 }),
    plasticWhite: plain({ baseColor: [0.68, 0.68, 0.67], roughness: 0.36 }),
    plasticBlack: plain({ baseColor: [0.014, 0.014, 0.016], roughness: 0.42 }),
    plasticGrey: plain({ baseColor: [0.22, 0.225, 0.235], roughness: 0.5 }),
    rubber: plain({ baseColor: [0.022, 0.022, 0.024], roughness: 0.85 }),
    paper: plain({ baseColor: [0.74, 0.72, 0.66], roughness: 0.9 }),
    cardboard: plain({ baseColor: [0.4, 0.27, 0.15], roughness: 0.92 }),
    ceramic: plain({ baseColor: [0.74, 0.73, 0.7], roughness: 0.12 }),
    soil: plain({ baseColor: [0.035, 0.022, 0.014], roughness: 1 }),
    leaf: plain({ baseColor: [0.05, 0.15, 0.035], roughness: 0.48 }),
    cableBlack: plain({ baseColor: [0.012, 0.012, 0.014], roughness: 0.55 }),
    cableBlue: plain({ baseColor: [0.02, 0.09, 0.4], roughness: 0.5 }),
    cableYellow: plain({ baseColor: [0.65, 0.42, 0.03], roughness: 0.5 }),
    cableOrange: plain({ baseColor: [0.65, 0.18, 0.02], roughness: 0.5 }),
    /** A screen that is off. */
    screen: plain({ baseColor: [0.005, 0.005, 0.007], roughness: 0.14 }),
    glass: plain({ baseColor: [0.6, 0.78, 0.76], roughness: 0.04, opacity: 0.1 }),
    /** Tinted or frosted panes and tanks. */
    glassGreen: plain({ baseColor: [0.2, 0.6, 0.45], roughness: 0.05, opacity: 0.22 }),
    glassFrosted: plain({ baseColor: [0.7, 0.76, 0.78], roughness: 0.6, opacity: 0.5 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
