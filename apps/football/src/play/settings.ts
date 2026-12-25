/** What a player chose, kept in the browser. */
import type { Tier } from "@vektor/engine";
import type { View } from "../part";

/** What a key or a gamepad button does: names of `Button`, and the way of the stick. */
export const ACTIONS = [
  "up",
  "down",
  "left",
  "right",
  "pass",
  "through",
  "loft",
  "shoot",
  "sprint",
  "switch",
  "finesse",
  "trick",
  "keeper",
  "call",
] as const;
export type Action = (typeof ACTIONS)[number];

export interface Settings {
  quality: "auto" | Tier;
  camera: View["kind"];
  /** 0..1, 0.5 the usual. */
  zoom: number;
  height: number;
  replays: View["replays"];
  calm: boolean;
  /** `Help` of football-wasm. */
  help: 0 | 1 | 2;
  autoSwitch: boolean;
  autoSprint: boolean;
  vibration: boolean;
  radar: boolean;
  /** Teams told apart by shape and by blue and orange on the radar and the markers. */
  colourBlind: boolean;
  volumes: { master: number; crowd: number; effects: number; music: number };
  /** `KeyboardEvent.code`. */
  keys: Record<Action, string>;
  /** Index of a standard gamepad's button; -1 none. The stick moves besides. */
  pad: Record<Action, number>;
  /** The first match's hints have been shown. */
  taught: boolean;
  last: { home: string; away: string; hour: number; sky: string; minutes: number; skill: number };
}

export const DEFAULTS: Settings = {
  quality: "auto",
  camera: "tele",
  zoom: 0.5,
  height: 0.5,
  replays: "all",
  calm: false,
  help: 0,
  autoSwitch: true,
  autoSprint: false,
  vibration: true,
  radar: true,
  colourBlind: false,
  volumes: { master: 0.8, crowd: 0.8, effects: 0.8, music: 0.6 },
  keys: {
    up: "ArrowUp",
    down: "ArrowDown",
    left: "ArrowLeft",
    right: "ArrowRight",
    pass: "KeyS",
    through: "KeyW",
    loft: "KeyA",
    shoot: "KeyD",
    sprint: "ShiftLeft",
    switch: "Space",
    finesse: "KeyQ",
    trick: "KeyE",
    keeper: "KeyC",
    call: "KeyR",
  },
  pad: {
    up: 12,
    down: 13,
    left: 14,
    right: 15,
    pass: 0,
    shoot: 1,
    loft: 2,
    through: 3,
    switch: 4,
    finesse: 5,
    trick: 6,
    sprint: 7,
    keeper: 10,
    call: 11,
  },
  taught: false,
  last: { home: "lanterns", away: "tramuntana", hour: 21, sky: "rain", minutes: 4, skill: 1 },
};

const KEY = "floodlight.settings";

/** Saved values that still fit the defaults; anything else is dropped. */
export function merge<T>(into: T, saved: unknown): T {
  if (typeof into !== "object" || into === null)
    return typeof saved === typeof into ? (saved as T) : into;
  const from = (typeof saved === "object" && saved !== null ? saved : {}) as Record<
    string,
    unknown
  >;
  return Object.fromEntries(
    Object.entries(into).map(([k, v]) => [k, merge(v, from[k])]),
  ) as unknown as T;
}

export function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
export function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows may refuse: the choice lasts as long as the page.
  }
}

export const loadSettings = (): Settings => merge(DEFAULTS, read(KEY));
export const saveSettings = (settings: Settings): void => write(KEY, settings);
