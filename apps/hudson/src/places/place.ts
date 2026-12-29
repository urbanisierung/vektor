/** What a city is to the page. One city a page: choosing the other loads it anew. */
import type { Town } from "@vektor/newyork";
import type { Sight } from "../landmarks/list";

/** A name on the map. */
export interface Label {
  name: string;
  /** Metres. */
  x: number;
  z: number;
  water: boolean;
}
export interface Place {
  /** In the address, `?city=`. */
  id: string;
  name: string;
  /** The number the sim knows it by, see `City.land`. */
  sim: number;
  /** Its files, from the page. */
  base: string;
  /** How its houses are dressed; none for New York, whose data was made for it. */
  town?: Town;
  /** Of the sun. Hours behind Greenwich in winter, and the days of 2026 between which it is an hour less. */
  clock: { latitude: number; longitude: number; behind: number; summer: readonly [number, number] };
  /** By the index in `STARTS` of crates/hudson. The first is where the game begins. */
  starts: readonly { index: number; name: string }[];
  /** Lines of the loading picture, 520 by 180; none: that of index.html. */
  outline?: string;
  /** Mountains: metres above which snow lies and trees end, see `Terrain.streets`. */
  peaks?: { snow: number; trees: number; rock?: readonly [number, number, number] };
  /** Metres that the clouds stand higher than over the sea; none if left out. */
  lift?: number;
  /** How high fog reaches where it lies in valleys, metres; as the sky says if left out. */
  valleys?: number;
  /** Said when one is turned round at the end of its map; none where open water lies around. */
  end?: string;
  /** Where the fog lies. */
  fog: string;
  labels: readonly Label[];
  sights: readonly Sight[];
  /** Named, but never one to find or to fly to. */
  quiet: readonly Sight[];
  /** No goal and no journey leads closer than this. */
  avoid?: { x: number; z: number; radius: number };
}

export const land = (name: string, x: number, z: number): Label => ({ name, x, z, water: false });
export const water = (name: string, x: number, z: number): Label => ({ name, x, z, water: true });
