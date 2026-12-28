/** What a level is made of. Pure numbers: the picture is built from the same lists. One unit is about 15 cm; a jump is 3.4 high. */

/** What a piece looks like; the rules do not care. */
export type Stuff =
  | "bank"
  | "stone"
  | "brick"
  | "wood"
  | "pot"
  | "crate"
  | "barrel"
  | "tile"
  | "chimney"
  | "leaf"
  | "plank"
  | "shelf"
  | "pipe"
  | "line"
  | "gutter"
  | "coal"
  | "sill";

/** Left, bottom, width, height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Solid extends Box {
  stuff: Stuff;
}
/** Stood on from above, passed from below. */
export interface Ledge {
  x: number;
  y: number;
  w: number;
  stuff: Stuff;
}
/** A slope from `y0` on the left to `y1` on the right, filled down to `base`. */
export interface Ramp {
  x: number;
  w: number;
  y0: number;
  y1: number;
  base: number;
  stuff: Stuff;
}
/** A ledge that goes from its place by `dx`, `dy` and back in `period` seconds. */
export interface Mover extends Ledge {
  dx: number;
  dy: number;
  period: number;
}
/** Breaks under a slam or a burst of steam. */
export interface Pot extends Box {
  drops: number;
  /** Stands in the way: a wall, not a gift. */
  wall?: boolean;
}
/** Shut until steam spins the wheel at `wx`, `wy`. */
export interface Gate extends Box {
  wx: number;
  wy: number;
}
/** Air that lifts (`up`, speed) or pushes (`push`, acceleration). `beat`: seconds blowing, then as long still. */
export interface Draft extends Box {
  up: number;
  push: number;
  beat: number;
}
export type FoeKind = "louse" | "bristle" | "wasp" | "spider" | "jackdaw";
/** Walkers go from `x` to `x + reach`; wasps sway `reach` to both sides; spiders come down by `reach`; jackdaws swoop `reach` far. */
export interface Foe {
  kind: FoeKind;
  x: number;
  y: number;
  reach: number;
}
export type Spot = readonly [number, number];

export interface Level {
  id: "garden" | "cellar" | "roof";
  name: string;
  start: Spot;
  goal: Spot;
  /** Below this one has fallen. */
  bottom: number;
  /** How far the camera follows. */
  left: number;
  right: number;
  solids: Solid[];
  ledges: Ledge[];
  ramps: Ramp[];
  movers: Mover[];
  /** Pads that give way under the kettle and come back. */
  pads: Ledge[];
  pots: Pot[];
  gates: Gate[];
  drafts: Draft[];
  thorns: Box[];
  foes: Foe[];
  drops: Spot[];
  sugar: readonly [Spot, Spot, Spot];
  /** Tea lights, where one comes back. */
  candles: Spot[];
  /** Words that appear while one is near. */
  hints: { x: number; w: number; keys: string; pad: string; touch: string }[];
  /** For the test that walks it: places on the way where it does not simply go right. */
  route: Spot[];
}

export const solid = (stuff: Stuff, x: number, y: number, w: number, h: number): Solid => ({
  stuff,
  x,
  y,
  w,
  h,
});
/** A solid by the height of its top. */
export const block = (stuff: Stuff, x: number, w: number, top: number, base: number): Solid =>
  solid(stuff, x, base, w, top - base);
export const ledge = (stuff: Stuff, x: number, y: number, w: number): Ledge => ({ stuff, x, y, w });
export const ramp = (
  stuff: Stuff,
  x: number,
  w: number,
  y0: number,
  y1: number,
  base: number,
): Ramp => ({ stuff, x, w, y0, y1, base });
export const mover = (
  stuff: Stuff,
  x: number,
  y: number,
  w: number,
  dx: number,
  dy: number,
  period: number,
): Mover => ({ stuff, x, y, w, dx, dy, period });
export const pot = (x: number, y: number, w: number, h: number, drops: number): Pot => ({
  x,
  y,
  w,
  h,
  drops,
});
export const foe = (kind: FoeKind, x: number, y: number, reach: number): Foe => ({
  kind,
  x,
  y,
  reach,
});

/** Drops in a row, `n` of them from x on. */
export const row = (x: number, y: number, n: number, gap = 1.2): Spot[] =>
  Array.from({ length: n }, (_, i): Spot => [x + i * gap, y]);
/** Drops along a jump: from x0 to x1, as high as `rise` over `y`. */
export const arc = (x0: number, x1: number, y: number, rise: number, n: number): Spot[] =>
  Array.from({ length: n }, (_, i): Spot => {
    const t = i / (n - 1);
    return [x0 + (x1 - x0) * t, y + rise * 4 * t * (1 - t)];
  });
/** Drops up a slope or down it. */
export const slope = (x0: number, y0: number, x1: number, y1: number, n: number): Spot[] =>
  Array.from({ length: n }, (_, i): Spot => {
    const t = i / (n - 1);
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  });
