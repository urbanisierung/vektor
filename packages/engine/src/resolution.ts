/**
 * Dynamic resolution: lowers the render scale when the GPU misses the display, raises it back. Without GPU times (some
 * browsers have none) it sees only how often frames come, and a phone that saves power shows 30 a second on purpose. So
 * it tries: if fewer pixels do not help, they were not the reason, and it takes them back.
 */
import { isPhone } from "./phone";

const WARM_UP = 2; // seconds of shader compilation
const LONG = 0.1; // a frame this long was a hidden tab...
const LONG_RUN = 3; // ...unless there are this many in a row
const WINDOW = 1;
const SETTLE = 0.5; // after a change
const CALM_WINDOWS = 3;
const CALM_UNTIMED = 8; // a step up is a guess then
const REGRET = 5; // a step down this soon after a step up
const HOLD = 30; // ...stops the next step up for this long, twice as long each time...
const LONGEST_HOLD = 300; // ...up to this: a warm phone stays warm for minutes
const LOWEST = 0.5;
const STEP = 0.05;
const UNTIMED_BUDGET = 1000 / 50;
const PATIENCE = 1.2; // frames may come this much later than the display allows
const HELPED = 0.93; // fewer pixels made frames this much shorter, or they were not the reason
const GENTLE_AFTER = 20; // seconds; later the GPU slows down because it is warm...
const GENTLE = 0.1; // ...and one step takes at most this much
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

/** A phone whose display shows more than 100 frames a second draws half of them: more only makes it warm. */
const PHONE_FRAME = 1000 / 60 - 3;
const FAST_BEAT = 10;

/** Ask at every animation frame, from `start` on, whether to draw it. Does not allocate. */
export function createFrameCap(phone: boolean, start: number): (now: number) => boolean {
  let drawn = start;
  let called = start;
  let beat = 1000 / 60; // the display's own time between frames
  return (now) => {
    beat += (Math.min(now - called, 50) - beat) * 0.05;
    called = now;
    if (phone && beat < FAST_BEAT && now - drawn < PHONE_FRAME) return false;
    drawn = now;
    return true;
  };
}

/**
 * `start` is the most it ever uses, `interval` the display's. `update` once per frame; it does not
 * allocate. `warms`: the GPU slows down when it was busy for long, so steps are small and seldom. `first`: the scale it
 * begins with, where a weak GPU is known; the caller sets it.
 */
export function createResolution(
  start: number,
  set: (scale: number) => void,
  interval: number,
  warms = isPhone(),
  first = start,
) {
  const timedBudget = 0.9 * Math.min(Math.max(interval * 1000, 8.3), 16.7);
  let untimedBudget = Math.max(UNTIMED_BUDGET, PATIENCE * Math.min(interval * 1000, 1000 / 30));
  let long = 0; // frames in a row
  let slow = 0; // windows in a row
  let clock = 0;
  let scale = Math.min(first, start);
  let time = 0; // of the current window
  let frames = 0;
  let gpuSum = 0;
  let calm = 0;
  let skip = 0;
  let raisedAt = -Infinity;
  let heldUntil = 0;
  let hold = HOLD;
  let triedFrom = 0; // the scale before the first of these steps down without GPU times, 0 for none
  let triedAt = 0; // milliseconds a frame took then
  let ms = 0; // of this frame
  const add = (value: number): void => {
    ms += value;
  };
  const change = (to: number): void => {
    scale = to;
    calm = slow = 0;
    skip = SETTLE;
    set(scale);
  };
  const lower = (average: number, budget: number, timed: boolean): void => {
    if (clock - raisedAt <= REGRET) {
      // The step up was too much, no more is known.
      heldUntil = clock + hold;
      if (warms) hold = Math.min(hold * 2, LONGEST_HOLD);
      raisedAt = -Infinity;
      change(Math.round((scale - STEP) * 100) / 100);
      return;
    }
    if (!timed && scale <= LOWEST) {
      if (triedFrom === 0 || average < HELPED * triedAt) return;
      // Fewer pixels changed nothing: it is the display or the main thread.
      untimedBudget = PATIENCE * average;
      const from = triedFrom;
      triedFrom = 0;
      change(from);
      return;
    }
    const wanted = Math.floor(scale * Math.sqrt(budget / average) * 20 + 1e-9) / 20;
    const gentle = warms && clock > GENTLE_AFTER && triedFrom === 0 ? scale - GENTLE : 0;
    const to = Math.max(wanted, Math.round(gentle * 100) / 100, LOWEST);
    if (to >= scale) return;
    if (!timed && triedFrom === 0) {
      triedFrom = scale;
      triedAt = average;
    }
    change(to);
  };

  return {
    /**
     * `dt` in seconds, `gpu` the milliseconds per pass, empty without GPU timing. `span`: from the first pass to the last,
     * where the passes overlap, as on phones.
     */
    update(dt: number, gpu: ReadonlyMap<string, number>, span = Infinity): void {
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
      gpuSum += span > 0 ? Math.min(ms, span) : ms;
      if (time < WINDOW) return;

      const timed = gpuSum > 0; // some report zeros
      const average = timed ? gpuSum / frames : (time / frames) * 1000;
      // Frames come faster than the display was thought to show them: it no longer saves power.
      if (!timed && average < untimedBudget / PATIENCE / 1.5)
        untimedBudget = Math.max(UNTIMED_BUDGET, PATIENCE * average);
      const budget = timed ? timedBudget : untimedBudget;
      time = frames = gpuSum = 0;

      slow = average > budget ? slow + 1 : 0;
      if (slow > 0) {
        calm = 0;
        if (timed || slow >= UNTIMED_WINDOWS) lower(average, budget, timed);
        return;
      }
      triedFrom = 0;
      if (scale < start && (!timed || average < 0.7 * budget)) {
        if (++calm < (timed ? CALM_WINDOWS : CALM_UNTIMED) || clock < heldUntil) return;
        raisedAt = clock;
        change(Math.min(start, Math.round((scale + STEP) * 100) / 100));
      } else {
        calm = 0;
      }
    },
  };
}
