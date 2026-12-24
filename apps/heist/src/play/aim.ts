/** Aiming with a thumb: a gentle response curve, and the help phone shooters give. No DOM. */

/** Radians per CSS pixel of finger travel, at a middling speed. */
export const TOUCH_LOOK = 0.005;
/** Radians from a drone within which the help works. */
const CONE = 0.14;
/** How much of a drag counts on a drone. */
const FRICTION = 0.55;
/** Radians a second the aim is drawn towards it. */
const PULL = 0.7;

/** Radians per pixel for a drag at `speed` pixels a second. */
export function aimGain(speed: number): number {
  return TOUCH_LOOK * (0.55 + 0.95 * Math.min(1, speed / 1000));
}

export interface Angles {
  yaw: number;
  pitch: number;
}

/** Where to look along (dx, dy, dz). */
export function targetAngles(
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  out: Angles = { yaw: 0, pitch: 0 },
): Angles {
  const a = dx - x;
  const b = dy - y;
  const c = dz - z;
  out.yaw = Math.atan2(-a, -c);
  out.pitch = Math.atan2(b, Math.hypot(a, c));
  return out;
}

export const turnTo = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Near `target`: draws `aim` towards it while the thumb is at work, never past it, and returns the
 * share of a drag that counts. 1 and nothing moved when it is far.
 */
export function assist(aim: Angles, target: Angles, dt: number, working: boolean): number {
  const yaw = turnTo(aim.yaw, target.yaw);
  const pitch = target.pitch - aim.pitch;
  const off = Math.hypot(yaw * Math.cos(aim.pitch), pitch);
  if (off > CONE) return 1;
  if (working && off > 0) {
    const k = Math.min(1, (PULL * dt) / off);
    aim.yaw += yaw * k;
    aim.pitch += pitch * k;
  }
  return FRICTION;
}
