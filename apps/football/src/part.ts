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
  /** Something staged: walk-out, line-up, ceremony. Set together with `replay`. Acts then may be those of `StageAct`. */
  scene: boolean;
  /** Seconds that passed in what is shown: less than the frame's in slow motion, 0 while it stands. Bodies move by this one. */
  dt: number;
  /** The picture has jumped: springs, blends and planted feet begin anew. For one frame. */
  cut: boolean;
}

/** What people do only in scenes, in `About.act` beside `Act`. `since`, `meetIn` and `meetAt` count as always. */
export const StageAct = {
  /** Upright and calm, one behind the other. */
  walkOut: 64,
  /** Stands in line, looks ahead. Variant 0 hands behind the back, 1 arms on the neighbours' shoulders. */
  lineUp: 65,
  /** The right hand reaches `meetAt`. */
  shake: 66,
  applaud: 67,
  /** Both hands hold the cup at `meetAt`, which rises over the head. */
  lift: 68,
  /** The referee flips the coin: up at `meetIn` 0. */
  toss: 69,
} as const;

/** Where things stand around the pitch, metres. `stadium` changes the values while it builds; `show` keeps its cameras by them. */
export interface Places {
  /** The main camera when the ball is in the middle; it may slide 40 m along x. Nothing stands between it and the pitch. */
  gantry: [number, number, number];
  /** Where the teams come out, on the ground. */
  tunnel: [number, number, number];
  /** The middle of each bench, home and away. */
  benches: [[number, number, number], [number, number, number]];
  /** Free air for cameras: up to this far from the centre spot in x and z, from the grass to below `roof`. */
  free: { x: number; z: number; roof: number };
  /** Everything of the stadium lies below this height and within this radius. */
  top: number;
  radius: number;
}

/** The camera as the player wants it, and what others need to know of it. `play` writes the wishes, `show` the rest. */
export interface View {
  /** `end` looks from goal to goal, `behind` over the shoulder of the leading player. */
  kind: "tele" | "wide" | "end" | "behind";
  /** Both 0..1, 0.5 the usual. */
  zoom: number;
  height: number;
  replays: "all" | "goals" | "none";
  /** No shake, no fast sweeps. */
  calm: boolean;
  /** Where up on the stick points, as `Body.yaw`: 0 along -Z. Turn the stick by it. */
  yaw: number;
  /** Something runs that a press may skip. `show` listens to presses itself. */
  skippable: boolean;
  /** Set it to open or close photo mode; time stands still meanwhile. */
  photo: boolean;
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
  readonly places: Places;
  readonly view: View;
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
