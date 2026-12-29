/**
 * What the flown machine does to what is around it: wakes and spray under the Heron's floats, the Wasp's downwash on
 * water and land, the Kite's wheels. Everything lies or flies in the world; nothing of it moves with the aircraft.
 */
import { isLean, type Engine, ParticleKind } from "@vektor/engine";
import { Aircraft, FLOAT_STRIDE, LEG_STRIDE, Plane } from "@vektor/hudson-wasm";
import { Area } from "@vektor/newyork";
import { type Craft, toWorld } from "../craft";
import { createDebris } from "./debris";
import { seeded, STAGES } from "./flecks";
import { createFoam, dustMaterial, foamMaterial } from "./foam";

/** Where the floats' keels run, the step and the chines, in the aircraft's axes. */
const APART = 1.25;
const CHINE = 0.34;
const BOW = -1.5;
const STEP = 0.4;
const STERN = 2.2;
const KEEL = -1.6;
/** The Kite's wheels as in the sim: nose, left, right. */
const WHEELS = [
  [0, -1.35, -1.6],
  [-1.3, -1.35, 0.45],
  [1.3, -1.35, 0.45],
] as const;
/** Metres of wake in one strip. */
const STRIP = 2.4;
/** Above this the rotor stirs nothing. */
const REACH = 12;

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const smooth = (low: number, high: number, v: number): number => {
  const t = clamp((v - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much dry dust there is to raise, 0..1. */
export function dusty(surface: number): number {
  switch (surface) {
    case Area.sand:
      return 1;
    case Area.grass:
    case Area.wood:
    case Area.cemetery:
    case Area.pitch:
    case Area.farm:
    case Area.lawn:
    case Area.vineyard:
    case Area.orchard:
    case Area.allotments:
      return 0.7;
    case Area.ice:
    case Area.rock:
      return 0.4;
    case Area.marsh:
      return 0.25;
    case Area.water:
    case Area.pool:
      return 0;
    default:
      return 0.2;
  }
}
const wet = (surface: number): boolean => surface === Area.water || surface === Area.pool;

export function createEffects(engine: Engine, craft: Craft) {
  const tier = engine.context.quality.tier;
  const many = isLean(tier) ? 0.35 : tier === "medium" ? 0.65 : 1;
  const random = seeded(3);
  const materials = Array.from({ length: STAGES }, (_, s) => engine.addMaterial(foamMaterial(s)));
  const wake = createFoam(engine, materials, {
    room: 512,
    life: 15,
    flakes: Math.round(520 * many),
    size: [0.055, 0.045],
  });
  /** Foam streaks that the rotor drives outward. */
  const ripples = createFoam(engine, materials, {
    room: 512,
    life: 1.5,
    flakes: Math.round(200 * many),
    size: [0.04, 0.16],
  });
  const earth = Array.from({ length: STAGES }, (_, s) => engine.addMaterial(dustMaterial(s)));
  const dust = createFoam(engine, earth, {
    room: 384,
    life: 1.3,
    flakes: Math.round(240 * many),
    size: [0.012, 0.045],
  });
  const debris = createDebris(engine, Math.round(1600 * many), random);
  const drops = createDebris(engine, Math.round(4200 * many), random, true);

  const at = new Float64Array(3);
  const was = new Float64Array(3);
  let started = false;
  let now = 0;
  let machine = -1;
  /** Per float: the strip that still grows (-1 none), where it began, seconds dry and since it left the water. */
  const strip = new Int32Array([-1, -1]);
  const from = new Float64Array(4);
  const dry = new Float64Array([10, 10]);
  const drips = new Float64Array(2);
  /** Per leg: seconds without weight on it. */
  const up = new Float64Array(3).fill(0);

  /** The engine's particles keep a little light of their own: fewer of them in the dark. */
  const emit: Engine["effects"]["emit"] = (what, x, y, z, vx, vy, vz, amount) =>
    engine.effects.emit(what, x, y, z, vx, vy, vz, amount * (1 - 0.85 * craft.weather.lamps));

  function reset(): void {
    wake.clear();
    ripples.clear();
    dust.clear();
    debris.clear();
    drops.clear();
    strip.fill(-1);
    dry.fill(10);
    drips.fill(0);
    up.fill(0);
  }

  /**
   * Spray off one point of a float, thrown to `side` and up: `n` * 26 drops, and `n` * `mist` of the engine's particles.
   * Those swell to a metre: only where many lie together.
   */
  function sheet(
    x: number,
    z: number,
    side: number,
    out: number,
    rise: number,
    n: number,
    mist = 0,
  ): void {
    const { axes, velocity } = craft;
    toWorld(at, craft, x, KEEL, z);
    const vx = velocity[0]! * 0.55 + axes[0]! * side * out;
    const vz = velocity[2]! * 0.55 + axes[2]! * side * out;
    // Slow over the ground they are a faint haze; fast ones look like balls of cotton.
    if (mist > 0)
      emit(
        ParticleKind.splash,
        at[0]!,
        0.15,
        at[2]!,
        axes[0]! * side,
        rise * 0.3,
        axes[2]! * side,
        n * mist,
      );
    for (let k = Math.floor(n * 26 + random()); k > 0; k--) {
      const fast = 0.6 + random() * 0.6;
      // Born all along the way of this frame.
      const late = random() * craft.dt;
      drops.throw(
        at[0]! + velocity[0]! * late,
        0.05,
        at[2]! + velocity[2]! * late,
        vx * fast + (random() - 0.5) * 2,
        rise * (0.35 + random() * 0.9),
        vz * fast + (random() - 0.5) * 2,
        0.06 + random() ** 3 * 0.16,
      );
    }
  }

  function float(side: number, dt: number): void {
    const { floats, velocity } = craft;
    const o = Plane.floats + side * FLOAT_STRIDE;
    const depth = floats[o]!;
    const planing = floats[o + 1]!;
    const spray = floats[o + 2]!;
    const x = side === 0 ? -APART : APART;
    const out = side === 0 ? -1 : 1;
    const speed = Math.hypot(velocity[0]!, velocity[2]!);
    if (!(depth > 0)) {
      strip[side] = -1;
      dry[side]! += dt;
      // Water runs off it for a while.
      const left = drips[side]!;
      if (left > 0 && craft.height > 2.5) {
        drips[side] = left - dt;
        toWorld(at, craft, x, KEEL + 0.1, BOW + random() * (STERN - BOW));
        emit(
          ParticleKind.splash,
          at[0]!,
          at[1]!,
          at[2]!,
          velocity[0]! * 0.4,
          0,
          velocity[2]! * 0.4,
          (left / 7) * 9 * many * dt,
        );
      }
      return;
    }
    // Down onto the water with some speed: it bursts.
    if (dry[side]! > 0.4 && speed > 8) {
      const hard = clamp(0.3 - velocity[1]! * 0.5 + speed / 60, 0, 1.8);
      for (let k = 0; k < 6; k++) {
        const z = BOW + 0.5 + k * 0.6;
        sheet(x - CHINE, z, -1, 3 + random() * 3, 2 + random() * 3 * hard, 5 * hard * many, 1.5);
        sheet(x + CHINE, z, 1, 3 + random() * 3, 2 + random() * 3 * hard, 5 * hard * many, 1.5);
      }
    }
    dry[side] = 0;
    drips[side] = 7;

    // The wake, from the step.
    toWorld(at, craft, x, KEEL, STEP);
    const px = at[0]!;
    const pz = at[2]!;
    if (speed > 0.6) {
      const i = strip[side]!;
      const bx = from[side * 2]!;
      const bz = from[side * 2 + 1]!;
      const long = i < 0 ? 0 : Math.hypot(px - bx, pz - bz);
      if (i >= 0) wake.stretch(i, px, pz);
      if (i < 0 || long >= STRIP) {
        // Slow and deep it churns broadly; on the step it cuts a narrow white line.
        const broad = 1 - planing;
        const width = 1.1 + broad * (0.4 + Math.min(depth, 0.5) * 2.4);
        const strength = clamp(0.35 + speed / 16 + planing * 0.3, 0, 1);
        strip[side] = wake.add(px, pz, width, 0.3 + broad * 0.1, strength, now);
        from[side * 2] = px;
        from[side * 2 + 1] = pz;
      }
    }

    // The bow wave, then the sheets off the chines.
    const bow = clamp((speed - 1.5) / 8, 0, 1) * (1 - planing * 0.7);
    const fly = spray * clamp(speed / 25, 0, 1.3);
    for (let k = -1; k <= 1; k += 2) {
      const chine = x + k * CHINE;
      // Between the floats the sheets meet: less of them.
      const n = (k === out ? 1 : 0.5) * many * dt;
      sheet(chine, BOW, k, 1.4 + speed * 0.12, 1.4 + speed * 0.14, bow * 22 * n);
      sheet(chine, STEP - 0.4, k, 2.2 + speed * 0.16, 2 + fly * 5, fly * 60 * n, 0.6);
      sheet(chine, STEP + 0.2, k, 1.6 + speed * 0.12, 2 + fly * 4, fly * 40 * n);
    }
    // The tail of water behind the sterns.
    sheet(x, STERN + 0.6, out, 0.3, 2 + fly * 5, fly * 35 * many * dt);
  }

  function downwash(dt: number): void {
    const { floats, position, height } = craft;
    const w = clamp(floats[Plane.wash]! * 1.3, 0, 1) * smooth(REACH, REACH * 0.5, height);
    if (w <= 0.05) return;
    const ground = position[1]! - height;
    const surface = craft.surface;
    const water = wet(surface);
    const cx = position[0]!;
    const cz = position[2]!;
    // Fractions are carried over by chance.
    const count = (per: number): number => Math.floor(per * w * many * dt + random());

    if (water) {
      for (let n = count(380); n > 0; n--) {
        const a = random() * Math.PI * 2;
        const x = Math.cos(a);
        const z = Math.sin(a);
        const r = 3 + random() * random() * 10;
        const long = 1.2 + random() * 2.8;
        const i = ripples.add(
          cx + x * r,
          cz + z * r,
          0.08 + random() * random() * 0.4,
          0.3,
          clamp(w * (1.3 - r / 14) * (0.6 + random() * 0.8), 0, 1),
          now,
          x * (3 + 5 * w),
          z * (3 + 5 * w),
        );
        ripples.stretch(i, cx + x * (r + long), cz + z * (r + long));
      }
      // Fine spray torn off the ring under the blade tips.
      for (let n = count(3200); n > 0; n--) {
        const a = random() * Math.PI * 2;
        const x = Math.cos(a);
        const z = Math.sin(a);
        const r = 3.5 + random() * 4;
        const out = (4 + random() * 7) * w;
        drops.throw(
          cx + x * r,
          ground + 0.05,
          cz + z * r,
          x * out - z * 1.5,
          0.5 + random() * random() * 5 * w,
          z * out + x * 1.5,
          0.05 + random() ** 3 * 0.12,
        );
      }
      // Low over the water, a mist that stands round the rotor.
      for (let k = 0; k < 10; k++) {
        const a = random() * Math.PI * 2;
        const x = Math.cos(a);
        const z = Math.sin(a);
        const r = 4 + random() * 3;
        emit(
          ParticleKind.splash,
          cx + x * r,
          ground + 0.3 + random() * 0.5,
          cz + z * r,
          x,
          0.3 + random() * 1.2,
          z,
          30 * w * many * dt,
        );
      }
      return;
    }
    const loose = dusty(surface);
    for (let n = count(300 * loose); n > 0; n--) {
      const a = random() * Math.PI * 2;
      const x = Math.cos(a);
      const z = Math.sin(a);
      const r = 2.5 + random() * random() * 9;
      const i = dust.add(
        cx + x * r,
        cz + z * r,
        0.15 + random() * 0.6,
        0.7,
        clamp(w * (1.3 - r / 14) * (0.4 + random() * 0.7), 0, 1),
        now,
        x * (4 + 5 * w),
        z * (4 + 5 * w),
        // The land's drawn skin is not quite the sim's.
        ground + 0.07,
      );
      const long = 0.7 + random() * 2;
      dust.stretch(i, cx + x * (r + long), cz + z * (r + long));
    }
    for (let n = count(900 * (0.15 + loose)); n > 0; n--) {
      const a = random() * Math.PI * 2;
      const x = Math.cos(a);
      const z = Math.sin(a);
      const r = 2 + random() * 6;
      const out = 4 + random() * 8 * w;
      debris.throw(
        cx + x * r,
        ground,
        cz + z * r,
        x * out - z * 2,
        0.5 + random() * random() * 6 * w,
        z * out + x * 2,
        0.04 + random() ** 3 * 0.2,
      );
    }
  }

  function wheels(dt: number): void {
    const { floats, velocity, surface, position, height } = craft;
    const speed = Math.hypot(velocity[0]!, velocity[2]!);
    const grit = dusty(surface);
    const paved = grit <= 0.2;
    for (let i = 0; i < 3; i++) {
      const load = floats[Plane.legs + i * LEG_STRIDE + 1]!;
      if (!(load > 0.01) || wet(surface)) {
        up[i]! += dt;
        continue;
      }
      const landed = up[i]! > 0.4;
      up[i] = 0;
      const wheel = WHEELS[i]!;
      toWorld(at, craft, wheel[0], wheel[1], wheel[2]);
      const x = at[0]!;
      const y = Math.max(position[1]! - height, at[1]! - 0.2) + 0.1;
      const z = at[2]!;
      if (landed && speed > 8 && paved) {
        // The tyre is dragged up to speed: a puff, more the harder it comes down.
        const amount = clamp(speed / 20, 0, 1.6) * clamp(0.5 + load * 2, 0, 2) * 14 * many;
        emit(ParticleKind.smoke, x, y, z, velocity[0]! * 0.3, 0.3, velocity[2]! * 0.3, amount);
      }
      if (!paved && speed > 3) {
        const n = grit * clamp(speed / 20, 0, 1) * many * (landed ? 0.4 : dt);
        for (let k = Math.floor(n * 200 + random()); k > 0; k--)
          debris.throw(
            x,
            y - 0.1,
            z,
            velocity[0]! * 0.3 + (random() - 0.5) * 3,
            0.5 + random() * 2.5,
            velocity[2]! * 0.3 + (random() - 0.5) * 3,
            0.03 + random() * 0.05,
          );
      }
    }
  }

  return {
    wake,
    ripples,
    dust,
    debris,
    drops,
    /** Once a frame, after the machine's parts. */
    update(): void {
      const { dt, position, velocity, kind } = craft;
      // The photo mode: the world holds still.
      if (!(dt > 0)) return;
      if (kind !== machine) {
        machine = kind;
        reset();
      }
      // Put somewhere else: what was laid stays, but no strip runs across.
      const moved = Math.hypot(position[0]! - was[0]!, position[2]! - was[2]!);
      const reach = 20 + Math.hypot(velocity[0]!, velocity[2]!) * dt * 3;
      if (started && moved > reach) reset();
      started = true;
      was[0] = position[0]!;
      was[2] = position[2]!;
      now += dt;

      if (kind === Aircraft.sea) {
        float(0, dt);
        float(1, dt);
      } else if (kind === Aircraft.heli) downwash(dt);
      else wheels(dt);
      wake.write(now);
      ripples.write(now);
      dust.write(now);
      debris.step(dt);
      drops.step(dt);
    },
  };
}
