/** Where the sun's shadow cascades lie. Pure, so that it can be tested. */

/** Smallest sphere around the part of the view cone between two distances. */
export function sliceSphere(
  near: number,
  far: number,
  /** Squared tangent of half the view's diagonal. */
  k2: number,
): { distance: number; radius: number } {
  const distance = Math.min(far, 0.5 * (near + far) * (1 + k2));
  const radius = Math.sqrt((far - distance) ** 2 + far * far * k2);
  return { distance, radius: Math.ceil(radius * 16) / 16 };
}

/** Unit right, up and towards-the-sun vectors, nine numbers. */
export function sunBasis(out: Float32Array, direction: ArrayLike<number>): void {
  const length = Math.hypot(direction[0]!, direction[1]!, direction[2]!) || 1;
  const x = direction[0]! / length;
  const y = direction[1]! / length;
  const z = direction[2]! / length;
  // right = helper x sun
  const flat = Math.abs(y) < 0.999;
  let rx = flat ? z : 1;
  let ry = 0;
  let rz = flat ? -x : 0;
  if (!flat) {
    ry = -x * y;
    rz = -x * z;
    rx = 1 - x * x;
  }
  const rl = Math.hypot(rx, ry, rz);
  rx /= rl;
  ry /= rl;
  rz /= rl;
  out[0] = rx;
  out[1] = ry;
  out[2] = rz;
  out[3] = y * rz - z * ry;
  out[4] = z * rx - x * rz;
  out[5] = x * ry - y * rx;
  out[6] = x;
  out[7] = y;
  out[8] = z;
}

/** Extent of a world box along a unit axis: `out` gets the least and the greatest. */
export function extent(
  out: Float32Array,
  at: number,
  box: ArrayLike<number>,
  basis: ArrayLike<number>,
  axis: number,
): void {
  let low = 0;
  let high = 0;
  for (let c = 0; c < 3; c++) {
    const a = basis[axis * 3 + c]! * box[c]!;
    const b = basis[axis * 3 + c]! * box[c + 3]!;
    low += Math.min(a, b);
    high += Math.max(a, b);
  }
  out[at] = low;
  out[at + 1] = high;
}

/** Moves a map's centre in whole texels only, so that edges stand still while the camera moves. */
export const snap = (centre: number, texel: number): number => Math.round(centre / texel) * texel;
