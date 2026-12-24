/** What the cabin is made of. Tints over the cockpit's surface layers. */
import type { Engine, Material, MaterialId, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";

const scaled = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

export function createMaterials(engine: Engine) {
  const add = (m: Material): MaterialId => engine.addMaterial(m);
  const layered = (layer: string, baseColor: Rgb, metres: number, rough = 1): MaterialId =>
    add({ baseColor, roughness: rough, layer: SURFACES[layer]!, tiling: 1 / metres });
  const plain = (baseColor: Rgb, roughness: number, metallic = 0): MaterialId =>
    add({ baseColor, roughness, metallic });
  /** Lit from behind: what is bright in the colour glows. */
  const lit = (baseColor: Rgb, glow: Rgb, layer?: string): MaterialId =>
    add({
      baseColor,
      roughness: 0.9,
      emissive: glow,
      lit: true,
      ...(layer !== undefined && { layer: SURFACES[layer]! }),
    });
  const warm: Rgb = [1, 0.5, 0.2];
  const ivory: Rgb = [0.66, 0.62, 0.5];
  const amber: Rgb = [0.8, 0.26, 0.015];
  const sheet = add({ baseColor: [1, 1, 1], roughness: 1, layer: SURFACES["dials"]! });
  return {
    cloth: layered("cloth", [0.5, 0.45, 0.35], 0.12),
    clothDark: layered("cloth", [0.16, 0.13, 0.095], 0.12),
    vinyl: layered("leather", [0.17, 0.115, 0.07], 0.4),
    seat: layered("leather", [0.3, 0.11, 0.042], 0.3, 0.9),
    seatScuffed: layered("leather", [0.335, 0.13, 0.052], 0.12, 0.85),
    seatRubbed: layered("leather", [0.375, 0.158, 0.068], 0.08, 0.75),
    seatWorn: layered("leather", [0.46, 0.25, 0.12], 0.1),
    seatDark: layered("leather", [0.13, 0.05, 0.024], 0.3),
    hide: layered("leather", [0.048, 0.042, 0.036], 0.16),
    carpet: layered("carpet", [0.13, 0.045, 0.032], 0.3),
    panel: layered("panel", [0.2, 0.25, 0.225], 0.5),
    trim: layered("panel", [0.3, 0.27, 0.2], 0.5),
    shade: layered("panel", [0.11, 0.115, 0.11], 0.35),
    black: plain([0.012, 0.012, 0.013], 0.55),
    gloss: plain([0.01, 0.01, 0.011], 0.2),
    bezel: plain([0.016, 0.016, 0.017], 0.34),
    metal: layered("metal", [0.3, 0.29, 0.27], 0.5),
    brass: plain([0.55, 0.38, 0.12], 0.35, 1),
    red: plain([0.34, 0.012, 0.008], 0.3),
    stitch: plain([0.24, 0.16, 0.08], 0.8),
    strap: layered("cloth", [0.06, 0.07, 0.09], 0.03),
    card: plain([0.62, 0.6, 0.55], 0.8),
    kraft: layered("cloth", [0.3, 0.17, 0.07], 0.05),
    yellow: plain([0.75, 0.45, 0.02], 0.45),
    chart: add({ baseColor: [0.9, 0.9, 0.9], roughness: 1, layer: SURFACES["chart"]! }),
    white: plain(ivory, 0.75),
    whiteNight: lit(ivory, scaled(warm, 0.11)),
    orange: plain(amber, 0.6),
    orangeNight: lit(amber, scaled(warm, 0.2)),
    face: sheet,
    faceNight: lit([1, 1, 1], scaled(warm, 0.2), "dials"),
    screen: lit([1, 1, 1], [0.5, 0.5, 0.5], "gps"),
    screenNight: lit([1, 1, 1], [0.045, 0.045, 0.045], "gps"),
    digits: lit([1, 0.45, 0.08], [0.2, 0.2, 0.2]),
    glass: add({ baseColor: [0.5, 0.55, 0.6], roughness: 0.12, opacity: 0.05 }),
    smoked: add({ baseColor: [0.02, 0.028, 0.02], roughness: 0.08, opacity: 0.6 }),
    lampOff: plain([0.06, 0.03, 0.008], 0.25),
    lampAmber: add({ baseColor: [0.3, 0.14, 0.01], roughness: 0.3, emissive: [0.9, 0.38, 0.02] }),
    lampRed: add({ baseColor: [0.3, 0.02, 0.01], roughness: 0.3, emissive: [0.9, 0.03, 0.01] }),
    lampGreen: add({ baseColor: [0.02, 0.2, 0.05], roughness: 0.3, emissive: [0.03, 0.45, 0.1] }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
