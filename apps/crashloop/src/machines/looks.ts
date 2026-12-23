/** What the machines are made of. One object per material: the stage tells them apart by identity. */
import type { Material, Rgb } from "@vektor/engine";

/** Glows in itself; for scale: a small lamp 1 to 8, a screen 1 to 3. */
const glow = (emissive: Rgb, base: Rgb = [0.01, 0.01, 0.01]): Material => ({
  baseColor: base,
  roughness: 0.5,
  emissive,
});

export const LOOKS = {
  /** Powder coated steel of the cabinets. */
  graphite: { baseColor: [0.032, 0.037, 0.045], roughness: 0.42 },
  graphiteLight: { baseColor: [0.085, 0.095, 0.11], roughness: 0.5 },
  /** Enamel of the household kind. */
  cream: { baseColor: [0.7, 0.62, 0.47], roughness: 0.28, clearcoat: 0.4 },
  mint: { baseColor: [0.22, 0.42, 0.36], roughness: 0.3, clearcoat: 0.4 },
  chrome: { baseColor: [0.72, 0.72, 0.74], roughness: 0.14, metallic: 1 },
  steel: { baseColor: [0.5, 0.51, 0.53], roughness: 0.38, metallic: 1 },
  brass: { baseColor: [0.78, 0.55, 0.22], roughness: 0.28, metallic: 1 },
  copper: { baseColor: [0.75, 0.36, 0.2], roughness: 0.3, metallic: 1 },
  rubber: { baseColor: [0.018, 0.018, 0.02], roughness: 0.85 },
  black: { baseColor: [0.006, 0.006, 0.008], roughness: 0.6 },
  glass: { baseColor: [0.75, 0.86, 0.88], roughness: 0.04, opacity: 0.1 },
  /** Pneumatic post: seen from far away, too. */
  tube: {
    baseColor: [0.7, 0.9, 0.92],
    roughness: 0.05,
    opacity: 0.17,
    emissive: [0.012, 0.035, 0.04],
  },
  smoked: { baseColor: [0.12, 0.14, 0.16], roughness: 0.05, opacity: 0.35 },
  cardboard: { baseColor: [0.42, 0.27, 0.14], roughness: 0.9 },
  tape: { baseColor: [0.62, 0.5, 0.3], roughness: 0.35 },
  paper: { baseColor: [0.78, 0.76, 0.7], roughness: 0.9 },
  oak: { baseColor: [0.36, 0.21, 0.1], roughness: 0.55 },
  water: { baseColor: [0.12, 0.3, 0.45], roughness: 0.02, opacity: 0.55 },
  red: { baseColor: [0.5, 0.03, 0.02], roughness: 0.35 },
  yellow: { baseColor: [0.75, 0.45, 0.02], roughness: 0.45 },
  blue: { baseColor: [0.03, 0.1, 0.36], roughness: 0.4 },
  green: { baseColor: [0.03, 0.26, 0.09], roughness: 0.4 },
  /** Bread, from raw to ruined. */
  dough: { baseColor: [0.72, 0.6, 0.42], roughness: 0.95 },
  toast: { baseColor: [0.6, 0.31, 0.1], roughness: 0.95 },
  burnt: { baseColor: [0.012, 0.01, 0.009], roughness: 0.9 },
  crust: { baseColor: [0.24, 0.1, 0.03], roughness: 0.9 },
  /** Letters. */
  ink: { baseColor: [0.02, 0.02, 0.025], roughness: 0.7 },
  white: glow([0.9, 0.88, 0.8], [0.6, 0.6, 0.55]),
  /** Lights. */
  good: glow([0.1, 2.6, 0.7]),
  waiting: glow([3.2, 1.5, 0.08]),
  bad: glow([5, 0.12, 0.06]),
  idle: glow([0.15, 0.5, 2.6]),
  off: { baseColor: [0.05, 0.05, 0.055], roughness: 0.3 },
  /** Heating wire. */
  ember: glow([5.5, 1.35, 0.14]),
  emberLow: glow([1.1, 0.16, 0.02]),
  /** Too hot, and nothing to toast. */
  alarm: glow([1.5, 0.03, 0.015]),
  ghost: { baseColor: [0.1, 0.3, 0.5], roughness: 0.2, opacity: 0.18, emissive: [0.05, 0.25, 0.5] },
  ghostEdge: glow([0.25, 1.1, 2.2]),
  /** Windows of the blades in a rack: large, so dimmer than a lamp. */
  windowToast: glow([1.7, 0.5, 0.05]),
  windowAmber: glow([1.3, 1, 0.02]),
  windowRed: glow([1.6, 0.04, 0.02]),
  /** Around a request that has failed. */
  halo: { baseColor: [0.3, 0, 0], roughness: 0.6, opacity: 0.28, emissive: [1.4, 0.03, 0.02] },
  /** What a disk holds. */
  liquid: glow([0.02, 0.75, 0.7]),
  liquidAmber: glow([1.4, 0.65, 0.01]),
  liquidRed: glow([1.8, 0.05, 0.03]),
} as const satisfies Record<string, Material>;
export type LookId = keyof typeof LOOKS;
