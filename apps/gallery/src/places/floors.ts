/** Where the lift goes. Each place is code of its own that is fetched when somebody presses its button. */
import type { Surface } from "../look/materials";
import type { Place } from "./place";

export type PlaceId = "reef" | "ring" | "lake" | "quarry" | "desk";
export type FloorId = "museum" | PlaceId;

export interface Floor {
  readonly id: FloorId;
  readonly name: string;
  /** What the list in the lift says. */
  readonly line: string;
}
/** Their place in the list is the key that calls them. */
export const FLOORS: readonly Floor[] = [
  { id: "museum", name: "After Hours", line: "The museum, as you left it" },
  { id: "reef", name: "The Reef", line: "Sculpture, twelve metres down" },
  { id: "ring", name: "The Ring", line: "In orbit. The floor bends upwards" },
  { id: "lake", name: "Lantern Lake", line: "Paper, light and still water" },
  { id: "quarry", name: "The Quarry", line: "Paintings as large as cliffs" },
  { id: "desk", name: "The Collector's Desk", line: "You will be two centimetres tall" },
];
export const floorOf = (id: FloorId): Floor => FLOORS.find((f) => f.id === id)!;
export const isPlace = (id: string | null): id is PlaceId =>
  id !== "museum" && FLOORS.some((f) => f.id === id);

/** What a place needs before it is built. */
export interface Recipe {
  /** Painted for it, in this order. */
  readonly surfaces: readonly Surface[];
  /** Scans, by the names of their files. */
  readonly scans: readonly string[];
  build: Place["build"];
}
export const RECIPES: Readonly<Record<PlaceId, () => Promise<Recipe>>> = {
  reef: async () => (await import("./reef")).REEF,
  ring: async () => (await import("./ring")).RING,
  lake: async () => (await import("./lake")).LAKE,
  quarry: async () => (await import("./quarry")).QUARRY,
  desk: async () => (await import("./desk")).DESK,
};
