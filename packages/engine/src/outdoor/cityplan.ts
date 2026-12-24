/** What the city's buffers and its levels of detail go by. Pure, so that it can be tested. */

/** Hands out ranges of 0..capacity, always the first that fits. */
export function createRanges(capacity: number) {
  // Free ranges, sorted: start, size, start, size ...
  const free = [0, capacity];
  let size = capacity;
  const join = (i: number): void => {
    if (i >= 2 && free[i] === free[i - 2]! + free[i - 1]!) {
      free[i - 1]! += free[i + 1]!;
      free.splice(i, 2);
      i -= 2;
    }
    if (i + 2 < free.length && free[i + 2] === free[i]! + free[i + 1]!) {
      free[i + 1]! += free[i + 3]!;
      free.splice(i + 2, 2);
    }
  };
  const give = (start: number, count: number): void => {
    let i = 0;
    while (i < free.length && free[i]! < start) i += 2;
    free.splice(i, 0, start, count);
    join(i);
  };
  return {
    /** The start of `count` free ones, -1 when there is no room. */
    take(count: number): number {
      for (let i = 0; i < free.length; i += 2) {
        if (free[i + 1]! < count) continue;
        const start = free[i]!;
        free[i]! += count;
        free[i + 1]! -= count;
        if (free[i + 1] === 0) free.splice(i, 2);
        return start;
      }
      return -1;
    },
    give,
    grow(to: number): void {
      const from = size;
      size = to;
      give(from, to - from);
    },
    get capacity(): number {
      return size;
    },
    /** Nothing at or after this is in use. */
    get end(): number {
      const n = free.length;
      return n > 0 && size === free[n - 2]! + free[n - 1]! ? free[n - 2]! : size;
    },
  };
}

/** Whether a box reaches into the half spaces of `frustumPlanes`. */
export function inside(planes: Float32Array, box: readonly number[]): boolean {
  for (let p = 0; p < 24; p += 4) {
    let far = planes[p + 3]!;
    for (let c = 0; c < 3; c++) {
      const n = planes[p + c]!;
      far += n * (n > 0 ? box[c + 3]! : box[c]!);
    }
    if (far < 0) return false;
  }
  return true;
}

/** The share of a range's end over which it blends, also in city.wgsl. */
export const BLEND = 0.1;

/** Mirrors `kept` in city.wgsl: whether a piece seen from `from` to `to` has a pixel `distance` away. */
export function fadeOf(distance: number, from: number, to: number, noise: number): boolean {
  const gone = (end: number): number =>
    Math.min(1, Math.max(0, (distance / end - (1 - BLEND)) / BLEND));
  return (from === 0 || noise < gone(from)) && noise >= gone(to);
}
