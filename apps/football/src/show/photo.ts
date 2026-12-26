/** Photo mode: a free camera while time stands, and the picture saved as a file. */
import type { Places } from "../part";
import { createShot, ease, look, type Shot } from "./shot";
import "./show.css";

export const X = 0;
export const Y = 1;
export const Z = 2;
export const YAW = 3;
export const PITCH = 4;
export const FOV = 5;

/** What the hands ask of the camera. The first four are held, -1..1; the rest is added once and used up. */
export const In = {
  forward: 0,
  right: 1,
  up: 2,
  fast: 3,
  /** Radians, to the left and up. */
  turn: 4,
  tilt: 5,
  /** Metres. */
  slide: 6,
  rise: 7,
  /** Of the logarithm of the fov: positive widens. */
  zoom: 8,
  size: 9,
} as const;

/** Where the camera wants to be and where it is, at `X`..`FOV`. */
export interface Rig {
  want: Float32Array;
  now: Float32Array;
  speed: Float32Array;
  /** Metres from the eye to `Shot.at`. */
  reach: number;
}
export const createRig = (): Rig => ({
  want: new Float32Array(6),
  now: new Float32Array(6),
  speed: new Float32Array(6),
  reach: 10,
});

const SPEED = 8;
const LOW = 0.25;
const clamp = (v: number, low: number, high: number): number =>
  v < low ? low : v > high ? high : v;

function hold(v: Float32Array, free: Places["free"]): void {
  v[X] = clamp(v[X]!, -free.x, free.x);
  v[Y] = clamp(v[Y]!, LOW, free.roof - 0.3);
  v[Z] = clamp(v[Z]!, -free.z, free.z);
  v[PITCH] = clamp(v[PITCH]!, -1.45, 1.45);
  v[FOV] = clamp(v[FOV]!, 0.1, 1.2);
}

/** How much of the line from `from` towards `to` lies outside `low`..`high` on one axis. */
const outside = (from: number, to: number, low: number, high: number): number =>
  from > high && from !== to
    ? (from - high) / (from - to)
    : from < low && from !== to
      ? (low - from) / (to - from)
      : 0;

/** Takes over a shot. From outside the free air the eye goes in along its view and the lens widens: the same picture. */
export function take(rig: Rig, from: Shot, free: Places["free"]): void {
  const { eye, at } = from;
  const dx = at[0]! - eye[0]!;
  const dy = at[1]! - eye[1]!;
  const dz = at[2]! - eye[2]!;
  const far = Math.hypot(dx, dy, dz) || 1;
  const go = clamp(
    Math.max(
      outside(eye[0]!, at[0]!, -free.x, free.x),
      outside(eye[1]!, at[1]!, LOW, free.roof - 0.3),
      outside(eye[2]!, at[2]!, -free.z, free.z),
    ),
    0,
    0.95,
  );
  const v = rig.want;
  v[X] = eye[0]! + dx * go;
  v[Y] = eye[1]! + dy * go;
  v[Z] = eye[2]! + dz * go;
  v[YAW] = Math.atan2(-dx, -dz);
  v[PITCH] = Math.asin(dy / far);
  v[FOV] = 2 * Math.atan(Math.tan(from.fov / 2) / (1 - go));
  hold(v, free);
  rig.now.set(v);
  rig.speed.fill(0);
  rig.reach = Math.max(1, far * (1 - go));
}

export function steer(rig: Rig, input: Float32Array, free: Places["free"], dt: number): void {
  const v = rig.want;
  v[YAW] = v[YAW]! + input[In.turn]!;
  v[PITCH] = v[PITCH]! + input[In.tilt]!;
  v[FOV] = v[FOV]! * Math.exp(input[In.zoom]!);
  const sin = Math.sin(v[YAW]!);
  const cos = Math.cos(v[YAW]!);
  const step = SPEED * (input[In.fast]! ? 3 : 1) * dt;
  const forward = clamp(input[In.forward]!, -1, 1) * step;
  const right = clamp(input[In.right]!, -1, 1) * step + input[In.slide]!;
  v[X] = v[X]! - sin * forward + cos * right;
  v[Z] = v[Z]! - cos * forward - sin * right;
  v[Y] = v[Y]! + clamp(input[In.up]!, -1, 1) * step + input[In.rise]!;
  input.fill(0, In.turn);
  hold(v, free);
  for (let i = 0; i < 6; i++) ease(rig.now, rig.speed, i, v[i]!, 0.16, dt);
  hold(rig.now, free);
}

export function write(rig: Rig, shot: Shot): void {
  const v = rig.now;
  const flat = Math.cos(v[PITCH]!) * rig.reach;
  look(
    shot,
    v[X]!,
    v[Y]!,
    v[Z]!,
    v[X]! - Math.sin(v[YAW]!) * flat,
    v[Y]! + Math.sin(v[PITCH]!) * rig.reach,
    v[Z]! - Math.cos(v[YAW]!) * flat,
    v[FOV]!,
  );
}

/** The focus slider, 0..1000: all sharp, then 1 to 150 m, finer near by. */
export const focusOf = (slider: number): number => (slider <= 0 ? 0 : 150 ** ((slider - 1) / 999));
export const sliderOf = (metres: number): number =>
  metres <= 0 ? 0 : Math.round(1 + (999 * Math.log(clamp(metres, 1, 150))) / Math.log(150));

const HELD = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyQ",
  "KeyE",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);
const MARKUP =
  `<div class="photo-view"></div><div class="photo-foot">` +
  `<p class="photo-hint"></p><div class="photo-panel" role="group" aria-label="Photo">` +
  `<label>Focus<input type="range" min="0" max="1000" step="1" data-k="focus"><output></output></label>` +
  `<label>Blur<input type="range" min="0" max="1" step="0.01" data-k="blur"></label>` +
  `<button type="button" data-k="save">Save picture</button>` +
  `<button type="button" data-k="close">Close</button></div></div>`;
const KEYS_HINT = "WASD move · Q E down and up · Shift faster · drag to look · wheel zooms";
const TOUCH_HINT = "One finger looks · two fingers move · pinch zooms";

export interface Photo {
  readonly shot: Shot;
  open(from: Shot): void;
  close(): void;
  readonly active: boolean;
  update(dt: number): void;
  dispose(): void;
}

/** A stick with its dead middle taken out. */
const stick = (v: number | undefined): number =>
  v && Math.abs(v) > 0.15 ? (v - Math.sign(v) * 0.15) / 0.85 : 0;
const down = (held: Set<string>, a: string, b: string): number =>
  held.has(a) || held.has(b) ? 1 : 0;

export function createPhoto(
  canvas: HTMLCanvasElement,
  places: Places,
  done: () => void,
  name: () => string,
): Photo {
  const shot = createShot();
  const rig = createRig();
  const input = new Float32Array(In.size);
  const held = new Set<string>();
  /** Up to two fingers or the mouse, by pointer id. */
  const pointers = new Map<number, { x: number; y: number }>();
  const root = document.createElement("div");
  root.className = "photo";
  root.style.display = "none";
  root.innerHTML = MARKUP;
  document.body.append(root);
  const find = <T extends Element>(q: string): T => root.querySelector<T>(q)!;
  const view = find<HTMLElement>(".photo-view");
  const hint = find<HTMLElement>(".photo-hint");
  const focus = find<HTMLInputElement>("[data-k=focus]");
  const blur = find<HTMLInputElement>("[data-k=blur]");
  const metres = find<HTMLOutputElement>("output");

  let listening: AbortController | null = null;
  let saving = false;
  let back = false;
  let focused = 0;
  let strength = 0;

  const label = (): void => {
    metres.value = focused ? `${focused.toFixed(focused < 10 ? 1 : 0)} m` : "All sharp";
    focus.setAttribute("aria-valuetext", metres.value);
  };

  const save = (): void => {
    const file = `floodlight-${name()}.png`;
    canvas.toBlob((blob) => {
      if (!blob) return;
      // iOS does not download a blob in place; it shares it.
      const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
      if (ios) {
        const data = { files: [new File([blob], file, { type: "image/png" })] };
        if (navigator.canShare?.(data)) {
          // A share sheet that is closed rejects: nothing to do.
          navigator.share(data).catch(() => {});
          return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }, "image/png");
  };

  const drag = (e: PointerEvent): void => {
    const mine = pointers.get(e.pointerId);
    if (!mine) return;
    const dx = e.clientX - mine.x;
    const dy = e.clientY - mine.y;
    const high = view.clientHeight || 1;
    if (pointers.size === 1) {
      // The picture follows the hand.
      input[In.turn]! += (dx * rig.now[FOV]!) / high;
      input[In.tilt]! += (dy * rig.now[FOV]!) / high;
    } else {
      for (const [id, other] of pointers) {
        if (id === e.pointerId) continue;
        const before = Math.hypot(mine.x - other.x, mine.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 1 && after > 1) input[In.zoom]! += Math.log(before / after);
      }
      // Each finger is half of the pair's middle.
      input[In.slide]! -= (dx / high) * 6;
      input[In.rise]! += (dy / high) * 6;
    }
    mine.x = e.clientX;
    mine.y = e.clientY;
  };

  const listen = (signal: AbortSignal): void => {
    const on = { signal };
    addEventListener(
      "keydown",
      (e) => {
        e.stopImmediatePropagation();
        if (e.code === "Escape") {
          e.preventDefault();
          done();
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        // Arrows belong to a slider that has the focus.
        if (e.target instanceof HTMLInputElement && e.code.startsWith("Arrow")) return;
        if (HELD.has(e.code)) e.preventDefault();
        held.add(e.code);
      },
      { capture: true, signal },
    );
    // Not stopped: the game must hear the release of what it saw pressed.
    addEventListener("keyup", (e) => held.delete(e.code), { capture: true, signal });
    addEventListener(
      "blur",
      () => {
        held.clear();
        pointers.clear();
      },
      on,
    );
    root.addEventListener("pointerdown", (e) => e.stopPropagation(), on);
    view.addEventListener(
      "pointerdown",
      (e) => {
        if (pointers.size >= 2) return;
        view.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (e.pointerType === "touch") hint.textContent = TOUCH_HINT;
      },
      on,
    );
    view.addEventListener("pointermove", drag, on);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      view.addEventListener(type, (e) => pointers.delete(e.pointerId), on);
    view.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        input[In.zoom]! += e.deltaY * (e.deltaMode ? 0.03 : 0.001);
      },
      { passive: false, signal },
    );
    focus.addEventListener(
      "input",
      () => {
        focused = focusOf(Number(focus.value));
        label();
      },
      on,
    );
    blur.addEventListener("input", () => (strength = Number(blur.value)), on);
    find("[data-k=save]").addEventListener("click", () => (saving = true), on);
    find("[data-k=close]").addEventListener("click", () => done(), on);
  };

  const hands = (dt: number): void => {
    let forward = down(held, "KeyW", "ArrowUp") - down(held, "KeyS", "ArrowDown");
    let right = down(held, "KeyD", "ArrowRight") - down(held, "KeyA", "ArrowLeft");
    let up = down(held, "KeyE", "KeyE") - down(held, "KeyQ", "KeyQ");
    const pad = navigator.getGamepads?.()[0];
    const pressed = pad?.buttons[1]?.pressed ?? false;
    if (pad) {
      right += stick(pad.axes[0]);
      forward -= stick(pad.axes[1]);
      up += (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      input[In.turn]! -= stick(pad.axes[2]) * rig.now[FOV]! * 2 * dt;
      input[In.tilt]! -= stick(pad.axes[3]) * rig.now[FOV]! * 2 * dt;
      const zoom = (pad.buttons[4]?.value ?? 0) - (pad.buttons[5]?.value ?? 0);
      input[In.zoom]! += zoom * dt;
    }
    // B closes, once it has been let go after opening.
    if (pressed && back) done();
    back = !pressed;
    input[In.forward] = forward;
    input[In.right] = right;
    input[In.up] = up;
    input[In.fast] = down(held, "ShiftLeft", "ShiftRight");
  };

  const close = (): void => {
    listening?.abort();
    listening = null;
    held.clear();
    pointers.clear();
    saving = false;
    root.style.display = "none";
  };

  return {
    shot,
    get active() {
      return listening !== null;
    },
    open(from) {
      close();
      take(rig, from, places.free);
      input.fill(0);
      back = false;
      focused = from.focus;
      strength = from.blur || 0.6;
      focus.value = String(sliderOf(focused));
      blur.value = String(strength);
      label();
      hint.textContent = matchMedia("(pointer: coarse)").matches ? TOUCH_HINT : KEYS_HINT;
      write(rig, shot);
      shot.focus = focused;
      shot.blur = focused ? strength : 0;
      root.style.display = "";
      listening = new AbortController();
      listen(listening.signal);
    },
    close,
    update(dt) {
      if (!listening) return;
      hands(dt);
      steer(rig, input, places.free, dt);
      write(rig, shot);
      shot.focus = focused;
      shot.blur = focused ? strength : 0;
      if (saving) {
        saving = false;
        // After this frame's render, in the same task: the canvas still holds the picture.
        void Promise.resolve().then(save);
      }
    },
    dispose() {
      close();
      root.remove();
    },
  };
}
