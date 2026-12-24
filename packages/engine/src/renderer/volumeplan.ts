/** Where the captures of the bounce light stand. Pure, so that it can be tested. */

/** Captures lie about this far apart, unless that made more than MAX_CAPTURES. */
export const SPACING = { phone: 2.8, low: 2.8, medium: 2.4, high: 2.4, ultra: 2 } as const;
export const MAX_CAPTURES = 4096;
/** Per row in the atlases, and per draw list: six views each, of at most 256. */
export const COLUMNS = 42;

export interface VolumeGrid {
  /** The first capture. */
  min: [number, number, number];
  step: [number, number, number];
  count: [number, number, number];
  total: number;
}

/** Captures in the middle of equal cells that fill the box: none stands on its walls. */
export function gridFor(
  min: ArrayLike<number>,
  max: ArrayLike<number>,
  wanted: number,
): VolumeGrid {
  for (let spacing = wanted; ; spacing *= 1.1) {
    const grid: VolumeGrid = { min: [0, 0, 0], step: [0, 0, 0], count: [0, 0, 0], total: 1 };
    for (let c = 0; c < 3; c++) {
      const size = max[c]! - min[c]!;
      const count = Math.max(1, Math.round(size / spacing));
      grid.count[c] = count;
      grid.step[c] = size / count;
      grid.min[c] = min[c]! + size / count / 2;
      grid.total *= count;
    }
    if (grid.total <= MAX_CAPTURES) return grid;
  }
}
