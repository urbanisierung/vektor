/** Keys, gamepad and thumbs: the car's controls, and the presses that move through menus. */
import { createDevices } from "@vektor/engine";
import { Button } from "@vektor/formula-wasm";
import { createHands } from "@vektor/racing";
import { type Controls, createPad } from "@vektor/shell";
import type { View } from "../part";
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

/** Bits of the pad's own buttons that are not the sim's. */
const GAS = 1 << 8;
const BRAKE = 1 << 9;

export interface InputOptions {
  view: View;
  onNav(n: Nav): void;
  onPause(): void;
  onRecover(): void;
  menuOpen(): boolean;
}

export function createInput(opts: InputOptions): {
  controls(out: Controls, speed: number): void;
  poll(): void;
  destroy(): void;
} {
  const { view } = opts;
  const root = document.getElementById("hud")!;
  const devices = createDevices();
  const hands = createHands();
  const abort = new AbortController();
  const camera = (): void => {
    view.camera = view.camera === "chase" ? "cockpit" : "chase";
  };
  const pad = createPad(root, {
    stick: "Steer",
    holds: [
      { name: "gas", label: "Throttle", bit: GAS },
      { name: "brake", label: "Brake", bit: BRAKE },
      { name: "push", label: "Battery", bit: Button.push },
      { name: "wings", label: "Wing", bit: Button.wings },
    ],
    taps: [
      { name: "recover", label: "Reset", run: () => opts.onRecover() },
      { name: "view", label: "View", run: camera },
      { name: "pause", label: "Pause", run: () => opts.onPause() },
    ],
  });

  addEventListener(
    "keydown",
    (e) => {
      if ((e.target as Element | null)?.closest?.("input, textarea, select")) return;
      if (opts.menuOpen()) {
        const nav = navOfKey(e.code);
        if (!nav) return;
        e.preventDefault();
        if (!e.repeat || (nav !== "ok" && nav !== "back")) opts.onNav(nav);
        return;
      }
      if (e.repeat) return;
      if (e.code === "KeyC") camera();
      if (e.code === "KeyR") opts.onRecover();
      if (e.code === "KeyP" || e.code === "Escape") opts.onPause();
      // Space and arrows would otherwise press a focused button or scroll.
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    },
    { signal: abort.signal },
  );

  const key = (a: string, b: string): number =>
    devices.keys.has(a) || devices.keys.has(b) ? 1 : 0;
  const repeat = createRepeat();
  const emit = (nav: Nav): void => opts.onNav(nav);
  /** Start, select and X of the gamepad at the last poll, so that a press counts once. */
  let had = 0;
  let open = false;

  return {
    controls(out, speed) {
      if (opts.menuOpen()) {
        hands.steer = hands.pedal = out.x = out.y = out.buttons = 0;
        view.back = false;
        return;
      }
      const gamepad = devices.gamepad();
      let steer = key("ArrowRight", "KeyD") - key("ArrowLeft", "KeyA");
      let pedal = key("ArrowUp", "KeyW") - key("ArrowDown", "KeyS");
      let keys = steer !== 0 || pedal !== 0;
      const touch = pad.shown ? pad.buttons : 0;
      if (!keys && pad.shown && (pad.x !== 0 || touch & (GAS | BRAKE))) {
        steer = pad.x;
        pedal = (touch & GAS ? 1 : 0) - (touch & BRAKE ? 1 : 0);
      } else if (!keys) {
        const stick = gamepad?.axes[0] ?? 0;
        const pull = (gamepad?.buttons[7]?.value ?? 0) - (gamepad?.buttons[6]?.value ?? 0);
        // At rest the wheel comes back as with keys.
        keys = Math.abs(stick) < 0.06 && Math.abs(pull) < 0.03;
        if (!keys) {
          steer = stick;
          pedal = pull;
        }
      }
      hands.update(steer, pedal, keys, speed, 1 / 60);
      out.x = hands.steer;
      out.y = hands.pedal;
      const on = (i: number): number => (gamepad?.buttons[i]?.pressed ? 1 : 0);
      out.buttons =
        (key("Space", "Space") || on(0) || touch & Button.push ? Button.push : 0) |
        (key("ShiftLeft", "ShiftRight") || on(3) || touch & Button.wings ? Button.wings : 0) |
        (key("KeyE", "KeyE") || on(5) ? Button.up : 0) |
        (key("KeyQ", "KeyQ") || on(4) ? Button.down : 0);
      view.back = devices.keys.has("KeyB") || on(1) > 0;
    },
    poll() {
      const gamepad = devices.gamepad();
      const menu = opts.menuOpen();
      if (menu !== open) {
        open = menu;
        root.classList.toggle("menus", menu);
      }
      pad.sync(menu, gamepad);
      const held = gamepad ? padNav(gamepad.buttons, gamepad.axes) : 0;
      // Followed also while driving: what is held when a menu opens is no press in it.
      repeat(held, performance.now() / 1000, menu ? emit : ignore);
      const on = (i: number): boolean => gamepad?.buttons[i]?.pressed ?? false;
      const now = (on(9) ? 1 : 0) | (on(8) ? 2 : 0) | (on(2) ? 4 : 0);
      const fresh = now & ~had;
      had = now;
      if (menu) return;
      if (fresh & 1) opts.onPause();
      if (fresh & 2) camera();
      if (fresh & 4) opts.onRecover();
    },
    destroy() {
      abort.abort();
      devices.destroy();
      pad.destroy();
      root.classList.remove("menus");
    },
  };
}

const ignore = (): void => {};
