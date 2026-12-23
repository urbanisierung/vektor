/** What the parts of `play` and `sound` hand to each other. Types and constants only. */
import type { Tier } from "@vektor/engine";

export const ACTIONS = [
  "forward",
  "back",
  "left",
  "right",
  "jump",
  "sprint",
  "strike",
  "guard",
  "dodge",
  "use",
  "lock",
  "lamp",
  "parasol",
  "hour",
  "map",
  "journal",
  "pause",
] as const;
export type Action = (typeof ACTIONS)[number];

/** `KeyboardEvent.code` values per action, and "Mouse0".."Mouse4" for `MouseEvent.button`. */
export type Bindings = Record<Action, string[]>;
/** Indices into `Gamepad.buttons`, standard layout. */
export type PadBindings = Record<Action, number[]>;

export interface Volumes {
  /** All 0..1. */
  master: number;
  effects: number;
  ambience: number;
  music: number;
}

export interface Settings {
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  volume: Volumes;
  /** 0.2..3 */
  sensitivity: number;
  /** Vertical degrees, 45..80. */
  fov: number;
  invertY: boolean;
  /** Press once to start and once to stop, instead of holding. */
  toggle: { sprint: boolean; guard: boolean; hour: boolean };
  reducedMotion: boolean;
  /** 0.85..1.6 */
  textScale: number;
  bindings: Bindings;
  pad: PadBindings;
}

/** What a save says about itself in the menu. */
export interface SaveMeta {
  /** `Date.now()`. */
  at: number;
  /** Index of `Place`: the nearest. */
  place: number;
  /** Index of `Hour`. */
  hour: number;
  /** Bells rung, 0..5. */
  bells: number;
  /** Seconds played. */
  played: number;
}
