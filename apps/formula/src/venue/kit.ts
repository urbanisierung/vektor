/**
 * What the venue's models are moulded from: one mesh per stuff. Models are built in a worker (mould.ts) and drawn as instances.
 * Few stuffs, used by all models: each one per model and level costs a draw.
 */
import type { Material, MeshData, Rgb } from "@vektor/engine";
import { type P2, Shape } from "@vektor/shell/shape";
import type { VENUE } from "./surfaces";

export type Surface = keyof (typeof VENUE)["layers"];
/** Plain data: it travels from the worker to the page. Colours are linear. */
export interface Stuff extends Omit<Material, "layer" | "picture"> {
  surface?: Surface;
  /** Metres that one repeat of the texture covers across and up. */
  repeat?: P2;
}

export class Kit {
  private readonly shapes = new Map<string, { stuff: Stuff; shape: Shape }>();
  /** `lean`: phones and tier `low`: a third of the triangles. */
  constructor(readonly lean = false) {}
  /** The shape that collects everything made of `stuff`. */
  of(stuff: Stuff): Shape {
    const key = JSON.stringify(stuff);
    let found = this.shapes.get(key);
    if (!found) {
      const shape = new Shape(stuff.repeat, stuff.windows ?? null, stuff.lines);
      this.shapes.set(key, (found = { stuff, shape }));
    }
    return found.shape;
  }
  get triangles(): number {
    let sum = 0;
    for (const { shape } of this.shapes.values()) sum += shape.triangles;
    return sum;
  }
  pieces(): Piece[] {
    return [...this.shapes.values()].flatMap(({ stuff, shape }) =>
      shape.triangles ? [{ stuff, ...shape.build() }] : [],
    );
  }
}
export interface Piece extends MeshData {
  stuff: Stuff;
}

/**
 * Something that stands at the circuit. Axes: x right, y up, z back: its front looks along -z, towards the road. The origin is at its
 * foot, in the middle of its front.
 */
export interface Model {
  /** From close by to far away. Shown up to `to` metres; phones and `low` show each to 0.6 of it. */
  levels: readonly { to: number; build(kit: Kit): void }[];
  /** Default true. */
  castsShadow?: boolean;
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
/** Cast concrete with traces of boards and rain. About [0.45, 0.44, 0.42]; dark, it passes for old asphalt. */
export const cast = textured("cast", 4, { porosity: 0.35 });
/** Trapezoidal sheet metal, ribs run up a wall and along z on a flat roof. */
export const sheet = textured("sheet", 2);
/** Rows of plastic seats: eight across and two rows to 4 m; of each row the backs in the upper half, the pans in the lower. */
export const seats = textured("seat", 4);
/** A skin of glass, 8 panes of 1.5 m and 4 storeys of 4.1 m to a repeat; lit at dusk. For `Shape.walls`. */
export const glass: Stuff = {
  surface: "glass",
  repeat: [12, 16.4],
  windows: [8, 4],
  roughness: 1,
  baseColor: [0.9, 0.95, 1],
  emissive: [1.5, 1.4, 1.2],
};
/** For faces with uvs of brands.ts only. */
export const print: Stuff = {
  surface: "boards",
  repeat: [1, 1],
  roughness: 1,
  baseColor: [1, 1, 1],
};
/** The same as a lit sign. */
export const lit: Stuff = { ...print, lit: true, atNight: true, emissive: [1.6, 1.6, 1.6] };
/** Thin round things, for `Shape.line` alone. */
export const line = (baseColor: Rgb): Stuff => ({ lines: true, roughness: 0.55, baseColor });
export const paint = (baseColor: Rgb, roughness = 0.5, metallic = 0): Stuff => ({
  baseColor,
  roughness,
  metallic,
});
/** Burns whatever the hour: lamps, screens. */
export const glow = (emissive: Rgb): Stuff => ({ baseColor: [0.05, 0.05, 0.05], emissive });

// The palette: take these before you mix another one.
export const CAST = cast([0.45, 0.44, 0.42]);
export const DARK_CAST = cast([0.16, 0.16, 0.165]);
export const WHITE = paint([0.72, 0.73, 0.73], 0.45);
export const DARK = paint([0.016, 0.017, 0.02], 0.68);
export const GREY = paint([0.24, 0.25, 0.26], 0.5, 0.2);
/** Galvanised steel. */
export const STEEL = paint([0.46, 0.48, 0.5], 0.42, 0.85);
export const CLADDING = sheet([0.62, 0.64, 0.66]);
export const DARK_CLADDING = sheet([0.09, 0.095, 0.105]);
export const PANE = paint([0.02, 0.026, 0.03], 0.08, 0);
export const WIRE = line([0.3, 0.31, 0.32]);
export const RED = paint([0.55, 0.025, 0.02], 0.45);
export const ORANGE = paint([0.8, 0.2, 0.015], 0.5);
export const WARM_LIGHT = glow([5, 4.4, 3.4]);
