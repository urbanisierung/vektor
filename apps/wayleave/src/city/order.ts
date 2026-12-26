/** What goes to the workers that make the town's tiles, and what comes back. */
import type { CityBlockDesc, StreetTileDesc } from "@vektor/engine";
import { CHUNK, WORLD } from "@vektor/wayleave-wasm";

/** Heights a side: every 8 m over a chunk and one step around it. */
export const GRID = 35;
export const STEP = 8;

/** Copies of the sim's tables for one chunk. */
export interface Order {
  /** row * CHUNKS + column. */
  id: number;
  /** Whole ones, every road that comes within 100 m of the chunk. See `LaidRoad`. */
  roads: Uint32Array<ArrayBuffer>;
  /** Those of the same roads. See `LaidNode`. */
  nodes: Uint32Array<ArrayBuffer>;
  /** See `Building`: first those of the chunk, then those of its eight neighbours that stand within 60 m of it. */
  buildings: Uint32Array<ArrayBuffer>;
  /** How many of them are the chunk's own. */
  own: number;
  /** GRID a side from (corner - STEP), rows along x, metres. */
  heights: Float32Array<ArrayBuffer>;
}
export interface Delivery {
  id: number;
  block: CityBlockDesc | null;
  ground: StreetTileDesc | null;
  places: Places;
}
/** What others put there: trees and people by `air`, cars by `traffic`. */
export interface Places {
  /** `TREE` numbers each: x, y, z, kind (see `Tree`), height in metres, 0..1 what tells it apart. */
  trees: Float32Array<ArrayBuffer>;
  /** `CAR` numbers each, parked: x, y, z, bearing of its nose in radians as atan2(z, x), 0..1 what tells it apart. */
  cars: Float32Array<ArrayBuffer>;
}
export const TREE = 6;
export const CAR = 5;
export const Tree = { garden: 0, fruit: 1, conifer: 2, bush: 3, court: 4 } as const;

/** x and z of the corner of a chunk. */
export const cornerOf = (id: number, chunks: number): [number, number] => [
  (id % chunks) * CHUNK - WORLD,
  Math.floor(id / chunks) * CHUNK - WORLD,
];
/** How far a building has come: 0..5 while it is built, 6 when it stands. A tile is made anew when it changes. */
export const stageOf = (built: number): number => (built >= 1 ? 6 : Math.floor(built * 6));
