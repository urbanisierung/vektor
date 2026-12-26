/** Notes what happens in a race, for the replay's bar and the director: who passed whom, who touched, who is out. */
import {
  Car,
  CAR_STRIDE,
  CARS,
  CueKind,
  has,
  Phase,
  Pit,
  pitOf,
  Status,
  Word,
} from "@vektor/formula-wasm";
import { Cue, CUE_STRIDE } from "@vektor/shell";
import type { Mark } from "./types";

const MOST = 160;
/** Seconds that a place has to be held, and after the start until places mean something. */
const HELD = 1;
const SORTED = 10;
/** m/s of a touch that is worth a look. */
const HARD = 5;
/** Metres: farther apart they did not fight. */
const NEAR = 60;

export interface Marks {
  readonly list: readonly Mark[];
  clear(): void;
  /** Once per frame that the sim went on. `cues` of them are new; `tell` hears of each at once. */
  update(
    time: number,
    sim: { floats: Float32Array; words: Uint32Array; cues: Float32Array },
    cues: number,
    tell: (car: number, strength: number) => void,
  ): void;
}

export function createMarks(length: number): Marks {
  const list: Mark[] = [];
  /** By car: the order as far as it is settled, and since when the car ahead was another one. */
  const settled = new Int8Array(CARS);
  const since = new Float64Array(CARS);
  let begun = false;
  /** Seconds since the lights went out, and the time of the last frame. */
  let racing = 0;
  let before = 0;
  let finished = false;

  const add = (mark: Mark): void => {
    if (list.length < MOST) list.push(mark);
  };
  return {
    list,
    clear() {
      list.length = 0;
      begun = finished = false;
      racing = 0;
    },
    update(time, { floats, words, cues: all }, cues, tell) {
      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const [kind, car, strength] = [
          all[o + Cue.kind]!,
          all[o + Cue.seat]!,
          all[o + Cue.strength]!,
        ];
        if (kind === CueKind.hit && strength > 2) {
          tell(car, Math.min(1, strength / 12));
          if (strength < HARD) continue;
          const c = car * CAR_STRIDE;
          let other = -1;
          let least = 7;
          for (let k = 0; k < words[Word.count]!; k++) {
            const q = k * CAR_STRIDE;
            const away = Math.hypot(floats[q]! - floats[c]!, floats[q + 2]! - floats[c + 2]!);
            if (k !== car && away < least) {
              least = away;
              other = k;
            }
          }
          const last = list.findLast((m) => m.kind === "hit");
          // Both are told of the same one.
          if (last && time - last.time < 1 && (last.car === car || last.other === car)) continue;
          add({ time, kind: "hit", car, other });
        } else if (kind === CueKind.out) {
          tell(car, 1);
          add({ time, kind: "out", car, other: -1 });
        } else if (kind === CueKind.box) add({ time, kind: "stop", car, other: -1 });
        else if (kind === CueKind.pit) tell(car, 0.8);
        else if (kind === CueKind.fastest && racing > 30)
          add({ time, kind: "fastest", car, other: -1 });
      }
      const phase = words[Word.phase]!;
      if (phase !== Phase.race && phase !== Phase.finished) return;
      racing += begun ? time - before : 0;
      before = time;
      const count = words[Word.count]!;
      const first = words[Word.order]!;
      if (!finished && has(words[Word.status + first]!, Status.done)) {
        finished = true;
        add({ time, kind: "flag", car: first, other: -1 });
      }
      if (!begun || racing < SORTED) {
        begun = true;
        for (let p = 0; p < count; p++) settled[p] = words[Word.order + p]!;
        return;
      }
      for (let p = 0; p + 1 < count; p++) {
        const [now, then] = [words[Word.order + p]!, settled[p]!];
        if (now === then) {
          since[p] = 0;
          continue;
        }
        if (since[p] === 0) since[p] = time;
        if (time - since[p]! < HELD) continue;
        // `now` holds the place that `then` had.
        const [a, b] = [now * CAR_STRIDE, then * CAR_STRIDE];
        let away = Math.abs(floats[a + Car.s]! - floats[b + Car.s]!);
        away = Math.min(away, length - away);
        const [ours, theirs] = [words[Word.status + now]!, words[Word.status + then]!];
        const racingBoth =
          pitOf(ours) < Pit.in && pitOf(theirs) < Pit.in && !has(theirs, Status.out);
        if (racingBoth && away < NEAR && settled.subarray(p).indexOf(now) > 0) {
          add({ time: since[p]!, kind: "pass", car: now, other: then });
          tell(now, 0.35);
        }
        // The one who passed moves up, all between move down.
        const from = settled.indexOf(now, p);
        if (from > p) settled.copyWithin(p + 1, p, from);
        settled[p] = now;
        since[p] = 0;
      }
    },
  };
}
