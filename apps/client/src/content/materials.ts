import type { Engine, MaterialId } from "@vektor/engine";

/** Layers of the surface texture arrays, in this order. Producer: textures.ts. */
export const Layer = {
  /** Board-marked concrete: walls, pillars, slab undersides. */
  concrete: 0,
  /** Power-floated garage floor with tyre marks and joints. Low spots become puddles. */
  floor: 1,
  /** Coarse asphalt: the roof and the street. */
  asphalt: 2,
  /** Road paint, worn through at the edges and in tyre tracks. */
  linePaint: 3,
  /** Brushed, slightly scratched metal. */
  metal: 4,
  /** Tyre rubber. */
  rubber: 5,
  /** Painted plaster with stains and chips: paint bands, parapets. */
  plaster: 6,
  /** Enamel on steel with orange peel, chips and rust at the chips. */
  enamel: 7,
} as const;
export const LAYERS = 8;

/**
 * Textured materials keep roughness 1: the texture holds the real value.
 * Shared by garage, street, lamps and cars. World-space meshes, so triplanar tiling lines up.
 */
export function createMaterials(engine: Engine) {
  const make = engine.addMaterial.bind(engine);
  return {
    concrete: make({
      baseColor: [0.33, 0.32, 0.31],
      roughness: 1,
      layer: Layer.concrete,
      tiling: 0.25,
      porosity: 0.3,
    }),
    floor: make({
      baseColor: [0.25, 0.25, 0.26],
      // A sealed slab, smoother than its texture: damp concrete still smears the lamps above it.
      roughness: 0.78,
      layer: Layer.floor,
      tiling: 0.125,
      porosity: 1,
    }),
    asphalt: make({
      baseColor: [0.09, 0.09, 0.1],
      roughness: 1,
      layer: Layer.asphalt,
      tiling: 0.2,
      porosity: 1,
    }),
    whitePaint: make({
      baseColor: [0.62, 0.62, 0.58],
      roughness: 1,
      layer: Layer.linePaint,
      tiling: 0.5,
      porosity: 0.7,
    }),
    yellowPaint: make({
      baseColor: [0.65, 0.4, 0.03],
      roughness: 1,
      layer: Layer.linePaint,
      tiling: 0.5,
      porosity: 0.7,
    }),
    /** Accent bands, one per deck, 0 at the bottom. */
    bands: [
      make({ baseColor: [0.03, 0.2, 0.42], roughness: 1, layer: Layer.plaster, tiling: 0.5 }),
      make({ baseColor: [0.55, 0.13, 0.03], roughness: 1, layer: Layer.plaster, tiling: 0.5 }),
      make({ baseColor: [0.04, 0.3, 0.17], roughness: 1, layer: Layer.plaster, tiling: 0.5 }),
      make({ baseColor: [0.55, 0.38, 0.03], roughness: 1, layer: Layer.plaster, tiling: 0.5 }),
    ] as readonly [MaterialId, MaterialId, MaterialId, MaterialId],
    plaster: make({
      baseColor: [0.5, 0.49, 0.46],
      roughness: 1,
      layer: Layer.plaster,
      tiling: 0.4,
    }),
    galvanised: make({
      baseColor: [0.42, 0.44, 0.46],
      roughness: 1,
      metallic: 1,
      layer: Layer.metal,
      tiling: 1,
    }),
    redPipe: make({
      baseColor: [0.42, 0.03, 0.02],
      roughness: 1,
      layer: Layer.enamel,
      tiling: 0.8,
    }),
    whiteEnamel: make({
      baseColor: [0.6, 0.62, 0.62],
      roughness: 1,
      layer: Layer.enamel,
      tiling: 0.8,
    }),
    darkSteel: make({
      baseColor: [0.05, 0.055, 0.06],
      roughness: 1,
      metallic: 0.6,
      layer: Layer.metal,
      tiling: 1,
    }),
    rubber: make({
      baseColor: [0.025, 0.025, 0.027],
      roughness: 1,
      layer: Layer.rubber,
      tiling: 2,
    }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
