/** What every view works with, and what a view is. */
import type { Camera } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import type { Craft } from "../craft";

export interface Seeing {
  camera: Camera;
  craft: Craft;
  city: City;
  reducedMotion: boolean;
  /** Where the player looks beyond where the view does: right and up, radians. */
  yaw: number;
  pitch: number;
  /** The wheel: above 1 is closer. */
  zoom: number;
  /** Width of the picture by its height. */
  aspect: number;
  /** In the cockpit: what the pilot looks at. */
  glance: Glance;
}

/** Out over the nose, everything in the cockpit, or the dials from close by. */
export type Glance = "ahead" | "all" | "dials";

export interface Viewpoint {
  /** `cut`: the first frame of it, or the aircraft has been put elsewhere: nothing swings over. */
  update(dt: number, cut: boolean): void;
}
