/** Where an arrow key leads among things that lie beside and below each other. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * The index of the nearest of `all` in a direction (dx, dy: one of them -1 or 1), or -1. Straight on counts more than beside;
 * what overlaps with `from` in that direction is beside it, not ahead.
 */
export function nextBox(from: Box, all: readonly Box[], dx: number, dy: number): number {
  let best = -1;
  let least = Infinity;
  all.forEach((box, i) => {
    const ahead = dx
      ? dx > 0
        ? box.left - from.right
        : from.left - box.right
      : dy > 0
        ? box.top - from.bottom
        : from.top - box.bottom;
    if (ahead < -2) return;
    // How far past each other they lie, and a little for the middles.
    const [a, b, c, d] = dx
      ? [from.top, from.bottom, box.top, box.bottom]
      : [from.left, from.right, box.left, box.right];
    const aside = Math.max(0, c - b, a - d);
    // To the side only within the row.
    if (dx && aside > 0) return;
    const far = ahead + aside * 2 + Math.abs(a + b - c - d) * 0.02;
    if (far < least) {
      least = far;
      best = i;
    }
  });
  return best;
}
