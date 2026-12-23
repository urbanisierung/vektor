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
  /** Curtains: heavy, dyed with madder. */
  /** Behind some windows a light was burning. Too weak to see by day. */
  curtain: {
    baseColor: [0.5, 0.4, 0.26],
    emissive: [0.12, 0.06, 0.018],
    roughness: 1,
    surface: "wool",
  },
  cloth: { baseColor: [0.24, 0.05, 0.035], roughness: 1, translucency: 0.15, surface: "wool" },
  /** Old panes: they mirror the sky and show the curtain. */
  glass: { baseColor: [0.1, 0.13, 0.13], roughness: 0.06, opacity: 0.35 },
  /** Saltreach: the lighthouse, hulls below the deck, the held sea, polished bronze, and light that can be seen. */
  whitewash: { baseColor: [0.8, 0.77, 0.69], roughness: 1, surface: "plaster" },
  tarred: { baseColor: [0.11, 0.085, 0.062], roughness: 0.9, surface: "planks" },
  sea: { baseColor: [0.018, 0.075, 0.068], roughness: 0.12, opacity: 0.86 },
  mirror: { baseColor: [0.8, 0.68, 0.46], roughness: 0.12, metallic: 1 },
  beam: { baseColor: [0, 0, 0], emissive: [1.6, 1.05, 0.45], roughness: 1, opacity: 0.35 },
};
