/**
 * What the cars did, for replays: no picture and no second sim. The last 30 s finely, the whole session coarser; `read` puts any
 * moment back into the sim's floats and words, and every part draws it as if it happened now.
 */
import { Car, CAR_STRIDE, CARS, Own, OWN_AT, Pit, pitOf, Word } from "@vektor/formula-wasm";

/** Words of a car on the tape, and of what is there once: race time, lap time, `HEAD`. */
const CAR_WORDS = 12;
const HEAD = [
  Word.phase,
  Word.count,
  Word.own,
  Word.laps,
  Word.yellow,
  Word.green,
  Word.course,
  Word.fastest,
  Word.session,
  Word.lights,
] as const;
const FRAME = CARS * CAR_WORDS + HEAD.length + 2;
/** Seconds and pictures a second. */
const RECENT = { seconds: 30, rate: 30 } as const;
/** The whole session: begins at so many a second, and halves them whenever the tape is full. */
const WHOLE = { rate: 10, frames: 7400 } as const;
/** Faster than any car, m/s: farther apart, it was put there. */
const JUMP = 130;
const FAR = 2097.152;

const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;
/** `v` of 0..`most` as a number of `bits`. */
const pack = (v: number, most: number, bits: number): number => {
  const top = 2 ** bits - 1;
  return Math.round(clamp(v / most, 0, 1) * top);
};
const unpack = (n: number, most: number, bits: number): number =>
  ((n & (2 ** bits - 1)) * most) / (2 ** bits - 1);

/** All bits of `Status`, and the water above them. */
const STATUS = 0x7ffffff;
const WATER = 27;
/** Bar: less is a puncture. And what a tyre has that is whole. */
const [EMPTY, WHOLE_AIR] = [0.3, 1.6];
/** Slip along the road at the peak of the grip, `Tyre::peak` of crates/racing/src/sheet.rs: for `Car.along`. */
const PEAK = 0.09;

const standing = (status: number): boolean => pitOf(status) === Pit.standing;

function write(out: Uint32Array, at: number, floats: Float32Array, words: Uint32Array): void {
  let o = at;
  for (let car = 0; car < CARS; car++, o += CAR_WORDS) {
    const f = car * CAR_STRIDE;
    const n = (k: number): number => floats[f + k]!;
    const [x, y, z] = [
      Math.round(clamp(n(0) + FAR, 0, 2 * FAR - 0.001) * 1000),
      Math.round(clamp(n(1) + 500, 0, 1048) * 1000),
      Math.round(clamp(n(2) + FAR, 0, 2 * FAR - 0.001) * 1000),
    ];
    out[o] = x | (z << 22);
    out[o + 1] = (z >>> 10) | (y << 12);
    // Of the four numbers of a rotation the largest follows from the others.
    let most = 0;
    for (let k = 1; k < 4; k++)
      if (Math.abs(n(Car.rot + k)) > Math.abs(n(Car.rot + most))) most = k;
    const sign = n(Car.rot + most) < 0 ? -1 : 1;
    let [a, b, c] = [0, 0, 0];
    for (let k = 0, i = 0; k < 4; k++) {
      if (k === most) continue;
      const v = pack(n(Car.rot + k) * sign + Math.SQRT1_2, Math.SQRT2, 15);
      if (i === 0) a = v;
      else if (i === 1) b = v;
      else c = v;
      i++;
    }
    out[o + 2] = a | (b << 15) | (most << 30);
    out[o + 3] = c | (Math.round(clamp(n(Car.s) * 8, 0, 65535)) << 16);
    let [press, wheels] = [0, 0];
    const speed = Math.max(1, Math.abs(n(Car.speed)) / 0.355);
    for (let w = 0; w < 4; w++) {
      press |= (Math.round(clamp(n(Car.press + w) * 1000, -127, 127)) & 255) << (w * 8);
      wheels |= pack(n(Car.spin + w) / speed, 1.5, 4) << (w * 4);
      wheels |= pack(n(Car.slip + w), 2, 4) << (16 + w * 4);
    }
    out[o + 4] = press;
    // The wheels of a car at its box stand still: how long it has stood and what it waits for take their place.
    if (standing(words[Word.status + car]!))
      wheels =
        Math.round(clamp(n(Car.stood) * 256, 0, 65535)) |
        (Math.round(clamp(n(Car.penalty) * 8, 0, 65535)) << 16);
    out[o + 5] = wheels;
    out[o + 6] =
      (Math.round(clamp(n(Car.steer) * 250, -127, 127)) & 255) |
      (Math.round(clamp(n(Car.rpm) / 60, 0, 255)) << 8) |
      (pack(n(Car.throttle), 1, 4) << 16) |
      (pack(n(Car.brake), 1, 4) << 20) |
      (pack(n(Car.wings), 1, 4) << 24) |
      (pack(n(Car.flow) + 1, 2, 4) << 28);
    out[o + 7] = words[Word.cars + car]!;
    out[o + 8] = (words[Word.status + car]! & STATUS) | (pack(n(Car.water), 1, 4) << WATER);
    out[o + 9] =
      (Math.round(clamp(n(Car.d) * 100, -32767, 32767)) & 0xffff) |
      (pack(n(Car.floor), 1, 4) << 16) |
      (pack(n(Car.aero), 1, 4) << 20) |
      (pack(n(Car.discs), 1200, 4) << 24) |
      (pack(n(Car.discs + 1), 1200, 4) << 28);
    let [worn, dirt] = [pack(n(Car.turbo), 1, 4) << 28, pack(n(Car.bent) + 1, 2, 4) << 12];
    dirt |= (pack(n(Car.under), 1, 4) << 16) | (pack(n(Car.align) + 1, 2, 5) << 20);
    for (let w = 0; w < 4; w++) {
      worn |= pack(n(Car.worn + w), 1, 4) << (w * 4);
      worn |= pack(n(Car.flat + w), 1, 3) << (16 + w * 3);
      dirt |= pack(n(Car.dirt + w), 1, 3) << (w * 3);
      if (n(Car.air + w) < EMPTY) dirt |= 1 << (25 + w);
    }
    out[o + 10] = worn;
    out[o + 11] = dirt;
  }
  for (const word of HEAD) out[o++] = words[word]!;
  out[o++] = Math.round(floats[OWN_AT + Own.time]! * 1000);
  out[o] = Math.round(floats[OWN_AT + Own.lap]! * 1000);
}

const X = (w: Uint32Array, o: number): number => (w[o]! & 0x3fffff) / 1000 - FAR;
const Y = (w: Uint32Array, o: number): number => (w[o + 1]! >>> 12) / 1000 - 500;
const Z = (w: Uint32Array, o: number): number =>
  ((w[o]! >>> 22) | ((w[o + 1]! & 0xfff) << 10)) / 1000 - FAR;
const AXES = [X, Y, Z] as const;
function rotation(w: Uint32Array, o: number, out: Float64Array): void {
  const most = w[o + 2]! >>> 30;
  let square = 0;
  for (let k = 0, i = 0; k < 4; k++) {
    if (k === most) continue;
    const bits = i === 0 ? w[o + 2]! : i === 1 ? w[o + 2]! >>> 15 : w[o + 3]!;
    const v = unpack(bits, Math.SQRT2, 15) - Math.SQRT1_2;
    out[k] = v;
    square += v * v;
    i++;
  }
  out[most] = Math.sqrt(Math.max(0, 1 - square));
}
const small = (word: number, shift: number): number => (word << (24 - shift)) >> 24;

/** Pictures in the order of time; a ring, or a tape that gets coarser. */
interface Reel {
  readonly data: Uint32Array;
  readonly times: Float64Array;
  first: number;
  count: number;
  every: number;
}
const reel = (frames: number, rate: number): Reel => ({
  data: new Uint32Array(frames * FRAME),
  times: new Float64Array(frames),
  first: 0,
  count: 0,
  every: 1 / rate,
});

const slot = (r: Reel, i: number): number => (r.first + i) % r.times.length;
const thin = (r: Reel): void => {
  let n = 0;
  for (let i = 0; i < r.count; i += 2, n++) {
    r.data.copyWithin(n * FRAME, i * FRAME, (i + 1) * FRAME);
    r.times[n] = r.times[i]!;
  }
  r.count = n;
  r.every *= 2;
};

export interface Tape {
  /** Once per frame that the sim went on, after its view, with the seconds passed. */
  record(dt: number, floats: Float32Array, words: Uint32Array): void;
  clear(): void;
  /** Seconds since `clear`: now. Tapes hold everything from 0. */
  readonly to: number;
  /** Writes that moment. What is not on the tape stays as it is: gaps, forecasts, fuel for the display. */
  read(time: number, floats: Float32Array, words: Uint32Array): void;
  readonly bytes: number;
}

export function createTape(): Tape {
  const recent = reel(RECENT.seconds * RECENT.rate + 1, RECENT.rate);
  const whole = reel(WHOLE.frames, WHOLE.rate);
  let now = 0;

  const due = (r: Reel): boolean =>
    r.count === 0 || now >= r.times[slot(r, r.count - 1)]! + r.every - 1e-4;
  const keep = (r: Reel, floats: Float32Array, words: Uint32Array): void => {
    if (r.count === r.times.length) r.first = (r.first + 1) % r.times.length;
    else r.count++;
    const at = slot(r, r.count - 1);
    r.times[at] = now;
    write(r.data, at * FRAME, floats, words);
  };

  /** The rotations before and after. */
  const [p, q] = [new Float64Array(4), new Float64Array(4)];

  return {
    get to() {
      return now;
    },
    bytes: recent.data.byteLength + whole.data.byteLength,
    clear() {
      now = 0;
      recent.first = recent.count = whole.count = 0;
      whole.every = 1 / WHOLE.rate;
    },
    record(dt, floats, words) {
      if (whole.count) now += dt;
      if (due(recent)) keep(recent, floats, words);
      if (!due(whole)) return;
      if (whole.count === WHOLE.frames) thin(whole);
      keep(whole, floats, words);
    },
    read(time, floats, words) {
      const r = recent.count > 1 && time >= recent.times[slot(recent, 0)]! ? recent : whole;
      if (!r.count) return;
      let low = 0;
      let high = r.count - 1;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (r.times[slot(r, middle)]! <= time) low = middle;
        else high = middle;
      }
      const { data: w, times } = r;
      const [ia, ib] = [slot(r, low), slot(r, high)];
      const before = slot(r, Math.max(0, low - 1));
      const after = slot(r, Math.min(r.count - 1, high + 1));
      const [ta, tb] = [times[ia]!, times[ib]!];
      const step = Math.max(1e-4, tb - ta);
      const t = clamp((time - ta) / step, 0, 1);
      const near = (t < 0.5 ? ia : ib) * FRAME;
      for (let car = 0; car < CARS; car++) {
        const c = car * CAR_WORDS;
        const [a, b, m] = [ia * FRAME + c, ib * FRAME + c, near + c];
        const [za, zb] = [before * FRAME + c, after * FRAME + c];
        const f = car * CAR_STRIDE;
        const whither = (k: number, from: number, to: number): number =>
          AXES[k]!(w, to) - AXES[k]!(w, from);
        const reach = (from: number, to: number, span: number): boolean =>
          Math.hypot(whither(0, from, to), whither(1, from, to), whither(2, from, to)) <
          JUMP * span + 1;
        const joined = reach(a, b, step);
        const smooth =
          joined &&
          reach(za, a, Math.max(0, ta - times[before]!)) &&
          reach(b, zb, Math.max(0, times[after]! - tb));
        const [t2, t3] = [t * t, t * t * t];
        for (let k = 0; k < 3; k++) {
          const from = AXES[k]!(w, a);
          const way = joined ? whither(k, a, b) : 0;
          // Speed at both ends out of their neighbours: 10 pictures a second then bend like the road does.
          const va = smooth ? whither(k, za, b) / Math.max(1e-4, tb - times[before]!) : way / step;
          const vb = smooth ? whither(k, a, zb) / Math.max(1e-4, times[after]! - ta) : way / step;
          floats[f + k] = joined
            ? from + way * (3 * t2 - 2 * t3) + step * (va * (t3 - 2 * t2 + t) + vb * (t3 - t2))
            : AXES[k]!(w, m);
          floats[f + Car.vel + k] = va + (vb - va) * t;
        }
        rotation(w, a, p);
        rotation(w, b, q);
        const same = p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]! + p[3]! * q[3]! < 0 ? -1 : 1;
        const u = joined ? t : t < 0.5 ? 0 : 1;
        for (let k = 0; k < 4; k++) p[k] = p[k]! * (1 - u) + q[k]! * same * u;
        const long = Math.hypot(p[0]!, p[1]!, p[2]!, p[3]!) || 1;
        for (let k = 0; k < 4; k++) floats[f + Car.rot + k] = p[k]! / long;

        const mix = (from: number, to: number): number => from + (to - from) * u;
        const share = (word: number, shift: number, most: number): number =>
          mix(unpack(w[a + word]! >>> shift, most, 4), unpack(w[b + word]! >>> shift, most, 4));
        const [vx, vz] = [floats[f + Car.vel]!, floats[f + Car.vel + 2]!];
        const [qx, qy, qz, qw] = [p[0]! / long, p[1]! / long, p[2]! / long, p[3]! / long];
        const speed = -2 * (qx * qz + qw * qy) * vx - (1 - 2 * (qx * qx + qy * qy)) * vz;
        floats[f + Car.speed] = speed;
        const [stands, stood] = [standing(w[a + 8]!), standing(w[b + 8]!)];
        const [turnA, turnB] = [stands ? 0 : w[a + 5]!, stood ? 0 : w[b + 5]!];
        const turned = (shift: number, most: number): number =>
          mix(unpack(turnA >>> shift, most, 4), unpack(turnB >>> shift, most, 4));
        if (stands || stood) {
          const it = w[(stands ? a : b) + 5]!;
          floats[f + Car.stood] = Math.max(0, (it & 65535) / 256 + time - (stands ? ta : tb));
          floats[f + Car.penalty] = (it >>> 16) / 8;
        }
        for (let k = 0; k < 4; k++) {
          floats[f + Car.press + k] = mix(small(w[a + 4]!, k * 8), small(w[b + 4]!, k * 8)) / 1000;
          floats[f + Car.spin + k] = (turned(k * 4, 1.5) * speed) / 0.355;
          floats[f + Car.slip + k] = turned(16 + k * 4, 2);
        }
        floats[f + Car.steer] = mix(small(w[a + 6]!, 0), small(w[b + 6]!, 0)) / 250;
        floats[f + Car.rpm] = mix((w[a + 6]! >>> 8) & 255, (w[b + 6]! >>> 8) & 255) * 60;
        floats[f + Car.throttle] = share(6, 16, 1);
        floats[f + Car.brake] = share(6, 20, 1);
        floats[f + Car.wings] = share(6, 24, 1);
        floats[f + Car.flow] = share(6, 28, 2) - 1;
        const [sa, sb] = [(w[a + 3]! >>> 16) / 8, (w[b + 3]! >>> 16) / 8];
        // Over the start line it begins again.
        floats[f + Car.s] = Math.abs(sb - sa) > 1000 ? (w[m + 3]! >>> 16) / 8 : mix(sa, sb);
        floats[f + Car.d] = mix((w[a + 9]! << 16) >> 16, (w[b + 9]! << 16) >> 16) / 100;
        floats[f + Car.floor] = share(9, 16, 1);
        // What is broken is broken at once.
        floats[f + Car.aero] = unpack(w[m + 9]! >>> 20, 1, 4);
        floats[f + Car.discs] = share(9, 24, 1200);
        floats[f + Car.discs + 1] = share(9, 28, 1200);
        floats[f + Car.water] = share(8, WATER, 1);
        const few = (word: number, shift: number, most: number, bits: number): number =>
          mix(
            unpack(w[a + word]! >>> shift, most, bits),
            unpack(w[b + word]! >>> shift, most, bits),
          );
        floats[f + Car.turbo] = share(10, 28, 1);
        // Sixteen steps of two: the middle one is a whole arm.
        const bent = unpack(w[m + 11]! >>> 12, 2, 4) - 1;
        floats[f + Car.bent] = Math.abs(bent) < 0.1 ? 0 : bent;
        floats[f + Car.under] = unpack(w[m + 11]! >>> 16, 1, 4);
        floats[f + Car.align] = few(11, 20, 2, 5) - 1;
        // Nobody writes down the wind: in a replay it is the car's own.
        floats[f + Car.headwind] = Math.max(0, speed);
        floats[f + Car.wake] = floats[f + Car.draft] = 0;
        let wear = 0;
        for (let k = 0; k < 4; k++) {
          wear += floats[f + Car.worn + k] = share(10, k * 4, 1);
          floats[f + Car.flat + k] = few(10, 16 + k * 3, 1, 3);
          floats[f + Car.dirt + k] = few(11, k * 3, 1, 3);
          floats[f + Car.air + k] = (w[m + 11]! >>> (25 + k)) & 1 ? 0 : WHOLE_AIR;
          // Out of what is on the tape: how much slower or faster than the road it turns, and the rest of its slip.
          const along =
            speed > 1 ? clamp((floats[f + Car.spin + k]! * 0.355) / speed - 1, -1, 1) / PEAK : 0;
          floats[f + Car.along + k] = along;
          floats[f + Car.across + k] = Math.sqrt(
            Math.max(0, floats[f + Car.slip + k]! ** 2 - along ** 2),
          );
        }
        floats[f + Car.wear] = wear / 4;
        const word = w[m + 7]!;
        words[Word.cars + car] = word;
        words[Word.status + car] = w[m + 8]! & STATUS;
        words[Word.order + (word & 31)] = car;
      }
      let o = near + CARS * CAR_WORDS;
      for (const word of HEAD) words[word] = w[o++]!;
      floats[OWN_AT + Own.time] = w[o++]! / 1000;
      floats[OWN_AT + Own.lap] = w[o]! / 1000;
    },
  };
}
