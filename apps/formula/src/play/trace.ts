/** What the player did along the lap: speed, feet and hands every ten metres, this lap against the best one before it. */
import { Car, CAR_STRIDE, lapOf, Own, OWN_AT, Word } from "@vektor/formula-wasm";

/** Metres from one place to the next. */
export const EVERY = 10;

export interface Lap {
  /** Seconds of the whole. */
  time: number;
  /** Per place: m/s; 1 throttle .. -1 brake; 1 right .. -1 left; seconds since the line. */
  readonly speed: Float32Array;
  readonly feet: Float32Array;
  readonly steer: Float32Array;
  readonly clock: Float32Array;
}
export interface Compared {
  readonly lap: Lap;
  /** The best of this session before it, if any. */
  readonly best: Lap | null;
}

const blank = (n: number): Lap => ({
  time: 0,
  speed: new Float32Array(n),
  feet: new Float32Array(n),
  steer: new Float32Array(n),
  clock: new Float32Array(n),
});

export interface Trace {
  /** Once a frame while the player drives. True: a whole lap is over, and `last` is new. */
  update(floats: Float32Array, words: Uint32Array): boolean;
  readonly last: Compared | null;
}

export function createTrace(length: number): Trace {
  const n = Math.ceil(length / EVERY);
  // The one being driven, the last, the best, and the best before the last one.
  let now = blank(n);
  const spare: Lap[] = [blank(n), blank(n), blank(n)];
  let best: Lap | null = null;
  let last: { lap: Lap; best: Lap | null } | null = null;
  /** Next place to fill, -1: this lap did not begin at the line. */
  let at = -1;
  let lapNumber = -1;
  let time = 0;

  const forget = (): void => {
    for (const it of [best, last?.lap, last?.best]) if (it && !spare.includes(it)) spare.push(it);
    best = last = null;
    at = -1;
  };

  return {
    get last() {
      return last;
    },
    update(floats, words) {
      const own = words[Word.own]!;
      const o = own * CAR_STRIDE;
      const lap = lapOf(words[Word.cars + own]!);
      const total = floats[OWN_AT + Own.time]!;
      let over = false;
      // The clock went back, or more than a lap went by: another session.
      if (total < time - 0.5 || lap < lapNumber || lap > lapNumber + 1) {
        forget();
        lapNumber = lap;
      }
      time = total;
      if (lap !== lapNumber) {
        lapNumber = lap;
        const took = floats[OWN_AT + Own.last]!;
        if (at >= n - 2 && took > 0) {
          for (; at < n; at++) copy(now, at);
          now.time = took;
          const before = last;
          last = { lap: now, best };
          // A lap over the edge of the road is no measure: the sim keeps it out of `best`, too.
          if (Math.abs(floats[OWN_AT + Own.best]! - took) < 1e-3) best = now;
          for (const it of [before?.lap, before?.best])
            if (it && it !== best && it !== last.best && !spare.includes(it)) spare.push(it);
          now = spare.pop() ?? blank(n);
          over = true;
        }
        at = 0;
      }
      if (at < 0) return over;
      const here = Math.min(n - 1, Math.floor(floats[o + Car.s]! / EVERY));
      // Just before the line the lap has begun already, or it was put back onto the road somewhere else.
      if (here > at + 30) {
        if (at > 0) at = -1;
        return over;
      }
      for (; at <= here; at++) {
        now.speed[at] = floats[o + Car.speed]!;
        now.feet[at] = floats[OWN_AT + Own.throttle]! - floats[OWN_AT + Own.brake]!;
        now.steer[at] = floats[OWN_AT + Own.steer]!;
        now.clock[at] = floats[OWN_AT + Own.lap]!;
      }
      return over;
    },
  };
}
const copy = (lap: Lap, i: number): void => {
  if (i < 1) return;
  for (const of of [lap.speed, lap.feet, lap.steer, lap.clock]) of[i] = of[i - 1]!;
};

/** Seconds behind the best lap at a place, negative ahead. */
export const behind = ({ lap, best }: Compared, i: number): number =>
  best ? lap.clock[i]! - best.clock[i]! : 0;

/** The stretch of 200 m in which most was lost (`way` 1) or won (-1): the place of its end, and the seconds. */
export function most(it: Compared, way: 1 | -1): { at: number; seconds: number } {
  const wide = 200 / EVERY;
  const found = { at: 0, seconds: 0 };
  for (let i = wide; i < it.lap.clock.length; i++) {
    const seconds = behind(it, i) - behind(it, i - wide);
    if (seconds * way > found.seconds * way) Object.assign(found, { at: i, seconds });
  }
  return found;
}
