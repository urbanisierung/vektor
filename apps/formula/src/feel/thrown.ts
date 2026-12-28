/** What cars throw into the air and leave on the road: smoke, marks, sparks, dust, stones, spray, threads off the wings. */
import {
  type OutdoorEffects,
  ParticleKind,
  type Plume,
  PlumeForm,
  type SkidMark,
} from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  CARS,
  CueKind,
  has,
  Status,
  Surface,
  surfaceOf,
  Word,
} from "@vektor/formula-wasm";
import { rotate } from "@vektor/racing";
import { Cue, CUE_STRIDE, type Sim } from "@vektor/shell";
import { SCRAPE, TIPS } from "../cars/places";

/** Hubs from the centre of mass, metres, in the order of the sim (sheet.rs); and the radius of a tyre. */
const WHEELS = [
  [-0.8, 0.06, -1.84],
  [0.8, 0.06, -1.84],
  [-0.77, 0.06, 1.56],
  [0.77, 0.06, 1.56],
] as const;
const RADIUS = 0.355;

const { cloud, chip, trail } = PlumeForm;
const base = { rise: 0, drag: 1, grows: 0 };
export const LOOKS = {
  smoke: {
    form: cloud,
    color: [0.72, 0.73, 0.76],
    thick: 0.7,
    size: 0.36,
    grows: 2.4,
    life: 2.2,
    rise: 0.7,
    drag: 1.8,
    carry: 0.28,
    spread: 0.9,
  },
  sand: {
    form: cloud,
    color: [0.5, 0.42, 0.31],
    thick: 0.5,
    size: 0.4,
    grows: 3,
    life: 2.8,
    rise: 0.5,
    drag: 2,
    carry: 0.3,
    spread: 1.5,
  },
  earth: {
    form: cloud,
    color: [0.3, 0.26, 0.16],
    thick: 0.28,
    size: 0.35,
    grows: 2,
    life: 1.6,
    rise: 0.4,
    drag: 2.2,
    carry: 0.3,
    spread: 1.2,
  },
  spray: {
    form: cloud,
    color: [0.86, 0.9, 0.95],
    thick: 0.8,
    size: 0.55,
    grows: 3.6,
    life: 2.6,
    rise: 0.15,
    drag: 1.5,
    carry: 0.4,
    spread: 1.5,
  },
  stone: {
    ...base,
    form: chip,
    color: [0.4, 0.36, 0.3],
    thick: 1,
    size: 0.012,
    life: 1.3,
    carry: 0.5,
    spread: 3,
  },
  clod: {
    ...base,
    form: chip,
    color: [0.09, 0.12, 0.035],
    thick: 1,
    size: 0.02,
    life: 1.3,
    carry: 0.45,
    spread: 2.6,
  },
  rubber: {
    ...base,
    form: chip,
    color: [0.018, 0.018, 0.02],
    thick: 1,
    size: 0.011,
    life: 0.9,
    carry: 0.5,
    spread: 1.6,
  },
  drop: {
    ...base,
    form: chip,
    color: [0.9, 0.95, 1],
    thick: 0.5,
    size: 0.007,
    life: 0.7,
    carry: 0.5,
    spread: 2.4,
  },
  carbon: {
    ...base,
    form: chip,
    color: [0.02, 0.02, 0.023],
    thick: 1,
    size: 0.035,
    life: 2.5,
    carry: 0.7,
    spread: 4,
  },
  /** Painted pieces: they flash where carbon is black on black. */
  shard: {
    ...base,
    form: chip,
    color: [0.62, 0.62, 0.66],
    thick: 1,
    size: 0.028,
    life: 2.5,
    carry: 0.7,
    spread: 4,
  },
  thread: {
    ...base,
    form: trail,
    color: [0.92, 0.95, 1],
    thick: 0.24,
    size: 0.022,
    grows: 0.12,
    life: 0.3,
    carry: 0,
    spread: 0,
  },
  /** Smoke of the crowd's torches, see venue/flares.ts. */
  flare: {
    form: cloud,
    color: [0.95, 0.26, 0.02],
    thick: 0.42,
    size: 0.7,
    grows: 7,
    life: 7,
    rise: 1.1,
    drag: 0.35,
    carry: 1,
    spread: 0.7,
  },
  /** Rain that the warm road gives back, see venue/storm.ts. */
  steam: {
    form: cloud,
    color: [0.8, 0.81, 0.84],
    thick: 0.085,
    size: 1.1,
    grows: 2.6,
    life: 5,
    rise: 0.45,
    drag: 0.5,
    carry: 1,
    spread: 0.6,
  },
  /** A piece of a wall of rain some kilometres away, the same file. */
  veil: {
    form: cloud,
    color: [0.2, 0.2, 0.26],
    thick: 0.42,
    size: 300,
    grows: 160,
    life: 18,
    rise: 0,
    drag: 0,
    carry: 1,
    spread: 1.5,
  },
} as const satisfies Record<string, Plume>;
type Name = keyof typeof LOOKS;
const NAMES = Object.keys(LOOKS) as Name[];
/** Index of each look, for `plume`. */
export const L = Object.fromEntries(NAMES.map((name, i) => [name, i])) as Record<Name, number>;

/** A lap and a half: who comes round again finds the marks. */
const FRONT: SkidMark = { width: 0.27, step: 2.2, hold: 110 };
const REAR: SkidMark = { ...FRONT, width: 0.36 };
/** N on a wheel in a fast bend: from there on it smokes and marks as much as it can. */
const PRESSED = 3000;

const share = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Of one tyre, 0..1: how much it smokes, and how dark a mark it leaves. Allocates nothing: written into `out`. */
export function burn(
  slip: number,
  spin: number,
  speed: number,
  wet: number,
  out: { smoke: number; mark: number },
): void {
  const rub = Math.abs(spin * RADIUS - speed);
  const dry = share(1 - wet * 4);
  // A tyre past its best slides across as well: then the slip tells it, not the turning.
  const over = share((slip - 1.3) / 1.4);
  out.smoke = dry * over * share((rub + speed * 0.25) / 9);
  out.mark = dry * share((slip - 1.02) / 0.8) * share((rub + speed * 0.4) / 5);
}

export interface Thrower {
  /** `eye`: where the camera stands. `amount` 0..1 thins all of it for weak devices. */
  update(dt: number, cues: number, eye: ArrayLike<number>): void;
}

export function createThrower(effects: OutdoorEffects, sim: Sim, amount: number): Thrower {
  effects.plumes(NAMES.map((name) => LOOKS[name]));
  const at = new Float64Array(3);
  const burnt = { smoke: 0, mark: 0 };
  const place = (o: number, x: number, y: number, z: number): void => {
    const { floats } = sim;
    rotate(floats, o + Car.rot, x, y, z, at);
    for (let k = 0; k < 3; k++) at[k] = at[k]! + floats[o + k]!;
  };

  const wheel = (car: number, w: number, dt: number, near: number, wet: number): void => {
    const { floats, words } = sim;
    const o = car * CAR_STRIDE;
    const surface = surfaceOf(words[Word.cars + car]!, w);
    const id = car * 4 + w;
    if (surface < 0) {
      effects.skid(id, 0, 0, 0, 0);
      return;
    }
    const hub = WHEELS[w]!;
    place(o, hub[0], hub[1] + floats[o + Car.press + w]! - RADIUS, hub[2]);
    const [x, y, z] = [at[0]!, at[1]!, at[2]!];
    const speed = floats[o + Car.speed]!;
    const [vx, vy, vz] = [floats[o + Car.vel]!, floats[o + Car.vel + 1]!, floats[o + Car.vel + 2]!];
    const spin = floats[o + Car.spin + w]!;
    const slip = floats[o + Car.slip + w]!;
    const going = share(speed / 45);
    const many = dt * near * amount;
    const mark = w < 2 ? FRONT : REAR;
    if (surface === Surface.gravel || surface === Surface.grass) {
      const soft = surface === Surface.gravel;
      const digs =
        share(going + 0.5 * share((slip - 1) / 2)) * share(speed / 4 + Math.abs(spin) * 0.02);
      effects.skid(id, x, y, z, 0.35 * digs, mark);
      const dry = share(1 - wet * 3);
      effects.plume(
        soft ? L.sand : L.earth,
        x,
        y + 0.1,
        z,
        vx,
        vy + 1.2,
        vz,
        46 * digs * many * dry,
        y,
      );
      effects.plume(
        soft ? L.stone : L.clod,
        x,
        y + 0.05,
        z,
        vx,
        vy + 2,
        vz,
        (soft ? 150 : 60) * digs * many,
        y,
      );
      return;
    }
    burn(slip, spin, speed, wet, burnt);
    const press = share(floats[o + Car.load + w]! / PRESSED);
    burnt.smoke *= press;
    burnt.mark *= press;
    effects.skid(id, x, y, z, burnt.mark * 0.75, mark);
    if (burnt.smoke > 0.02) {
      effects.plume(
        L.smoke,
        x,
        y + 0.12,
        z,
        vx,
        vy + 0.6,
        vz,
        75 * burnt.smoke * many,
        y,
        0.4 + 0.6 * burnt.smoke,
      );
      effects.plume(L.rubber, x, y + 0.05, z, vx, vy + 1, vz, 25 * burnt.smoke * many, y);
    }
    if (wet > 0.05) {
      const full = share(wet * 2);
      effects.plume(L.drop, x, y + 0.1, z, vx, vy + 3, vz, 130 * full * going * many, y);
      effects.plume(
        L.spray,
        x,
        y + 0.15,
        z,
        vx,
        vy + 2,
        vz,
        11 * full * going * many,
        y,
        0.5 * full,
      );
    }
  };

  const body = (car: number, dt: number, near: number, wet: number): void => {
    const { floats } = sim;
    const o = car * CAR_STRIDE;
    const speed = floats[o + Car.speed]!;
    const [vx, vy, vz] = [floats[o + Car.vel]!, floats[o + Car.vel + 1]!, floats[o + Car.vel + 2]!];
    const many = dt * near * amount;
    const going = share(speed / 80);
    if (wet > 0.05 && speed > 12) {
      // The tunnel under the car throws up a wall behind it.
      place(o, 0, 0.05, 2.5);
      const full = share(wet * 1.8);
      const floor = at[1]! - 0.35;
      effects.plume(
        L.spray,
        at[0]!,
        at[1]!,
        at[2]!,
        vx,
        vy + 5 + 7 * going,
        vz,
        60 * full * going * many,
        floor,
        0.35 + 0.65 * full,
      );
    }
    const strike = floats[o + Car.floor]!;
    if (strike > 0 && speed > 15) {
      // Under braking the front strikes, over crests and at full speed the back. Most strikes are light ones.
      const front = floats[o + Car.press]! + floats[o + Car.press + 1]!;
      const back = floats[o + Car.press + 2]! + floats[o + Car.press + 3]!;
      const hard = Math.sqrt(strike) * share(1 - wet * 0.8) * going;
      for (let i = front > back ? 0 : 2, end = i + 2; i < end; i++) {
        const block = SCRAPE[i]!;
        place(o, block[0], block[1], block[2]);
        effects.emit(
          ParticleKind.spark,
          at[0]!,
          at[1]!,
          at[2]!,
          vx * 0.8,
          1.2,
          vz * 0.8,
          2200 * hard * many,
        );
      }
    }
    // Mist in the core of the whirls: on damp days always, on dry ones when the wing works hardest.
    const pull =
      share((speed - 48) / 30) * (1 - floats[o + Car.wings]!) * (0.25 + 0.75 * share(wet * 5));
    if (pull > 0.05 && near > 0.5 && dt > 0) {
      for (let side = -1; side <= 1; side += 2) {
        const tip = TIPS[side < 0 ? 0 : 1]!;
        place(o, tip[0], tip[1], tip[2]);
        effects.plume(L.thread, at[0]!, at[1]!, at[2]!, vx, vy, vz, 1, at[1]! - 1, pull);
      }
    }
  };

  return {
    update(dt, cues, eye) {
      const { floats, words } = sim;
      const count = words[Word.count]!;
      for (let car = 0; car < CARS; car++) {
        if (car >= count || has(words[Word.status + car]!, Status.gone)) {
          for (let w = 0; w < 4; w++) effects.skid(car * 4 + w, 0, 0, 0, 0);
          continue;
        }
        const o = car * CAR_STRIDE;
        const away = Math.hypot(floats[o]! - eye[0]!, floats[o + 2]! - eye[2]!);
        // Far off fewer do; beyond 600 m nobody sees any.
        const near = share(1.15 - away / 600);
        const wet = floats[o + Car.water]!;
        for (let w = 0; w < 4; w++) wheel(car, w, dt, near, wet);
        if (near > 0) body(car, dt, near, wet);
      }
      for (let i = 0; i < cues; i++) {
        const c = i * CUE_STRIDE;
        const { cues: all } = sim;
        const kind = all[c + Cue.kind];
        if (kind !== CueKind.hit && kind !== CueKind.break) continue;
        // A wing that breaks comes without a strength.
        const hard = kind === CueKind.break ? 1 : share((all[c + Cue.strength]! - 1.5) / 10);
        if (hard <= 0) continue;
        const o = all[c + Cue.seat]! * CAR_STRIDE;
        const [vx, vy, vz] = [
          floats[o + Car.vel]!,
          floats[o + Car.vel + 1]!,
          floats[o + Car.vel + 2]!,
        ];
        const [x, y, z] = [all[c + Cue.pos]!, all[c + Cue.pos + 1]!, all[c + Cue.pos + 2]!];
        const ground = floats[o + 1]! - 0.35;
        // What breaks off flies out from between the two.
        const [ax, az] = [x - floats[o]!, z - floats[o + 2]!];
        const out = (2 + 5 * hard) / Math.max(0.5, Math.hypot(ax, az));
        const [ox, oz] = [vx * 0.8 - ax * out, vz * 0.8 - az * out];
        effects.plume(L.carbon, x, y + 0.1, z, ox, vy + 2.5, oz, 60 * hard * amount, ground);
        effects.plume(L.shard, x, y + 0.1, z, ox, vy + 3, oz, 30 * hard * amount, ground);
        effects.plume(L.rubber, x, y, z, ox, vy + 1.5, oz, 40 * hard * amount, ground);
        effects.plume(L.sand, x, y, z, vx, vy + 1, vz, 6 * hard * amount, ground, 0.5);
        effects.emit(ParticleKind.spark, x, y, z, ox * 0.9, 1.5, oz * 0.9, 260 * hard * amount);
      }
    },
  };
}
