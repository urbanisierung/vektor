import type { Engine, MaterialId, Rgb } from "@vektor/engine";
import { createSurfaceTextures } from "@vektor/shell";
import paint from "./paint.wgsl?raw";

/** Layers of the surface textures, numbered as in paint.wgsl. */
export const Layer = { smooth: 0, board: 1, paving: 2, tread: 3, steel: 4 } as const;
/** Metres one repeat covers, by layer. */
export const SIZES = [4, 4, 4, 2, 2] as const;

/** Textured materials keep roughness 1: the texture holds the real value. */
export function createMaterials(engine: Engine) {
  const { device, quality } = engine.context;
  const sharp = quality.tier === "high" || quality.tier === "ultra";
  engine.setMaterialTextures(createSurfaceTextures(device, paint, SIZES, sharp ? 2048 : 1024));
  /** With UVs from the mesh. */
  const sheet = (layer: number, baseColor: Rgb): MaterialId =>
    engine.addMaterial({ baseColor, roughness: 1, layer });
  /** Triplanar in world space. */
  const solid = (layer: 3 | 4, baseColor: Rgb, metallic = 0): MaterialId =>
    engine.addMaterial({ baseColor, roughness: 1, metallic, layer, tiling: 1 / SIZES[layer] });
  const plain = engine.addMaterial;
  return {
    /** Three deliveries of concrete each. */
    smooth: [
      sheet(Layer.smooth, [0.4, 0.385, 0.355]),
      sheet(Layer.smooth, [0.35, 0.34, 0.32]),
      sheet(Layer.smooth, [0.45, 0.43, 0.39]),
    ],
    board: [
      sheet(Layer.board, [0.37, 0.35, 0.32]),
      sheet(Layer.board, [0.32, 0.305, 0.285]),
      sheet(Layer.board, [0.42, 0.395, 0.355]),
    ],
    paving: sheet(Layer.paving, [0.36, 0.34, 0.305]),
    deck: sheet(Layer.paving, [0.42, 0.4, 0.365]),
    tread: solid(3, [0.4, 0.38, 0.345]),
    steel: solid(4, [0.42, 0.42, 0.42], 0.15),
    glass: plain({ baseColor: [0.55, 0.78, 0.7], roughness: 0.04, opacity: 0.16 }),
    /** Light that ran through the pane comes out green at its edge. */
    glassEdge: plain({
      baseColor: [0.1, 0.3, 0.23],
      roughness: 0.12,
      emissive: [0.005, 0.03, 0.02],
    }),
    clamp: plain({ baseColor: [0.62, 0.62, 0.6], roughness: 0.32, metallic: 1 }),
    window: plain({ baseColor: [0.012, 0.016, 0.018], roughness: 0.05 }),
    lit: plain({ baseColor: [0.4, 0.3, 0.2], roughness: 0.5, emissive: [1.6, 0.95, 0.42] }),
    frame: plain({ baseColor: [0.035, 0.034, 0.032], roughness: 0.5, metallic: 0.3 }),
    door: plain({ baseColor: [0.05, 0.075, 0.07], roughness: 0.42 }),
    lamp: plain({ baseColor: [1, 0.85, 0.65], roughness: 0.4, emissive: [14, 8.6, 4.2] }),
    leaves: [
      plain({ baseColor: [0.07, 0.15, 0.028], roughness: 0.55 }),
      plain({ baseColor: [0.12, 0.2, 0.035], roughness: 0.6 }),
      plain({ baseColor: [0.045, 0.1, 0.025], roughness: 0.5 }),
    ],
  } as const;
}
export type Materials = ReturnType<typeof createMaterials>;
