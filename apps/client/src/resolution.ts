/** Dynamic resolution: lowers the render scale when the GPU misses the display, raises it back. */

const WARM_UP = 2; // seconds of shader compilation
const HIDDEN = 0.1; // a frame this long was a hidden tab
const WINDOW = 1;
const SETTLE = 0.5; // after a change
const CALM_WINDOWS = 3;
const REGRET = 5; // a step down this soon after a step up
const HOLD = 30; // ...stops the next step up for this long
const LOWEST = 0.5;
const UNTIMED_BUDGET = 1000 / 50;
const BUCKETS = 10; // the last second, for the shortest frame

/** `start` is the most it ever uses. `update` once per frame; it does not allocate. */
export function createResolution(start: number, set: (scale: number) => void) {
  const shortest = new Float64Array(BUCKETS).fill(Infinity);
  let bucket = 0; // counts tenths of a second
  let clock = 0;
  let scale = start;
  let time = 0; // of the current window
  let frames = 0;
  let gpuSum = 0;
  let calm = 0;
  let skip = 0;
  let raisedAt = -Infinity;
  let heldUntil = 0;
  let ms = 0; // of this frame
  const add = (value: number): void => {
    ms += value;
  };
  const change = (to: number): void => {
    scale = to;
    calm = 0;
    skip = SETTLE;
    set(scale);
  };

  return {
    /** `dt` in seconds, `gpu` the milliseconds per pass, empty without GPU timing. */
    update(dt: number, gpu: ReadonlyMap<string, number>): void {
      clock += dt;
      if (dt >= HIDDEN) return;
      const now = Math.floor(clock * BUCKETS);
      for (let i = Math.max(bucket + 1, now - BUCKETS + 1); i <= now; i++)
        shortest[i % BUCKETS] = Infinity;
      bucket = now;
      shortest[now % BUCKETS] = Math.min(shortest[now % BUCKETS]!, dt);
      if (clock <= WARM_UP) return;
      if (skip > 0) {
        skip -= dt;
        return;
      }
      ms = 0;
      gpu.forEach(add);
      time += dt;
      frames++;
      gpuSum += ms;
      if (time < WINDOW) return;

      const timed = gpu.size > 0;
      const average = timed ? gpuSum / frames : (time / frames) * 1000;
      let interval = Infinity;
      for (let i = 0; i < BUCKETS; i++) interval = Math.min(interval, shortest[i]!);
      const budget = timed ? 0.9 * Math.min(Math.max(interval * 1000, 8.3), 16.7) : UNTIMED_BUDGET;
      time = frames = gpuSum = 0;

      if (average > budget) {
        calm = 0;
        const lower = Math.floor(scale * Math.sqrt(budget / average) * 20 + 1e-9) / 20;
        const to = Math.max(lower, LOWEST);
        if (to >= scale) return;
        if (clock - raisedAt <= REGRET) heldUntil = clock + HOLD;
        change(to);
      } else if (timed && average < 0.7 * budget && scale < start) {
        if (++calm < CALM_WINDOWS || clock < heldUntil) return;
        raisedAt = clock;
        change(Math.min(start, Math.round((scale + 0.05) * 100) / 100));
      } else {
        calm = 0;
      }
    },
  };
}
