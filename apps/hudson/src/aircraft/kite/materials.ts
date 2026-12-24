/** The Kite's paints and other stuff, and its three liveries. */
import type { Material, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";

/** What a livery colours. */
export type LiveryPaint = "base" | "band" | "stripe" | "oily" | "chip" | "chipBand" | "spinner";

interface Scheme {
  name: string;
  base: Rgb;
  band: Rgb;
  stripe: Rgb;
  /** How much clear coat lies over the band: less where the blue sky in it would turn a red purple. */
  coat?: number;
  /** 0 paint, 1 bare polished metal for the base. */
  metal: number;
}

export const LIVERIES: readonly Scheme[] = [
  {
    name: "ivory, deep red, gold",
    base: [0.74, 0.69, 0.56],
    band: [0.25, 0.017, 0.002],
    coat: 0.35,
    stripe: [0.6, 0.37, 0.07],
    metal: 0,
  },
  {
    name: "white, petrol blue",
    base: [0.76, 0.77, 0.76],
    band: [0.006, 0.085, 0.12],
    stripe: [0.09, 0.33, 0.38],
    metal: 0,
  },
  {
    name: "polished, yellow",
    base: [0.56, 0.57, 0.59],
    band: [0.82, 0.46, 0.006],
    stripe: [0.012, 0.012, 0.014],
    metal: 1,
  },
];

const layer = (name: string): number => SURFACES[name]!;

const gloss = (color: Rgb, texture = "skin"): Material => ({
  baseColor: color,
  roughness: 1,
  clearcoat: 1,
  layer: layer(texture),
});

export function liveryMaterial(
  paint: LiveryPaint,
  { base, band, stripe, metal, coat = 1 }: Scheme,
): Material {
  const bare = (texture: string): Material => ({
    baseColor: base,
    roughness: 0.72,
    metallic: 0.92,
    layer: layer(texture),
  });
  switch (paint) {
    case "base":
      return metal ? bare("skin") : gloss(base);
    case "oily":
      return metal ? bare("skin-oily") : gloss(base, "skin-oily");
    case "chip":
      return metal ? bare("chipped") : gloss(base, "chipped");
    case "band":
      return { ...gloss(band), clearcoat: coat };
    case "chipBand":
      return { ...gloss(band, "chipped"), clearcoat: coat };
    case "stripe":
      return { ...gloss(stripe), metallic: stripe[0] > 0.5 && stripe[2] < 0.1 ? 0.55 : 0 };
    case "spinner":
      return metal
        ? { baseColor: [0.7, 0.71, 0.73], roughness: 0.45, metallic: 1, layer: layer("metal") }
        : { ...gloss(band, "metal"), clearcoat: coat };
  }
}

const flat = (baseColor: Rgb, roughness: number, more: Partial<Material> = {}): Material => ({
  baseColor,
  roughness,
  ...more,
});

const lens = (color: Rgb, glow: number): Material => ({
  baseColor: [color[0] * 0.5, color[1] * 0.5, color[2] * 0.5],
  roughness: 0.08,
  clearcoat: 1,
  emissive: [color[0] * glow, color[1] * glow, color[2] * glow],
});

/** Stuff that no livery changes. */
export function plainMaterials() {
  const metal = layer("metal");
  const rubber = layer("rubber");
  const cloth = layer("cloth");
  return {
    alloy: { baseColor: [0.55, 0.56, 0.57], roughness: 1, metallic: 1, layer: metal },
    chrome: { baseColor: [0.75, 0.76, 0.78], roughness: 0.45, metallic: 1, layer: metal },
    steel: { baseColor: [0.2, 0.2, 0.21], roughness: 1, metallic: 0.8, layer: metal },
    blade: { baseColor: [0.055, 0.058, 0.064], roughness: 0.9, metallic: 0.35, layer: metal },
    bladeTip: { baseColor: [0.85, 0.55, 0.02], roughness: 0.4, clearcoat: 0.6 },
    heat: { baseColor: [0.5, 0.45, 0.4], roughness: 1, metallic: 0.9, layer: layer("heat") },
    rubber: { baseColor: [0.022, 0.022, 0.023], roughness: 1, layer: rubber },
    seal: { baseColor: [0.012, 0.012, 0.013], roughness: 0.6, layer: rubber },
    /** Gaps and the dark inside of openings: no light comes there. */
    dark: flat([0.004, 0.004, 0.004], 1),
    gap: flat([0.018, 0.017, 0.015], 0.9),
    matt: flat([0.012, 0.013, 0.014], 0.85),
    lining: flat([0.035, 0.032, 0.028], 0.9),
    clear: flat([0.8, 0.82, 0.85], 0.12, { clearcoat: 1, metallic: 0.8 }),
    skinTone: flat([0.36, 0.17, 0.1], 0.55),
    hair: { baseColor: [0.035, 0.018, 0.008], roughness: 1, layer: cloth, tiling: 8 },
    lips: flat([0.22, 0.07, 0.055], 0.5),
    shirt: { baseColor: [0.55, 0.6, 0.68], roughness: 1, layer: cloth, tiling: 4 },
    trousers: { baseColor: [0.03, 0.04, 0.06], roughness: 1, layer: cloth, tiling: 4 },
    seat: { baseColor: [0.11, 0.055, 0.03], roughness: 1, layer: cloth, tiling: 3 },
    cap: { baseColor: [0.012, 0.022, 0.05], roughness: 1, layer: cloth, tiling: 6 },
    headset: flat([0.02, 0.022, 0.025], 0.35),
    shades: flat([0.008, 0.009, 0.01], 0.05, { clearcoat: 1 }),
    redOff: lens([0.5, 0.02, 0.015], 0.03),
    redOn: lens([1, 0.03, 0.02], 14),
    greenOff: lens([0.02, 0.35, 0.12], 0.03),
    greenOn: lens([0.03, 1, 0.3], 9),
    whiteOff: lens([0.6, 0.62, 0.65], 0.02),
    whiteOn: lens([1, 0.95, 0.85], 14),
    strobeOn: lens([0.9, 0.95, 1], 60),
    landingOn: lens([1, 0.93, 0.8], 40),
  } satisfies Record<string, Material>;
}
export type PlainPaint = keyof ReturnType<typeof plainMaterials>;
export type PaintName = LiveryPaint | PlainPaint;
export const LIVERY_PAINTS: readonly LiveryPaint[] = [
  "base",
  "band",
  "stripe",
  "oily",
  "chip",
  "chipBand",
  "spinner",
];
