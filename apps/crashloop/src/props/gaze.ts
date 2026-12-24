/** Which prop is looked at. */
import type { Placed } from "./placed";

type Seen = Pick<Placed, "prop" | "min" | "max">;

/** A small thing is hard to hit: its box is grown by this much. */
const GROWN = 0.03;
/** Boxes this close behind the first one hit compete with it: a note on a board wins. */
const BEHIND = 0.05;
const NEARLY = Math.cos((4 * Math.PI) / 180);

/** Distance along the unit ray to the grown box, or Infinity. */
function hit({ min, max }: Seen, eye: ArrayLike<number>, x: number, y: number, z: number): number {
  let near = 0;
  let far = Infinity;
  for (let k = 0; k < 3; k++) {
    const from = eye[k]!;
    const step = k === 0 ? x : k === 1 ? y : z;
    const low = min[k]! - GROWN - from;
    const high = max[k]! + GROWN - from;
    if (step === 0) {
      if (low > 0 || high < 0) return Infinity;
      continue;
    }
    const a = low / step;
    const b = high / step;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}

const size = ({ min, max }: Seen): number =>
  (max[0] - min[0] + 2 * GROWN) * (max[1] - min[1] + 2 * GROWN) * (max[2] - min[2] + 2 * GROWN);

/** Its middle is in the other one or above it. */
const within = (item: Seen, { min, max }: Seen): boolean =>
  item.max[1] > min[1] &&
  [0, 2].every((k) => {
    const middle = (item.min[k]! + item.max[k]!) / 2;
    return middle > min[k]! && middle < max[k]!;
  });

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** The nearest prop whose box the ray hits; else the one that it passes closest, within 4 degrees. */
export function gazeAt<T extends Seen>(
  items: readonly T[],
  eye: ArrayLike<number>,
  look: ArrayLike<number>,
  reach = 2.6,
): T | null {
  const length = Math.hypot(look[0]!, look[1]!, look[2]!) || 1;
  const x = look[0]! / length;
  const y = look[1]! / length;
  const z = look[2]! / length;

  let first = Infinity;
  let front: T | null = null;
  for (const item of items) {
    if (!item.prop) continue;
    const near = hit(item, eye, x, y, z);
    if (near < first) [first, front] = [near, item];
  }
  let found: T | null = null;
  if (first <= reach) {
    let smallest = Infinity;
    for (const item of items) {
      if (!item.prop) continue;
      const near = hit(item, eye, x, y, z);
      // What lies in or on a box is behind the box's edge for everybody who looks down at it.
      if (near > reach || (near > first + BEHIND && !within(item, front!))) continue;
      const s = size(item);
      if (s < smallest) [smallest, found] = [s, item];
    }
    return found;
  }

  let straightest = NEARLY;
  for (const item of items) {
    if (!item.prop) continue;
    const { min, max } = item;
    // The point of the box nearest to the ray, at the distance of its middle.
    const along = Math.max(
      0,
      ((min[0] + max[0]) / 2 - eye[0]!) * x +
        ((min[1] + max[1]) / 2 - eye[1]!) * y +
        ((min[2] + max[2]) / 2 - eye[2]!) * z,
    );
    const dx = clamp(eye[0]! + along * x, min[0], max[0]) - eye[0]!;
    const dy = clamp(eye[1]! + along * y, min[1], max[1]) - eye[1]!;
    const dz = clamp(eye[2]! + along * z, min[2], max[2]) - eye[2]!;
    const far = Math.hypot(dx, dy, dz);
    if (far === 0 || far > reach) continue;
    const straight = (dx * x + dy * y + dz * z) / far;
    if (straight > straightest) [straightest, found] = [straight, item];
  }
  return found;
}
