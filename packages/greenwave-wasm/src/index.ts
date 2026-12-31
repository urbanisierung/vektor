/** The browser side of crates/greenwave: offsets into its floats and words, and commands. */
import type { Layout, Sim } from "@vektor/shell";

/** `CARS` and `CAR` in crates/greenwave; `NEAR`, `LANES` and `VEHICLE` of its lights and cross traffic. */
export const CARS = 6;
export const CAR_STRIDE = 28;
export const NEAR = 8;
export const LANES = 2;
export const VEHICLE_STRIDE = 6;

/** Of one car, at `car * CAR_STRIDE`: `at` in draw.rs. Metres, seconds, radians; shares are 0..1. Wheels: front left, front right, rear left, rear right. */
export const Car = {
  /** Centre of mass. */
  pos: 0,
  /** Quaternion xyzw: from its own axes (x right, y up, -z ahead) to the world. */
  rot: 3,
  vel: 7,
  /** Of the front wheels, positive right. */
  steer: 10,
  rpm: 11,
  /** Of the boost: what is left, and what goes out now. */
  store: 12,
  flow: 13,
  /** Four wheels: how far each is pressed in from rest, metres; rad/s; slip, 1 at the most grip. */
  press: 14,
  spin: 18,
  slip: 22,
  /** Along the course, and right of its centre. */
  s: 26,
  d: 27,
} as const;

const VEHICLES = CARS * CAR_STRIDE;
const TIME = VEHICLES + NEAR * LANES * VEHICLE_STRIDE;
/** `own` in draw.rs. */
export const Own = {
  /** `NEAR * LANES` vehicles that cross: x, y, z of the middle, the level way they go (x, z), kind + 1 or 0 for none. */
  vehicles: VEHICLES,
  /** Since the start; stands after the finish. */
  time: TIME,
  /** How deep in a slipstream. */
  draft: TIME + 1,
  /** Of each car: its time, 0 while under way. */
  finish: TIME + 2,
} as const;
/** `word` in draw.rs. */
export const Word = {
  phase: 0,
  since: 1,
  /** Ticks since the start: the lights go by it. */
  race: 2,
  count: 3,
  flags: 4,
  /** Greens in a row, and all of them. */
  chain: 5,
  greens: 6,
  /** Index of the first of the `NEAR` junctions told, and of the player's next one. */
  first: 7,
  next: 8,
  /** `Light` of each. */
  lights: 9,
  /** One word a car: see `placeOf`, `gearOf`, `onGround`. */
  carsAt: 9 + NEAR,
} as const;
/** `Host` in draw.rs. */
export const LAYOUT: Layout = { abi: 902, floats: Own.finish + CARS, words: Word.carsAt + CARS };

export const Phase = { countdown: 0, race: 1, finished: 2 } as const;
export const Light = { red: 0, amber: 1, green: 2 } as const;
export const Flag = { wrong: 1, done: 2, autopilot: 4 } as const;
/** Half of the body of a vehicle that crosses, metres: `KINDS` in wave.rs. A cab, a van, a bus. */
export const VEHICLES_HALF = [
  [0.95, 0.75, 2.4],
  [1.05, 1.2, 2.9],
  [1.27, 1.55, 6.1],
] as const;
/** `cue` in lib.rs. Strength: number called; -; m/s; greens in a row; -; place from 1; gear; -; m/s. */
export const CueKind = {
  count: 1,
  go: 2,
  hit: 3,
  green: 4,
  missed: 5,
  finish: 6,
  shift: 7,
  reset: 8,
  landed: 9,
} as const;
/** Bits of `Controls.buttons`. The stick: x steers, y drives and brakes. */
export const Button = { boost: 1, handbrake: 2, reset: 4 } as const;

/** Out of `Word.carsAt`: place from 0, gear (-1 back). */
export const placeOf = (word: number): number => word & 15;
export const gearOf = (word: number): number => ((word >> 4) & 15) - 1;
export const onGround = (word: number, wheel: number): boolean => ((word >> (8 + wheel)) & 1) === 1;

/** Ticks of a cycle of the lights, and of it green and amber: `CYCLE`, `GREEN`, `AMBER` in wave.rs. */
export const CYCLE = 24 * 60;
export const GREEN = 8 * 60;
export const AMBER = 2 * 60;
/** `light` in wave.rs. `late` of the junction, see `openLate`; `tick` is `Word.race`. */
export const lightAt = (late: number, tick: number): number => {
  const t = (tick + CYCLE - (late % CYCLE)) % CYCLE;
  return t < GREEN ? Light.green : t < GREEN + AMBER ? Light.amber : Light.red;
};
/** Of `count` junctions: ticks after the start at which the first green comes. */
export function openLate(sim: Pick<Sim, "exports">, count: number): number[] {
  const { late } = sim.exports as unknown as { late(i: number): number };
  return Array.from({ length: count }, (_, i) => late(i));
}

/** Which city, a number of `FILES` in crates/greenwave/src/course.rs: before `sim.solo`. */
export function chooseCity(sim: Pick<Sim, "exports">, city: number): void {
  (sim.exports as unknown as { city(i: number): void }).city(city);
}

/** `Command` in crates/greenwave/src/command.rs. */
export interface Desk {
  /** `rivals` up to 5, `level` 0..1, down to -1 for a lesson. */
  race(rivals: number, level: number): void;
  autopilot(on: boolean): void;
  /** The player's car to `s` metres along the course at `speed` m/s; the race runs. For pictures and tests. */
  put(s: number, speed: number): void;
}
export function openDesk(sim: Pick<Sim, "exports">): Desk {
  const { command } = sim.exports as unknown as {
    command(kind: number, a: number, b: number): void;
  };
  return {
    race: (rivals, level) => command(0, rivals, level),
    autopilot: (on) => command(1, on ? 1 : 0, 0),
    put: (s, speed) => command(2, s, speed),
  };
}
