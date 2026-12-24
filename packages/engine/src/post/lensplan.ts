import type { Lens, Tier } from "../api";

/** Largest circle of confusion radius, in picture heights. */
export const COC_MAX = 0.02;
/** Longest motion streak, in picture widths. */
export const STREAK_MAX = 0.04;
/** Side of a velocity tile in output pixels; lens.wgsl has a copy. */
export const TILE = 20;
const FILM_FRAME = 1 / 25;

/** Output pixels of radius per unit of 1/focus - 1/distance. */
export const cocScale = (aperture: number, fov: number, height: number): number =>
  (0.5 * aperture * height) / (2 * Math.tan(fov / 2));

/** Radius in output pixels, negative before the focus. lens.wgsl `coc` mirrors it. */
export function circleOfConfusion(
  distance: number,
  focus: number,
  aperture: number,
  fov: number,
  height: number,
): number {
  if (focus <= 0 || aperture <= 0) return 0;
  const radius = cocScale(aperture, fov, height) * (1 / focus - 1 / distance);
  return Math.max(-COC_MAX * height, Math.min(COC_MAX * height, radius));
}

/** What a frame's velocity is multiplied by to give the streak of the film. */
export const motionScale = (shutter: number, speed: number, dt: number): number =>
  dt > 0 ? (shutter * FILM_FRAME * speed) / dt : 0;

/** Which parts run; `jumped`: the picture was cut or the camera placed anew. */
export const lensPlan = (
  lens: Pick<Lens, "focus" | "aperture" | "shutter" | "speed">,
  dt: number,
  jumped: boolean,
): { dof: boolean; motion: boolean } => ({
  dof: lens.aperture > 0 && lens.focus > 0,
  motion: !jumped && motionScale(lens.shutter, lens.speed, dt) > 0,
});

export const tapsFor = (tier: Tier): { gather: number; motion: number } => {
  if (tier === "phone" || tier === "low") return { gather: 10, motion: 8 };
  return { gather: tier === "medium" ? 16 : 32, motion: 12 };
};
