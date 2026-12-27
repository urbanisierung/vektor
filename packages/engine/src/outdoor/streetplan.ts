/**
 * Which pages of the painted ground are needed, and where they lie. The map is a quadtree of square pages: level 0
 * has PAGE texels of FINEST metres a side, each level twice as large. Pages live in slots of one texture; a table tells
 * the shader where (streets.wgsl).
 */
export const PAGE = 256;
/** Texels around a page that repeat its neighbours, for filtering. */
export const BORDER = 8;
export const FINEST = 1 / 16;
export const LEVELS = 12;
/** Entries a side of a level's part of the table; pages lie in it modulo this. */
export const TABLE = 64;
export const NONE = 0xffffffff;

/** Half the side of a city's world: its terrain's, which lies centred on the origin. */
export function worldHalf({
  side,
  spacing,
  min,
}: {
  side: number;
  spacing: number;
  min: readonly [number, number];
}): number {
  const half = ((side - 1) * spacing) / 2;
  if (min[0] !== -half || min[1] !== -half) {
    throw new Error(`a terrain with \`streets\` must be centred: \`min\` of ${-half}`);
  }
  return half;
}

export const pageSize = (level: number): number => PAGE * FINEST * 2 ** level;
export const entryOf = (slot: number, x: number, z: number): number =>
  (slot | (x << 8) | (z << 20)) >>> 0;
const placeOf = (level: number, x: number, z: number): number =>
  (level * TABLE + (z & (TABLE - 1))) * TABLE + (x & (TABLE - 1));

export interface PlanView {
  eye: ArrayLike<number>;
  /** Of the eye over the ground, metres. */
  height: number;
  /** `frustumPlanes`. */
  planes: Float32Array;
  /** Metres that a pixel covers at one metre. */
  pixel: number;
}
export interface Page {
  level: number;
  x: number;
  z: number;
  /** -1: not on the GPU. */
  slot: number;
}

/** Out of sight everything is kept this much coarser, for when the camera turns. */
const UNSEEN = 8;
/** The largest ratio of a footprint's sides that the sampler follows. */
export const STRETCH = 4;
/** Frames that a coarse page waits before it is painted again: its tiles arrive one after the other. */
const PATIENCE = 24;

export function createPages(slots: number, half: number, base = 1) {
  // The coarsest pages are always here: four at most, or a wide world fills a phone's slots with them alone.
  let coarsest = 9;
  while (coarsest < LEVELS - 1 && half > pageSize(coarsest)) coarsest++;
  const roots = Math.ceil((2 * half) / pageSize(coarsest));
  const table = new Uint32Array(LEVELS * TABLE * TABLE).fill(NONE);
  const pages = Array.from({ length: slots }, (_, slot) => ({
    slot,
    level: -1,
    x: 0,
    z: 0,
    used: -1,
    dirty: false,
    painted: 0,
  }));
  /** Places in the table that changed since they were sent. */
  const changed: number[] = [];
  const stack = new Int32Array(4 * LEVELS * 3 + roots * roots * 3);
  // Missing or dirty pages of this frame, most urgent first.
  const most = 64;
  const urgent = Array.from({ length: most }, () => ({
    level: 0,
    x: 0,
    z: 0,
    slot: -1,
    score: 0,
  }));
  let count = 0;
  let frame = 0;
  let bias = base;
  let wanted = 0;
  let missing = 0;

  const want = (level: number, x: number, z: number, slot: number, score: number): void => {
    if (count === most && score <= urgent[most - 1]!.score) return;
    let at = count < most ? count++ : most - 1;
    const entry = urgent[at]!;
    for (; at > 0 && urgent[at - 1]!.score < score; at--) urgent[at] = urgent[at - 1]!;
    urgent[at] = entry;
    entry.level = level;
    entry.x = x;
    entry.z = z;
    entry.slot = slot;
    entry.score = score;
  };
  const find = (level: number, x: number, z: number): number => {
    const entry = table[placeOf(level, x, z)]!;
    if (entry === NONE) return -1;
    const slot = entry & 0xff;
    return entryOf(slot, x, z) === entry ? slot : -1;
  };
  const drop = (slot: number): void => {
    const page = pages[slot]!;
    if (page.level < 0) return;
    const at = placeOf(page.level, page.x, page.z);
    if ((table[at]! & 0xff) === slot && table[at] !== NONE) {
      table[at] = NONE;
      changed.push(at);
    }
    page.level = -1;
  };

  return {
    table,
    changed,
    /** The shader must divide by the same. */
    get bias(): number {
      return bias;
    },
    get wanted(): number {
      return wanted;
    },
    get missing(): number {
      return missing;
    },
    /** Once per frame: what the view needs. Allocates nothing. */
    look({ eye, height, planes, pixel }: PlanView): void {
      frame++;
      count = wanted = missing = 0;
      const [ex, ey, ez] = [eye[0]!, eye[1]!, eye[2]!];
      const above = Math.max(height, 1.5);
      const floor = ey - above;
      let top = 0;
      for (let z = 0; z < roots; z++) {
        for (let x = 0; x < roots; x++) {
          stack[top++] = coarsest;
          stack[top++] = x;
          stack[top++] = z;
        }
      }
      while (top > 0) {
        const z = stack[--top]!;
        const x = stack[--top]!;
        const level = stack[--top]!;
        const size = pageSize(level);
        const x0 = x * size - half;
        const z0 = z * size - half;
        const dx = Math.max(x0 - ex, 0, ex - x0 - size);
        const dz = Math.max(z0 - ez, 0, ez - z0 - size);
        const away = Math.hypot(dx, dz, above);
        let seen = true;
        for (let p = 0; p < 24 && seen; p += 4) {
          const [a, b, c] = [planes[p]!, planes[p + 1]!, planes[p + 2]!];
          // Hills of 60 m around the ground below the eye.
          const far =
            a * (a > 0 ? x0 + size : x0) +
            c * (c > 0 ? z0 + size : z0) +
            b * (floor + (b > 0 ? 60 : -60));
          seen = far + planes[p + 3]! >= 0;
        }
        const across = away * pixel;
        const texel =
          Math.max(across, (across * away) / above / STRETCH) * bias * (seen ? 1 : UNSEEN);
        // The page above is fine enough here, and the shader reads it where this one is missing.
        if (level < coarsest && FINEST * 2 ** (level + 1) <= texel) continue;
        wanted++;
        const slot = find(level, x, z);
        const near = level * 1e6 - away;
        if (slot < 0) {
          missing++;
          want(level, x, z, -1, seen ? 2e7 + near : near);
        } else {
          const page = pages[slot]!;
          page.used = frame;
          if (page.dirty && (level < 7 || frame - page.painted >= PATIENCE))
            want(level, x, z, slot, seen ? 1e7 - near : -1e7 - near);
        }
        if (level === 0 || FINEST * 2 ** level <= texel) continue;
        for (let child = 0; child < 4; child++) {
          stack[top++] = level - 1;
          stack[top++] = x * 2 + (child & 1);
          stack[top++] = z * 2 + (child >> 1);
        }
      }
      if (wanted > slots * 0.95) bias = Math.min(bias * 1.06, base * 16);
      else if (wanted < slots * 0.7) bias = Math.max(bias / 1.02, base);
    },
    /** The n-th most urgent page to paint, with a slot of its own from now on. Null: nothing to do. */
    take(n: number): Readonly<Page> | null {
      if (n >= count) return null;
      const page = urgent[n]!;
      if (page.slot < 0) {
        let oldest = -1;
        let when = frame;
        for (const p of pages) {
          if (p.used >= when && p.level >= 0) continue;
          when = p.level < 0 ? -1 : p.used;
          oldest = p.slot;
          if (when < 0) break;
        }
        if (oldest < 0) return null; // all in use: the bias grows
        drop(oldest);
        const at = placeOf(page.level, page.x, page.z);
        // Another page may lie in the same place of the table, a whole table further on.
        if (table[at] !== NONE) drop(table[at]! & 0xff);
        const own = pages[oldest]!;
        own.level = page.level;
        own.x = page.x;
        own.z = page.z;
        own.used = frame;
        table[at] = entryOf(oldest, page.x, page.z);
        changed.push(at);
        page.slot = oldest;
      }
      const own = pages[page.slot]!;
      own.dirty = false;
      own.painted = frame;
      return page;
    },
    /** What lies in this box has changed. */
    touch(x0: number, z0: number, x1: number, z1: number): void {
      for (const page of pages) {
        if (page.level < 0) continue;
        const size = pageSize(page.level);
        const x = page.x * size - half;
        const z = page.z * size - half;
        if (x < x1 && x + size > x0 && z < z1 && z + size > z0) page.dirty = true;
      }
    },
  };
}

/** Places in one large buffer, first fit. */
export function createSpace(size: number) {
  // Free stretches in order: start, length.
  const free: { at: number; length: number }[] = [{ at: 0, length: size }];
  return {
    /** -1: no room. */
    take(length: number): number {
      const i = free.findIndex((f) => f.length >= length);
      if (i < 0) return -1;
      const f = free[i]!;
      const { at } = f;
      f.at += length;
      f.length -= length;
      if (f.length === 0) free.splice(i, 1);
      return at;
    },
    give(at: number, length: number): void {
      if (length === 0) return;
      let i = free.findIndex((f) => f.at > at);
      if (i < 0) i = free.length;
      const before = free[i - 1];
      const after = free[i];
      if (before && before.at + before.length === at) {
        before.length += length;
        if (after && after.at === at + length) {
          before.length += after.length;
          free.splice(i, 1);
        }
      } else if (after && after.at === at + length) {
        after.at = at;
        after.length += length;
      } else free.splice(i, 0, { at, length });
    },
    get largest(): number {
      return free.reduce((most, f) => Math.max(most, f.length), 0);
    },
  };
}

/** A copy of the coarse map with 129 for all water (1) that cannot be reached from the map's edge over water. */
export function markLakes(cover: Uint8Array, side: number): Uint8Array<ArrayBuffer> {
  const out = Uint8Array.from(cover, (kind) => (kind === 1 ? 129 : kind));
  const open: number[] = [];
  const visit = (at: number): void => {
    if (out[at] !== 129) return;
    out[at] = 1;
    open.push(at);
  };
  for (let i = 0; i < side; i++) {
    for (const at of [i, (side - 1) * side + i, i * side, i * side + side - 1]) visit(at);
  }
  for (let at = open.pop(); at !== undefined; at = open.pop()) {
    const x = at % side;
    for (let step = -1; step <= 1; step++) {
      if (x + step < 0 || x + step >= side) continue;
      visit(at + step);
      if (at >= side) visit(at + step - side);
      if (at < side * (side - 1)) visit(at + step + side);
    }
  }
  return out;
}
