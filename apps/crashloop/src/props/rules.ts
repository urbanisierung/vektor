/**
 * The words in which `stage*.ts` and `where*.ts` say where something is. Metres, degrees, world x
 * and z.
 */
import type { Side, V3 } from "../building/plan";
import type { Finish } from "./finish";

export type Flank = "front" | "back" | "left" | "right" | "top";

interface Options {
  /**
   * Turned from its natural way: about the vertical when it stands or lies, in the wall when it
   * hangs.
   */
  turn?: number;
  /**
   * How far it may be moved when something is there already. Default: 0.4 on furniture, 0.3 with `at`,
   * `drop` and `press`, 0 on the floor, 3 on a wall.
   */
  give?: number;
  /** Behind this glass or in this wood instead of bare paper. */
  frame?: Finish;
  /** A larger or smaller print of the drawing. */
  scale?: number;
  /**
   * What a screen is built into. Default: "tv" on a wall, "monitor" on a table, "trolley" on the
   * floor. A "pane" is only the picture, for a monitor that the room has already.
   */
  as?: "tv" | "monitor" | "trolley" | "pane";
  /** Metres that others may reach into it: blankets around the leg of a table. */
  soft?: number;
  /** Metres of unevenness that a bracket makes up for. Default: a few millimetres. */
  uneven?: number;
}
export interface OnWall extends Options {
  on: "wall";
  side: Side;
  /** x or z along the wall, and the height of its middle above the floor. */
  at: number;
  y: number;
}
export interface OnHost extends Options {
  on: "host";
  /** Without the area: "bobs-desk". */
  host: string;
  /** Name of a face of the model. Default: its first one that lies. */
  face?: string;
  /** From the middle of the face. */
  s: number;
  t: number;
}
/** On what a spot of the plan is for: the top of its table, or what is before whoever stands there. */
export interface AtSpot extends Options {
  on: "spot";
  spot: string;
  /** To the right of the person. */
  s: number;
  /** On a table away from the person, else the height of its middle above the feet. */
  t: number;
}
/** Lies or stands on the highest surface below a height above the floor. */
export interface Dropped extends Options {
  on: "drop";
  x: number;
  z: number;
  below: number;
}
/** Stuck to the first surface that is seen from a point. */
export interface Pressed extends Options {
  on: "press";
  /** The height is above the floor of the area. */
  from: V3;
  /** Degrees: 0 looks north, 90 west, 180 south, -90 east. */
  yaw: number;
}
/** Stuck to the side of a model or a machine, or lying on whatever is highest there. */
export interface OnFlank extends Options {
  on: "flank";
  host: string;
  flank: Flank;
  /**
   * To the right of the middle for who looks at it, and above the floor of the host; on top: away
   * from the front.
   */
  s: number;
  t: number;
}
export interface OnFloor extends Options {
  on: "floor";
  x: number;
  z: number;
  /** Stands below or against these; empty: close to furniture of the building. */
  under?: readonly string[];
  /** It is what people come to this spot for. */
  spot?: string;
}
export type Rule = OnWall | OnHost | OnFlank | OnFloor | AtSpot | Dropped | Pressed;

export const wall = (side: Side, at: number, y = 1.55, o: Options = {}): OnWall => ({
  on: "wall",
  side,
  at,
  y,
  ...o,
});
export const on = (host: string, s = 0, t = 0, o: Options & { face?: string } = {}): OnHost => ({
  on: "host",
  host,
  s,
  t,
  ...o,
});
export const stuck = (
  host: string,
  flank: Flank,
  s: number,
  t: number,
  o: Options = {},
): OnFlank => ({ on: "flank", host, flank, s, t, ...o });
export const at = (spot: string, s = 0, t = 0, o: Options = {}): AtSpot => ({
  on: "spot",
  spot,
  s,
  t,
  ...o,
});
export const drop = (x: number, z: number, below: number, o: Options = {}): Dropped => ({
  on: "drop",
  x,
  z,
  below,
  ...o,
});
export const press = (from: V3, yaw: number, o: Options = {}): Pressed => ({
  on: "press",
  from,
  yaw,
  ...o,
});
export const floor = (
  x: number,
  z: number,
  turn = 0,
  o: Options & Pick<OnFloor, "under" | "spot"> = {},
): OnFloor => ({ on: "floor", x, z, turn, ...o });

/** A piece of furniture or clutter: a model by name. */
export interface Furnishing {
  /** Unique in its area; other rules use it as `host`. */
  name: string;
  model: string;
  rule: Rule;
  text?: string;
  /** What its screen or board shows: a key of the drawings that `bodies.ts` has for its model. */
  screen?: string;
}
export const showing = (screen: string, furnishing: Furnishing): Furnishing => ({
  ...furnishing,
  screen,
});
export const put = (name: string, model: string, rule: Rule, text?: string): Furnishing => ({
  name,
  model,
  rule,
  ...(text && { text }),
});
