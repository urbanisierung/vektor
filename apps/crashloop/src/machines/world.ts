/** What every kind of machine gets to work with, and what it has to offer. */
import type { Effects, Lights } from "@vektor/engine";
import type { Manifest, Ref } from "@vektor/cluster";
import type { ClusterView } from "../cluster/view";
import type { Seating } from "./seating";
import type { Pose, Stage } from "./stage";
import type { Things } from "./things";
import type { Gauges, Traffic } from "./traffic";

export interface World {
  readonly stage: Stage;
  readonly effects: Pick<Effects, "emit">;
  readonly lights: Lights;
  readonly view: ClusterView;
  readonly seating: Seating;
  readonly things: Things;
  /** The last measurement; empty before the first. */
  gauges: Gauges;
  /** Seconds, stands still with the game. */
  time: number;
  /** Where the player looks from. */
  eye?: Readonly<ArrayLike<number>>;
  /** Close enough for small movements to be seen. */
  near(pose: Pose): boolean;
}

/** One kind of machine. All calls are optional. */
export interface Section {
  /** After the cluster has changed and everybody has a seat. At most four times a second. */
  change?(changed: readonly Manifest[], gone: readonly Ref[]): void;
  /** About once a second. */
  traffic?(traffic: Traffic): void;
  /** Once per frame. Must not allocate, and touches only pieces that move. */
  update?(dt: number): void;
}
