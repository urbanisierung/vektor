/** Which work somebody stands before. */
import type { Stop } from "../art/hang";

const REACH = 5.2;

/** The nearest work in the middle of the view, or null. `room` keeps those behind walls out. */
export function aimed(
  stops: readonly Stop[],
  room: number,
  x: number,
  z: number,
  yaw: number,
): Stop | null {
  let best: Stop | null = null;
  let score = Infinity;
  const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)];
  for (const stop of stops) {
    if (stop.room !== room) continue;
    const [dx, dz] = [stop.at[0] - x, stop.at[2] - z];
    const d = Math.hypot(dx, dz);
    const wide = stop.half[0];
    if (d > REACH + wide || d < 0.2) continue;
    const front =
      "plinth" in stop.work || -dx * Math.sin(stop.yaw) - dz * Math.cos(stop.yaw) > 0.15;
    if (!front) continue;
    // How far the line of sight misses its middle, in its own half widths.
    const along = dx * fx + dz * fz;
    if (along <= 0) continue;
    const miss = Math.abs(dx * fz - dz * fx) / (wide + 0.35);
    if (miss > 1) continue;
    const s = d * (0.6 + miss);
    if (s < score) [best, score] = [stop, s];
  }
  return best;
}
