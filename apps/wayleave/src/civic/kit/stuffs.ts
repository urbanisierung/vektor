/** What the buildings with names are made of. Colours are linear. Layers: surfaces.wgsl beside this. */
import type { Material } from "@vektor/engine";
import type { P2 } from "@vektor/shell/shape";

export type Stuff = Omit<Material, "layer"> & {
  /** Layer in surfaces.ts. */
  surface?: string;
  /** Metres that one repeat covers across and up. Default 4 by 4. */
  repeat?: P2;
};

const SEALED: ReadonlySet<string> = new Set(["cv-sheet", "cv-plain"]);
const plain = (surface: string, size: number) => ({
  surface,
  repeat: [size, size] as const,
  roughness: 1,
  // Rain darkens it and stands on it, snow lies on it.
  porosity: SEALED.has(surface) ? 0.12 : 0.5,
});
/** Light behind windows, as strong as a room looks from outside. */
const ROOMS = [1.5, 1.5, 1.5] as const;
const front = (surface: string, bay: number, storey: number) =>
  ({
    surface,
    repeat: [bay * 4, storey * 4],
    windows: [4, 4],
    roughness: 1,
    porosity: 0.3,
    emissive: ROOMS,
  }) as const;
const LINE = { lines: true, roughness: 0.6 } as const;
const LAMP = { baseColor: [0.5, 0.5, 0.48], atNight: true } as const;
const flood = (r: number, g: number, b: number) =>
  ({ lit: true, atNight: true, emissive: [r, g, b] }) as const;

const table = {
  // Fronts with windows, four bays by four storeys to a repeat; `Shape.walls` fits whole ones.
  /** Red brick, tall sash windows with stone lintels: the rich years around 1900. */
  brickFront: { ...front("cv-brick-front", 2.8, 3.9), baseColor: [0.34, 0.15, 0.1] },
  brickFrontPale: { ...front("cv-brick-front", 2.8, 3.9), baseColor: [0.6, 0.5, 0.36] },
  /** Plaster with framed windows. */
  plasterFront: { ...front("cv-plaster-front", 2.9, 3.7), baseColor: [0.74, 0.66, 0.5] },
  plasterFrontWhite: { ...front("cv-plaster-front", 2.9, 3.7), baseColor: [0.78, 0.77, 0.73] },
  plasterFrontRose: { ...front("cv-plaster-front", 2.9, 3.7), baseColor: [0.68, 0.42, 0.33] },
  /** Concrete slabs with bands of windows: the poor years. */
  slabFront: { ...front("cv-slab-front", 3.2, 3.4), baseColor: [0.56, 0.54, 0.5] },
  /** Glass from floor to floor between timber posts: rich again. */
  glassFront: { ...front("cv-glass-front", 1.8, 4.1), baseColor: [1, 1, 1] },

  // Walls and roofs without windows.
  brick: { ...plain("cv-brick", 2), baseColor: [0.34, 0.15, 0.1] },
  brickPale: { ...plain("cv-brick", 2), baseColor: [0.6, 0.5, 0.36] },
  brickDark: { ...plain("cv-brick", 2), baseColor: [0.17, 0.12, 0.1] },
  /** The city's own glazed tiles: a band of them is on everything it has built. */
  teal: { ...plain("cv-brick", 1), baseColor: [0.03, 0.24, 0.25], clearcoat: 0.8 },
  stone: { ...plain("cv-stone", 4), baseColor: [0.6, 0.55, 0.45] },
  stoneGrey: { ...plain("cv-stone", 4), baseColor: [0.42, 0.42, 0.41] },
  plaster: { ...plain("cv-plain", 7), baseColor: [0.76, 0.7, 0.57] },
  plasterWhite: { ...plain("cv-plain", 7), baseColor: [0.8, 0.79, 0.76] },
  concrete: { ...plain("cv-concrete", 5), baseColor: [0.47, 0.46, 0.43] },
  concreteDark: { ...plain("cv-concrete", 5), baseColor: [0.24, 0.235, 0.225] },
  paving: { ...plain("cv-stone", 3), baseColor: [0.47, 0.44, 0.39] },
  pavingRed: { ...plain("cv-stone", 3), baseColor: [0.4, 0.2, 0.13] },
  /** Folded sheets, ribs run up: halls. v up the wall or down the roof. */
  sheet: { ...plain("cv-sheet", 2), baseColor: [0.5, 0.52, 0.53] },
  sheetGreen: { ...plain("cv-sheet", 2), baseColor: [0.12, 0.23, 0.18] },
  sheetBlue: { ...plain("cv-sheet", 2), baseColor: [0.1, 0.22, 0.36] },
  sheetRed: { ...plain("cv-sheet", 2), baseColor: [0.42, 0.07, 0.04] },
  sheetWhite: { ...plain("cv-sheet", 2), baseColor: [0.75, 0.75, 0.73] },
  zinc: { ...plain("cv-sheet", 3), baseColor: [0.3, 0.33, 0.35] },
  copper: { ...plain("cv-sheet", 3), baseColor: [0.21, 0.37, 0.31] },
  tiles: { ...plain("cv-tiles", 2.4), baseColor: [0.34, 0.125, 0.07] },
  slate: { ...plain("cv-tiles", 2.4), baseColor: [0.11, 0.12, 0.135] },
  /** Flat roofs: gravel. */
  gravel: { ...plain("cv-gravel", 3), baseColor: [0.36, 0.345, 0.32] },
  coal: { ...plain("cv-gravel", 5), baseColor: [0.022, 0.022, 0.024] },
  earth: { ...plain("cv-gravel", 4), baseColor: [0.33, 0.225, 0.14] },
  sand: { ...plain("cv-gravel", 3), baseColor: [0.56, 0.46, 0.3] },
  /** Planted roofs and slopes; level lawns are painted on the ground, see `Model.yard`. */
  grass: { ...plain("cv-gravel", 2), baseColor: [0.15, 0.24, 0.062] },
  hedge: { ...plain("cv-gravel", 1), baseColor: [0.04, 0.085, 0.025] },
  wood: { ...plain("cv-wood", 2.4), baseColor: [0.5, 0.31, 0.16] },
  woodGrey: { ...plain("cv-wood", 2.4), baseColor: [0.36, 0.33, 0.29] },
  steel: { ...plain("cv-plain", 3), baseColor: [0.4, 0.42, 0.43] },
  steelWhite: { ...plain("cv-plain", 3), baseColor: [0.76, 0.76, 0.74] },
  steelDark: { ...plain("cv-plain", 3), baseColor: [0.08, 0.085, 0.09] },
  steelRed: { ...plain("cv-plain", 3), baseColor: [0.45, 0.05, 0.03] },
  steelYellow: { ...plain("cv-plain", 3), baseColor: [0.72, 0.42, 0.02] },
  steelGreen: { ...plain("cv-plain", 3), baseColor: [0.07, 0.2, 0.13] },
  steelBlue: { ...plain("cv-plain", 3), baseColor: [0.07, 0.17, 0.33] },
  steelOrange: { ...plain("cv-plain", 3), baseColor: [0.62, 0.17, 0.02] },
  rust: { ...plain("cv-plain", 3), baseColor: [0.27, 0.12, 0.06] },
  /** Solar panels, helipads and other pictures that do not shine: `sign()` in signs.ts picks one. */
  picture: { surface: "cv-signs", baseColor: [1, 1, 1], roughness: 1 },
  /** Signs, posters, dials: `sign()` in signs.ts picks one. By night they are lit. */
  sign: { surface: "cv-signs", baseColor: [1, 1, 1], roughness: 1, ...flood(1.1, 1.1, 1.1) },

  // Smooth things without a texture: only for what is small or really smooth.
  chrome: { baseColor: [0.62, 0.63, 0.64], roughness: 0.24, metallic: 1 },
  bronze: { baseColor: [0.35, 0.2, 0.1], roughness: 0.38, metallic: 1 },
  gold: { baseColor: [0.9, 0.6, 0.2], roughness: 0.22, metallic: 1 },
  /** Panes with darkness behind them. */
  glass: { baseColor: [0.03, 0.04, 0.045], roughness: 0.06 },
  /** Panes of a hall in which light burns at night. */
  glassWarm: {
    baseColor: [0.03, 0.035, 0.04],
    roughness: 0.12,
    porosity: 0.01,
    atNight: true,
    emissive: [5.5, 2.9, 1.05],
  },
  glassWhite: {
    baseColor: [0.03, 0.035, 0.04],
    roughness: 0.12,
    porosity: 0.01,
    atNight: true,
    emissive: [3.4, 3.5, 3.3],
  },
  /** Glass one sees through: roofs of sheds and stations, railings. */
  clear: { baseColor: [0.2, 0.28, 0.3], roughness: 0.05, opacity: 0.25 },
  water: { baseColor: [0.012, 0.035, 0.04], roughness: 0.05 },
  waterPool: { baseColor: [0.03, 0.25, 0.32], roughness: 0.05, ...flood(1.6, 1.8, 1.8) },
  waterFoul: { baseColor: [0.06, 0.055, 0.03], roughness: 0.12 },
  foam: { baseColor: [0.75, 0.8, 0.82], roughness: 0.7 },
  white: { baseColor: [0.78, 0.78, 0.76], roughness: 0.55 },
  black: { baseColor: [0.02, 0.02, 0.022], roughness: 0.55 },
  rubber: { baseColor: [0.03, 0.03, 0.032], roughness: 0.9 },
  red: { baseColor: [0.5, 0.04, 0.03], roughness: 0.5 },
  yellow: { baseColor: [0.75, 0.5, 0.04], roughness: 0.5 },
  blue: { baseColor: [0.03, 0.13, 0.42], roughness: 0.5 },
  green: { baseColor: [0.05, 0.28, 0.1], roughness: 0.5 },
  orange: { baseColor: [0.75, 0.2, 0.02], roughness: 0.5 },
  asphalt: { baseColor: [0.07, 0.07, 0.072], roughness: 0.92 },
  /** Running tracks. */
  track: { baseColor: [0.33, 0.09, 0.05], roughness: 0.95 },
  /** Turf under floodlights. */
  turf: { baseColor: [0.085, 0.19, 0.04], roughness: 0.95, ...flood(1.6, 1.7, 1.5) },
  turfDark: { baseColor: [0.06, 0.14, 0.03], roughness: 0.95, ...flood(1.6, 1.7, 1.5) },

  // Burning at night.
  /** Pale stone under floodlights. */
  floodStone: { ...plain("cv-stone", 4), baseColor: [0.6, 0.55, 0.45], ...flood(0.9, 0.7, 0.46) },
  floodCopper: { ...plain("cv-sheet", 3), baseColor: [0.21, 0.37, 0.31], ...flood(0.8, 0.8, 0.7) },
  lampWhite: { baseColor: [0.6, 0.6, 0.6], roughness: 0.4, atNight: true, emissive: [9, 8.6, 7.8] },
  lampWarm: {
    baseColor: [0.6, 0.55, 0.45],
    roughness: 0.4,
    atNight: true,
    emissive: [9, 5.6, 2.6],
  },
  lampRed: { baseColor: [0.4, 0.05, 0.04], roughness: 0.4, atNight: true, emissive: [9, 0.4, 0.2] },
  lampBlue: { baseColor: [0.05, 0.1, 0.4], roughness: 0.4, atNight: true, emissive: [0.6, 2, 9] },
  /** Glowing by day too: fires, signals. */
  fire: { baseColor: [0.3, 0.08, 0.02], roughness: 0.8, emissive: [9, 3, 0.6] },

  // Thin things, only for `Shape.line`: cables, railings, lattices. Never thinner than a pixel.
  line: { ...LINE, baseColor: [0.17, 0.165, 0.155] },
  lineGrey: { ...LINE, baseColor: [0.4, 0.42, 0.43] },
  lineWhite: { ...LINE, baseColor: [0.76, 0.76, 0.74] },
  lineDark: { ...LINE, baseColor: [0.06, 0.065, 0.07] },
  lineRed: { ...LINE, baseColor: [0.45, 0.05, 0.03] },
  lineYellow: { ...LINE, baseColor: [0.72, 0.42, 0.02] },
  lineGreen: { ...LINE, baseColor: [0.07, 0.2, 0.13] },
  lineTeal: { ...LINE, baseColor: [0.03, 0.24, 0.25] },
  // Small lamps, only for `Shape.lamp`.
  lineLamp: { ...LINE, ...LAMP, emissive: [16, 15, 13] },
  lineLampWarm: { ...LINE, ...LAMP, emissive: [16, 9.5, 4.2] },
  lineLampRed: { ...LINE, ...LAMP, emissive: [16, 0.5, 0.25] },
  lineLampBlue: { ...LINE, ...LAMP, emissive: [1.2, 4, 16] },
  lineLampGreen: { ...LINE, ...LAMP, emissive: [0.8, 14, 3] },
} satisfies Record<string, Stuff>;

export type StuffName = keyof typeof table;
export const STUFFS: Readonly<Record<StuffName, Stuff>> = table;
