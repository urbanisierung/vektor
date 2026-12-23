/** What the shell of each area is made of. */
import type { Rgb } from "@vektor/engine";
import type { Materials } from "./materials";
import type { AreaId, Side } from "./plan";

export type Surface = keyof Materials;
/** What a step sounds like. */
export type Step = "stone" | "wood" | "carpet" | "metal" | "lino";
export type LampStyle =
  /** Flush panels of 60 x 60 cm in a tiled ceiling. */
  | "panel"
  /** Long profiles that hang on wires. */
  | "linear"
  /** Battens with a bare tube. */
  | "batten"
  /** Round downlights. */
  | "down"
  /** The place hangs its own lamps. */
  | "none";

export interface Look {
  floor: Surface;
  step: Step;
  wall: Surface;
  /** Sides that differ. */
  walls?: Partial<Record<Side, Surface>>;
  ceiling: Surface;
  skirting: Surface | null;
  /** Lamps: how, how far apart in metres, their colour and strength. */
  lamp: LampStyle;
  spacing: number;
  tint: Rgb;
  strength: number;
}

const WARM: Rgb = [1, 0.78, 0.55];
const NEUTRAL: Rgb = [1, 0.9, 0.78];
const COOL: Rgb = [0.82, 0.92, 1];
const BLUE: Rgb = [0.5, 0.72, 1];

const base: Look = {
  floor: "carpetGrey",
  step: "carpet",
  wall: "white",
  ceiling: "acoustic",
  skirting: "plasticGrey",
  lamp: "panel",
  spacing: 3.6,
  tint: NEUTRAL,
  strength: 1,
};
const look = (changes: Partial<Look>): Look => ({ ...base, ...changes });

export const LOOKS: Readonly<Record<AreaId, Look>> = {
  lobby: look({
    floor: "polished",
    step: "stone",
    wall: "concrete",
    walls: { north: "oak" },
    ceiling: "ceilingWhite",
    skirting: "darkSteel",
    lamp: "none",
    tint: WARM,
  }),
  console: look({
    floor: "oakFloor",
    step: "wood",
    walls: { north: "navy", west: "brickWhite" },
    ceiling: "ceilingDark",
    skirting: "oak",
    lamp: "none",
  }),
  customers: look({
    floor: "oakFloor",
    step: "wood",
    skirting: "oak",
    lamp: "none",
    wall: "warm",
    tint: WARM,
  }),
  nodes: look({
    floor: "raised",
    step: "metal",
    wall: "grey",
    ceiling: "ceilingDark",
    skirting: "darkSteel",
    lamp: "none",
    tint: BLUE,
  }),
  platform: look({
    floor: "polishedDark",
    step: "stone",
    wall: "concrete",
    walls: { west: "terracotta" },
    ceiling: "ceilingDark",
    skirting: "paintYellow",
    lamp: "batten",
    spacing: 4,
  }),
  storage: look({
    floor: "polishedDark",
    step: "stone",
    wall: "brickWhite",
    ceiling: "ceilingDark",
    skirting: null,
    lamp: "batten",
    spacing: 4.4,
    tint: COOL,
    strength: 0.75,
  }),
  operator: look({
    floor: "polished",
    step: "stone",
    wall: "white",
    walls: { west: "green", north: "green" },
    ceiling: "ceilingDark",
    skirting: "darkSteel",
    lamp: "linear",
    spacing: 4.2,
  }),
  vault: look({
    floor: "marbleDark",
    step: "stone",
    wall: "concreteDark",
    ceiling: "ceilingDark",
    skirting: "brass",
    lamp: "none",
    tint: WARM,
    strength: 0.8,
  }),
  controlplane: look({
    floor: "marble",
    step: "stone",
    wall: "navy",
    ceiling: "navy",
    skirting: "marbleDark",
    lamp: "none",
    tint: WARM,
  }),
  legacy: look({
    floor: "lino",
    step: "lino",
    wall: "brick",
    ceiling: "ceilingDark",
    skirting: null,
    lamp: "none",
    tint: WARM,
  }),
  noc: look({
    floor: "carpetBlue",
    wall: "dark",
    ceiling: "ceilingDark",
    skirting: "darkSteel",
    lamp: "none",
    tint: COOL,
    strength: 0.45,
  }),
  warroom: look({
    floor: "carpetRed",
    walls: { east: "oak" },
    skirting: "oak",
    lamp: "none",
  }),
  kitchen: look({
    floor: "polished",
    step: "stone",
    wall: "white",
    walls: { east: "mustard" },
    skirting: "plasticWhite",
    lamp: "none",
    tint: WARM,
  }),
  desk: look({
    walls: { west: "mustard", north: "white" },
    skirting: "oak",
    spacing: 4.6,
    strength: 0.8,
  }),
  security: look({
    wall: "grey",
    walls: { north: "plum" },
    floor: "carpetGrey",
    tint: COOL,
    strength: 0.8,
    lamp: "none",
  }),
  rooftop: look({
    floor: "concrete",
    step: "stone",
    wall: "concrete",
    skirting: null,
    lamp: "none",
  }),
  spine: look({
    floor: "polished",
    step: "stone",
    wall: "white",
    ceiling: "ceilingDark",
    skirting: "darkSteel",
    lamp: "none",
  }),
  upper: look({ floor: "carpetBlue", skirting: "oak", lamp: "none", wall: "warm" }),
  stairs: look({
    floor: "concrete",
    step: "stone",
    wall: "concrete",
    ceiling: "ceilingWhite",
    skirting: null,
    lamp: "none",
    tint: COOL,
  }),
  deadend: look({
    floor: "lino",
    step: "lino",
    wall: "warm",
    ceiling: "ceilingDark",
    skirting: null,
    lamp: "none",
    tint: WARM,
  }),
};
