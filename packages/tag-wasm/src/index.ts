/** What `Sim.floats` and `Sim.words` of Parkour Tag hold. Mirrors crates/tag/src/draw.rs and lib.rs. */
import type { Layout } from "@vektor/shell";

export const SEATS = 8;
export const RUNNER_STRIDE = 16;
export const LAYOUT: Layout = { abi: 1, floats: SEATS * RUNNER_STRIDE, words: 8 + SEATS };

/** Offsets into one runner. Lengths in metres, angles in radians, times in seconds. */
export const Runner = {
  active: 0,
  /** Between the feet, xyz. */
  pos: 1,
  yaw: 4,
  pitch: 5,
  vel: 6,
  /** Of the capsule: lower while sliding. */
  height: 9,
  /** Positive leans right. */
  lean: 10,
  /** Of the steps, in strides. */
  stride: 11,
  /** See `Move`. */
  move: 12,
  since: 13,
  /** 1 when ready. */
  lunge: 14,
  /** What is left on the burning plaza, 1 to 0. */
  grace: 15,
} as const;

export const Move = { ground: 0, air: 1, slide: 2, wallLeft: 3, wallRight: 4, mantle: 5 } as const;
export const Button = { jump: 1, crouch: 2, lunge: 4 } as const;
export const Phase = { lobby: 0, countdown: 1, playing: 2, results: 3 } as const;
export const Mode = { hotPotato: 0, lava: 1 } as const;
/** Of a solid. */
export const Kind = { plaza: 0, concrete: 1, steel: 2, glass: 3 } as const;

/** Offsets into the words. `hunters` and `winners` have a bit per seat, `scores` counts ticks. */
export const Match = {
  phase: 0,
  ticksLeft: 1,
  mode: 2,
  hunters: 3,
  winners: 4,
  scores: 8,
} as const;

/** Of a cue. `pos` is at the feet, `dir` the velocity unless something else is said. */
export const CueKind = {
  jump: 0,
  /** `strength`: how fast it fell, m/s. */
  land: 1,
  /** `dir`: the normal of the wall. */
  wallRun: 2,
  /** `dir`: the normal of the wall. */
  kick: 3,
  slide: 4,
  mantle: 5,
  lunge: 6,
  /** `seat` was tagged by the seat in `strength`. */
  tag: 7,
  /** Out of grace on the plaza. */
  caught: 8,
  /** Seat 255. `strength`: seconds left, 5 to 1; 0 is go. */
  countdown: 9,
} as const;
