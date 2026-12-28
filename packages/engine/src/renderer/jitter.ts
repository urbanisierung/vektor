import type { Mat4 } from "../math";

const SAMPLES = 8;

/**
 * Frames after which the offsets repeat. `stretch`: pixels shown per pixel drawn, along one side. Every pixel shown needs
 * some samples of its own, or edges get teeth.
 */
export const jitterSamples = (stretch: number): number =>
  Math.max(SAMPLES, Math.ceil(SAMPLES * stretch * stretch));

export function halton(index: number, base: number): number {
  let result = 0;
  let f = 1;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    f /= base;
    result += f * (i % base);
  }
  return result;
}

/** This frame's sub-pixel offset in UV units: Halton (2, 3), within half a pixel of the centre. */
export function jitterUv(
  out: Float32Array,
  frame: number,
  width: number,
  height: number,
  samples = SAMPLES,
): void {
  const i = (frame % samples) + 1;
  out[0] = (halton(i, 2) - 0.5) / width;
  out[1] = (halton(i, 3) - 0.5) / height;
}

/** Shifts everything a perspective matrix (w = -z) projects by `uv`, y down. */
export function jitterProjection(proj: Mat4, uv: ArrayLike<number>): void {
  proj[8] = -2 * (uv[0] ?? 0);
  proj[9] = 2 * (uv[1] ?? 0);
}
