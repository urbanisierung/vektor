/** The Wasp's paints and its three liveries. */
import type { Material, Rgb } from "@vektor/engine";
import { SURFACES } from "../../surfaces";
import { plainMaterials } from "../kite/materials";

export type LiveryPaint = "base" | "band" | "stripe";
export const LIVERY_PAINTS: readonly LiveryPaint[] = ["base", "band", "stripe"];
export const REGISTRATION = "WH-308";

export const LIVERIES: readonly (Record<LiveryPaint, Rgb> & { name: string })[] = [
  {
    name: "black and gold",
    base: [0.012, 0.012, 0.014],
    band: [0.62, 0.4, 0.09],
    stripe: [0.72, 0.66, 0.5],
  },
  {
    name: "white and red",
    base: [0.76, 0.76, 0.74],
    band: [0.42, 0.015, 0.012],
    stripe: [0.02, 0.02, 0.024],
  },
  {
    name: "deep blue",
    base: [0.008, 0.045, 0.17],
    band: [0.74, 0.76, 0.78],
    stripe: [0.55, 0.1, 0.02],
  },
];

export function liveryMaterial(paint: LiveryPaint, scheme: Record<LiveryPaint, Rgb>): Material {
  const color = scheme[paint];
  // Gold is a metallic paint.
  const gold = color[0] > 0.5 && color[2] < 0.15;
  return {
    baseColor: color,
    roughness: gold ? 0.8 : 1,
    metallic: gold ? 0.7 : 0,
    clearcoat: 1,
    layer: SURFACES["skin"]!,
  };
}

export function waspMaterials() {
  const metal = SURFACES["metal"]!;
  return {
    ...plainMaterials(),
    /** Enamelled tube: skids, frames. */
    skid: { baseColor: [0.028, 0.03, 0.033], roughness: 0.75, metallic: 0.3, layer: metal },
    /** Cast and anodised parts of engine and rotor head. */
    cast: { baseColor: [0.09, 0.092, 0.098], roughness: 1, metallic: 0.7, layer: metal },
    placard: { baseColor: [0.8, 0.78, 0.7], roughness: 0.5 },
    warning: { baseColor: [0.75, 0.04, 0.02], roughness: 0.4, clearcoat: 0.5 },
  } satisfies Record<string, Material>;
}
export type PlainPaint = keyof ReturnType<typeof waspMaterials>;
export type Paint = LiveryPaint | PlainPaint;
