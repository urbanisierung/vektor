/** What the pieces of show/ say to each other. */
import type { Team } from "../cars/teams";

/** Something on the tape that one may want to see again. */
export interface Mark {
  /** Seconds on the tape. */
  time: number;
  kind: "pass" | "hit" | "out" | "stop" | "fastest" | "flag";
  car: number;
  /** Who was passed or touched, or -1. */
  other: number;
}

/** `tv`: the director's choice of cameras; the four on the car are those of feel/; `free`: the viewer's own. */
export const PLAYER_CAMERAS = [
  "tv",
  "track",
  "heli",
  "chase",
  "cockpit",
  "pod",
  "nose",
  "free",
] as const;
export type PlayerCamera = (typeof PLAYER_CAMERAS)[number];

/** The state of a replay. The deck writes what the viewer wants, index.ts moves `time` on and shows it. */
export interface Player {
  /** Seconds on the tape, and its ends. */
  time: number;
  from: number;
  to: number;
  playing: boolean;
  /** 1, 0.5, 0.25, 0.1. */
  rate: number;
  car: number;
  camera: PlayerCamera;
  readonly marks: readonly Mark[];
}

/** Where a camera is, and its glass. */
export interface Shot {
  readonly eye: Float32Array<ArrayBuffer>;
  readonly at: Float32Array<ArrayBuffer>;
  /** Vertical, radians. */
  fov: number;
  roll: number;
  /** Metres to what is sharp, 0 all of it; and the width of the opening, metres. */
  focus: number;
  aperture: number;
}
export const createShot = (): Shot => ({
  eye: new Float32Array(3),
  at: new Float32Array(3),
  fov: 0.6,
  roll: 0,
  focus: 0,
  aperture: 0,
});

/** One of the three on the podium: as in cars/teams.ts. */
export interface Winner {
  team: number;
  seat: number;
  /** Instead of the team's: the player's own number and helmet. */
  look?: Team;
}
