/** From the race as it stands to what is to be heard of it. No sound is made here, and nothing allocates. */
import { Car, CAR_STRIDE, CARS, Own, OWN_AT, Surface, surfaceOf, Word } from "@vektor/formula-wasm";
import {
  type ContactState,
  type DriveState,
  type EchoState,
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
  drive: Required<DriveState>;
  tyres: TyreState;
  contact: ContactState;
  echo: EchoState;
  others: Other[];
  /** 0..1 each. */
  wind: number;
  /** The air that another car has torn up, in gusts. */
  buffet: number;
  rain: number;
  spray: number;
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
  drive: { rpm: 4000, wheels: 0, load: 0, turbo: 0, flow: 0, level: 0, pitch: 1, clutch: 0 },
  tyres: { speed: 0, slip: 0, locked: 0, kerb: 0, grass: 0, gravel: 0, level: 0 },
  contact: { speed: 0, scrub: 0, locked: 0, flat: 0, turns: 0, floor: 0, level: 0 },
  echo: { left: Infinity, right: Infinity, roof: 0 },
  others: Array.from({ length: VOICES }, () => ({ ...engine(), car: -1 })),
  wind: 0,
  buffet: 0,
  rain: 0,
  spray: 0,
  crowd: 0,
});

/** What stands beside the road, as far as it gives back sound. */
export interface Around {
  /** Metres from the middle of the road to the wall on each side, evenly along the lap. */
  readonly left: ArrayLike<number>;
  readonly right: ArrayLike<number>;
  /** Of a tunnel, metres along the road. */
  readonly roof?: { readonly from: number; readonly to: number } | undefined;
}

const share = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (from: number, to: number, v: number): number => {
  const t = share((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** N on a wheel of a car that stands. */
const STANDING = 1900;

/** `lap`: metres round the track. */
export function createHearing(
  lap = 4318,
  /** Places along the road (m) where people stand, and how many, 0..1: `crowdsOf` of the venue. */
  crowds: readonly (readonly [s: number, size: number])[] = [[0, 1]],
  around?: Around,
) {
  const level = new Float32Array(CARS);
  const voices = new Int16Array(VOICES).fill(-1);
  const speeds = new Float32Array(CARS);
  const load = new Float32Array(CARS).fill(1);
  const where = { level: 0, pan: 0, far: 0, pitch: 1 };
  let first = true;
  let struck = 0;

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
      let scrub = 0;
      let locked = 0;
      let flat = 0;
      let turns = 0;
      for (let w = 0; w < 4; w++) {
        const surface = surfaceOf(words[Word.cars + own]!, w);
        if (surface < 0) continue;
        if (surface === Surface.kerb) kerb += 0.25;
        else if (surface === Surface.grass) grass += 0.25;
        else if (surface === Surface.gravel) gravel += 0.25;
        // A tyre without air flaps like the flattest one.
        const side = floats[o + Car.air + w]! < 0.3 ? 1 : floats[o + Car.flat + w]!;
        if (side > flat) {
          flat = side;
          turns = Math.abs(floats[o + Car.spin + w]!) / (2 * Math.PI);
        }
        // A wheel that hardly touches the road hardly says anything.
        const weight = share(floats[o + Car.load + w]! / STANDING);
        const works = Math.abs(floats[o + Car.slip + w]!);
        slip = Math.max(slip, works * weight);
        scrub += 0.5 * weight * smooth(0.5, 1, works) * (1 - 0.75 * smooth(1.15, 1.7, works));
        // How much slower than the road it turns: all of it is a wheel that stands.
        const behind = speed > 5 ? 1 - (Math.abs(floats[o + Car.spin + w]!) * WHEEL) / speed : 0;
        locked = Math.max(locked, weight * smooth(0.18, 0.55, behind));
      }
      const loose = Math.min(1, grass + gravel);
      const near = count > 0 ? (ear.inside ? 0.9 : 0.75) * close : 0;
      const tyres = out.tyres;
      tyres.speed = speed;
      // It sings only when it slides; until then it scrubs, and standing it has a voice of its own.
      tyres.slip = (slip - 0.25) * (1 - locked);
      tyres.locked = 0;
      tyres.kerb = kerb;
      tyres.grass = grass;
      tyres.gravel = gravel;
      tyres.level = near;
      const contact = out.contact;
      const dry = 1 - 0.8 * share(floats[o + Car.water]! * 3);
      contact.speed = speed;
      contact.scrub = share(scrub) * (1 - loose) * dry;
      contact.locked = locked * (1 - loose) * dry;
      contact.flat = flat * (1 - 0.7 * loose);
      contact.turns = turns;
      // A strike is over within a tick, and the plank rings a little longer.
      struck = Math.max(
        struck * Math.exp(-length / 0.04),
        Math.sqrt(share(floats[o + Car.floor]!)),
      );
      contact.floor = struck * (1 - loose);
      contact.level = near;

      const drive = out.drive;
      drive.rpm = mine.rpm;
      drive.wheels =
        0.5 * Math.abs(floats[o + Car.spin + 2]! + floats[o + Car.spin + 3]!) * (1 / (2 * Math.PI));
      drive.load = mine.load;
      drive.turbo = share(floats[o + Car.turbo]!);
      drive.clutch = share(floats[o + Car.clutch]!);
      drive.flow = mine.flow;
      drive.pitch = mine.pitch;
      // Gears and motor lie behind the driver's back.
      drive.level = mine.level * (ear.inside ? 1.25 : ear.outside ? 0.5 : 0.8);

      const s = floats[o + Car.s]!;
      const echo = out.echo;
      echo.left = echo.right = Infinity;
      echo.roof = 0;
      if (around && !ear.outside) {
        const at = Math.floor((s / lap) * around.left.length) % around.left.length;
        const d = floats[o + Car.d]!;
        echo.left = Math.max(0.5, around.left[at]! + d);
        echo.right = Math.max(0.5, around.right[at]! - d);
        const { roof } = around;
        if (roof) echo.roof = smooth(-6, 10, s - roof.from) * smooth(-6, 10, roof.to - s);
      }

      // The wind and its gusts are in what blows against the car; the hole behind another one is, too. Its edges beat.
      const fast = Math.min(1.1, Math.max(0, floats[o + Car.headwind]!) / 90);
      const ears = ear.outside ? 0.08 : ear.inside ? 1 : 0.75;
      const torn = share(Math.max(floats[o + Car.wake]! * 2.2, 0.5 * floats[o + Car.draft]!));
      out.wind = count > 0 ? ears * fast * fast : 0;
      out.buffet = out.wind * torn;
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
      let people = 0;
      for (const [at, size] of crowds) {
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
