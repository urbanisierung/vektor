/** What the makers of props agree on. A drawing is flat and made by canvas; a model is made of triangles. */
import type { MeshData } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import type { Finish } from "./finish";

/** 0..1, the same row for the same seed. */
export type Random = () => number;
export type Ctx = OffscreenCanvasRenderingContext2D;

export interface Drawing {
  /** Millimetres. `paint` draws in them too, from the top left, whatever the resolution. */
  width: number;
  height: number;
  /** Pixels per millimetre worth having from close by. Default 2.4: small writing. Posters need 1.2. */
  density?: number;
  /** Seconds between two repaints of a screen that changes. */
  live?: number;
  /** Corners and gaps left transparent show the material below. `time` in seconds, for live ones. */
  paint(c: Ctx, random: Random, time: number): void;
}

/** A drawing on a part of a model. The mesh has UVs 0..1 with v down and at most 4096 triangles. */
export interface Sheet {
  mesh: MeshData;
  drawing: Drawing;
  /** The material below; its colour shows where the drawing is transparent, and in reflections. */
  finish: Finish;
  /** Strength of a screen's light, 1 to 3. Default none: paper. */
  glow?: number;
}

/** Metres, standing on y 0, centred on x and z, front towards +Z. Flat things that hang have their back at z 0. */
export interface Model {
  parts: Map<Finish, Mesher>;
  sheets: Sheet[];
  /** Width, height, depth. */
  size: V3;
  /** Spots on it for other props, in its own space: "door" of a fridge, "lid" of a box, "top" of a table. */
  faces?: readonly Face[];
}

/** A rectangle to put things on. */
export interface Face {
  name: string;
  /** Its middle. */
  at: V3;
  /** Unit, along its width. */
  u: V3;
  /** Unit, along its height, up on a wall and away from the reader on a table. */
  v: V3;
  width: number;
  height: number;
}

export interface MakeOptions {
  text?: string;
  picture?: string;
  random: Random;
}
