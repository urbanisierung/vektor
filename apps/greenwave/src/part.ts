import type { Engine, Lights } from "@vektor/engine";
import type { Desk } from "@vektor/greenwave-wasm";
import type { GameFrame, Session, Sim } from "@vektor/shell";
import type { Weather } from "@vektor/hudson/weather";
import type { Course } from "./course/course";

/** What every part of the picture is given. */
export interface Stage {
  engine: Engine;
  sim: Sim;
  session: Session;
  desk: Desk;
  course: Course;
  /** Its place in `CITIES`. */
  city: number;
  /** Ticks after the start at which the first green reaches each junction. */
  late: readonly number[];
  params: URLSearchParams;
  /** Hour and sky; a city may let it change along the way. */
  weather: Weather;
  /** Metres over the sea of the land that is drawn, for what lies on it: the course is smoother. */
  ground(x: number, z: number): number;
  /** For pictures: no menu, no sound. */
  still: boolean;
  /** Written by the camera. */
  view: { inside: boolean };
}
/** `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(frame: GameFrame): void;
}

/** Room to spare for those that come later in the frame: the engine takes 256. */
const MOST = 250;
/** Appends a light for this frame. `outer` 0: to all sides; else a spot with the half angle's cosine, `inner` likewise. */
export function shine(
  lights: Lights,
  x: number,
  y: number,
  z: number,
  range: number,
  r: number,
  g: number,
  b: number,
  dx = 0,
  dy = -1,
  dz = 0,
  outer = 0,
  inner = 0,
  shadow = false,
): void {
  if (lights.count >= MOST) return;
  const { data } = lights;
  const o = lights.count++ * 16;
  data[o] = x;
  data[o + 1] = y;
  data[o + 2] = z;
  data[o + 3] = range;
  data[o + 4] = r;
  data[o + 5] = g;
  data[o + 6] = b;
  data[o + 7] = outer > 0 ? 1 : 0;
  data[o + 8] = dx;
  data[o + 9] = dy;
  data[o + 10] = dz;
  data[o + 11] = outer;
  data[o + 12] = inner;
  data[o + 13] = shadow ? 1 : 0;
  data[o + 14] = 0;
  data[o + 15] = 0;
}
