import type { Stuff } from "./index";

/** Everything the western places are made of. Metres per repeat are in the UVs. */
export const STUFFS: Readonly<Record<string, Stuff>> = {
  rubble: { baseColor: [0.5, 0.46, 0.385], roughness: 1, surface: "rubble" },
  /** Single dressed stones: sills, quoins, steps. */
  stone: { baseColor: [0.62, 0.57, 0.48], roughness: 1, surface: "iron" },
  plaster: { baseColor: [0.62, 0.56, 0.45], roughness: 1, surface: "plaster" },
  timber: { baseColor: [0.2, 0.15, 0.105], roughness: 1, surface: "timber" },
  planks: { baseColor: [0.27, 0.215, 0.155], roughness: 1, surface: "planks" },
  /** Bleached by the afternoon, and what it never reached. */
  thatch: { baseColor: [0.4, 0.33, 0.215], roughness: 1, surface: "thatch" },
  thatchMoss: { baseColor: [0.2, 0.2, 0.085], roughness: 1, surface: "thatch" },
  slate: { baseColor: [0.2, 0.2, 0.2], roughness: 1, surface: "slate" },
  floor: { baseColor: [0.34, 0.3, 0.24], roughness: 1, surface: "floor" },
  iron: { baseColor: [0.13, 0.12, 0.115], roughness: 1, metallic: 0.6, surface: "iron" },
  bronze: { baseColor: [0.36, 0.25, 0.11], roughness: 0.8, metallic: 0.8, surface: "iron" },
  wicker: { baseColor: [0.4, 0.28, 0.15], roughness: 1, surface: "wicker" },
  linen: { baseColor: [0.72, 0.67, 0.56], roughness: 1, translucency: 0.5, surface: "linen" },
  /** Behind some windows a light was burning. Too weak to see by day. */
  curtain: {
    baseColor: [0.5, 0.4, 0.26],
    emissive: [0.12, 0.06, 0.018],
    roughness: 1,
    surface: "wool",
  },
  /** Curtains: heavy, dyed with madder. */
  cloth: { baseColor: [0.24, 0.05, 0.035], roughness: 1, translucency: 0.15, surface: "wool" },
  /** Old panes: they mirror the sky and show the curtain. */
  glass: { baseColor: [0.1, 0.13, 0.13], roughness: 0.06, opacity: 0.35 },
  /** Timber below an old water line. */
  wetTimber: { baseColor: [0.075, 0.066, 0.052], roughness: 0.9, surface: "timber" },
  /** Water: held it is as clear and hard as glass. */
  water: { baseColor: [0.16, 0.34, 0.36], roughness: 0.03, opacity: 0.55 },
  /** Old beech: smooth and grey, pale where the afternoon has had it for twenty-three years. */
  bark: { baseColor: [0.2, 0.205, 0.17], roughness: 1, surface: "timber" },
  barkPale: { baseColor: [0.36, 0.35, 0.28], roughness: 1, surface: "timber" },
  /** Beech leaves, green going gold, and the dark inside a crown. */
  leaf: {
    baseColor: [0.3, 0.33, 0.055],
    roughness: 0.85,
    translucency: 0.6,
  },
  leafDeep: { baseColor: [0.085, 0.11, 0.028], roughness: 0.95, translucency: 0.4 },
  /** A leaf as large as a table: brighter than the rest, so that it reads as a step. */
  leafStep: {
    baseColor: [0.42, 0.44, 0.06],
    roughness: 0.7,
    translucency: 0.6,
  },
  ember: { baseColor: [0.1, 0.02, 0.01], emissive: [5, 1.3, 0.18], roughness: 1 },
  /** Held in the air. */
  smoke: {
    baseColor: [0.3, 0.31, 0.31],
    roughness: 1,
    opacity: 0.13,
  },
  /** Saltreach: the lighthouse, hulls below the deck, the held sea, polished bronze, and light that can be seen. */
  whitewash: { baseColor: [0.8, 0.77, 0.69], roughness: 1, surface: "plaster" },
  tarred: { baseColor: [0.11, 0.085, 0.062], roughness: 0.9, surface: "planks" },
  sea: { baseColor: [0.018, 0.075, 0.068], roughness: 0.12, opacity: 0.86 },
  mirror: { baseColor: [0.8, 0.68, 0.46], roughness: 0.12, metallic: 1 },
  beam: { baseColor: [0, 0, 0], emissive: [1.6, 1.05, 0.45], roughness: 1, opacity: 0.35 },
  /** Corrie Wood: smooth grey beech bark, and what the afternoon has bleached of it. */
  beech: { baseColor: [0.2, 0.195, 0.16], roughness: 1, surface: "beech" },
  beechPale: { baseColor: [0.3, 0.27, 0.2], roughness: 1, surface: "beech" },
  /** Soft cushions on the side that the sun did not reach, and the turf of the kilns. */
  moss: { baseColor: [0.13, 0.145, 0.045], roughness: 1, surface: "moss" },
  /** All that is green in a garden. */
  kale: { baseColor: [0.115, 0.165, 0.06], roughness: 0.75 },
  earth: { baseColor: [0.22, 0.155, 0.1], roughness: 1, surface: "moss" },
  /** Beech leaves: single faces that are lit as if light came through them. */
  beechLeaf: {
    baseColor: [0.22, 0.3, 0.05],
    roughness: 0.8,
  },
  beechLeafDeep: {
    baseColor: [0.11, 0.17, 0.03],
    roughness: 0.85,
  },
  /** A leaf as large as a table: a little brighter than the rest. */
  beechStep: { baseColor: [0.34, 0.43, 0.065], emissive: [0.028, 0.036, 0.003], roughness: 0.7 },
  beechStepNight: {
    baseColor: [0.34, 0.43, 0.065],
    emissive: [0.003, 0.004, 0.001],
    roughness: 0.7,
  },
  /** Last year's leaves on the ground. */
  litter: { baseColor: [0.17, 0.095, 0.035], roughness: 0.95 },
  /** Charcoal smoke, in many thin layers; a roughness above 1 mirrors nothing (glass.wgsl). */
  smokeThin: {
    baseColor: [0.34, 0.35, 0.37],
    emissive: [0.0035, 0.0037, 0.0042],
    roughness: 2,
    opacity: 0.016,
  },
  smokeThinNight: {
    baseColor: [0.34, 0.35, 0.37],
    emissive: [0.0003, 0.0004, 0.0005],
    roughness: 2,
    opacity: 0.016,
  },
};
