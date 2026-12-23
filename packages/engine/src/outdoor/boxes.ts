/** Which boxes (min xyz, max xyz) a camera or a sun sees. */

/** Whether a box touches a frustum of six planes. */
export function inside(planes: Float32Array, box: readonly number[]): boolean {
  for (let p = 0; p < 24; p += 4) {
    let far = planes[p + 3]!;
    for (let c = 0; c < 3; c++) {
      const n = planes[p + c]!;
      far += n * (n > 0 ? box[c + 3]! : box[c]!);
    }
    if (far < 0) return false;
  }
  return true;
}

/** Whether a box touches the square of a sun's view, by its first two rows. */
export function shades(rows: ArrayLike<number>, box: readonly number[]): boolean {
  for (let row = 0; row < 8; row += 4) {
    let low = rows[row + 3]!;
    let high = low;
    for (let c = 0; c < 3; c++) {
      const a = rows[row + c]! * box[c]!;
      const b = rows[row + c]! * box[c + 3]!;
      low += Math.min(a, b);
      high += Math.max(a, b);
    }
    if (low > 1 || high < -1) return false;
  }
  return true;
}
