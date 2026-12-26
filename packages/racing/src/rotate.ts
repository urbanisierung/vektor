/** Turns (x, y, z) by the quaternion xyzw at `q[at]` and writes it to `out`. Allocates nothing. */
export function rotate(
  q: ArrayLike<number>,
  at: number,
  x: number,
  y: number,
  z: number,
  out: { [i: number]: number },
): void {
  const [a, b, c, w] = [q[at]!, q[at + 1]!, q[at + 2]!, q[at + 3]!];
  const tx = 2 * (b * z - c * y);
  const ty = 2 * (c * x - a * z);
  const tz = 2 * (a * y - b * x);
  out[0] = x + w * tx + b * tz - c * ty;
  out[1] = y + w * ty + c * tx - a * tz;
  out[2] = z + w * tz + a * ty - b * tx;
}
