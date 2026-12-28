/** The sights to find, those of the page's city. */
import { HERE } from "../places";
import type { Sight } from "./api";

export const SIGHTS: readonly Sight[] = HERE.sights;
export const QUIET_SIGHTS: readonly Sight[] = HERE.quiet;

/** Metres at which a sight appears, and beyond which it goes again. */
const NEAR = 600;
const GONE = 800;

const away = (s: Sight, x: number, z: number, y: number): number =>
  Math.hypot(s.x - x, s.z - z, Math.max(0, y - s.height));

/** The sight to tell of; `now` is the one told of so far. Does not allocate. */
export function nearSight(
  x: number,
  z: number,
  y: number,
  now: Sight | null = null,
  sights: readonly Sight[] = SIGHTS,
): Sight | null {
  let best: Sight | null = null;
  let nearest = NEAR;
  for (const s of sights) {
    const d = away(s, x, z, y);
    if (d < nearest) {
      nearest = d;
      best = s;
    }
  }
  if (now && away(now, x, z, y) < GONE) return now;
  return best;
}
