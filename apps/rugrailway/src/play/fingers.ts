/** Every finger draws a line of its own; on the train the first one turns the head. */
import type { World } from "../core/world";
import type { Eye } from "./eye";

type V = [number, number, number];
interface Finger {
  u: number;
  v: number;
  /** How far it has gone, in heights of the screen. */
  far: number;
  looks: boolean;
  since: number;
}

export interface Fingers {
  /** Fingers that are down. */
  readonly count: number;
  /** Once per frame, after the camera. `dt` seconds. */
  update(): void;
}

/** So near to the edge the camera comes along. */
const EDGE = 0.09;

export function createFingers(
  canvas: HTMLElement,
  world: World,
  eye: Eye,
  waits: () => boolean,
  /** Whether something over the picture has taken this tap. */
  taps: (x: number, y: number) => boolean,
): Fingers {
  const all = new Map<number, Finger>();
  const [o, d]: [V, V] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  const place = (f: Finger, e: PointerEvent): void => {
    f.u = e.clientX / canvas.clientWidth;
    f.v = e.clientY / canvas.clientHeight;
  };
  canvas.addEventListener("pointerdown", (e) => {
    if (waits() || e.button > 0) return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const f: Finger = { u: 0, v: 0, far: 0, looks: eye.riding, since: performance.now() };
    place(f, e);
    all.set(e.pointerId, f);
    if (f.looks) return eye.look(0, 0, true);
    eye.ray(f.u, f.v, o, d);
    world.down(e.pointerId, o, d);
  });
  canvas.addEventListener("pointermove", (e) => {
    const f = all.get(e.pointerId);
    if (!f) return;
    // All places the finger has been at since the last event, or quick curves become corners.
    const steps = e.getCoalescedEvents?.() ?? [];
    for (const step of steps.length > 0 ? steps : [e]) {
      const [u, v] = [f.u, f.v];
      place(f, step);
      const aspect = canvas.clientWidth / canvas.clientHeight;
      f.far += Math.hypot((f.u - u) * aspect, f.v - v);
      if (f.looks) {
        eye.look((f.u - u) * aspect * 1.7, (f.v - v) * 1.3, true);
        continue;
      }
      eye.ray(f.u, f.v, o, d);
      world.move(e.pointerId, o, d);
    }
  });
  const lift = (e: PointerEvent, gone: boolean): void => {
    const f = all.get(e.pointerId);
    if (!f) return;
    all.delete(e.pointerId);
    if (f.looks) {
      if (![...all.values()].some((other) => other.looks)) eye.look(0, 0, false);
      if (!gone && f.far < 0.03 && performance.now() - f.since < 400) {
        const at = world.trains[0]?.bodies[0];
        if (at) world.events.push({ kind: "whistle", train: 0, at: at.pos });
      }
      return;
    }
    const tap = f.far < 0.025 && performance.now() - f.since < 600;
    if (gone || (tap && taps(e.clientX, e.clientY))) return world.cancel(e.pointerId);
    eye.ray(f.u, f.v, o, d);
    const raw = world.strokes.get(e.pointerId)?.raw;
    const end = raw && raw.length > 6 && !world.tidy ? raw.slice(-3) : null;
    world.up(e.pointerId, o, d);
    if (end && all.size === 0) eye.watch(end[0]!, end[1]!, end[2]!);
  };
  canvas.addEventListener("pointerup", (e) => lift(e, false));
  canvas.addEventListener("pointercancel", (e) => lift(e, true));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  return {
    get count() {
      return all.size;
    },
    update() {
      let drags = false;
      for (const [id, f] of all) {
        if (f.looks) continue;
        const out = f.u < EDGE || f.u > 1 - EDGE || f.v < EDGE || f.v > 1 - EDGE;
        const held = world.blocks?.holds(id) ? world.blocks.place(id) : null;
        if (held && out && all.size === 1) {
          drags = true;
          eye.watch(held[0]!, held[1]!, held[2]!);
          eye.ray(f.u, f.v, o, d);
          world.move(id, o, d);
          continue;
        }
        const raw = world.strokes.get(id)?.raw;
        // With two at work the room holds still.
        if (!out || !raw || raw.length < 12 || all.size > 1) continue;
        drags = true;
        eye.watch(raw.at(-3)!, raw.at(-2)!, raw.at(-1)!);
        eye.ray(f.u, f.v, o, d);
        world.move(id, o, d);
      }
      eye.still = all.size > 0 && !drags;
    },
  };
}
