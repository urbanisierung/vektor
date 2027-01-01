/** What the parts of `play` and `sound` hand to each other. Types and constants only. */
import type { Tier } from "@vektor/engine";

import type { Keys } from "./bindings";

export type Units = "aviation" | "metric";
/** The stick asks for bank and climb, or moves the rudders. */
export type Assist = "easy" | "real";
export type AircraftId = "kite" | "heron" | "wasp";

export interface Volumes {
  /** All 0..1. */
  master: number;
  engine: number;
  world: number;
  music: number;
}

export interface Settings {
  /** null keeps the engine's own choice. */
  tier: Tier | null;
  volume: Volumes;
  units: Units;
  assist: Assist;
  /** Touch steers by tilting the phone. */
  tilt: boolean;
  invertY: boolean;
  /** 0.2..3 */
  sensitivity: number;
  /** How much of the sky's wind, gusts and warm air one wants, 0..1.5; see `AIRS`. */
  air: number;
  reducedMotion: boolean;
  /** 0.85..1.6 */
  textScale: number;
  music: boolean;
  /** One flies from the pilot's seat. */
  cockpit: boolean;
  /** The instructor is heard, too. */
  voice: boolean;
  /** The keys that the player has changed; a change is a new object. */
  keys: Keys;
}

/** What the fingers ask for; `play/controls.ts` adds it to keys and pad. */
export interface TouchState {
  active: boolean;
  /** -1..1, right and nose up. */
  roll: number;
  pitch: number;
  /** -1..1 */
  rudder: number;
  /** 0..1, or null while no finger has set it. */
  throttle: number | null;
  /** `Button` bits of @vektor/hudson-wasm. */
  buttons: number;
  /** The menu button was pressed; whoever reads it clears it. */
  menu: boolean;
  /** So was the photo button. */
  photo: boolean;
}

/** Metres in the city: x east, z south. Heading in radians clockwise from north. */
export interface Fix {
  x: number;
  y: number;
  z: number;
  heading: number;
}

/** What the sound hears each frame. Reused: do not keep it. */
export interface Hearing {
  aircraft: AircraftId;
  /** Seconds. */
  dt: number;
  /** Turns per second of the propeller or rotor. */
  turns: number;
  /** 0..1 */
  power: number;
  airspeed: number;
  /** Above the ground or water. */
  height: number;
  /** Angle of attack, radians. */
  attack: number;
  flaps: number;
  onWater: boolean;
  onGround: boolean;
  /** Camera inside the cabin. */
  inside: boolean;
  /** Metres from the camera to the aircraft, and how fast it grows (m/s), for the Doppler shift. */
  distance: number;
  closing: number;
  rain: number;
  /** What lies below and around, shares: houses, water. They change slowly. */
  town: number;
  coast: number;
  /** A city that never sleeps: far sirens instead of church bells. */
  sleepless: boolean;
  /** Wheels, skids or floats met the ground or the water this frame: metres per second downwards, 0 if not. */
  touch: number;
  /** Something slid over the ground from this frame on: metres per second, 0 if not. */
  scrape: number;
  /** Of stall, gusts and rough ground, a share, as `Plane.shake`. */
  shake: number;
  /** A flight ended this frame: one thud. */
  thud: boolean;
  paused: boolean;
}

export type { Sight } from "../landmarks/list";
