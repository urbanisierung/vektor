/** One building with a name: pure geometry, so that a worker can make it, and little functions for what moves. */
import type { MeshData } from "@vektor/engine";
import { type Outline, type P2, Shape, type V3 } from "@vektor/shell/shape";
import type { ITEMS } from "@vektor/wayleave-wasm";
import type { Area } from "@vektor/newyork";
import { STUFFS, type StuffName } from "./stuffs";

export type ItemName = (typeof ITEMS)[number];
/**
 * `fine`: only within 140 m: railings, clutter, small jokes; left out on phones. `near` to 450 m, `far` beyond it, `both` always.
 */
export type Level = "fine" | "near" | "far" | "both";

/**
 * Axes: metres, y up from the ground of the plot, the front (-z) to the road; seen from above with the road at the top, x runs to the right.
 * The origin is the middle of the plot.
 */
export interface Model {
  item: ItemName;
  /** Of its highest part, metres. The building site rises to it. */
  high: number;
  build(kit: Kit): void;
  /** What lies on the ground, painted in this order. The whole plot is `ground` before. */
  ground: keyof typeof Area;
  yard?: readonly Yard[];
  /** Places of trees. */
  trees?: readonly P2[];
  moving?: readonly Moving[];
  /** Real light at night, at most four. */
  lamps?: readonly Lamp[];
  smoke?: readonly Puff[];
  /** Where vehicles come out of the building or the plot: place, and the way they drive as x and z. */
  gates?: readonly { at: P2; way: P2 }[];
}
export interface Yard {
  kind: keyof typeof Area;
  /** Any order of corners. `pitch`, `tennis`, `basketball` and `parking` get their lines when they are rectangles. */
  ring: Outline;
}
export interface Lamp {
  at: V3;
  /** Metres. */
  range: number;
  /** Linear, times intensity: `[40, 30, 18]` is a street lamp. */
  color: V3;
}
export interface Puff {
  at: V3;
  /** `steam` is white and quick to go, `splash` is water. */
  kind: "smoke" | "steam" | "splash";
  /** Puffs a second, and metres a second upwards. */
  rate: number;
  up: number;
}

/** A part that moves. `move` gets `m`, 16 floats, all set to no movement, and writes what it is now in the model's axes: use `turned`. */
export interface Moving {
  build(kit: Kit): void;
  /** Must not allocate. */
  move(m: Float32Array, now: Now): void;
}
/** What a moving part may look at; the same object every time. */
export interface Now {
  /** Seconds since the page began. */
  time: number;
  /** 0..1, its own for every building. */
  seed: number;
  /** 0..24 */
  hour: number;
  /** 0 by day, 1 when lamps burn. */
  lamps: number;
  /** For `turned(m, "y", ...)`: what looks to -z then looks into the wind, and a flag along +z blows. With it metres a second. */
  windTurn: number;
  wind: number;
  /** Unit vector to the sun in the model's axes. */
  sun: Float32Array;
  /** 0 closed, 1 open: gates of depots and stations, when a vehicle leaves or comes. */
  open: number;
}

export interface Piece extends MeshData {
  stuff: StuffName;
  level: Level;
}

export class Kit {
  private readonly shapes = new Map<string, { stuff: StuffName; level: Level; shape: Shape }>();

  /** The shape of a stuff that is seen at a level. Ask again as often as you like. */
  fine = (stuff: StuffName): Shape => this.shape(stuff, "fine");
  near = (stuff: StuffName): Shape => this.shape(stuff, "near");
  far = (stuff: StuffName): Shape => this.shape(stuff, "far");
  both = (stuff: StuffName): Shape => this.shape(stuff, "both");
  private shape(stuff: StuffName, level: Level): Shape {
    const key = `${stuff} ${level}`;
    let found = this.shapes.get(key);
    if (!found) {
      const { repeat, windows, lines } = STUFFS[stuff];
      found = { stuff, level, shape: new Shape(repeat, windows ?? null, lines) };
      this.shapes.set(key, found);
    }
    return found.shape;
  }
  /** Calls `draw` with all shapes measured from `at`, turned by `yaw` radians to the left; put back afterwards. */
  at(at: V3, yaw: number, draw: (kit: Kit) => void): void {
    const inner = new Kit();
    draw(inner);
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    for (const { stuff, level, shape } of inner.shapes.values()) {
      const { vertices: v, indices } = shape.build();
      for (let i = 0; i < v.length; i += 8) {
        const [x, z, nx, nz] = [v[i]!, v[i + 2]!, v[i + 3]!, v[i + 5]!];
        v[i] = c * x + s * z + at[0];
        v[i + 1] = v[i + 1]! + at[1];
        v[i + 2] = c * z - s * x + at[2];
        v[i + 3] = c * nx + s * nz;
        v[i + 5] = c * nz - s * nx;
      }
      this.shape(stuff, level).part({ vertices: v, indices }, () => true);
    }
  }
  pieces(): Piece[] {
    return [...this.shapes.values()].flatMap(({ stuff, level, shape }) =>
      shape.triangles ? [{ stuff, level, ...shape.build() }] : [],
    );
  }
}

/** Writes a turn by `angle` radians around the axis through `at` into `m`: x: from y to z, y: from z to x (to the left), z: from x to y. */
export function turned(m: Float32Array, axis: "x" | "y" | "z", angle: number, at: V3): void {
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  const k = axis === "x" ? 0 : axis === "y" ? 1 : 2;
  const i = (k + 1) % 3;
  const j = (k + 2) % 3;
  for (let o = 0; o < 16; o++) m[o] = 0;
  m[k * 5] = 1;
  m[i * 5] = c;
  m[i * 4 + j] = s;
  m[j * 4 + i] = -s;
  m[j * 5] = c;
  m[12 + k] = 0;
  m[12 + i] = at[i]! - c * at[i]! + s * at[j]!;
  m[12 + j] = at[j]! - s * at[i]! - c * at[j]!;
  m[15] = 1;
}
/** Moves what `m` is now by x, y, z on top of it. */
export function moved(m: Float32Array, x: number, y: number, z: number): void {
  m[12] = m[12]! + x;
  m[13] = m[13]! + y;
  m[14] = m[14]! + z;
}

/** Pieces of a model: 0 of what stands, then of each moving part. */
export function make(model: Pick<Model, "build" | "moving">, lean: boolean): Piece[][] {
  return [model, ...(model.moving ?? [])].map((part) => {
    const kit = new Kit();
    part.build(kit);
    return kit.pieces().filter((p) => !lean || p.level !== "fine");
  });
}
/** Triangles that are drawn at a distance of nothing, 300 m and 1 km. */
export function triangles(parts: readonly (readonly Piece[])[]): [number, number, number] {
  const sum = (levels: readonly Level[]) =>
    parts.flat().reduce((n, p) => n + (levels.includes(p.level) ? p.indices.length / 3 : 0), 0);
  return [sum(["fine", "near", "both"]), sum(["near", "both"]), sum(["far", "both"])];
}
