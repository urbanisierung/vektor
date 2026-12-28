/** Looking closely: the camera leaves the visitor's head and glides over the picture or around the sculpture. */
import { finest, type View } from "../art/detail";
import type { Stop } from "../art/hang";
import { local } from "../plan";

/** Metres from the surface at the closest, and where the scan is so fine that there is more to see. */
const NEAREST = 0.26;
const FINEST = 0.1;
/** Pixels of the screen for each of the scan at the closest. */
const LARGEST = 1.5;
/** Seconds from the head to the picture. */
const GLIDE = 1.1;
/** The part of the screen's height that a whole work fills. */
const FILL = 0.86;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export const flat = (stop: Stop): boolean => !stop.round;

/** From where the whole work fits. */
export function whole(half: readonly [number, number], fov: number, aspect: number): number {
  const t = Math.tan(fov / 2);
  return Math.max(half[1], half[0] / aspect) / (t * FILL);
}

const sheetOf = ({ sheet, work }: Stop): string => sheet?.id ?? work.id;

/** How near one may come: until the scan has no more to show on a screen `pixels` high. */
export function nearest(stop: Stop, fov: number, pixels: number): number {
  const texels = finest(sheetOf(stop)) / (2 * stop.half[0]); // in a metre
  if (texels === 0) return NEAREST;
  const metres = pixels / (LARGEST * 2 * Math.tan(fov / 2) * texels);
  return clamp(metres, FINEST, NEAREST);
}

/** `square`: looks straight at a work with a `front`, instead of a little from the side. */
export function createCloser(square = false) {
  let stop: Stop | null = null;
  /** 0 in the head, 1 at the work. */
  let t = 0;
  let leaving = false;
  let far = 1;
  let least = NEAREST;
  const spot = { x: 0, y: 0, width: 0, height: 0 };
  const view: View = { id: "", window: [0, 0, 1, 1], pixels: 0 };
  // Wanted and shown: right and up from the middle in metres (turn and tilt for sculptures), and the distance.
  const want = [0, 0, 1];
  const now = [0, 0, 1];
  return {
    get stop() {
      return leaving ? null : stop;
    },
    /** The work even while leaving it, and how much of the way there: 0 in the head. */
    get at() {
      return stop;
    },
    get near() {
      return t * t * (3 - 2 * t);
    },
    get busy() {
      return stop !== null;
    },
    get distance() {
      return now[2]!;
    },
    /** 0 left and top, 1 right and bottom. */
    get u() {
      return stop ? 0.5 + now[0]! / (2 * stop.half[0]) : 0;
    },
    get v() {
      return stop ? 0.5 - now[1]! / (2 * stop.half[1]) : 0;
    },
    /** `pixels`: height of the screen. */
    to(next: Stop, fov: number, aspect: number, pixels: number): void {
      stop = next;
      leaving = false;
      t = 0;
      far = flat(next) ? whole(next.half, fov, aspect) : Math.max(1.25, next.half[1] * 3.1);
      want[0] = want[1] = 0;
      if (!flat(next)) want[1] = 0.08;
      want[2] = far;
      least = flat(next) ? nearest(next, fov, pixels) : Math.max(0.45, next.half[1] * 1.15);
      now[0] = want[0];
      now[1] = want[1]!;
      now[2] = far;
    },
    leave(): void {
      leaving = true;
    },
    /** Mouse movement as parts of the screen's height. */
    pan(dx: number, dy: number, fov: number): void {
      if (!stop || leaving) return;
      if (flat(stop)) {
        const k = 2 * Math.tan(fov / 2) * now[2]!;
        want[0] = clamp(want[0]! + dx * k, -stop.half[0], stop.half[0]);
        want[1] = clamp(want[1]! - dy * k, -stop.half[1], stop.half[1]);
      } else {
        want[0]! -= dx * 3;
        want[1] = clamp(want[1]! + dy * 1.6, -0.25, 1.1);
      }
    },
    /** Above 0 closer. */
    zoom(steps: number): void {
      if (!stop || leaving) return;
      want[2] = clamp(want[2]! * Math.exp(-steps * 0.16), least, far * 1.1);
    },
    /** Which part of a flat work is wanted on a screen `pixels` high; the same object every time. */
    view(fov: number, aspect: number, pixels: number): View | null {
      if (!stop || leaving || !flat(stop)) return null;
      const [w, h] = stop.half;
      const high = Math.tan(fov / 2) * want[2]!;
      const wide = high * aspect;
      const [top, bottom] = stop.sheet?.v ?? [0, 1];
      const v = (y: number): number => top + clamp(0.5 - y / (2 * h), 0, 1) * (bottom - top);
      view.id = sheetOf(stop);
      view.window[0] = clamp(0.5 + (want[0]! - wide) / (2 * w), 0, 1);
      view.window[1] = v(want[1]! + high);
      view.window[2] = clamp(0.5 + (want[0]! + wide) / (2 * w), 0, 1);
      view.window[3] = v(want[1]! - high);
      view.pixels = (w / high) * pixels;
      return view;
    },
    /** Where the whole of a work with a `front` is on a screen, in its pixels; the same object every time. */
    place(fov: number, width: number, height: number): Readonly<typeof spot> {
      const [w, h] = stop!.half;
      const metre = height / (2 * Math.tan(fov / 2) * (now[2]! + 0.02 - stop!.front!));
      spot.x = width / 2 - (now[0]! + w) * metre;
      spot.y = height / 2 + (now[1]! - h) * metre;
      spot.width = 2 * w * metre;
      spot.height = 2 * h * metre;
      return spot;
    },
    /** After the head's own camera is set. Does not allocate more than the first time. */
    apply(dt: number, position: Float32Array, target: Float32Array): void {
      if (!stop) return;
      t = clamp(t + (leaving ? -dt : dt) / GLIDE, 0, 1);
      if (leaving && t === 0) {
        stop = null;
        return;
      }
      const follow = 1 - Math.exp(-9 * dt);
      for (let i = 0; i < 3; i++) now[i]! += (want[i]! - now[i]!) * follow;
      const k = t * t * (3 - 2 * t);
      let eye: readonly number[];
      let at: readonly number[];
      if (flat(stop)) {
        // A little from the side when close: the light then runs along the strokes.
        const lean = square && stop.front !== undefined ? 0 : 0.1 * now[2]!;
        at = local(stop.at, stop.yaw, now[0]!, now[1]!, 0.02);
        eye = local(stop.at, stop.yaw, now[0]! + lean, now[1]! + lean * 0.4, now[2]! + 0.02);
      } else {
        at = stop.at;
        const flatness = Math.cos(now[1]!) * now[2]!;
        eye = local(stop.at, stop.yaw + now[0]!, 0, Math.sin(now[1]!) * now[2]!, flatness);
      }
      // Aim and place are mixed apart, so that the view turns while it glides.
      let l = 0;
      for (let i = 0; i < 3; i++) l += (at[i]! - eye[i]!) ** 2;
      l = Math.sqrt(l) || 1;
      for (let i = 0; i < 3; i++) {
        const own = target[i]! - position[i]!;
        const aim = own + ((at[i]! - eye[i]!) / l - own) * k;
        position[i] = position[i]! + (eye[i]! - position[i]!) * k;
        target[i] = position[i]! + aim;
      }
    },
  };
}
export type Closer = ReturnType<typeof createCloser>;
