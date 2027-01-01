/** The light and the colours of each garden. */
import type { GardenName } from "../core/levels";
import { rgb } from "./kit";

type C = [number, number, number];
export interface Palette {
  /** Factors on the blades: long, and mown away from and towards one. */
  long: C;
  light: C;
  dark: C;
  petal: C;
  /** Factor on the leaves of the hedges, and their dark heart. */
  hedge: C;
  heart: number;
  /** The path around everything. */
  path: "gravel" | "brick" | "stone" | "turf";
  pathColour: number;
  wall: "brick" | "stone" | "iron" | "hedge";
  /** What the terraces and beds are made of. */
  stone: number;
  sun: { direction: C; color: C };
  sky: number;
  night: number;
  ambient: C;
  fog: C;
  haze: number;
  exposure: number;
  /** Lanterns. */
  lamp: C;
  clouds: number;
  shade: C;
  lit: C;
  saturation: number;
}
export const PALETTES: Readonly<Record<GardenName, Palette>> = {
  parterre: {
    long: [0.32, 0.66, 0.44],
    light: [0.95, 1.6, 1.0],
    dark: [0.5, 0.95, 0.62],
    petal: [0.95, 0.95, 1],
    hedge: [1.5, 2.2, 1.7],
    heart: 0x0c1a12,
    path: "gravel",
    pathColour: 0xb9b6ae,
    wall: "hedge",
    stone: 0xc9c6bd,
    sun: { direction: [-0.42, 0.82, -0.36], color: [2.6, 3.2, 4.4] },
    sky: 0.32,
    night: 1,
    ambient: [0.06, 0.08, 0.12],
    fog: [0.012, 0.02, 0.045],
    haze: 0.004,
    exposure: 1.2,
    lamp: rgb(0xffb45a, 1),
    clouds: 0.2,
    shade: [-0.01, 0, 0.03],
    lit: [0, 0.005, 0.01],
    saturation: 0.08,
  },
  kitchen: {
    long: [0.16, 0.31, 0.2],
    light: [1.05, 1.75, 0.5],
    dark: [0.62, 1.1, 0.3],
    petal: [1, 0.72, 0.95],
    hedge: [1.2, 1.7, 1.0],
    heart: 0x141a0a,
    path: "brick",
    pathColour: 0xd8bfa8,
    wall: "brick",
    stone: 0xc8a890,
    sun: { direction: [-0.7, 0.62, -0.1], color: [3.5, 2.45, 1.75] },
    sky: 0.5,
    night: 0,
    ambient: [0.06, 0.055, 0.085],
    fog: [0.14, 0.07, 0.055],
    haze: 0.004,
    exposure: 1.0,
    lamp: rgb(0xffa040, 1),
    clouds: 0.45,
    shade: [-0.01, -0.005, 0.03],
    lit: [0.02, 0.005, -0.01],
    saturation: 0.1,
  },
  terraces: {
    long: [0.38, 0.64, 0.42],
    light: [1.0, 1.55, 1.0],
    dark: [0.55, 0.95, 0.65],
    petal: [1, 0.97, 0.9],
    hedge: [1.3, 1.8, 1.6],
    heart: 0x0d1716,
    path: "stone",
    pathColour: 0xb8b2bd,
    wall: "stone",
    stone: 0xd0c8cc,
    sun: { direction: [0.6, 0.72, -0.3], color: [3.4, 2.6, 2.9] },
    sky: 0.42,
    night: 0.35,
    ambient: [0.09, 0.085, 0.13],
    fog: [0.12, 0.1, 0.17],
    haze: 0.011,
    exposure: 1.1,
    lamp: rgb(0xffc27a, 1),
    clouds: 0.55,
    shade: [0, -0.005, 0.03],
    lit: [0.02, 0, 0.01],
    saturation: 0.06,
  },
  glasshouse: {
    long: [0.26, 0.72, 0.42],
    light: [0.72, 1.75, 0.8],
    dark: [0.32, 0.95, 0.5],
    petal: [1, 0.35, 0.75],
    hedge: [1.2, 2.2, 1.2],
    heart: 0x081a12,
    path: "stone",
    pathColour: 0x8f9c90,
    wall: "iron",
    stone: 0x9aa79c,
    sun: { direction: [0.3, 0.86, -0.4], color: [1.6, 2.7, 2.7] },
    sky: 0.22,
    night: 1,
    ambient: [0.05, 0.1, 0.09],
    fog: [0.01, 0.045, 0.04],
    haze: 0.009,
    exposure: 1.1,
    lamp: rgb(0xffa648, 1),
    clouds: 0.1,
    shade: [-0.02, 0.01, 0.01],
    lit: [0.01, 0.01, -0.01],
    saturation: 0.1,
  },
  lawn: {
    long: [0.38, 0.64, 0.28],
    light: [1.0, 1.6, 0.66],
    dark: [0.5, 0.95, 0.42],
    petal: [1, 0.85, 0.35],
    hedge: [1.5, 2.0, 1.3],
    heart: 0x101a0e,
    path: "gravel",
    pathColour: 0xcbbfa6,
    wall: "hedge",
    stone: 0xd8cfbf,
    sun: { direction: [-0.35, 0.78, -0.5], color: [3.1, 2.8, 4.0] },
    sky: 0.26,
    night: 1,
    ambient: [0.075, 0.065, 0.115],
    fog: [0.03, 0.018, 0.05],
    haze: 0.004,
    exposure: 1.2,
    lamp: rgb(0xff9a48, 1),
    clouds: 0.15,
    shade: [0, -0.005, 0.03],
    lit: [0.015, 0.003, 0],
    saturation: 0.1,
  },
};
