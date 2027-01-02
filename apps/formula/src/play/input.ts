/** The presses that move through menus, and pause and recover. The car is driven by feel/. */
import { createDevices } from "@vektor/engine";
import { KEYS } from "../feel/controls";
import type { Nav } from "./types";

export function navOfKey(code: string): Nav | null {
  switch (code) {
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "Enter":
    case "NumpadEnter":
    case "Space":
      return "ok";
    case "Escape":
    case "Backspace":
    case "KeyP":
      return "back";
    default:
      return null;
  }
}

export const NavBit = { up: 1, down: 2, left: 4, right: 8, ok: 16, back: 32 } as const;
const NAVS = Object.keys(NavBit) as Nav[];
const DIRECTIONS = NavBit.up | NavBit.down | NavBit.left | NavBit.right;

/** What a gamepad holds, as bits of `NavBit`: d-pad or left stick, A, B or Start. */
export function padNav(buttons: ArrayLike<{ pressed: boolean }>, axes: ArrayLike<number>): number {
  const on = (i: number): boolean => buttons[i]?.pressed ?? false;
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  return (
    (on(12) || y < -0.5 ? NavBit.up : 0) |
    (on(13) || y > 0.5 ? NavBit.down : 0) |
    (on(14) || x < -0.5 ? NavBit.left : 0) |
    (on(15) || x > 0.5 ? NavBit.right : 0) |
    (on(0) ? NavBit.ok : 0) |
    (on(1) || on(9) ? NavBit.back : 0)
  );
}

/** Turns what is held into presses: once when it goes down, and directions again while held. */
export function createRepeat() {
  let was = 0;
  let next = 0;
  return (held: number, time: number, emit: (nav: Nav) => void): void => {
    const fresh = held & ~was;
    const again = time >= next ? held & was & DIRECTIONS : 0;
    was = held;
    if (fresh & DIRECTIONS) next = time + 0.4;
    else if (again) next = time + 0.12;
    const fire = fresh | again;
    if (!fire) return;
    for (let i = 0; i < NAVS.length; i++) if (fire & (1 << i)) emit(NAVS[i]!);
  };
}

export interface InputOptions {
  onNav(n: Nav): void;
  onPause(): void;
  onRecover(): void;
  /** The one press for a stop. */
  onBox(): void;
  onPage(): void;
  onBrakes(by: number): void;
  menuOpen(): boolean;
  /** The page of keys lies over everything and takes the presses. */
  covered(): boolean;
}

const on = (gamepad: Gamepad | null | undefined, i: number): boolean =>
  gamepad?.buttons[i]?.pressed ?? false;

/** iOS sends no `click` for a second finger, and a thumb is on the wheel: a tap is a finger that came down here and lifts. */
export function tap(
  button: HTMLElement,
  run: (e: PointerEvent) => void,
  signal?: AbortSignal,
): void {
  let finger: number | null = null;
  button.addEventListener("pointerdown", (e) => (finger = e.pointerId), { signal });
  button.addEventListener("pointercancel", () => (finger = null), { signal });
  button.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId === finger) run(e);
      finger = null;
    },
    { signal },
  );
}

export function createInput(opts: InputOptions): { poll(): void; destroy(): void } {
  const root = document.getElementById("hud")!;
  const devices = createDevices();
  const abort = new AbortController();

  addEventListener(
    "keydown",
    (e) => {
      if ((e.target as Element | null)?.closest?.("input, textarea, select")) return;
      if (opts.covered()) return;
      if (opts.menuOpen()) {
        const nav = navOfKey(e.code);
        if (!nav) return;
        e.preventDefault();
        if (!e.repeat || (nav !== "ok" && nav !== "back")) opts.onNav(nav);
        return;
      }
      if (e.repeat) return;
      // Out of a race that is only watched; elsewhere nobody listens.
      if (e.code === "Enter") opts.onNav("ok");
      if (KEYS.recover.some((code) => code === e.code)) opts.onRecover();
      if (KEYS.box.some((code) => code === e.code)) opts.onBox();
      if (KEYS.page[0] === e.code) opts.onPage();
      if (KEYS.brakesRear[0] === e.code) opts.onBrakes(-1);
      if (KEYS.brakesFront[0] === e.code) opts.onBrakes(1);
      if (KEYS.pause.some((code) => code === e.code)) opts.onPause();
      // Space and arrows would otherwise press a focused button or scroll.
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    },
    { signal: abort.signal },
  );

  // A thumb has no Escape.
  const pause = document.createElement("button");
  pause.className = "pause";
  pause.textContent = "II";
  pause.ariaLabel = "Pause";
  tap(pause, () => opts.onPause(), abort.signal);
  const box = document.createElement("button");
  box.className = "box";
  box.textContent = "Box";
  box.ariaLabel = "Pit stop at the end of this lap, or not";
  tap(box, () => opts.onBox(), abort.signal);
  const reset = document.createElement("button");
  reset.className = "reset";
  reset.textContent = "Back onto the road";
  tap(reset, () => opts.onRecover(), abort.signal);
  root.append(pause, box, reset);

  const repeat = createRepeat();
  const emit = (nav: Nav): void => opts.onNav(nav);
  /** Start, X and d-pad down of the gamepad at the last poll, so that a press counts once. */
  let had = 0;
  let open = false;

  return {
    poll() {
      const gamepad = devices.gamepad();
      const menu = opts.menuOpen();
      if (menu !== open) {
        open = menu;
        root.classList.toggle("menus", menu);
      }
      const held = gamepad ? padNav(gamepad.buttons, gamepad.axes) : 0;
      // Followed also while driving: what is held when a menu opens is no press in it.
      repeat(held, performance.now() / 1000, menu && !opts.covered() ? emit : ignore);
      const now = (on(gamepad, 9) ? 1 : 0) | (on(gamepad, 2) ? 2 : 0) | (on(gamepad, 13) ? 4 : 0);
      const fresh = now & ~had;
      had = now;
      if (menu || opts.covered()) return;
      if (fresh & 1) opts.onPause();
      if (fresh & 2) opts.onRecover();
      if (fresh & 4) opts.onNav("ok");
    },
    destroy() {
      abort.abort();
      devices.destroy();
      pause.remove();
      box.remove();
      reset.remove();
      root.classList.remove("menus");
    },
  };
}

/** Whether a car stands where nobody wants to: for two seconds, with the race on. Then the way back is shown. */
export function createStuck(): (dt: number, racing: boolean, speed: number) => boolean {
  let stood = 0;
  return (dt, racing, speed) => {
    stood = racing && Math.abs(speed) < 3 ? stood + dt : 0;
    return stood > 2;
  };
}

const ignore = (): void => {};
