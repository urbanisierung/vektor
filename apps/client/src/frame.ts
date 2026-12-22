import type { Engine } from "@vektor/engine";
import type { Sim } from "@vektor/sim-wasm";

/** What content and game modules see each frame, after `sim.view()`. Reused: do not keep it. */
export interface GameFrame {
  readonly engine: Engine;
  readonly sim: Sim;
  /** Seconds, already clamped. */
  dt: number;
  time: number;
  /** Valid entries in `sim.events`. */
  events: number;
}

/** A part of the client. Runs once per rendered frame and must not allocate. */
export interface Part {
  update(frame: GameFrame): void;
}
