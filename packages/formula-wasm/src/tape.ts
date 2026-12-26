/** A lap on tape: the ghost in a time trial, and the difference to the best lap anywhere on the road. */
import type { Sim } from "@vektor/shell";
import { Car, CAR_STRIDE, Flag, lapOf, Own, OWN_AT, Word } from "./index";

/** Of one entry: lap time, s, place, rotation, steering, speed. */
const STRIDE = 11;
/** Ten entries a second, at most four minutes. */
const EVERY = 0.1;
const MOST = 2400;
const MAGIC = 0x31504154;

export interface Tape {
  /** Lap time of the tape, 0 without one. */
  readonly time: number;
  /** Once per frame after `sim.view`: records the player's car and keeps a lap that is faster and counts. True when it was kept. */
  update(): boolean;
  /** Seconds that this lap is behind the taped one here, negative ahead; 0 without a tape. */
  readonly delta: number;
  /** Where the taped car was at a lap time: x, y, z, rotation (4), steering, speed. False without a tape or after its end. */
  at(time: number, out: Float32Array): boolean;
  /** To keep and to put back. `open` says whether it was a tape of this road. */
  save(): ArrayBuffer | null;
  open(tape: ArrayBuffer): boolean;
  clear(): void;
}

export function createTape(sim: Pick<Sim, "floats" | "words">, length: number): Tape {
  let kept = new Float32Array(MOST * STRIDE);
  let now = new Float32Array(MOST * STRIDE);
  let keptCount = 0;
  let count = 0;
  let time = 0;
  let lap = -1;
  let delta = 0;
  /** Begun at the start line, not somewhere on the way. */
  let whole = false;
  let cut = false;
  /** Where `delta` was last looked up: time only goes on within a lap. */
  let near = 0;

  const write = (at: number, seconds: number, s: number, car: number): void => {
    const { floats } = sim;
    const o = at * STRIDE;
    now[o] = seconds;
    now[o + 1] = s;
    for (let k = 0; k < 7; k++) now[o + 2 + k] = floats[car + Car.pos + k]!;
    now[o + 9] = floats[car + Car.steer]!;
    now[o + 10] = floats[car + Car.speed]!;
  };

  return {
    get time() {
      return time;
    },
    get delta() {
      return delta;
    },
    update() {
      const { floats, words } = sim;
      const own = words[Word.own]!;
      const car = own * CAR_STRIDE;
      const current = lapOf(words[Word.cars + own]!);
      const seconds = floats[OWN_AT + Own.lap]!;
      const s = floats[car + Car.s]!;
      let better = false;
      if (current !== lap || seconds < (count ? now[(count - 1) * STRIDE]! : 0) - 0.5) {
        const last = floats[OWN_AT + Own.last]!;
        if (whole && !cut && current === lap + 1 && last > 0 && (time === 0 || last < time)) {
          // The end of it lies on the line, not at the last entry before it.
          if (count < MOST) write(count++, last, length, car);
          [kept, now] = [now, kept];
          keptCount = count;
          time = last;
          better = true;
        }
        whole = current > 0 && seconds < 0.5;
        lap = current;
        count = near = 0;
        cut = false;
      }
      // Just over the line the lap may be new and the interpolated place still behind it.
      if (count < 5 && s > 0.5 * length) return better;
      cut ||= (words[Word.flags]! & Flag.cut) !== 0;
      if (count < MOST - 1 && (count === 0 || seconds >= now[(count - 1) * STRIDE]! + EVERY)) {
        write(count++, seconds, s, car);
      }
      if (keptCount > 1) {
        while (near < keptCount - 2 && kept[(near + 1) * STRIDE + 1]! <= s) near++;
        while (near > 0 && kept[near * STRIDE + 1]! > s) near--;
        const a = near * STRIDE;
        const b = a + STRIDE;
        const share = (s - kept[a + 1]!) / Math.max(0.01, kept[b + 1]! - kept[a + 1]!);
        delta = seconds - (kept[a]! + (kept[b]! - kept[a]!) * Math.min(1, share));
      } else delta = 0;
      return better;
    },
    at(at, out) {
      if (keptCount < 2 || at > time) return false;
      let low = 0;
      let high = keptCount - 1;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (kept[middle * STRIDE]! <= at) low = middle;
        else high = middle;
      }
      const a = low * STRIDE;
      const b = high * STRIDE;
      const t = Math.max(0, (at - kept[a]!) / Math.max(1e-3, kept[b]! - kept[a]!));
      let same = 0;
      for (let k = 5; k < 9; k++) same += kept[a + k]! * kept[b + k]!;
      for (let k = 0; k < 9; k++) {
        const sign = k > 2 && k < 7 && same < 0 ? -1 : 1;
        const from = kept[a + 2 + k]!;
        out[k] = from + (sign * kept[b + 2 + k]! - from) * t;
      }
      const long = Math.hypot(out[3]!, out[4]!, out[5]!, out[6]!) || 1;
      for (let k = 3; k < 7; k++) out[k]! /= long;
      return true;
    },
    save() {
      if (keptCount < 2) return null;
      const all = new ArrayBuffer(16 + keptCount * STRIDE * 4);
      const head = new DataView(all);
      head.setUint32(0, MAGIC, true);
      head.setFloat32(4, length, true);
      head.setFloat32(8, time, true);
      new Float32Array(all, 16).set(kept.subarray(0, keptCount * STRIDE));
      return all;
    },
    open(tape) {
      const entries = (tape.byteLength - 16) / 4 / STRIDE;
      if (!Number.isInteger(entries) || entries < 2 || entries > MOST) return false;
      const head = new DataView(tape);
      if (head.getUint32(0, true) !== MAGIC || Math.abs(head.getFloat32(4, true) - length) > 0.5) {
        return false;
      }
      kept.set(new Float32Array(tape, 16));
      keptCount = entries;
      time = head.getFloat32(8, true);
      near = 0;
      return true;
    },
    clear() {
      keptCount = 0;
      time = delta = 0;
    },
  };
}
