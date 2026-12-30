import type { Engine } from "@vektor/engine";
import type { Desk, Road } from "@vektor/formula-wasm";
import type { Controls, Session, Sim } from "@vektor/shell";
import type { Circuit } from "./circuits";

/** Every part of the picture: `update` runs once per frame after `sim.view`, in the order of game.ts, and must not allocate. */
export interface Part {
  update(dt: number, time: number, cues: number): void;
  /** For stills: loads what the camera sees from where it is now. */
  settle?(): Promise<void>;
}

/** What all parts share. Whoever adds a field says here who writes it. */
export interface Stage {
  readonly engine: Engine;
  readonly sim: Sim;
  readonly session: Session;
  /** A still: no menu, no sound. */
  readonly still: boolean;
  readonly params: URLSearchParams;
  readonly road: Road;
  readonly desk: Desk;
  /** One per page: another one is another address, `?track=n`. */
  readonly circuit: Circuit;
  readonly view: View;
  /** What the player asks for, before the car helps. Written by feel/. */
  readonly hands: Controls;
  readonly mood: Mood;
  /** The land as it is drawn. Written by land/ after `prepare` of venue/ground.ts, before the parts behind it are made. */
  ground: Ground | null;
  /** Where trees stand in it. Written by land/, too. */
  growth: Growth | null;
  /** Television, scenes, replays. Written by show/ before play/ is made. */
  show: Show | null;
}

export interface Growth {
  /** Kinds in the order of `TREES` in land/read.ts; `size` 1 is full grown. */
  readonly trees: {
    readonly count: number;
    readonly kind: Uint8Array;
    readonly size: Float32Array;
    readonly x: Float32Array;
    readonly z: Float32Array;
  };
  /** Whether something that reaches so far may stand there. */
  free(x: number, z: number, reach: number): boolean;
}

/** What show/ does when play/ asks for it. While it is `busy` it takes every press, and one of them ends it. */
export interface Show {
  /** A scene, a replay or the photo mode is on. */
  readonly busy: boolean;
  /** Along the grid to the player's car; the start lights wait. */
  flight(): void;
  /** The flag, the lap back, the podium for the first three of `order`; then `done`. */
  finale(order: readonly number[], done: () => void): void;
  /** There is something to see again. */
  readonly taped: boolean;
  /** The world stands still meanwhile; `done` when the viewer has closed it. */
  replay(kind: "replay" | "photo", done: () => void): void;
  /** The computer races against itself, filmed: behind the menu, and with `?watch` alone. */
  watch(on: boolean): void;
  readonly watching: boolean;
}

export type MoodName = "evening" | "noon" | "mist" | "overcast" | "dusk" | "rain";

/** The light of a session. The race's rain draws its clouds over any of them. */
export interface Mood {
  /** Written by play/. */
  name: MoodName;
  /** 0..1: how much of the lamps, windows and lights burns. Written by sky.ts. */
  lamps: number;
}

/** A square grid of heights around the origin, rows along x, then z, metres. */
export interface Ground {
  readonly side: number;
  readonly spacing: number;
  readonly heights: Float32Array<ArrayBuffer>;
}

/** Whose picture is on the screen: `own` the player's, else show/'s; `watch` has the running order, scenes and replays no display. */
export type OnAir = "own" | "scene" | "replay" | "watch";

/** Which camera is on. `camera` and `back` are written by feel/ (its keys), the rest by play/, which may set all; read by all. */
export interface View {
  /** `nose` and `pod` are cameras on the car: over its nose, and over the driver's head. `tv`: somebody else moves the camera. */
  camera: "chase" | "cockpit" | "nose" | "pod" | "tv";
  /** The car it follows: the player's, or after the finish another one. */
  car: number;
  /** The player's team: see `teamOf` in names/. */
  team: number;
  /** On the player's car, 0: that of its team. Written by play/. */
  number: number;
  /** The player's: into `HELMETS` of play/store.ts, -1: that of its team. Written by play/. */
  helmet: number;
  back: boolean;
  /** Seconds that this lap is behind the ghost here, negative ahead; 0 without one. */
  delta: number;
  /** The taped car now: x, y, z, rotation (4), steering, speed; null when there is none. Written by play/. */
  ghost: Float32Array | null;
  /** Written by show/. */
  air: OnAir;
  /** Less movement of the picture. */
  calm: boolean;
  /** The lesson is on. Written by play/. */
  learning: boolean;
  /** The ideal line as arrows on the road. Written by play/. */
  line: boolean;
}
