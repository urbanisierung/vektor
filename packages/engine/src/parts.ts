/**
 * The large parts of the engine that only some scenes need: shaders by the hundred kilobytes for cities, crowds, stadiums.
 * Each is a file of its own that `createEngine` fetches when it is asked for.
 */

/**
 * - `land`: `setTerrain`, `reshapeTerrain`, `setGrass`, `addWater`
 * - `town`: `addCityBlock`, `setCityFronts`, `addStreetTile`, `raiseWater`, a terrain with `streets`; brings `land`
 * - `crowd`: `addCrowd`
 * - `fans`: `addFans`
 * - `pitch`: `setTurf`, `addNet`, `addFigures`
 * - `track`: `setTrack`
 * - `clouds`: `Environment.air`
 * - `panes`: `addPane`
 * - `overlay`: `addOverlay`, `overlayField`
 */
export type Part =
  | "land"
  | "town"
  | "crowd"
  | "fans"
  | "pitch"
  | "track"
  | "clouds"
  | "panes"
  | "overlay";

const LOAD = {
  land: () => import("./outdoor/land"),
  town: () => import("./outdoor/town"),
  crowd: () => import("./outdoor/crowd"),
  fans: () => import("./outdoor/fans"),
  pitch: () => import("./outdoor/pitch"),
  track: () => import("./outdoor/track"),
  clouds: () => import("./outdoor/clouds"),
  panes: () => import("./outdoor/panes"),
  overlay: () => import("./outdoor/overlay"),
} satisfies Record<Part, () => Promise<unknown>>;

export const PARTS = Object.keys(LOAD) as readonly Part[];

export type Parts = { [P in Part]?: Awaited<ReturnType<(typeof LOAD)[P]>> };

/** All that are wanted, side by side. */
export async function loadParts(wanted: readonly Part[] = PARTS): Promise<Parts> {
  const names = new Set<Part>(wanted);
  if (names.has("town")) names.add("land");
  const parts: Parts = {};
  await Promise.all(
    [...names].map(async (name) => {
      const load = LOAD[name] as () => Promise<never>;
      if (!PARTS.includes(name)) throw new Error(`createEngine: there is no part "${name}"`);
      parts[name] = await load();
    }),
  );
  return parts;
}

/** What belongs to a part, or an error that says how to get it. */
export function need<T>(made: T | undefined, part: Part, what: string): T {
  if (made === undefined)
    throw new Error(`${what} needs the part "${part}": createEngine({ parts: ["${part}", ...] })`);
  return made;
}
