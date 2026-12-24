/** Which square metres of the pitch get blades this frame, and how many. Pure, for turf.ts. */
import { type Tier } from "../api";

export interface BladePlan {
  /** Blades per square metre at the camera. */
  most: number;
  /** Metres to which they stand as thick as that, and to which there are any, seen at the lens of `LENS`. */
  full: number;
  reach: number;
}
export const BLADES: Record<Tier, BladePlan | null> = {
  phone: null,
  low: null,
  medium: { most: 4200, full: 0.9, reach: 13 },
  high: { most: 7800, full: 1.1, reach: 25 },
  ultra: { most: 9300, full: 1.5, reach: 30 },
};
/** Fewer with the distance to this power; they are wider for it. */
export const THINNING = 1.6;
/** A longer lens brings blades closer: distances count as on this one (vertical, radians). No blades beyond FARTHEST metres. */
export const LENS = 1.05;
export const FARTHEST = 45;
export const LEVELS = 6;
/** Corners of a blade at each level. */
export const CORNERS = [7, 5, 5, 3, 3, 3] as const;
/** Squares at most, by level. */
export const LEVEL_CAP = [48, 64, 128, 256, 512, 1024] as const;
export const LEVEL_AT = LEVEL_CAP.map((_, i) => LEVEL_CAP.slice(0, i).reduce((a, b) => a + b, 0));
export const TILES = LEVEL_CAP.reduce((a, b) => a + b, 0);

/** Where each level ends, metres on `LENS`. */
export function endsOf({ full, reach }: BladePlan): number[] {
  const step = (reach / full) ** (1 / (LEVELS - 1));
  return Array.from({ length: LEVELS }, (_, i) => full * step ** i);
}
/** Blades per square metre at a distance. */
export const densityAt = ({ most, full }: BladePlan, d: number): number =>
  most * Math.min(1, (full / Math.max(d, 1e-3)) ** THINNING);
/** Blades drawn per square of each level: what its nearest corner needs. */
export function countsOf(plan: BladePlan): number[] {
  const ends = endsOf(plan);
  return ends.map((_, i) => Math.ceil(densityAt(plan, i === 0 ? 0 : ends[i - 1]!)));
}
/** How much closer than on `LENS` things look. */
export const zoomOf = (fov: number): number => Math.tan(LENS / 2) / Math.tan(fov / 2);

/** Through a long lens one looks flat over much grass, where blades hide each other: that share of them is enough. */
export const shareOf = (zoom: number): number => Math.min(1, zoom ** -0.65);

/** Triangles of `count` blades in a row. */
export function bladeIndices(corners: number, count: number): Uint16Array<ArrayBuffer> {
  const one: number[] = [];
  for (let i = 0; i + 2 < corners; i++) one.push(i, i + 1, i + 2);
  const out = new Uint16Array(Math.ceil((one.length * count) / 2) * 2);
  for (let b = 0; b < count; b++)
    for (let i = 0; i < one.length; i++) out[b * one.length + i] = b * corners + one[i]!;
  return out;
}

/**
 * Fills `tiles` with x | z << 16 (i16, metres of the square's corner), each level from `LEVEL_AT` on, and `counts` with
 * how many of each. `planes`: the view's, as `frustumPlanes` writes them. `half`: of the grass.
 */
export function sow(
  tiles: Uint32Array,
  counts: Uint32Array,
  ends: readonly number[],
  zoom: number,
  eye: ArrayLike<number>,
  planes: Float32Array,
  half: readonly [number, number],
): void {
  counts.fill(0);
  const height = eye[1]!;
  const reach = Math.min(FARTHEST, ends[LEVELS - 1]! * zoom);
  if (Math.abs(height) >= reach) return;
  const flat = Math.sqrt(reach * reach - height * height);
  const x1 = Math.min(Math.ceil(half[0]), Math.ceil(eye[0]! + flat));
  const z1 = Math.min(Math.ceil(half[1]), Math.ceil(eye[2]! + flat));
  for (let z = Math.max(-Math.ceil(half[1]), Math.floor(eye[2]! - flat)); z < z1; z++) {
    const dz = z + 0.5 - eye[2]!;
    for (let x = Math.max(-Math.ceil(half[0]), Math.floor(eye[0]! - flat)); x < x1; x++) {
      const dx = x + 0.5 - eye[0]!;
      const d = Math.max(0, Math.sqrt(dx * dx + dz * dz + height * height) - 0.71);
      if (d > reach) continue;
      let seen = true;
      for (let p = 0; p < 4 && seen; p++) {
        const o = p * 4;
        seen = planes[o]! * (x + 0.5) + planes[o + 2]! * (z + 0.5) + planes[o + 3]! > -0.75;
      }
      if (!seen) continue;
      let level = 0;
      while (level < LEVELS - 1 && d > ends[level]! * zoom) level++;
      // A full level hands on to the next, thinner one.
      while (level < LEVELS && counts[level] === LEVEL_CAP[level]) level++;
      if (level === LEVELS) return;
      tiles[LEVEL_AT[level]! + counts[level]!++] = (x & 0xffff) | (z << 16);
    }
  }
}
