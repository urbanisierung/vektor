/** Which room a point is in, and how many steps of doors and openings lie between two rooms. No DOM. */
import { Door, FIRST_VENT, portals, rooms } from "@vektor/heist-wasm";

export const ROOM_COUNT = rooms.length;
/** A closed or locked door counts as this many open ones. */
export const CLOSED_COST = 3;

/** The room around a point, `fallback` inside walls, doorways and outside. */
export function roomAt(x: number, y: number, z: number, fallback = -1): number {
  for (let i = 0; i < ROOM_COUNT; i++) {
    const { min, max } = rooms[i]!;
    if (x >= min[0] && x <= max[0] && y >= min[1] && y <= max[1] && z >= min[2] && z <= max[2])
      return i;
  }
  return fallback;
}

export const isVent = (room: number): boolean => room >= FIRST_VENT;

/**
 * Cheapest way from room `from` to every room, into `out`. `doors` is `Match.doors`.
 * Allocates nothing.
 */
export function roomSteps(from: number, doors: number, out: Uint8Array): void {
  out.fill(255);
  if (from < 0 || from >= ROOM_COUNT) return;
  out[from] = 0;
  // Relax until nothing changes: the building is small.
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < portals.length; i++) {
      const portal = portals[i]!;
      const { door } = portal;
      const shut = door !== null && ((doors >>> (2 * door)) & 3) !== Door.open;
      const cost = shut ? CLOSED_COST : 1;
      const a = portal.rooms[0];
      const b = portal.rooms[1];
      if (out[a]! + cost < out[b]!) {
        out[b] = out[a]! + cost;
        changed = true;
      }
      if (out[b]! + cost < out[a]!) {
        out[a] = out[b]! + cost;
        changed = true;
      }
    }
  }
}
