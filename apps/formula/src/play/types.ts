/** What the pieces of play/ say to each other. */

export interface Settings {
  /** Bits of `Help` in @vektor/formula-wasm. */
  help: number;
  /** All damage that the others suffer, and a tank that can run dry. */
  strict: boolean;
  /** What the display shows more: the page of the car. */
  details: boolean;
  team: number;
  /** On the car, 2..99. */
  number: number;
  helmet: number;
  camera: "chase" | "cockpit" | "nose" | "pod";
  calm: boolean;
  /** Display: everything, or only speed, gear, place and lap time. */
  reduced: boolean;
  /** Colours that tell apart without red and green. */
  colourBlind: boolean;
  /** Text size factor: 0.85, 1 or 1.2. */
  text: number;
  /** 0..1, read by sound/. */
  volume: number;
}

/** `race` is a quick one; `weekend` and `championship` have qualifying first. */
export type Mode = "race" | "weekend" | "championship" | "trial";

/** What the menu asks the game to do. */
export type Choice =
  | { kind: "start"; mode: Mode; laps: number; level: number }
  | { kind: "resume" }
  | { kind: "restart" }
  | { kind: "quit" };

/** A car at the flag, by place. `time` in seconds, 0 where it did not finish. */
export interface Finisher {
  car: number;
  time: number;
  /** Its best lap, what counts in qualifying; 0 or absent without one. */
  best?: number;
  /** Seconds added to its time. */
  penalty?: number;
}

/** One press, from keys, gamepad or a finger: what moves through menus. */
export type Nav = "up" | "down" | "left" | "right" | "ok" | "back";
