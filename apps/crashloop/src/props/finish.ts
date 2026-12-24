/** The materials of the props. Colours are linear. */
import type { Material } from "@vektor/engine";

const plain = (r: number, g: number, b: number, roughness: number, metallic = 0): Material => ({
  baseColor: [r, g, b],
  roughness,
  metallic,
});
const glazed = (r: number, g: number, b: number): Material => ({
  ...plain(r, g, b, 0.35),
  clearcoat: 0.8,
});

export const FINISHES = {
  paper: plain(0.78, 0.76, 0.7, 0.9),
  yellowPaper: plain(0.85, 0.68, 0.16, 0.88),
  cardboard: plain(0.42, 0.28, 0.16, 0.92),
  blackPlastic: plain(0.022, 0.022, 0.025, 0.42),
  greyPlastic: plain(0.2, 0.2, 0.21, 0.5),
  beigePlastic: plain(0.52, 0.47, 0.36, 0.55),
  whitePlastic: plain(0.72, 0.72, 0.7, 0.38),
  redPlastic: plain(0.5, 0.03, 0.025, 0.4),
  screenGlass: plain(0.006, 0.006, 0.008, 0.12),
  steel: plain(0.56, 0.55, 0.53, 0.34, 1),
  darkSteel: plain(0.12, 0.12, 0.13, 0.45, 1),
  brass: plain(0.75, 0.52, 0.2, 0.32, 1),
  aluminium: plain(0.72, 0.73, 0.74, 0.42, 1),
  /** As the roof's floor, where paint lies on it. */
  concrete: plain(0.26, 0.256, 0.248, 0.9),
  oak: plain(0.36, 0.21, 0.1, 0.55),
  darkWood: plain(0.1, 0.05, 0.028, 0.5),
  fabric: plain(0.055, 0.06, 0.075, 0.95),
  redFabric: plain(0.3, 0.035, 0.03, 0.95),
  whiteFur: plain(0.75, 0.74, 0.7, 1),
  blackFur: plain(0.018, 0.018, 0.022, 0.98),
  orangeFelt: plain(0.75, 0.24, 0.03, 0.95),
  rubberDuck: plain(0.9, 0.55, 0.02, 0.32),
  terracotta: plain(0.42, 0.15, 0.065, 0.85),
  soil: plain(0.035, 0.022, 0.014, 1),
  leaf: plain(0.045, 0.16, 0.03, 0.5),
  dryLeaf: plain(0.24, 0.15, 0.05, 0.85),
  whiteCeramic: glazed(0.76, 0.75, 0.71),
  blueCeramic: glazed(0.02, 0.07, 0.25),
  redCeramic: glazed(0.42, 0.02, 0.015),
  coffee: plain(0.02, 0.008, 0.003, 0.08),
  dough: plain(0.5, 0.26, 0.09, 0.7),
  pinkIcing: { ...plain(0.8, 0.2, 0.32, 0.25), clearcoat: 0.6 },
  chocolate: { ...plain(0.06, 0.022, 0.01, 0.3), clearcoat: 0.5 },
  toast: plain(0.55, 0.3, 0.1, 0.9),
  tape: plain(0.62, 0.58, 0.42, 0.3),
  /** Domes and cases. Transparent, so never below a picture. */
  glass: { ...plain(0.55, 0.68, 0.72, 0.04), opacity: 0.16 },
  redLight: { baseColor: [0, 0, 0], emissive: [6, 0.25, 0.1] },
  greenLight: { baseColor: [0, 0, 0], emissive: [0.2, 4, 0.5] },
  amberLight: { baseColor: [0, 0, 0], emissive: [5, 2, 0.2] },
} as const satisfies Record<string, Material>;
export type Finish = keyof typeof FINISHES;
