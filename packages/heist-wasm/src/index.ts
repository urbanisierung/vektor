/** What `Sim.floats` and `Sim.words` of Drone Heist hold. Mirrors crates/heist/src/draw.rs and lib.rs. */
import type { Layout } from "@vektor/shell";

export const SEATS = 6;
export const TURRETS = 8;
export const ROVERS = 2;
export const TERMINALS = 5;
export const DOORS = 16;
export const PANES = 64;

/** Turrets, then rovers: what a guard can control. */
export const NODES = TURRETS + ROVERS;
export const BOLTS = 4;

export const SEAT_STRIDE = 20;
export const GUN_STRIDE = 16;
export const ROVER_STRIDE = 16;
export const BOLT_STRIDE = 8;
/** Where each kind starts in the floats. */
export const GUNS_AT = SEATS * SEAT_STRIDE;
export const ROVERS_AT = GUNS_AT + NODES * GUN_STRIDE;
export const BOLTS_AT = ROVERS_AT + ROVERS * ROVER_STRIDE;
export const LAYOUT: Layout = { abi: 2, floats: BOLTS_AT + BOLTS * BOLT_STRIDE, words: 20 };

export * from "./museum";

/** Offsets into one seat. Lengths in metres, angles in radians. */
export const Seat = {
  /** See `Role`. */
  role: 0,
  alive: 1,
  pos: 2,
  rot: 5,
  vel: 9,
  yaw: 12,
  pitch: 13,
  health: 14,
  cloaked: 15,
  /** 0..1, 1 when ready. */
  cloak: 16,
  stunned: 17,
  /** Security: the turret or, from TURRETS on, the rover they control. */
  node: 18,
  /** 0..1, how well a guard sees this drone; the alarm goes off at 1. */
  seen: 19,
} as const;

/** Per node, NODES of them. */
export const Gun = {
  /** The camera and the muzzle. */
  pos: 0,
  yaw: 3,
  pitch: 4,
  /** 0..1, 1 when the laser can fire. */
  ready: 5,
  /** Counts laser shots, wraps at 256. */
  shots: 6,
  /** Where the last shot ended. */
  end: 7,
  /** 1 + seat, 0 for nobody. */
  operator: 10,
  /** 0..1 while the trigger is held; fires at 1. */
  charge: 11,
  /** 0..1, 1 when the EMP can fire. A guard has one EMP charge for all nodes. */
  emp: 12,
} as const;

/** The box is 0.6 wide, 0.28 high, 0.84 long; its dome and weapon are gun TURRETS + n. */
export const Rover = { pos: 0, rot: 3, vel: 7, wheels: 10 } as const;

/** An EMP in flight. */
export const Bolt = {
  /** 1 + the node it came from, 0 for none. */
  from: 0,
  pos: 1,
  dir: 4,
} as const;

export const Role = { none: 0, drone: 1, security: 2 } as const;
/** The seat's options for `Sim.solo`: which side seat 0 plays, every round. 0 takes turns.
 * `lesson`: a drone alone in a round without an end, with two terminals done. */
export const Side = { turns: 0, security: 1, drone: 2, lesson: 3 } as const;
/** `node` goes into the buttons above bit 8 as 1 + node, 0 for no change. */
export const Button = { up: 1, down: 2, special: 4, fire: 8, nodeShift: 8 } as const;
export const Phase = { lobby: 0, countdown: 1, playing: 2, results: 3 } as const;
/** Two bits per door. */
export const Door = { open: 0, closed: 1, locked: 2 } as const;
/** Of a solid. The n-th door and pane in the list belong to bit pair n of `doors`, bit n of `panes`. */
export const Kind = {
  marble: 0,
  wall: 1,
  steel: 2,
  glass: 3,
  pane: 4,
  door: 5,
  rack: 6,
  duct: 7,
  /** The block under an exhibit, a case or a terminal. */
  plinth: 8,
  /** A glass hood on a plinth; breaks, so it counts among the panes. */
  case: 9,
  /** The box around a large free-standing piece. */
  exhibit: 10,
  bench: 11,
  ramp: 12,
} as const;

/** Offsets into the words. */
export const Match = {
  phase: 0,
  ticksLeft: 1,
  alert: 2,
  /** Bit per seat. */
  escaped: 3,
  doors: 4,
  lasers: 5,
  /** Bit per pane, two words: broken. */
  panes: 6,
  /** Percent, TERMINALS words. */
  terminals: 8,
  /** See `Role`. */
  winner: 13,
  /** Ticks until the alarm is over. */
  alarm: 14,
  /** Ticks until the doors unlock. */
  lock: 15,
  /** Drones that must escape to win. */
  needed: 16,
} as const;

/** `Cue.kind`. `seat` is a drone's unless noted, 255 for nobody. */
export const CueKind = {
  /** Laser: from the muzzle along `dir`, `strength` metres long. `seat`: the node. */
  shot: 0,
  /** A drone was hit; `strength` 0..1 of its health. */
  hit: 1,
  /** `seat`: the pane; the shards fly along `dir`. */
  glass: 2,
  /** `seat`: the terminal, as in ping and hacked. */
  hackStart: 3,
  /** Once a second while decrypting; `strength` 0..1 done. */
  ping: 4,
  hacked: 5,
  /** `seat`: the door; `strength`: see `Door`. */
  door: 6,
  alarm: 7,
  alarmOver: 8,
  /** An EMP left the muzzle. `seat`: the node, as in empBurst. */
  emp: 9,
  empBurst: 10,
  stun: 11,
  /** Bumped into something at `strength` m/s. */
  bump: 12,
  /** Shot down or wrecked. */
  crash: 13,
  cloak: 14,
  escape: 15,
  /** The vent on the roof opened. */
  hatch: 16,
  /** `strength`: seconds left, 0 is the start. */
  countdown: 17,
  roundOver: 18,
} as const;
