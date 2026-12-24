/** Taps: which touch is one, where in the world it points, and buttons that work beside a thumb. */

/** A finger that moved less than this many pixels and lifted this fast has tapped. */
export const isTap = (moved: number, ms: number): boolean => moved < 10 && ms < 300;

/**
 * Writes to `out` the way from the eye through the point (x, y) of a picture of `width` by `height`.
 * `fov` is vertical, in radians. The roll of the camera is too small to matter.
 */
export function rayThrough(
  x: number,
  y: number,
  width: number,
  height: number,
  fov: number,
  position: ArrayLike<number>,
  target: ArrayLike<number>,
  out: number[],
): void {
  const fx = target[0]! - position[0]!;
  const fy = target[1]! - position[1]!;
  const fz = target[2]! - position[2]!;
  const ahead = Math.hypot(fx, fy, fz);
  const flat = Math.hypot(fx, fz);
  // To the right and up on the picture, as unit vectors.
  const rx = -fz / flat;
  const rz = fx / flat;
  const ux = -(rz * fy) / ahead;
  const uy = (rz * fx - rx * fz) / ahead;
  const uz = (rx * fy) / ahead;
  const half = Math.tan(fov / 2);
  const right = ((2 * x) / width - 1) * half * (width / height);
  const up = (1 - (2 * y) / height) * half;
  out[0] = fx / ahead + rx * right + ux * up;
  out[1] = fy / ahead + uy * up;
  out[2] = fz / ahead + rz * right + uz * up;
  const length = Math.hypot(out[0]!, out[1]!, out[2]!);
  for (let i = 0; i < 3; i++) out[i]! /= length;
}

/** Calls `run` for every tap of a finger or pen that begins on what `accepts`. */
export function watchTaps(
  target: EventTarget,
  accepts: (on: EventTarget | null) => boolean,
  run: (x: number, y: number) => void,
  now: () => number = () => performance.now(),
): void {
  const down = new Map<number, { x: number; y: number; at: number; moved: number }>();
  const listen = (type: string, hear: (e: PointerEvent) => void): void =>
    target.addEventListener(type, hear as EventListener, { capture: true });
  const far = (e: PointerEvent): void => {
    const from = down.get(e.pointerId);
    if (from) from.moved = Math.max(from.moved, Math.hypot(e.clientX - from.x, e.clientY - from.y));
  };
  listen("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !accepts(e.target)) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, at: now(), moved: 0 });
  });
  listen("pointermove", far);
  listen("pointerup", (e) => {
    far(e);
    const from = down.get(e.pointerId);
    down.delete(e.pointerId);
    if (from && isTap(from.moved, now() - from.at)) run(e.clientX, e.clientY);
  });
  listen("pointercancel", (e) => void down.delete(e.pointerId));
}

/**
 * A button used while playing: iOS may send no `click` for a second finger, so fingers count when
 * they lift. Keys and the mouse click as ever.
 */
export function press(button: EventTarget, run: () => void): void {
  let touched = -Infinity;
  button.addEventListener("pointerup", (e) => {
    if ((e as PointerEvent).pointerType === "mouse") return;
    touched = e.timeStamp;
    run();
  });
  button.addEventListener("click", (e) => {
    if (e.timeStamp - touched > 700) run();
  });
}
