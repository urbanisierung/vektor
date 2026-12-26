/** From the race as it stands to what is to be heard of it. No sound is made here, and nothing allocates. */
import { Car, CAR_STRIDE, CARS, Own, OWN_AT, Surface, surfaceOf, Word } from "@vektor/formula-wasm";
import {
  type EngineState,
  falloff,
  heard,
  loudest,
  type TyreState,
  type Where,
} from "@vektor/racing/sound";

/** Cars heard besides the own one. */
export const VOICES = 6;
const WHEEL = 0.36;
/** Places along the road (m) where people stand, and how many. */
const CROWDS: readonly (readonly [s: number, size: number])[] = [
  [0, 1],
  [455, 0.6],
  [1388, 0.9],
  [2212, 0.7],
  [3830, 0.6],
];

export interface Listening extends Where {
  /** The car the camera follows. */
  own: number;
  /** In the cockpit, under the helmet. */
  inside: boolean;
  /** A camera beside the road: the followed car is heard from where it is. */
  outside: boolean;
}

export interface Other extends EngineState {
  /** -1 for a silent voice. */
  car: number;
}

export interface Frame {
  own: EngineState;
  tyres: TyreState;
  others: Other[];
  /** 0..1 each. */
  wind: number;
  rain: number;
  spray: number;
  sparks: number;
  crowd: number;
}

const engine = (): EngineState => ({
  rpm: 4000,
  load: 0,
  level: 0,
  pan: 0,
  bright: 16_000,
  pitch: 1,
  flow: 0,
});

export const createFrame = (): Frame => ({
  own: engine(),
  tyres: { speed: 0, slip: 0, locked: 0, kerb: 0, grass: 0, gravel: 0, level: 0 },
  others: Array.from({ length: VOICES }, () => ({ ...engine(), car: -1 })),
  wind: 0,
  rain: 0,
  spray: 0,
  sparks: 0,
  crowd: 0,
});

/** `lap`: metres round the track. */
export function createHearing(lap = 4318) {
  const level = new Float32Array(CARS);
  const voices = new Int16Array(VOICES).fill(-1);
  const speeds = new Float32Array(CARS);
  const load = new Float32Array(CARS).fill(1);
  const where = { level: 0, pan: 0, far: 0, pitch: 1 };
  let press = 0;
  let sparks = 0;
  let first = true;

  return {
    hear(out: Frame, floats: Float32Array, words: Uint32Array, ear: Listening, dt: number): Frame {
      const count = words[Word.count]!;
      const own = Math.min(ear.own, CARS - 1);
      const o = own * CAR_STRIDE;
      const speed = count > 0 ? Math.max(0, floats[o + Car.speed]!) : 0;
      const wet = floats[OWN_AT + Own.wet]!;
      const player = own === words[Word.own]!;
      const length = dt > 0 && dt < 0.2 ? dt : 1 / 60;

      // A car that slows harder than the air alone slows it has its foot off.
      for (let car = 0; car < count; car++) {
        const now = floats[car * CAR_STRIDE + Car.speed]!;
        const slowing = first ? 0 : (now - speeds[car]!) / length;
        speeds[car] = now;
        const pulls = slowing > -5 ? 1 : 0;
        load[car] = load[car]! + (pulls - load[car]!) * (1 - Math.exp(-length / 0.06));
      }
      first = false;

      // The own car.
      const mine = out.own;
      mine.rpm = floats[o + Car.rpm]!;
      mine.load = player ? floats[OWN_AT + Own.throttle]! : load[own]!;
      mine.flow = floats[o + Car.flow]!;
      let close = 1;
      mine.pan = 0;
      mine.pitch = 1;
      mine.bright = ear.inside ? 5200 : 14_000;
      if (ear.outside) {
        heard(
          where,
          ear,
          floats[o]!,
          floats[o + 1]!,
          floats[o + 2]!,
          floats[o + Car.vel]!,
          floats[o + Car.vel + 1]!,
          floats[o + Car.vel + 2]!,
        );
        close = where.level;
        mine.pan = where.pan;
        mine.pitch = where.pitch;
        mine.bright = 1200 + 14_000 * where.level;
      }
      mine.level = count > 0 ? (ear.inside ? 0.75 : 0.62) * close : 0;

      let kerb = 0;
      let grass = 0;
      let gravel = 0;
      let slip = 0;
      let locked = 0;
      let squash = 0;
      const braking = player ? floats[OWN_AT + Own.brake]! : 1 - load[own]!;
      for (let w = 0; w < 4; w++) {
        const surface = surfaceOf(words[Word.cars + own]!, w);
        squash += floats[o + Car.press + w]! / 4;
        if (surface < 0) continue;
        if (surface === Surface.kerb) kerb += 0.25;
        else if (surface === Surface.grass) grass += 0.25;
        else if (surface === Surface.gravel) gravel += 0.25;
        slip = Math.max(slip, Math.abs(floats[o + Car.slip + w]!));
        if (braking > 0.2 && speed > 8 && Math.abs(floats[o + Car.spin + w]!) * WHEEL < 0.6 * speed)
          locked = Math.min(1, locked + 0.5);
      }
      const tyres = out.tyres;
      tyres.speed = speed;
      tyres.slip = slip;
      tyres.locked = locked;
      tyres.kerb = kerb;
      tyres.grass = grass;
      tyres.gravel = gravel;
      tyres.level = count > 0 ? (ear.inside ? 0.9 : 0.75) * close : 0;

      // The floor touches when a bump presses a fast car down.
      sparks = Math.max(0, sparks - length * 4);
      if (speed > 62 && squash - press > 0.007 && player) sparks = 1;
      press = squash;
      out.sparks = sparks * close;

      const fast = Math.min(1, speed / 90);
      out.wind = (ear.outside ? 0.08 : ear.inside ? 1 : 0.75) * fast * fast;
      out.rain = Math.min(1, wet * 1.2);
      // What the wheels throw up, own and ahead.
      out.spray = wet * Math.min(1, speed / 60);

      // The others.
      level.fill(0);
      for (let car = 0; car < count; car++) {
        const c = car * CAR_STRIDE;
        const dx = floats[c]! - ear.x;
        const dy = floats[c + 1]! - ear.y;
        const dz = floats[c + 2]! - ear.z;
        const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
        level[car] = far < 450 ? falloff(far) : 0;
      }
      loudest(level, count, own, voices);
      for (let v = 0; v < VOICES; v++) {
        const car = voices[v]!;
        const other = out.others[v]!;
        other.car = car;
        if (car < 0) {
          other.level = 0;
          continue;
        }
        const c = car * CAR_STRIDE;
        heard(
          where,
          ear,
          floats[c]!,
          floats[c + 1]!,
          floats[c + 2]!,
          // Seen from a car that drives itself: only the difference shifts the pitch.
          floats[c + Car.vel]! - (ear.outside ? 0 : floats[o + Car.vel]!),
          floats[c + Car.vel + 1]! - (ear.outside ? 0 : floats[o + Car.vel + 1]!),
          floats[c + Car.vel + 2]! - (ear.outside ? 0 : floats[o + Car.vel + 2]!),
        );
        // A little out of tune, each: a pack of equal engines is not one engine.
        other.pitch = where.pitch * (0.975 + 0.05 * ((car * 0.618) % 1));
        other.pan = where.pan;
        other.level = 0.7 * where.level;
        other.rpm = floats[c + Car.rpm]!;
        other.load = load[car]!;
        other.flow = floats[c + Car.flow]!;
        other.bright = (ear.inside ? 0.45 : 1) * (900 + 15_000 * where.level);
      }

      // The crowd: near where people stand, and on its feet when cars come by.
      const s = floats[o + Car.s]!;
      let people = 0;
      for (const [at, size] of CROWDS) {
        const away = Math.abs(s - at);
        people = Math.max(people, size * falloff(Math.min(away, Math.abs(away - lap)) / 5));
      }
      let passing = 0;
      for (let car = 0; car < count; car++) if (car !== own) passing += level[car]!;
      out.crowd = (ear.inside ? 0.5 : 1) * Math.min(1, people * (0.6 + 0.4 * Math.min(1, passing)));
      return out;
    },
  };
}
