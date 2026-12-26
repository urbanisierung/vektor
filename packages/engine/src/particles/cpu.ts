/** CPU side of the particles and skid marks: plain arrays and counters, no GPU. */

export const MAX_EMISSIONS = 256;
/** Per emission: position, first; velocity, count; kind, and three free ones. */
export const EMISSION_FLOATS = 12;
export const MAX_SPAWN = 4096;
/** Longest life per particle kind in seconds; sim.wgsl stays within it. */
export const MAX_LIFE = [4, 1.4, 1.1] as const;

/**
 * Collects one frame of emissions and places them in the particle ring. `count`, `total`, `start` and
 * `highWater` describe the last `flush`, except `count` and `total`, which grow while collecting.
 */
export function createEmitQueue(
  capacity: number,
  random: () => number = Math.random,
  lives: ArrayLike<number> = MAX_LIFE,
  most = MAX_EMISSIONS,
) {
  const data = new Float32Array(most * EMISSION_FLOATS);
  const words = new Uint32Array(data.buffer);
  const budget = Math.min(capacity, MAX_SPAWN);
  let head = 0;
  let expiry = 0;
  let longest = 0;
  let pending = false;

  const queue = {
    data,
    count: 0,
    total: 0,
    /** Ring slot of the first spawned particle. */
    start: 0,
    /** Slots to simulate, zero when nothing lives. */
    highWater: 0,

    /** `a` and `b` go into the free places. */
    emit(
      kind: number,
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      amount: number,
      a = 0,
      b = 0,
    ): void {
      if (!pending) {
        queue.count = queue.total = 0;
        pending = true;
      }
      if (queue.count >= most || !(amount > 0)) return;
      let n = Math.floor(amount);
      if (random() < amount - n) n++;
      n = Math.min(n, budget - queue.total);
      if (n <= 0) return;
      const o = queue.count * EMISSION_FLOATS;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = z;
      words[o + 3] = queue.total;
      data[o + 4] = vx;
      data[o + 5] = vy;
      data[o + 6] = vz;
      words[o + 7] = n;
      words[o + 8] = kind;
      data[o + 9] = a;
      data[o + 10] = b;
      queue.count++;
      queue.total += n;
      longest = Math.max(longest, lives[kind]!);
    },

    /** Forgets what was collected since the last `flush`: its frame is never drawn. */
    drop(): void {
      queue.count = queue.total = 0;
      pending = false;
      longest = 0;
    },

    /** Call once per frame. The records stay readable until the next `emit`. */
    flush(time: number): void {
      if (!pending) queue.count = queue.total = 0;
      pending = false;
      if (queue.total === 0) {
        if (time > expiry) head = queue.highWater = 0;
        queue.start = head;
        return;
      }
      if (time > expiry) head = queue.highWater = 0;
      queue.start = head;
      queue.highWater = Math.min(capacity, Math.max(queue.highWater, head + queue.total));
      head = (head + queue.total) % capacity;
      expiry = Math.max(expiry, time + longest);
      longest = 0;
    },
  };
  return queue;
}

export const SKID_SEGMENTS = 4096;
/** Per segment: a, strength; b, strength; side at a, side at b; when it begins to fade, u at a, u at b. */
export const SEGMENT_FLOATS = 16;
export const SKID_HOLD = 30;
export const SKID_FADE = 4;
const WHEELS = 128;
const MIN_STEP = 0.12;
const MAX_STEP = 12;
const HALF_WIDTH = 0.13;

/** Skid ribbons of all wheels in one ring of segments. */
export function createSkids() {
  const data = new Float32Array(SKID_SEGMENTS * SEGMENT_FLOATS);
  // Per wheel: last point, strength, side xz, distance, state (0 lifted, 1 one point, 2 has side).
  const wheels = new Float32Array(WHEELS * 8);
  let last = -Infinity;

  const skids = {
    data,
    head: 0,
    count: 0,
    dirtyStart: 0,
    dirtyCount: 0,

    /** Metres: `half` of its width, `least` between two points. `hold`: seconds that it stays. */
    add(
      wheel: number,
      x: number,
      y: number,
      z: number,
      strength: number,
      time: number,
      half = HALF_WIDTH,
      least = MIN_STEP,
      hold = SKID_HOLD,
    ): void {
      if (wheel < 0 || wheel >= WHEELS) return;
      const w = wheel * 8;
      if (!(strength > 0)) {
        wheels[w + 7] = 0;
        return;
      }
      const px = wheels[w] ?? 0;
      const py = wheels[w + 1] ?? 0;
      const pz = wheels[w + 2] ?? 0;
      const state = wheels[w + 7] ?? 0;
      const dx = x - px;
      const dz = z - pz;
      const step = Math.hypot(dx, y - py, dz);
      const flat = Math.hypot(dx, dz);
      if (state > 0 && step < least) return;
      const s = Math.min(strength, 1);
      if (state === 0 || step > MAX_STEP || flat === 0) {
        wheels[w] = x;
        wheels[w + 1] = y;
        wheels[w + 2] = z;
        wheels[w + 3] = s;
        wheels[w + 6] = 0;
        wheels[w + 7] = 1;
        return;
      }
      const sx = (-dz / flat) * half;
      const sz = (dx / flat) * half;
      const u = wheels[w + 6] ?? 0;
      const o = skids.head * SEGMENT_FLOATS;
      data[o] = px;
      data[o + 1] = py;
      data[o + 2] = pz;
      data[o + 3] = wheels[w + 3] ?? 0;
      data[o + 4] = x;
      data[o + 5] = y;
      data[o + 6] = z;
      data[o + 7] = s;
      data[o + 8] = state === 2 ? (wheels[w + 4] ?? 0) : sx;
      data[o + 9] = state === 2 ? (wheels[w + 5] ?? 0) : sz;
      data[o + 10] = sx;
      data[o + 11] = sz;
      data[o + 12] = time + hold;
      data[o + 13] = u;
      data[o + 14] = u + step;
      wheels[w] = x;
      wheels[w + 1] = y;
      wheels[w + 2] = z;
      wheels[w + 3] = s;
      wheels[w + 4] = sx;
      wheels[w + 5] = sz;
      wheels[w + 6] = u + step;
      wheels[w + 7] = 2;
      if (skids.dirtyCount === 0) skids.dirtyStart = skids.head;
      skids.dirtyCount = Math.min(SKID_SEGMENTS, skids.dirtyCount + 1);
      skids.head = (skids.head + 1) % SKID_SEGMENTS;
      skids.count = Math.min(SKID_SEGMENTS, skids.count + 1);
      last = Math.max(last, time + hold);
    },

    /** Marks the dirty range as sent to the GPU. */
    uploaded(): void {
      skids.dirtyCount = 0;
    },

    /** Segments to draw at `time`; forgets everything once all of it has faded. */
    visible(time: number): number {
      if (skids.count > 0 && time > last + SKID_FADE) {
        skids.count = skids.head = skids.dirtyCount = 0;
        last = -Infinity;
      }
      return skids.count;
    },
  };
  return skids;
}

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

const value = (x: number, y: number, period: number, seed: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const at = (dx: number, dy: number): number => hash((ix + dx) % period, (iy + dy) % period, seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * ux;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * ux;
  return top + (bottom - top) * uy;
};

/** Tileable RGBA noise: fractal density in r, its slope in g and b, a second field in a. */
export function createNoise(size: number): Uint8Array<ArrayBuffer> {
  const fbm = (x: number, y: number, seed: number): number => {
    let sum = 0;
    let amplitude = 0.5;
    for (let period = 4; period <= 32; period *= 2) {
      sum += amplitude * value((x / size) * period, (y / size) * period, period, seed + period);
      amplitude *= 0.55;
    }
    return sum;
  };
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) field[y * size + x] = fbm(x, y, 1);
  }
  const height = (x: number, y: number): number =>
    field[((y + size) % size) * size + ((x + size) % size)] ?? 0;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      // Stretch the contrast around the mean of the octaves.
      out[o] = byte((height(x, y) - 0.52) * 1.7 + 0.5);
      out[o + 1] = byte((height(x - 2, y) - height(x + 2, y)) * 3 + 0.5);
      out[o + 2] = byte((height(x, y - 2) - height(x, y + 2)) * 3 + 0.5);
      out[o + 3] = byte(fbm(x, y, 99));
    }
  }
  return out;
}
