/** Dynamic resolution: lowers the render scale when the GPU misses the display, raises it back. */

const WARM_UP = 2; // seconds of shader compilation
const LONG = 0.1; // a frame this long was a hidden tab...
const LONG_RUN = 3; // ...unless there are this many in a row
const WINDOW = 1;
const SETTLE = 0.5; // after a change
const CALM_WINDOWS = 3;
const REGRET = 5; // a step down this soon after a step up
const HOLD = 30; // ...stops the next step up for this long
const LOWEST = 0.5;
const UNTIMED_BUDGET = 1000 / 50;
const UNTIMED_WINDOWS = 2; // frame times also show hitches that are not the GPU's

export const median = (values: readonly number[]): number =>
  values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;

const next = (): Promise<number> => new Promise(requestAnimationFrame);

/** Seconds between two frames of an idle page. Ask before drawing: a busy GPU stretches them. */
export async function displayInterval(): Promise<number> {
  const intervals: number[] = [];
  let last = await next();
  while (intervals.length < 11) {
    const now = await next();
    intervals.push((now - last) / 1000);
    last = now;
  }
  return median(intervals);
}

/**
 * `start` is the most it ever uses, `interval` the display's. `update` once per frame; it does not
 * allocate.
 */
export function createResolution(start: number, set: (scale: number) => void, interval: number) {
  const timedBudget = 0.9 * Math.min(Math.max(interval * 1000, 8.3), 16.7);
  let long = 0; // frames in a row
  let slow = 0; // windows in a row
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
      long = dt >= LONG ? long + 1 : 0;
      if (long > 0 && long < LONG_RUN) return;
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
      const budget = timed ? timedBudget : UNTIMED_BUDGET;
      time = frames = gpuSum = 0;

      slow = average > budget ? slow + 1 : 0;
      if (slow > 0) {
        calm = 0;
        if (!timed && slow < UNTIMED_WINDOWS) return;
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
