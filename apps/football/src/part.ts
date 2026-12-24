import type { Engine } from "@vektor/engine";
import type { Board } from "@vektor/football-wasm";
import type { Session, Sim } from "@vektor/shell";
import type { Fixture } from "./fixture";
import type { Mood } from "./mood";

/** The match as it is shown now: the live one, or a replay that `show` puts here. Laid out as `sim.floats` and `sim.words`. */
export interface Seen {
  readonly floats: Float32Array<ArrayBuffer>;
  readonly words: Uint32Array<ArrayBuffer>;
  /** A replay runs: no display of the match, no controls. */
  replay: boolean;
}

/** What every part of the page gets. */
export interface Stage {
  readonly engine: Engine;
  /** To step and command. What the picture shows is in `seen`, never read `sim.floats` for it. */
  readonly sim: Sim;
  readonly seen: Seen;
  readonly board: Board;
  readonly session: Session;
  readonly fixture: Fixture;
  /** Of the supporters: for `fans` and `sound`. */
  readonly mood: Mood;
  readonly params: URLSearchParams;
  /** No menu, no sound. */
  readonly still: boolean;
}

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  /** Valid entries in `sim.cues` as `cues`. */
  update(dt: number, time: number, cues: number): void;
  /** A still waits for it. */
  settle?(): Promise<void>;
}
