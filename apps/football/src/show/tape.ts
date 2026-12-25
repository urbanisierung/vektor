/** The last seconds of the match in a ring of flat pictures, read back at any time between them. */
import { About, Body, Match, Now, PLAYER_WORDS } from "@vektor/football-wasm";
import { people, person } from "./shot";

export interface Tape {
  /** Once per frame of the live match, with the seconds passed. Keeps at most 60 pictures a second, 12 s. */
  record(dt: number, floats: Float32Array, words: Uint32Array): void;
  /** Forgets everything: kick-off, a new match. */
  clear(): void;
  /** Seconds that lie on it. */
  readonly length: number;
  /** Writes the state `ago` seconds before the newest, interpolated. */
  read(ago: number, floats: Float32Array, words: Uint32Array): void;
  /** The layout it was made for. */
  readonly floats: number;
  readonly words: number;
}

const SECONDS = 12;
const RATE = 60;
const SLOTS = SECONDS * RATE + 1;

export function createTape(floats: number, words: number): Tape {
  const numbers = new Float32Array(SLOTS * floats);
  const whole = new Uint32Array(SLOTS * words);
  const times = new Float64Array(SLOTS);
  const count = people(new Float32Array(floats));
  let first = 0;
  let kept = 0;
  let now = 0;
  let tick = -1;

  const slot = (i: number): number => (first + i) % SLOTS;
  const newest = (): number => times[slot(kept - 1)]!;

  /** A place that jumped is not blended. */
  const place = (out: Float32Array, a: number, b: number, i: number, t: number): void => {
    const dx = numbers[b + i]! - numbers[a + i]!;
    const dy = numbers[b + i + 1]! - numbers[a + i + 1]!;
    const dz = numbers[b + i + 2]! - numbers[a + i + 2]!;
    if (dx * dx + dy * dy + dz * dz <= 4) return;
    const near = t < 0.5 ? a : b;
    out[i] = numbers[near + i]!;
    out[i + 1] = numbers[near + i + 1]!;
    out[i + 2] = numbers[near + i + 2]!;
  };

  const turn = (out: Float32Array, a: number, b: number, t: number): void => {
    const r = Match.rot;
    let dot = 0;
    for (let k = 0; k < 4; k++) dot += numbers[a + r + k]! * numbers[b + r + k]!;
    const sign = dot < 0 ? -1 : 1;
    let square = 0;
    for (let k = 0; k < 4; k++) {
      const q = numbers[a + r + k]! * (1 - t) + numbers[b + r + k]! * sign * t;
      out[r + k] = q;
      square += q * q;
    }
    const norm = 1 / (Math.sqrt(square) || 1);
    for (let k = 0; k < 4; k++) out[r + k] = out[r + k]! * norm;
  };

  return {
    floats,
    words,
    get length() {
      return kept ? Math.min(SECONDS, newest() - times[first]!) : 0;
    },
    clear() {
      first = kept = now = 0;
      tick = -1;
    },
    record(dt, f, w) {
      now += dt;
      const at = Math.floor(now * RATE + 1e-4);
      if (at <= tick) return;
      tick = at;
      if (kept === SLOTS) first = (first + 1) % SLOTS;
      else kept++;
      const s = slot(kept - 1);
      times[s] = now;
      for (let i = 0; i < floats; i++) numbers[s * floats + i] = f[i]!;
      for (let i = 0; i < words; i++) whole[s * words + i] = w[i]!;
    },
    read(ago, f, w) {
      if (!kept) return;
      const when = newest() - Math.min(Math.max(ago, 0), this.length);
      let low = 0;
      let high = kept - 1;
      while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (times[slot(mid)]! <= when) low = mid;
        else high = mid;
      }
      const span = times[slot(high)]! - times[slot(low)]!;
      let t = span > 0 ? Math.min(1, Math.max(0, (when - times[slot(low)]!) / span)) : 0;
      if (t < 1e-4) t = 0;
      else if (t > 1 - 1e-4) t = 1;
      const a = slot(low) * floats;
      const b = slot(high) * floats;
      for (let i = 0; i < floats; i++) {
        f[i] = numbers[a + i]! + (numbers[b + i]! - numbers[a + i]!) * t;
      }
      const near = t < 0.5 ? a : b;
      const wa = slot(low) * words;
      const wb = slot(high) * words;
      const nearWords = t < 0.5 ? wa : wb;
      for (let i = 0; i < words; i++) w[i] = whole[nearWords + i]!;
      if (t === 0 || t === 1) return;

      if (floats >= Match.rot + 4) turn(f, a, b, t);
      place(f, a, b, Match.pos, t);
      place(f, a, b, Match.spot, t);
      for (let i = 0; i < count; i++) {
        const p = person(i);
        const yaw = p + Body.yaw;
        let d = numbers[b + yaw]! - numbers[a + yaw]!;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        f[yaw] = numbers[a + yaw]! + d * t;
        place(f, a, b, p + Body.pos, t);
        place(f, a, b, p + Body.meetAt, t);
        const act = Now.players + i * PLAYER_WORDS + About.act;
        const since = p + Body.since;
        const meet = p + Body.meetIn;
        const same =
          whole[wa + act] === whole[wb + act] && numbers[b + since]! >= numbers[a + since]!;
        if (!same) f[since] = numbers[near + since]!;
        if (!same || numbers[a + meet]! > 90 || numbers[b + meet]! > 90) {
          f[meet] = numbers[near + meet]!;
        }
      }
    },
  };
}
