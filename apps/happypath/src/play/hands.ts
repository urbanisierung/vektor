/** Keys, mouse, gamepad and thumbs. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";

export const HOP = 1;
const RIGHT = ["KeyD", "ArrowRight"];
const LEFT = ["KeyA", "ArrowLeft"];
const UP = ["KeyW", "ArrowUp"];
const DOWN = ["KeyS", "ArrowDown"];

export interface Wishes {
  /** A click or a tap on the picture. */
  tap(x: number, y: number): void;
  /** The view is dragged, in pixels. */
  drag(dx: number, dy: number): void;
  pinch(k: number): void;
  /** Gamepad buttons other than hop: y map, b undo, start back. */
  press(name: "map" | "undo" | "back" | "go"): void;
}

export interface Hands {
  /** The keys that are down, by their code. */
  readonly keys: ReadonlySet<string>;
  read(out: Controls): void;
  /** Once per frame. `playing`: the thumbs' controls are shown. */
  sync(playing: boolean, dt: number): void;
}

const joy = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;

export function createHands(root: HTMLElement, canvas: HTMLCanvasElement, wishes: Wishes): Hands {
  const { keys } = createDevices();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = isPhone()
    ? createPad(sticks, {
        stick: "Run",
        look: "Look",
        holds: [{ name: "hop", label: "Hop", bit: HOP, turns: false }],
      })
    : null;
  const has = (codes: readonly string[]): number => Number(codes.some((code) => keys.has(code)));

  // Taps are looked for everywhere the picture shows, under the thumbs' zones, too.
  const ours = (t: EventTarget | null): boolean =>
    t === canvas || (t instanceof Element && t.matches(".pad-move, .pad-look"));
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let since = 0;
  let apart = 0;
  addEventListener(
    "pointerdown",
    (e) => {
      if (!ours(e.target)) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.target === canvas) canvas.setPointerCapture(e.pointerId);
      moved = down.size > 1 ? 99 : 0;
      since = e.timeStamp;
      apart = 0;
    },
    true,
  );
  addEventListener(
    "pointermove",
    (e) => {
      const was = down.get(e.pointerId);
      if (!was) return;
      const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
      moved += Math.hypot(dx, dy);
      was.x = e.clientX;
      was.y = e.clientY;
      if (e.target !== canvas) return;
      if (down.size > 1) {
        const [a, b] = [...down.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (apart) wishes.pinch(d / apart);
        apart = d;
      } else if (moved > 6) wishes.drag(dx, dy);
    },
    true,
  );
  const up = (e: PointerEvent): void => {
    if (!down.delete(e.pointerId) || e.type === "pointercancel" || down.size) return;
    if (moved < 10 && e.timeStamp - since < 450) wishes.tap(e.clientX, e.clientY);
  };
  addEventListener("pointerup", up, true);
  addEventListener("pointercancel", up, true);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      wishes.pinch(Math.exp(-e.deltaY * 0.0012));
    },
    { passive: false },
  );
  for (const name of ["gesturestart", "dblclick", "contextmenu"])
    canvas.addEventListener(name, (e) => e.preventDefault());
  addEventListener("keydown", (e) => {
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow")))
      e.preventDefault();
  });

  let held = 0;
  return {
    keys,
    read(out) {
      let x = has(RIGHT) - has(LEFT);
      let y = has(UP) - has(DOWN);
      let buttons = keys.has("Space") && document.activeElement === document.body ? HOP : 0;
      const g = joy();
      if (g) {
        const on = (i: number): number => Number(g.buttons[i]?.pressed ?? false);
        const [ax, ay] = [g.axes[0] ?? 0, g.axes[1] ?? 0];
        if (Math.hypot(ax, ay) > 0.2) [x, y] = [ax, -ay];
        x += on(15) - on(14);
        y += on(12) - on(13);
        if (on(0)) buttons |= HOP;
      }
      if (pad?.shown) {
        if (Math.hypot(pad.x, pad.y) > 0.12) [x, y] = [pad.x, pad.y];
        buttons |= pad.buttons;
      }
      const l = Math.hypot(x, y);
      out.x = l > 1 ? x / l : x;
      out.y = l > 1 ? y / l : y;
      out.buttons = buttons;
    },
    sync(playing, dt) {
      const g = joy();
      sticks.hidden = !playing;
      pad?.sync(!playing, g);
      if (pad && (pad.lookX || pad.lookY)) {
        wishes.drag(pad.lookX * 1.4, pad.lookY * 1.4);
        pad.lookX = pad.lookY = 0;
      }
      if (keys.has("KeyQ") || keys.has("KeyE"))
        wishes.drag((keys.has("KeyQ") ? -420 : 420) * dt, 0);
      if (!g) return;
      const [rx, ry] = [g.axes[2] ?? 0, g.axes[3] ?? 0];
      if (Math.hypot(rx, ry) > 0.15) wishes.drag(rx * 480 * dt, ry * 380 * dt);
      let now = 0;
      (["go", "undo", "map", "back"] as const).forEach((name, i) => {
        if (!g.buttons[[0, 1, 3, 9][i]!]?.pressed) return;
        now |= 1 << i;
        if (!(held & (1 << i))) wishes.press(name);
      });
      held = now;
    },
  };
}
