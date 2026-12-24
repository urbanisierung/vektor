/** What the Heron's cabin is made of: the Kite's instrument stuff, with old wood, cream enamel and green leather. */
import type { Engine, Material, MaterialId, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";
import { createMaterials as kiteMaterials } from "../kite/cabin-materials";

export function createMaterials(engine: Engine) {
  const add = (m: Material): MaterialId => engine.addMaterial(m);
  const layered = (layer: string, baseColor: Rgb, metres: number, rough = 1): MaterialId =>
    add({ baseColor, roughness: rough, layer: SURFACES[layer]!, tiling: 1 / metres });
  /** Varnished; the mesh's UV runs along the grain, see `planks`. */
  const grain = (baseColor: Rgb): MaterialId =>
    add({ baseColor, roughness: 0.5, clearcoat: 0.55, layer: SURFACES["cloth"]! });
  return {
    ...kiteMaterials(engine),
    wood: [
      grain([0.3, 0.125, 0.035]),
      grain([0.22, 0.082, 0.022]),
      grain([0.36, 0.165, 0.05]),
      grain([0.14, 0.048, 0.014]),
    ] as const,
    moulding: add({
      baseColor: [0.11, 0.04, 0.012],
      roughness: 0.55,
      clearcoat: 0.6,
      layer: SURFACES["panel"]!,
      tiling: 3,
    }),
    canvas: layered("cloth", [0.56, 0.48, 0.32], 0.12),
    cream: layered("panel", [0.56, 0.49, 0.31], 0.45),
    crackle: layered("leather", [0.04, 0.04, 0.042], 0.07, 0.8),
    green: layered("leather", [0.028, 0.105, 0.058], 0.3, 0.85),
    greenScuffed: layered("leather", [0.045, 0.135, 0.078], 0.12, 0.8),
    greenRubbed: layered("leather", [0.095, 0.18, 0.11], 0.08, 0.75),
    greenDark: layered("leather", [0.012, 0.048, 0.028], 0.3),
    thread: add({ baseColor: [0.55, 0.45, 0.24], roughness: 0.8 }),
    khaki: layered("cloth", [0.17, 0.15, 0.065], 0.1),
    rope: layered("cloth", [0.48, 0.34, 0.15], 0.025),
    rubber: layered("carpet", [0.04, 0.042, 0.042], 0.14),
    alu: layered("metal", [0.55, 0.56, 0.56], 0.35),
    blue: add({ baseColor: [0.012, 0.045, 0.2], roughness: 0.3 }),
    tartan: layered("cloth", [0.28, 0.025, 0.02], 0.08),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
