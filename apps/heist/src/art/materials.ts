import type { Engine, Material, MaterialId } from "@vektor/engine";

/** Layers of the surface textures, in this order: `paint` in textures.wgsl. */
export const Layer = {
  /** Pale marble with black veins and hairline joints of 1 m slabs, polished. */
  marble: 0,
  /** Fine gallery plaster, rolled paint. */
  plaster: 1,
  /** Brushed steel. */
  steel: 2,
  /** Oak boards. */
  oak: 3,
  /** Wool felt and textile. */
  felt: 4,
  /** Galvanised sheet with spangle and dust. */
  duct: 5,
  /** Limestone and cast plaster of old sculptures. */
  stone: 6,
  /** Dark bronze with green patina in the hollows. */
  bronze: 7,
  /** Painted metal, scuffed through at places. */
  paint: 8,
  /** Eight paintings, 4 x 2 in one layer, for mesh UVs. */
  pictures: 9,
} as const;
/** Metres one repeat covers, by layer. `tiling` is 1 / this. */
export const SIZES = [4, 3, 1, 2.4, 0.5, 1.5, 1.5, 1, 1, 4] as const;

/** Every material of the game except the glowing ones (`Kit.glow`). */
export function createMaterials(engine: Engine) {
  const plain = (material: Material): MaterialId => engine.addMaterial(material);
  const textured = (layer: number, r: number, g: number, b: number, metallic = 0): MaterialId =>
    engine.addMaterial({
      baseColor: [r, g, b],
      roughness: 1,
      metallic,
      layer,
      tiling: 1 / SIZES[layer]!,
    });
  return {
    marble: textured(Layer.marble, 0.72, 0.7, 0.67),
    /** Skirting, thresholds, plinth tops. */
    darkMarble: textured(Layer.marble, 0.06, 0.06, 0.065),
    plaster: textured(Layer.plaster, 0.62, 0.6, 0.56),
    /** Deep blue-green gallery walls. */
    galleryPlaster: textured(Layer.plaster, 0.05, 0.1, 0.11),
    ceiling: textured(Layer.plaster, 0.3, 0.3, 0.3),
    steel: textured(Layer.steel, 0.56, 0.57, 0.58, 1),
    darkSteel: textured(Layer.steel, 0.12, 0.125, 0.135, 1),
    oak: textured(Layer.oak, 0.42, 0.27, 0.15),
    felt: textured(Layer.felt, 0.09, 0.02, 0.022),
    duct: textured(Layer.duct, 0.6, 0.62, 0.64, 1),
    stone: textured(Layer.stone, 0.66, 0.61, 0.53),
    bronze: textured(Layer.bronze, 0.42, 0.26, 0.13, 1),
    /** Security's rovers. */
    yellowPaint: textured(Layer.paint, 0.62, 0.38, 0.03),
    greyPaint: textured(Layer.paint, 0.2, 0.21, 0.22),
    whitePaint: textured(Layer.paint, 0.7, 0.7, 0.68),
    /** UVs: 0..1 over the whole layer, four columns and two rows of paintings. */
    pictures: plain({ baseColor: [0.9, 0.9, 0.9], roughness: 1, layer: Layer.pictures }),
    gold: plain({ baseColor: [0.75, 0.5, 0.2], roughness: 0.32, metallic: 1 }),
    chrome: plain({ baseColor: [0.75, 0.76, 0.78], roughness: 0.12, metallic: 1 }),
    /** Anodised, moulded and rubber parts. */
    black: plain({ baseColor: [0.012, 0.012, 0.014], roughness: 0.42 }),
    carbon: plain({ baseColor: [0.018, 0.019, 0.021], roughness: 0.35, clearcoat: 0.8 }),
    whitePlastic: plain({ baseColor: [0.62, 0.63, 0.64], roughness: 0.38 }),
    rubber: plain({ baseColor: [0.02, 0.02, 0.02], roughness: 0.85 }),
    lens: plain({ baseColor: [0.004, 0.004, 0.008], roughness: 0.06, clearcoat: 1 }),
    glass: plain({ baseColor: [0.55, 0.75, 0.72], roughness: 0.04, opacity: 0.1 }),
    shard: plain({ baseColor: [0.6, 0.85, 0.8], roughness: 0.05, opacity: 0.35 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
