/** The Heron's paints and other stuff, and its three liveries. */
import type { Material, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";
import { plainMaterials as kitePlain } from "../kite/materials";

const layer = (name: string): number => SURFACES[name]!;

interface Scheme {
  name: string;
  upper: Rgb;
  lower: Rgb;
  stripe: Rgb;
  wing: Rgb;
  trim: Rgb;
  /** Of the floats' topsides; bare metal where `bare`. */
  float: Rgb;
  bare: boolean;
  bottom: Rgb;
  letter: Rgb;
  wingLetter: Rgb;
}

const CREAM: Rgb = [0.73, 0.66, 0.47];
const GREEN: Rgb = [0.012, 0.075, 0.038];
const ORANGE: Rgb = [0.8, 0.2, 0.006];
const BLACK: Rgb = [0.012, 0.012, 0.014];
const WHITE: Rgb = [0.76, 0.77, 0.77];
const NAVY: Rgb = [0.008, 0.02, 0.085];
const ALU: Rgb = [0.55, 0.57, 0.59];

export const LIVERIES: readonly Scheme[] = [
  {
    name: "deep green over cream",
    upper: GREEN,
    lower: CREAM,
    stripe: [0.5, 0.05, 0.015],
    wing: CREAM,
    trim: GREEN,
    float: ALU,
    bare: true,
    bottom: [0.015, 0.045, 0.028],
    letter: CREAM,
    wingLetter: GREEN,
  },
  {
    name: "bush orange",
    upper: ORANGE,
    lower: ORANGE,
    stripe: BLACK,
    wing: ORANGE,
    trim: BLACK,
    float: ALU,
    bare: true,
    bottom: [0.02, 0.022, 0.025],
    letter: BLACK,
    wingLetter: BLACK,
  },
  {
    name: "white and navy",
    upper: WHITE,
    lower: NAVY,
    stripe: [0.45, 0.02, 0.012],
    wing: WHITE,
    trim: NAVY,
    float: WHITE,
    bare: false,
    bottom: NAVY,
    letter: NAVY,
    wingLetter: NAVY,
  },
];

export const LIVERY_PAINTS = [
  "upper",
  "lower",
  "oily",
  "stripe",
  "wing",
  "wingChip",
  "trim",
  "trimChip",
  "float",
  "floatWet",
  "bottom",
  "letter",
  "wingLetter",
] as const;
export type LiveryPaint = (typeof LIVERY_PAINTS)[number];

const gloss = (color: Rgb, texture = "skin"): Material => ({
  baseColor: color,
  roughness: 1,
  clearcoat: 1,
  layer: layer(texture),
});
const shade = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k];

export function liveryMaterial(paint: LiveryPaint, s: Scheme): Material {
  switch (paint) {
    case "upper":
      return gloss(s.upper);
    case "lower":
      return gloss(s.lower);
    case "oily":
      return gloss(s.lower, "skin-oily");
    case "stripe":
      return gloss(s.stripe);
    case "wing":
      return gloss(s.wing);
    case "wingChip":
      return gloss(s.wing, "chipped");
    case "trim":
      return gloss(s.trim);
    case "trimChip":
      return gloss(s.trim, "chipped");
    case "float":
      return s.bare
        ? { baseColor: s.float, roughness: 0.8, metallic: 0.9, layer: layer("skin") }
        : gloss(s.float);
    case "floatWet":
      return {
        baseColor: shade(s.float, s.bare ? 0.45 : 0.55),
        roughness: 0.3,
        metallic: s.bare ? 0.85 : 0,
        clearcoat: 1,
        layer: layer("skin-oily"),
      };
    case "bottom":
      return { baseColor: s.bottom, roughness: 0.7, clearcoat: 0.7, layer: layer("skin-oily") };
    case "letter":
      return gloss(s.letter, "metal");
    case "wingLetter":
      return gloss(s.wingLetter, "metal");
  }
}

const flat = (baseColor: Rgb, roughness: number, more: Partial<Material> = {}): Material => ({
  baseColor,
  roughness,
  ...more,
});

/** Stuff that no livery changes: the Kite's, and what a seaplane with a radial needs on top. */
export function plainMaterials() {
  const metal = layer("metal");
  return {
    ...kitePlain(),
    cylinder: { baseColor: [0.075, 0.078, 0.085], roughness: 0.8, metallic: 0.8, layer: metal },
    head: { baseColor: [0.32, 0.32, 0.31], roughness: 1, metallic: 0.85, layer: metal },
    case: { baseColor: [0.12, 0.14, 0.16], roughness: 0.9, metallic: 0.4, clearcoat: 0.5 },
    enamel: flat([0.01, 0.01, 0.011], 0.25, { clearcoat: 1 }),
    /** Non-slip walkway. */
    tread: { baseColor: [0.06, 0.063, 0.066], roughness: 1, layer: layer("rubber"), tiling: 6 },
    rope: { baseColor: [0.5, 0.38, 0.19], roughness: 1, layer: layer("cloth"), tiling: 14 },
    /** Dried weed and lime at the waterline. */
    scum: flat([0.045, 0.05, 0.028], 0.85),
    soot: flat([0.02, 0.017, 0.015], 0.7),
  } satisfies Record<string, Material>;
}
export type PlainPaint = keyof ReturnType<typeof plainMaterials>;
export type PaintName = LiveryPaint | PlainPaint;
