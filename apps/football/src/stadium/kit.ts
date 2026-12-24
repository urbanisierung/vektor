/** What stadium and city are moulded from: one mesh per stuff, made in a worker, put into the scene by `index.ts`. */
import type { Material, MeshData, Rgb } from "@vektor/engine";
import { type P2, Shape } from "@vektor/shell/shape";
import type { STADIUM } from "./surfaces";

export type Surface = keyof (typeof STADIUM)["layers"];
/** All plain data, for it travels from the worker to the page. Colours are linear. */
export interface Stuff extends Omit<Material, "layer" | "picture"> {
  surface?: Surface;
  /** Metres that one repeat of the texture covers across and up. */
  repeat?: P2;
}
/** Metres from the camera to the middle of the ground do not matter: `near` and `far` count from a piece's own `at`. */
export interface Placed {
  /** Origin of the mesh in the world. Default 0, 0, 0. */
  at?: readonly [number, number, number];
  near?: number;
  far?: number;
  /** Water: it drifts, so it must reach 24 m under every shore. */
  drifts?: boolean;
  /** Default true. Never for the city: it would stretch the shadow maps over kilometres. */
  castsShadow?: boolean;
}
export interface Piece extends MeshData, Placed {
  stuff: Stuff;
  /** Matrices, column by column, of many of the same. Default one at `at`. */
  many?: Float32Array<ArrayBuffer>;
}

export class Kit {
  private readonly shapes = new Map<string, { stuff: Stuff; placed: Placed; shape: Shape }>();

  /** `lean`: phones and tier `low`: fewer parts, a quarter of the triangles. */
  constructor(
    readonly lean = false,
    private readonly placed: Placed = {},
  ) {}

  /** The shape that collects everything made of `stuff`. Ask again as often as you like. */
  of(stuff: Stuff, placed: Placed = this.placed): Shape {
    const key = JSON.stringify([stuff, placed]);
    let found = this.shapes.get(key);
    if (!found) {
      const { repeat, windows, lines } = stuff;
      const shape = new Shape(repeat, windows ?? null, lines);
      this.shapes.set(key, (found = { stuff, placed, shape }));
    }
    return found.shape;
  }
  get triangles(): number {
    let sum = 0;
    for (const { shape } of this.shapes.values()) sum += shape.triangles;
    return sum;
  }
  pieces(): Piece[] {
    return [...this.shapes.values()].flatMap(({ stuff, placed, shape }) =>
      shape.triangles ? [{ stuff, ...placed, ...shape.build() }] : [],
    );
  }
}

const textured =
  (surface: Surface, size: number, more: Omit<Stuff, "baseColor"> = {}) =>
  (baseColor: Rgb): Stuff => ({
    surface,
    repeat: [size, size],
    roughness: 1,
    baseColor,
    ...more,
  });
/** Cast, with traces of boards, tie holes, streaks of rain. About [0.45, 0.44, 0.42]. */
export const concrete = textured("concrete", 4, { porosity: 0.35 });
/** Slabs on the ground. */
export const paving = textured("paving", 4, { porosity: 0.9 });
/** Bricks without windows, 24 by 7.5 cm. */
export const brick = textured("brick", 2.88);
/** Trapezoidal sheet: ribs run up a wall and along z on level roofs; use `ribbed` uvs otherwise. In terracotta it passes for roof tiles. */
export const sheet = textured("sheet", 2);
/** Flat water, for `Shape.flat` with `drifts`. */
export const water = textured("water", 24)([0.014, 0.028, 0.034]);
/** Painted steel with rust at the seams. */
export const steel = textured("steel", 2);
/** Thin round things, for `Shape.line` alone. */
export const line = (baseColor: Rgb): Stuff => ({ lines: true, roughness: 0.55, baseColor });
/** Small lamps, for `Shape.lamp` alone: a pixel at least, however far. */
export const lamps = (emissive: Rgb): Stuff => ({
  lines: true,
  atNight: true,
  baseColor: [0.5, 0.5, 0.48],
  emissive,
});
/** A plain colour, for things too small or far for a texture. */
export const paint = (baseColor: Rgb, roughness = 0.6, metallic = 0): Stuff => ({
  baseColor,
  roughness,
  metallic,
});
/** Glows from dusk on. Up to about 10 for the face of a lamp, 1 for a lit wall behind glass. */
export const glow = (baseColor: Rgb, emissive: Rgb): Stuff => ({
  baseColor,
  roughness: 0.4,
  atNight: true,
  emissive,
});
/** The same stuff under floodlights at night: `light` times its own colour. */
export const floodlit = (stuff: Stuff, light: Rgb): Stuff => ({
  ...stuff,
  lit: true,
  atNight: true,
  emissive: light,
});
const ROOMS: Rgb = [1.5, 1.5, 1.5];
/** Masonry with sash windows, 4 bays of 2.7 m and 4 storeys of 3.5 m to a repeat; a part of them is lit at night. For `Shape.walls`. */
export const front = (baseColor: Rgb): Stuff => ({
  surface: "front",
  repeat: [10.8, 14],
  windows: [4, 4],
  roughness: 1,
  baseColor,
  emissive: ROOMS,
});
/** A skin of glass, 8 panes of 1.5 m and 4 storeys of 4.1 m to a repeat. */
export const curtain = (baseColor: Rgb): Stuff => ({
  surface: "curtain",
  repeat: [12, 16.4],
  windows: [8, 4],
  roughness: 1,
  baseColor,
  emissive: ROOMS,
});
