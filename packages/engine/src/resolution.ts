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
const SHARP = 0.85; // up to here pixels are worth more than frames beyond 60 a second
const ROOMY = (0.9 * 1000) / 60; // milliseconds a frame may take there
/** On computers. They do not get warm, and one that is too coarse should not stay so for a minute. */
const QUICK_WINDOWS = 2;
const QUICK_UNTIMED = 4;
const QUICK_STEP = 0.1; // without GPU times
const FILL = 0.85; // of the budget, when GPU times say how many pixels fit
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

const down = (scale: number): number => Math.floor(scale * 20 + 1e-9) / 20;
const tidy = (scale: number): number => Math.round(scale * 100) / 100;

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
  const fastBudget = 0.9 * Math.min(Math.max(interval * 1000, 8.3), 16.7);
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
  let raisedFrom = 0;
  let guessed = false; // the last step up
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
      if (warms || guessed) hold = Math.min(hold * 2, LONGEST_HOLD);
      raisedAt = -Infinity;
      const fits = down(scale * Math.sqrt(budget / average));
      change(Math.max(raisedFrom, Math.min(fits, tidy(scale - STEP))));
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
    let wanted = down(scale * Math.sqrt(budget / average));
    if (timed) wanted = Math.max(wanted, Math.min(SHARP, down(scale * Math.sqrt(ROOMY / average))));
    const gentle = warms && clock > GENTLE_AFTER && triedFrom === 0 ? scale - GENTLE : 0;
    const to = Math.max(wanted, tidy(gentle), LOWEST);
    if (to >= scale) return;
    if (!timed && triedFrom === 0) {
      triedFrom = scale;
      triedAt = average;
    }
    change(to);
  };

  /** `easy`: GPU times say that there is much time left. */
  const raise = (average: number, budget: number, timed: boolean, easy: boolean): void => {
    raisedAt = clock;
    raisedFrom = scale;
    guessed = !easy;
    let to = tidy(scale + (warms || timed ? STEP : QUICK_STEP));
    if (easy && !warms) {
      const fits = down(scale * Math.sqrt((FILL * budget) / average));
      to = Math.max(to, scale < SHARP ? Math.min(fits, SHARP) : fits);
    }
    change(Math.min(start, to));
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
      const timedBudget = scale > SHARP ? fastBudget : ROOMY;
      const budget = timed ? timedBudget : untimedBudget;
      time = frames = gpuSum = 0;

      slow = average > budget ? slow + 1 : 0;
      if (slow > 0) {
        calm = 0;
        if (timed || slow >= UNTIMED_WINDOWS) lower(average, budget, timed);
        return;
      }
      triedFrom = 0;
      // The step beyond `SHARP` has to fit into the display's own time.
      const easy = timed && average < 0.7 * (scale < SHARP ? ROOMY : fastBudget);
      // A graphics card with little to do slows itself down, and then its times look long: a step up shows it.
      const maybe = timed ? !warms && scale < SHARP && average < 0.9 * budget : true;
      if (scale < start && (easy || maybe)) {
        const windows = easy
          ? warms
            ? CALM_WINDOWS
            : QUICK_WINDOWS
          : warms || timed
            ? CALM_UNTIMED
            : QUICK_UNTIMED;
        if (++calm < windows || clock < heldUntil) return;
        raise(average, scale < SHARP ? budget : fastBudget, timed, easy);
      } else {
        calm = 0;
      }
    },
  };
}
