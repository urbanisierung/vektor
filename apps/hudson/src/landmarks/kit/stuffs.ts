/** What the landmarks are made of. Colours are linear. */
import type { Material } from "@vektor/engine";

export type Stuff = Omit<Material, "layer"> & {
  /** Layer in surfaces.ts. */
  surface?: string;
  /** Metres that one repeat covers across and up. Default 4 by 4. */
  repeat?: readonly [number, number];
};

const DECO = { surface: "lm-deco", repeat: [12.8, 14.8], windows: [8, 4], roughness: 1 } as const;
const CURTAIN = {
  surface: "lm-curtain",
  repeat: [12, 16.4],
  windows: [8, 4],
  roughness: 1,
} as const;
const BRICK = { surface: "lm-brick", repeat: [10.8, 14], windows: [4, 4], roughness: 1 } as const;
const LAMP = { baseColor: [0.5, 0.5, 0.48], atNight: true } as const;
const LINE = { lines: true, roughness: 0.6 } as const;
/** Light behind windows, as strong as a room looks from outside. */
const ROOMS = [1.5, 1.5, 1.5] as const;
/** A flat glow has no folds, so a statue is split by how much light its parts get: `Shape.part`. */
const copperLit = (r: number, g: number, b: number) =>
  ({
    ...plain("lm-copper", 5),
    baseColor: [0.31, 0.46, 0.39],
    lit: true,
    atNight: true,
    emissive: [r, g, b],
  }) as const;
const plain = (surface: string, size: number) => ({
  surface,
  repeat: [size, size] as const,
  roughness: 1,
});

const RED_LEAD = [0.55, 0.12, 0.042] as const;
const redLead = (r: number, g: number, b: number) =>
  ({
    ...plain("lm-steel", 2),
    baseColor: RED_LEAD,
    lit: true,
    atNight: true,
    emissive: [r, g, b],
  }) as const;

const sandstone = (r: number, g: number, b: number) =>
  ({
    ...plain("lm-limestone", 4),
    baseColor: [0.57, 0.45, 0.3],
    lit: true,
    atNight: true,
    emissive: [r, g, b],
  }) as const;
const stucco = (base: readonly [number, number, number], r: number, g: number, b: number) =>
  ({
    ...plain("lm-limestone", 4),
    baseColor: base,
    lit: true,
    atNight: true,
    emissive: [r, g, b],
  }) as const;
const tile = (r: number, g: number, b: number) =>
  ({
    baseColor: [0.76, 0.74, 0.69],
    roughness: 0.38,
    lit: true,
    atNight: true,
    emissive: [r, g, b],
  }) as const;

const table = {
  // Small lamps, only for `Shape.lamp`: a pixel at least, so that they are seen from far away.
  lineLamp: { ...LINE, ...LAMP, emissive: [16, 15, 13] },
  lineLampWarm: { ...LINE, ...LAMP, emissive: [16, 9.5, 4.2] },
  lineLampRed: { ...LINE, ...LAMP, emissive: [16, 0.5, 0.25] },
  // Fronts with windows, for `Shape.front`; `repeat` is a whole number of bays and storeys.
  deco: { ...DECO, baseColor: [0.56, 0.51, 0.43], emissive: ROOMS },
  decoWhite: { ...DECO, baseColor: [0.68, 0.67, 0.64], emissive: ROOMS },
  curtain: { ...CURTAIN, baseColor: [1, 1, 1], emissive: ROOMS },
  curtainDark: { ...CURTAIN, baseColor: [0.55, 0.5, 0.45], emissive: ROOMS },
  curtainBlue: { ...CURTAIN, baseColor: [0.75, 1, 1.25], emissive: ROOMS },
  brickRed: { ...BRICK, baseColor: [0.33, 0.13, 0.08], emissive: ROOMS },
  brickPale: { ...BRICK, baseColor: [0.6, 0.55, 0.47], emissive: ROOMS },
  brickWhite: { ...BRICK, baseColor: [0.72, 0.7, 0.66], emissive: ROOMS },
  // Walls without windows.
  granite: { ...plain("lm-granite", 4), baseColor: [0.4, 0.36, 0.3] },
  graniteGrey: { ...plain("lm-granite", 4), baseColor: [0.36, 0.36, 0.36] },
  limestone: { ...plain("lm-limestone", 4), baseColor: [0.56, 0.51, 0.43] },
  marble: { ...plain("lm-limestone", 4), baseColor: [0.74, 0.73, 0.7] },
  concrete: { ...plain("lm-limestone", 6), baseColor: [0.42, 0.41, 0.39] },
  brownstone: { ...plain("lm-limestone", 4), baseColor: [0.3, 0.19, 0.13] },
  /** Flat roofs: gravel and tar. */
  roof: { ...plain("lm-granite", 9), baseColor: [0.22, 0.215, 0.21] },
  roofPale: { ...plain("lm-limestone", 9), baseColor: [0.5, 0.5, 0.49] },
  copper: { ...plain("lm-copper", 5), baseColor: [0.27, 0.46, 0.38] },
  // Steel, painted.
  steelGrey: { ...plain("lm-steel", 2), baseColor: [0.4, 0.42, 0.43] },
  steelBlue: { ...plain("lm-steel", 2), baseColor: [0.16, 0.27, 0.38] },
  steelTan: { ...plain("lm-steel", 2), baseColor: [0.47, 0.4, 0.29] },
  steelRed: { ...plain("lm-steel", 2), baseColor: [0.32, 0.07, 0.05] },
  steelGreen: { ...plain("lm-steel", 2), baseColor: [0.2, 0.31, 0.25] },
  steelWhite: { ...plain("lm-steel", 2), baseColor: [0.74, 0.74, 0.72] },
  steelDark: { ...plain("lm-steel", 2), baseColor: [0.09, 0.09, 0.095] },
  // Thin things, only for `Shape.line`: cables, railings, lattices.
  line: { ...LINE, baseColor: [0.17, 0.165, 0.155] },
  lineGrey: { ...LINE, baseColor: [0.4, 0.42, 0.43] },
  lineBlue: { ...LINE, baseColor: [0.16, 0.27, 0.38] },
  lineTan: { ...LINE, baseColor: [0.47, 0.4, 0.29] },
  lineRed: { ...LINE, baseColor: [0.32, 0.07, 0.05] },
  lineGreen: { ...LINE, baseColor: [0.2, 0.31, 0.25] },
  lineWhite: { ...LINE, baseColor: [0.74, 0.74, 0.72] },
  lineDark: { ...LINE, baseColor: [0.09, 0.09, 0.095] },
  chrome: { baseColor: [0.62, 0.63, 0.64], roughness: 0.24, metallic: 1 },
  bronze: { baseColor: [0.45, 0.24, 0.12], roughness: 0.32, metallic: 1 },
  bronzeDark: { baseColor: [0.16, 0.11, 0.075], roughness: 0.35, metallic: 1 },
  gold: { baseColor: [0.9, 0.6, 0.2], roughness: 0.22, metallic: 1 },
  glass: { baseColor: [0.03, 0.04, 0.045], roughness: 0.06 },
  /** Four lanes across one repeat, see `Shape.road`. */
  road: { surface: "lm-road", repeat: [14.4, 14.4], roughness: 1, baseColor: [1, 1, 1] },
  asphalt: { baseColor: [0.06, 0.06, 0.062], roughness: 0.9 },
  planks: { baseColor: [0.27, 0.19, 0.12], roughness: 0.85 },
  wood: { baseColor: [0.62, 0.58, 0.5], roughness: 0.8 },
  lawn: { baseColor: [0.075, 0.115, 0.04], roughness: 0.95 },
  water: { baseColor: [0.012, 0.025, 0.032], roughness: 0.08 },
  white: { baseColor: [0.78, 0.78, 0.76], roughness: 0.55 },
  black: { baseColor: [0.02, 0.02, 0.022], roughness: 0.5 },
  red: { baseColor: [0.5, 0.04, 0.03], roughness: 0.5 },
  // Burning at night only.
  /** Walls under floodlights. */
  floodStone: {
    ...plain("lm-limestone", 4),
    baseColor: [0.56, 0.51, 0.43],
    lit: true,
    atNight: true,
    emissive: [0.95, 0.75, 0.5],
  },
  floodStoneDim: {
    ...plain("lm-limestone", 4),
    baseColor: [0.56, 0.51, 0.43],
    lit: true,
    atNight: true,
    emissive: [0.2, 0.15, 0.1],
  },
  floodStoneMid: {
    ...plain("lm-limestone", 4),
    baseColor: [0.56, 0.51, 0.43],
    lit: true,
    atNight: true,
    emissive: [0.62, 0.47, 0.32],
  },
  floodCopper: {
    ...plain("lm-copper", 5),
    baseColor: [0.27, 0.46, 0.38],
    lit: true,
    atNight: true,
    emissive: [0.8, 0.8, 0.7],
  },
  floodCopperDim: copperLit(0.16, 0.12, 0.12),
  floodCopperMid: copperLit(0.58, 0.43, 0.42),
  floodCopperBright: copperLit(1.5, 1.08, 1.02),
  floodGranite: {
    ...plain("lm-granite", 4),
    baseColor: [0.4, 0.36, 0.3],
    lit: true,
    atNight: true,
    emissive: [0.75, 0.6, 0.42],
  },
  floodChrome: {
    baseColor: [0.62, 0.63, 0.64],
    roughness: 0.3,
    metallic: 1,
    lit: true,
    atNight: true,
    emissive: [0.7, 0.66, 0.56],
  },
  floodGold: {
    baseColor: [0.9, 0.6, 0.2],
    roughness: 0.3,
    metallic: 1,
    lit: true,
    atNight: true,
    emissive: [7, 6, 4],
  },
  lampWhite: { baseColor: [0.6, 0.6, 0.6], roughness: 0.4, atNight: true, emissive: [9, 8.6, 7.8] },
  lampWarm: {
    baseColor: [0.6, 0.55, 0.45],
    roughness: 0.4,
    atNight: true,
    emissive: [9, 5.6, 2.6],
  },
  lampRed: { baseColor: [0.4, 0.05, 0.04], roughness: 0.4, atNight: true, emissive: [9, 0.4, 0.2] },
  lineLampBlue: { ...LINE, ...LAMP, emissive: [1.2, 4, 16] },
  lineLampGreen: { ...LINE, ...LAMP, emissive: [0.8, 14, 3] },
  decoCream: { ...DECO, baseColor: [0.7, 0.64, 0.5], emissive: ROOMS },
  terracotta: { ...BRICK, baseColor: [0.64, 0.51, 0.36], emissive: ROOMS },
  floodWhite: {
    ...plain("lm-limestone", 4),
    baseColor: [0.56, 0.51, 0.43],
    lit: true,
    atNight: true,
    emissive: [1.5, 1.55, 1.65],
  },
  floodCream: {
    ...plain("lm-limestone", 4),
    baseColor: [0.72, 0.67, 0.54],
    lit: true,
    atNight: true,
    emissive: [0.95, 0.82, 0.6],
  },
  /** Dark windows by day that burn white by night. */
  lampWindow: {
    baseColor: [0.025, 0.03, 0.038],
    roughness: 0.15,
    atNight: true,
    emissive: [9, 8.4, 6.8],
  },
  steelPale: { ...plain("lm-steel", 2), baseColor: [0.56, 0.59, 0.6] },
  /** Bare steel towers lit from inside at night. */
  floodSteel: {
    ...plain("lm-steel", 2),
    baseColor: [0.4, 0.42, 0.43],
    lit: true,
    atNight: true,
    emissive: [0.25, 0.23, 0.19],
  },
  /** Falling water, softly lit from below at night. */
  floodFall: {
    baseColor: [0.36, 0.43, 0.46],
    roughness: 0.6,
    lit: true,
    atNight: true,
    emissive: [0.36, 0.41, 0.44],
  },
  floodFallDim: {
    baseColor: [0.07, 0.1, 0.12],
    roughness: 0.3,
    lit: true,
    atNight: true,
    emissive: [0.08, 0.11, 0.13],
  },
  linePale: { ...LINE, baseColor: [0.56, 0.59, 0.6] },
  lineFloodSteel: {
    ...LINE,
    baseColor: [0.27, 0.29, 0.3],
    lit: true,
    atNight: true,
    emissive: [0.8, 0.74, 0.62],
  },
  steelBrown: { ...plain("lm-steel", 2), baseColor: [0.25, 0.175, 0.11] },
  steelSlate: { ...plain("lm-steel", 2), baseColor: [0.17, 0.25, 0.31] },
  lineBrown: { ...LINE, baseColor: [0.25, 0.175, 0.11] },
  lineSlate: { ...LINE, baseColor: [0.17, 0.25, 0.31] },
  /** White cables that glow violet by night. */
  lineViolet: {
    ...LINE,
    baseColor: [0.74, 0.74, 0.72],
    lit: true,
    atNight: true,
    emissive: [0.6, 0.22, 2.2],
  },
  curtainGreen: { ...CURTAIN, baseColor: [0.5, 0.95, 0.82], emissive: ROOMS },
  /** Windows in walls of red-brown granite. */
  brickGranite: { ...BRICK, baseColor: [0.45, 0.24, 0.18], emissive: ROOMS },
  /** A wall of glass that shows what is in it. */
  clearGlass: { baseColor: [0.2, 0.28, 0.32], roughness: 0.05, opacity: 0.22 },
  /** Big screens that show themselves, by day too: `uv`s pick a picture, see screens.ts. */
  screen: {
    surface: "lm-screens",
    baseColor: [1, 1, 1],
    roughness: 1,
    lit: true,
    emissive: [1.1, 1.1, 1.1],
  },
  /** Paving that the screens colour at night. */
  plaza: {
    ...plain("lm-limestone", 6),
    baseColor: [0.3, 0.29, 0.28],
    lit: true,
    atNight: true,
    emissive: [0.55, 0.35, 0.5],
  },
  /** White marble under floodlights. */
  floodMarble: {
    ...plain("lm-limestone", 4),
    baseColor: [0.74, 0.73, 0.7],
    lit: true,
    atNight: true,
    emissive: [0.55, 0.5, 0.42],
  },
  /** Great windows with a hall behind them: warm at night. */
  warmWindow: {
    baseColor: [0.03, 0.035, 0.04],
    roughness: 0.15,
    atNight: true,
    emissive: [3.2, 2.2, 1.1],
  },
  /** Rooms behind tall windows on a grand evening, for a game by night: the glow takes the base colour, so that is bright. */
  roomWarm: {
    baseColor: [0.6, 0.5, 0.36],
    roughness: 0.3,
    atNight: true,
    emissive: [1.5, 1.15, 0.7],
  },
  /** Red glass steps, lit from below at night. */
  floodRed: {
    baseColor: [0.55, 0.03, 0.03],
    roughness: 0.25,
    lit: true,
    atNight: true,
    emissive: [2.4, 1.5, 1.5],
  },
  /** Crowns of late autumn. */
  foliageOlive: { baseColor: [0.09, 0.085, 0.028], roughness: 0.95 },
  foliageBrown: { baseColor: [0.17, 0.082, 0.028], roughness: 0.95 },
  floodSteelBright: {
    ...plain("lm-steel", 2),
    baseColor: [0.4, 0.42, 0.43],
    lit: true,
    atNight: true,
    emissive: [1.3, 1.25, 1.1],
  },
  /** A ballpark's grass, the darker stripes, the clay and the seats: softly lit by the light banks at night. */
  turf: {
    baseColor: [0.085, 0.17, 0.04],
    roughness: 0.95,
    lit: true,
    atNight: true,
    emissive: [1.6, 1.7, 1.5],
  },
  turfDark: {
    baseColor: [0.055, 0.12, 0.028],
    roughness: 0.95,
    lit: true,
    atNight: true,
    emissive: [1.6, 1.7, 1.5],
  },
  clay: {
    baseColor: [0.36, 0.17, 0.08],
    roughness: 0.95,
    lit: true,
    atNight: true,
    emissive: [1.3, 1.3, 1.3],
  },
  seatBlue: {
    baseColor: [0.018, 0.06, 0.2],
    roughness: 0.6,
    lit: true,
    atNight: true,
    emissive: [4, 4, 4],
  },
  seatGreen: {
    baseColor: [0.018, 0.085, 0.055],
    roughness: 0.6,
    lit: true,
    atNight: true,
    emissive: [4, 4, 4],
  },
  courtBlue: {
    baseColor: [0.025, 0.12, 0.33],
    roughness: 0.9,
    lit: true,
    atNight: true,
    emissive: [1.6, 1.6, 1.6],
  },
  /** Brick without windows. */
  brickPlain: {
    ...plain("lm-granite", 3),
    baseColor: [0.37, 0.14, 0.08],
    lit: true,
    atNight: true,
    emissive: [0.45, 0.35, 0.28],
  },
  /** A plain big video board, by day too. */
  videoBoard: {
    baseColor: [0.015, 0.03, 0.07],
    roughness: 0.3,
    lit: true,
    emissive: [4, 5.5, 7],
  },
  /** The warning paint of an airport's trestles and masts. */
  steelOrange: { ...plain("lm-steel", 2), baseColor: [0.6, 0.16, 0.02] },
  // San Francisco: the red lead paint of the Golden Gate Bridge, bare and under its lamps; the Palace of Fine Arts.
  steelOrangeRed: { ...plain("lm-steel", 2), baseColor: RED_LEAD },
  lineOrangeRed: { ...LINE, baseColor: RED_LEAD },
  floodOrangeRed: redLead(0.5, 0.5, 0.42),
  floodOrangeRedMid: redLead(0.33, 0.32, 0.27),
  floodOrangeRedDim: redLead(0.17, 0.16, 0.14),
  floodOchre: {
    ...plain("lm-limestone", 4),
    baseColor: [0.6, 0.36, 0.2],
    lit: true,
    atNight: true,
    emissive: [1.3, 0.95, 0.6],
  },
  floodOchreDim: {
    ...plain("lm-limestone", 4),
    baseColor: [0.6, 0.36, 0.2],
    lit: true,
    atNight: true,
    emissive: [0.45, 0.32, 0.2],
  },
  lampAmber: {
    baseColor: [0.6, 0.45, 0.25],
    roughness: 0.4,
    atNight: true,
    emissive: [16, 7.5, 1.8],
  },
  /** Windows of a church with light behind them, the same everywhere. */
  leadedAmber: {
    baseColor: [0.2, 0.12, 0.06],
    roughness: 0.4,
    atNight: true,
    emissive: [3.4, 1.7, 0.6],
  },
  leadedBlue: {
    baseColor: [0.04, 0.07, 0.2],
    roughness: 0.4,
    atNight: true,
    emissive: [0.35, 0.5, 1.15],
  },
  jade: { baseColor: [0.03, 0.2, 0.13], roughness: 0.4 },
  /** Paris: brown iron that sodium lamps light from inside by night. */
  eiffelIron: {
    ...plain("lm-steel", 2),
    baseColor: [0.34, 0.24, 0.15],
    lit: true,
    atNight: true,
    emissive: [2.2, 1.24, 0.42],
  },
  lineEiffel: {
    ...LINE,
    baseColor: [0.34, 0.24, 0.15],
    lit: true,
    atNight: true,
    emissive: [1.25, 0.66, 0.2],
  },
  lineEiffelDeep: {
    ...LINE,
    baseColor: [0.34, 0.24, 0.15],
    lit: true,
    atNight: true,
    emissive: [0.42, 0.2, 0.055],
  },
  /** Roofs of glass with a lit hall under them. */
  vaultGlass: {
    baseColor: [0.075, 0.066, 0.05],
    roughness: 0.12,
    lit: true,
    atNight: true,
    emissive: [13, 12, 10],
  },
  /** Steep roofs. */
  slate: { ...plain("lm-granite", 2.5), baseColor: [0.105, 0.12, 0.145] },
  /** Towers in the colours that warn aircraft, under warm floodlights at night. */
  floodOrange: {
    ...plain("lm-steel", 2),
    baseColor: [0.62, 0.17, 0.018],
    lit: true,
    atNight: true,
    emissive: [2.1, 2.1, 1.1],
  },
  lineFloodOrange: {
    ...LINE,
    baseColor: [0.62, 0.17, 0.018],
    lit: true,
    atNight: true,
    emissive: [2.1, 2.1, 1.1],
  },
  lineFloodCream: {
    ...LINE,
    baseColor: [0.74, 0.74, 0.72],
    lit: true,
    atNight: true,
    emissive: [1.5, 0.78, 0.3],
  },
  /** White steel under white floodlights. */
  floodSteelWhite: {
    ...plain("lm-steel", 2),
    baseColor: [0.74, 0.74, 0.72],
    lit: true,
    atNight: true,
    emissive: [0.42, 0.47, 0.52],
  },
  lineFloodWhite: {
    ...LINE,
    baseColor: [0.74, 0.74, 0.72],
    lit: true,
    atNight: true,
    emissive: [0.42, 0.47, 0.52],
  },
  /** Rome: ancient brick, the lead of its domes, clay tiles, and the light inside the arches of the Colosseum. */
  floodBrick: {
    ...plain("lm-granite", 1.1),
    baseColor: [0.46, 0.25, 0.145],
    lit: true,
    atNight: true,
    emissive: [1.15, 0.85, 0.55],
  },
  floodBrickDim: {
    ...plain("lm-granite", 1.1),
    baseColor: [0.46, 0.25, 0.145],
    lit: true,
    atNight: true,
    emissive: [0.3, 0.21, 0.13],
  },
  floodLead: {
    ...plain("lm-copper", 5),
    baseColor: [0.36, 0.4, 0.42],
    lit: true,
    atNight: true,
    emissive: [0.62, 0.56, 0.46],
  },
  floodLeadDim: {
    ...plain("lm-copper", 5),
    baseColor: [0.36, 0.4, 0.42],
    lit: true,
    atNight: true,
    emissive: [0.24, 0.21, 0.17],
  },
  floodMarbleDim: {
    ...plain("lm-limestone", 4),
    baseColor: [0.74, 0.73, 0.7],
    lit: true,
    atNight: true,
    emissive: [0.27, 0.235, 0.19],
  },
  clayRoof: { ...plain("lm-granite", 2.5), baseColor: [0.34, 0.15, 0.085] },
  archGlow: {
    ...plain("lm-limestone", 4),
    baseColor: [0.6, 0.42, 0.26],
    lit: true,
    atNight: true,
    emissive: [3.4, 2.2, 1.15],
  },
  /** Vienna: pale stone that glows only a little, real floodlights do the rest. */
  floodRing: stucco([0.56, 0.51, 0.43], 0.24, 0.19, 0.13),
  floodRingDim: stucco([0.5, 0.45, 0.37], 0.14, 0.11, 0.075),
  floodRingPale: stucco([0.7, 0.65, 0.54], 0.24, 0.2, 0.14),
  floodRingMarble: stucco([0.72, 0.71, 0.67], 0.24, 0.23, 0.21),
  /** Sydney: yellow sandstone in the glow of its street, brighter where floodlights reach it; the white tiles of the shells. */
  floodSandstoneDim: sandstone(0.16, 0.13, 0.1),
  floodSandstone: sandstone(0.36, 0.3, 0.23),
  floodSandstoneBright: sandstone(0.78, 0.66, 0.5),
  floodTile: tile(0.34, 0.35, 0.37),
  floodTileDim: tile(0.24, 0.25, 0.28),
  /** The Alps: pale rock in beds, one picture for a wall 400 m wide and 500 m high; the ochre of Hohenschwangau. */
  dolomite: {
    surface: "lm-dolomite",
    repeat: [400, 500],
    roughness: 1,
    baseColor: [0.5, 0.48, 0.44],
  },
  floodYellow: stucco([0.62, 0.47, 0.25], 0.42, 0.36, 0.25),
  /** Venice: the rose marble of the Doge's Palace, the gold of mosaics, lead roofs gone grey. */
  floodRose: stucco([0.74, 0.5, 0.4], 0.3, 0.23, 0.17),
  leadGrey: {
    ...plain("lm-copper", 5),
    baseColor: [0.21, 0.235, 0.255],
    lit: true,
    atNight: true,
    emissive: [0.3, 0.26, 0.21],
  },
  mosaic: {
    baseColor: [0.62, 0.4, 0.13],
    roughness: 0.35,
    lit: true,
    atNight: true,
    emissive: [0.8, 0.7, 0.5],
  },
  /** Mont Blanc and Lake Como: granite in upright flakes (the dolomites' wall drawn narrow), old snow in its ledges, dark crowns. */
  alpGranite: {
    surface: "lm-dolomite",
    repeat: [130, 420],
    roughness: 1,
    baseColor: [0.34, 0.325, 0.32],
  },
  alpGraniteRed: {
    surface: "lm-dolomite",
    repeat: [130, 420],
    roughness: 1,
    baseColor: [0.4, 0.31, 0.255],
  },
  alpSnow: { baseColor: [0.79, 0.82, 0.87], roughness: 0.7 },
  /** The Matterhorn's rock, brown and grey. */
  gneiss: {
    surface: "lm-dolomite",
    repeat: [180, 300],
    roughness: 1,
    baseColor: [0.33, 0.285, 0.245],
  },
  /** The same two with snow on them, for `massif.ts`. */
  alpGraniteSnow: {
    surface: "lm-dolomite",
    repeat: [130, 420],
    roughness: 1,
    baseColor: [0.34, 0.325, 0.32],
    snow: 420,
  },
  gneissSnow: {
    surface: "lm-dolomite",
    repeat: [180, 300],
    roughness: 1,
    baseColor: [0.33, 0.285, 0.245],
    snow: 300,
  },
  foliageDark: { baseColor: [0.022, 0.045, 0.02], roughness: 0.95 },
  ligRed: { ...plain("lm-limestone", 4), baseColor: [0.46, 0.09, 0.055] },
  ligRose: { ...plain("lm-limestone", 4), baseColor: [0.62, 0.26, 0.2] },
  ligYellow: { ...plain("lm-limestone", 4), baseColor: [0.72, 0.47, 0.11] },
  ligOchre: { ...plain("lm-limestone", 4), baseColor: [0.55, 0.25, 0.07] },
  ligCream: { ...plain("lm-limestone", 4), baseColor: [0.72, 0.6, 0.4] },
  shutterGreen: { baseColor: [0.035, 0.14, 0.075], roughness: 0.7 },
  daliRed: { ...plain("lm-limestone", 4), baseColor: [0.42, 0.08, 0.075] },
  dryStone: { ...plain("lm-granite", 2), baseColor: [0.34, 0.27, 0.18] },
  castleStone: { ...plain("lm-limestone", 3), baseColor: [0.45, 0.36, 0.23] },
  rockDark: { ...plain("lm-granite", 8), baseColor: [0.11, 0.09, 0.072] },
  rockSchist: { ...plain("lm-granite", 8), baseColor: [0.27, 0.21, 0.15] },
  /** The gorge of the Rhine: slate, grey and a little brown. */
  rockSlate: { ...plain("lm-granite", 8), baseColor: [0.15, 0.138, 0.118] },
  /** The wall of the Loreley, only where `peaks` are. */
  slateWall: {
    surface: "lm-dolomite",
    repeat: [85, 150],
    roughness: 1,
    baseColor: [0.15, 0.143, 0.13],
  },
  rockPale: { ...plain("lm-granite", 9), baseColor: [0.36, 0.31, 0.23] },
  /** Barcelona: the stone of the Sagrada Família, dark on the oldest front, pale on the last towers; Montserrat; the panes of Torre Glòries. */
  gaudiOld: stucco([0.4, 0.31, 0.215], 0.5, 0.38, 0.25),
  gaudi: stucco([0.57, 0.46, 0.33], 0.5, 0.4, 0.28),
  gaudiNew: stucco([0.67, 0.6, 0.49], 0.52, 0.45, 0.35),
  /** Cologne Cathedral: sandstone gone dark, in cool light at night. */
  domStone: stucco([0.3, 0.285, 0.26], 0.4, 0.42, 0.36),
  musicalBlue: { baseColor: [0.03, 0.1, 0.42], roughness: 0.45 },
  /** Holland: dark brick, green boards on the Zaan, thatch, sails, the crown of the Westerkerk, old copper, a white museum. */
  brickOld: { ...plain("lm-granite", 3), baseColor: [0.2, 0.085, 0.055] },
  zaanGreen: { baseColor: [0.03, 0.1, 0.065], roughness: 0.7 },
  thatch: { ...plain("lm-granite", 2), baseColor: [0.16, 0.125, 0.085] },
  sailCloth: { baseColor: [0.5, 0.42, 0.32], roughness: 0.9 },
  crownBlue: { baseColor: [0.03, 0.1, 0.36], roughness: 0.45 },
  nemoGreen: { ...plain("lm-copper", 6), baseColor: [0.13, 0.36, 0.3] },
  eyeWhite: { baseColor: [0.74, 0.75, 0.75], roughness: 0.4 },
  /** Normandy: the granite of the Mont, its rock and turf; white chalk with bands of flint; the pale stone, zinc and bronze of Paris. */
  abbeyStone: stucco([0.43, 0.375, 0.29], 0.62, 0.47, 0.3),
  rockAbbey: { ...plain("lm-granite", 11), baseColor: [0.3, 0.265, 0.21] },
  bayGrass: { baseColor: [0.085, 0.115, 0.045], roughness: 0.95 },
  chalk: { ...plain("lm-granite", 26), baseColor: [0.68, 0.65, 0.57] },
  chalkBand: { ...plain("lm-granite", 9), baseColor: [0.44, 0.41, 0.35] },
  perret: stucco([0.47, 0.43, 0.37], 0.42, 0.36, 0.28),
  woodDark: { ...plain("lm-granite", 2), baseColor: [0.1, 0.075, 0.055] },
  shingleOld: { ...plain("lm-granite", 2.5), baseColor: [0.19, 0.165, 0.14] },
  craneBlue: { baseColor: [0.05, 0.16, 0.36], roughness: 0.6 },
  containerBlue: { baseColor: [0.06, 0.13, 0.24], roughness: 0.7 },
  containerRed: { baseColor: [0.32, 0.075, 0.05], roughness: 0.7 },
  containerGrey: { baseColor: [0.42, 0.42, 0.4], roughness: 0.7 },
  /** Old painted glass from outside: nearly black by day. */
  domGlass: {
    baseColor: [0.035, 0.04, 0.05],
    roughness: 0.3,
    atNight: true,
    emissive: [0.9, 0.75, 0.5],
  },
  conglomerate: {
    surface: "lm-dolomite",
    repeat: [260, 320],
    roughness: 1,
    baseColor: [0.47, 0.385, 0.325],
  },
  glassRed: {
    baseColor: [0.3, 0.035, 0.04],
    roughness: 0.2,
    atNight: true,
    emissive: [2.2, 0.2, 0.25],
  },
  glassBlue: {
    baseColor: [0.035, 0.09, 0.27],
    roughness: 0.2,
    atNight: true,
    emissive: [0.2, 0.5, 2.2],
  },
} satisfies Record<string, Stuff>;

export type StuffName = keyof typeof table;
/** Those for `Shape.line`. */
export type LineName = Extract<StuffName, `line${string}`>;
export const STUFFS: Readonly<Record<StuffName, Stuff>> = table;
