/** What the Wasp's cabin is made of: anthracite leather and black, a warm gold thread. */
import type { Engine, Material, MaterialId, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";

export function createMaterials(engine: Engine) {
  const add = (m: Material): MaterialId => engine.addMaterial(m);
  const layered = (layer: string, baseColor: Rgb, metres: number, rough = 1): MaterialId =>
    add({ baseColor, roughness: rough, layer: SURFACES[layer]!, tiling: 1 / metres });
  const plain = (baseColor: Rgb, roughness: number, metallic = 0): MaterialId =>
    add({ baseColor, roughness, metallic });
  const lit = (baseColor: Rgb, glow: Rgb, layer?: string): MaterialId =>
    add({
      baseColor,
      roughness: 0.9,
      emissive: glow,
      lit: true,
      ...(layer !== undefined && { layer: SURFACES[layer]! }),
    });
  const ivory: Rgb = [0.7, 0.68, 0.6];
  const amber: Rgb = [0.8, 0.26, 0.015];
  const sheet = add({ baseColor: [1, 1, 1], roughness: 1, layer: SURFACES["dials"]! });
  return {
    lining: layered("cloth", [0.11, 0.105, 0.1], 0.1),
    vinyl: layered("leather", [0.078, 0.08, 0.087], 0.35),
    leather: layered("leather", [0.068, 0.07, 0.078], 0.28, 0.85),
    leatherPale: layered("leather", [0.16, 0.155, 0.15], 0.14, 0.8),
    hide: layered("leather", [0.035, 0.035, 0.038], 0.16),
    carpet: layered("carpet", [0.09, 0.09, 0.095], 0.3),
    panel: layered("panel", [0.075, 0.08, 0.088], 0.4),
    black: plain([0.012, 0.012, 0.013], 0.55),
    gloss: plain([0.01, 0.01, 0.011], 0.2),
    bezel: plain([0.018, 0.018, 0.02], 0.32),
    metal: layered("metal", [0.26, 0.26, 0.27], 0.4),
    steel: layered("metal", [0.14, 0.145, 0.15], 0.3),
    gold: plain([0.6, 0.4, 0.11], 0.32, 1),
    red: plain([0.42, 0.014, 0.008], 0.3),
    stitch: plain([0.3, 0.2, 0.07], 0.75),
    strap: layered("cloth", [0.2, 0.17, 0.125], 0.02),
    duck: plain([0.9, 0.58, 0.01], 0.35),
    beak: plain([0.85, 0.2, 0.005], 0.4),
    card: plain([0.62, 0.6, 0.55], 0.8),
    white: plain(ivory, 0.75),
    whiteNight: lit(ivory, [0.26, 0.15, 0.07]),
    orange: plain(amber, 0.6),
    orangeNight: lit(amber, [0.45, 0.24, 0.1]),
    face: sheet,
    faceNight: lit([1, 1, 1], [0.55, 0.34, 0.18], "dials"),
    screen: lit([1, 1, 1], [0.6, 0.6, 0.6], "gps"),
    screenNight: lit([1, 1, 1], [0.14, 0.14, 0.14], "gps"),
    digits: lit([1, 0.45, 0.08], [0.45, 0.45, 0.45]),
    glass: add({ baseColor: [0.5, 0.55, 0.6], roughness: 0.12, opacity: 0.05 }),
    lampOff: plain([0.17, 0.11, 0.045], 0.25),
    lampAmber: add({ baseColor: [0.3, 0.14, 0.01], roughness: 0.3, emissive: [0.9, 0.38, 0.02] }),
    lampRed: add({ baseColor: [0.3, 0.02, 0.01], roughness: 0.3, emissive: [0.9, 0.03, 0.01] }),
    lampGreen: add({ baseColor: [0.02, 0.2, 0.05], roughness: 0.3, emissive: [0.03, 0.45, 0.1] }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
