import type { MeshData, Water } from "@vektor/engine";

/** Seconds in which water comes to a stand, or runs again. */
const TURN = 3.5;
/** Shade from farther away than this is not looked for, metres; how far the search goes at a time. */
const FAR = 900;
const STEP = 5;

interface Heights {
  side: number;
  spacing: number;
  heights: Float32Array;
}
interface Stretch {
  water: Water;
  mesh: MeshData;
}

/**
 * Lets water run while the sun reaches it. One stretch is looked at per frame. The first call finds every stretch
 * as it has long been.
 */
export function createRuns(
  { side, spacing, heights }: Heights,
  stretches: readonly Stretch[],
  sun: { direction: ArrayLike<number> },
  night: () => boolean = () => false,
): (dt: number) => void {
  const half = ((side - 1) * spacing) / 2;
  const places = stretches.map(({ mesh: { vertices } }) => {
    const middle = Math.floor(vertices.length / 16) * 8;
    return [vertices[middle]!, vertices[middle + 1]! + 1, vertices[middle + 2]!] as const;
  });
  const shaded = new Uint8Array(stretches.length);
  const look = (i: number): void => {
    const [x, y, z] = places[i]!;
    const [dx, dy, dz] = sun.direction as unknown as readonly [number, number, number];
    shaded[i] = Number(night() || dy <= 0);
    for (let t = STEP; t < FAR && !shaded[i]; t += STEP) {
      const column = Math.round((x + dx * t + half) / spacing);
      const row = Math.round((z + dz * t + half) / spacing);
      if (column < 0 || row < 0 || column >= side || row >= side) return;
      if (heights[row * side + column]! > y + dy * t) shaded[i] = 1;
    }
  };
  let next = -1;
  return (dt) => {
    if (stretches.length === 0) return;
    const first = next < 0;
    if (first) stretches.forEach((_, i) => look(i));
    else look(next);
    next = (next + 1) % stretches.length;
    const step = first ? 1 : dt / TURN;
    for (let i = 0; i < stretches.length; i++) {
      const { water } = stretches[i]!;
      water.held = Math.min(Math.max(water.held + (shaded[i] ? step : -step), 0), 1);
    }
  };
}
