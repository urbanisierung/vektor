/** The cities one can race in. The order is that of `FILES` in crates/greenwave/src/course.rs, and the number is part of ghost links: new ones go to the end. */
import type { City } from "./city";

export interface Entry {
  id: string;
  name: string;
  /** From where to where. */
  way: string;
  load(): Promise<{ CITY: City }>;
}
export const CITIES: readonly Entry[] = [
  {
    id: "new-york",
    name: "New York",
    way: "Columbus Circle to the Manhattan Bridge",
    load: () => import("./new-york"),
  },
  {
    id: "san-francisco",
    name: "San Francisco",
    way: "Over Nob Hill to the Golden Gate Bridge",
    load: () => import("./san-francisco"),
  },
  {
    id: "paris",
    name: "Paris",
    way: "Bastille to the Eiffel Tower and along the Seine",
    load: () => import("./paris"),
  },
  {
    id: "london",
    name: "London",
    way: "The Mall, Tower Bridge and back to Westminster",
    load: () => import("./london"),
  },
  {
    id: "tokyo",
    name: "Tokyo",
    way: "Shibuya to the Rainbow Bridge",
    load: () => import("./tokyo"),
  },
];

/** The number of the city to begin with: that of a ghost, then the one in the address, then the last one. */
export function cityOf(ghost: number | undefined, query: string | null, last: number): number {
  if (ghost !== undefined && ghost < CITIES.length) return ghost;
  const asked = CITIES.findIndex(({ id }) => id === query);
  return asked >= 0 ? asked : last < CITIES.length ? last : 0;
}
