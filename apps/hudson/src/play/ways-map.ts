/** Where the long ways lie on one small map, north up. Without a page, so that a test can look at it. */
import type { Degrees } from "./crossing-map";
import type { Route } from "./route";

export const WIDE = 300;
export const HIGH = 300;
/** Free on every side, for the names. */
const EDGE = 34;

/** Degrees to the picture: all the ways as large as they fit, in its middle. */
export function overview(ways: readonly Route[]): (at: Degrees) => [number, number] {
  const all = ways.flatMap(({ stages }) => stages.map(({ clock }) => clock));
  const lats = all.map((c) => c.latitude);
  const lons = all.map((c) => c.longitude);
  const [south, north, west, east] = [
    Math.min(...lats),
    Math.max(...lats),
    Math.min(...lons),
    Math.max(...lons),
  ];
  const narrow = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const scale = Math.min(
    (HIGH - 2 * EDGE) / (north - south),
    (WIDE - 2 * EDGE) / ((east - west) * narrow),
  );
  return ([lat, lon]) => [
    WIDE / 2 + (lon - (west + east) / 2) * narrow * scale,
    HIGH / 2 - (lat - (south + north) / 2) * scale,
  ];
}
