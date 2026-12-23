/** What `Sim.floats` and `Sim.words` of Drone Heist hold. Mirrors crates/heist/src/draw.rs and lib.rs. */
import type { Layout } from "@vektor/shell";

export const SEATS = 6;
export const TURRETS = 8;
export const ROVERS = 2;
export const TERMINALS = 5;
export const DOORS = 16;
export const PANES = 64;

export const SEAT_STRIDE = 20;
export const TURRET_STRIDE = 12;
export const ROVER_STRIDE = 16;
/** Where each kind starts in the floats. */
export const TURRETS_AT = SEATS * SEAT_STRIDE;
export const ROVERS_AT = TURRETS_AT + TURRETS * TURRET_STRIDE;
/** Positions, xyz each. */
export const TERMINALS_AT = ROVERS_AT + ROVERS * ROVER_STRIDE;
export const LAYOUT: Layout = { abi: 1, floats: TERMINALS_AT + TERMINALS * 3, words: 16 };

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
  /** 1 when ready. */
  cloak: 16,
  stunned: 17,
  /** Security: the turret or, from TURRETS on, the rover they control. */
  node: 18,
} as const;

export const Turret = {
  pos: 0,
  yaw: 3,
  pitch: 4,
  /** 1 when it can fire. */
  ready: 5,
  /** Counts shots, wraps at 256. */
  shots: 6,
  /** Where the last shot ended. */
  end: 7,
  /** 1 + seat, 0 for nobody. */
  operator: 10,
} as const;

export const Rover = { pos: 0, rot: 3, vel: 7, wheels: 10, ready: 14, operator: 15 } as const;

export const Role = { none: 0, drone: 1, security: 2 } as const;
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
} as const;
