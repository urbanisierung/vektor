/** Keys, gamepads and thumbs: four directions and one button. The second player has the arrows or a gamepad. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import type { Input } from "../core/beast";
import { UP_BIT } from "../core/sim";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  /** What was used last, for the words. */
  readonly with: With;
  /** Somebody else rides along: the keys are shared out. */
  two: boolean;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. */
  sync(playing: boolean): void;
  release(): void;
}
export const KEYS = {
  up: ["KeyW", "ArrowUp"],
  left: ["KeyA", "ArrowLeft"],
  down: ["KeyS", "ArrowDown"],
  right: ["KeyD", "ArrowRight"],
  lift: ["Space", "ShiftLeft", "ShiftRight", "KeyJ"],
} as const;
const FIRST = { up: ["KeyW"], left: ["KeyA"], down: ["KeyS"], right: ["KeyD"], lift: ["Space", "ShiftLeft"] }; // prettier-ignore
const SECOND = { up: ["ArrowUp"], left: ["ArrowLeft"], down: ["ArrowDown"], right: ["ArrowRight"], lift: ["Enter", "ShiftRight"] }; // prettier-ignore

const joysticks = (): Gamepad[] => (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => g !== null); // prettier-ignore

export function createHands(root: HTMLElement, second: Input, pause: () => void): Hands {
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone ? createPad(sticks, { stick: "Ride", holds: [{ name: "act", label: "Blades up", bit: UP_BIT }] }) : null; // prettier-ignore
  let used: With = phone ? "touch" : "keys";
  const was = { pause: false, way: 0, go: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault(); // prettier-ignore
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  const held = (codes: readonly string[]): number => Number(codes.some((c) => keys.has(c)));
  /** The way that was pressed last wins, so that one can press the next one early. */
  const order: string[] = [];
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const at = order.indexOf(e.code);
    if (at >= 0) order.splice(at, 1);
    order.push(e.code);
    if (order.length > 8) order.shift();
  });
  const by = (map: Readonly<Record<keyof typeof KEYS, readonly string[]>>, out: Input): void => {
    out.x = out.y = 0;
    out.button = held(map.lift) > 0;
    for (let i = order.length - 1; i >= 0; i--) {
      const c = order[i]!;
      if (!keys.has(c)) continue;
      const x = Number(map.right.includes(c)) - Number(map.left.includes(c));
      const y = Number(map.down.includes(c)) - Number(map.up.includes(c));
      if (!x && !y) continue;
      out.x = x;
      out.y = y;
      return;
    }
  };
  const joy = (g: Gamepad, out: Input): void => {
    const down = (i: number): boolean => g.buttons[i]?.pressed ?? false;
    const [ax, ay] = [g.axes[0] ?? 0, g.axes[1] ?? 0];
    const [px, py] = [Number(down(15)) - Number(down(14)), Number(down(13)) - Number(down(12))];
    if (px || py) [out.x, out.y] = [px, py];
    else if (Math.hypot(ax, ay) > 0.35) [out.x, out.y] = [ax, ay];
    // What was held to press a button of the menu does not lift the blades yet.
    if (!down(0)) was.go = false;
    if ((down(0) && !was.go) || down(1) || down(7)) out.button = true;
    if (g.buttons.some((b) => b.pressed) || Math.hypot(ax, ay) > 0.4) used = "pad";
    if (down(9) && !was.pause) pause();
    was.pause = down(9);
  };
  /** From button to button, and presses it. */
  const browse = (g: Gamepad): void => {
    const down = (i: number): boolean => g.buttons[i]?.pressed ?? false;
    const tilt = (g.axes[0] ?? 0) + (g.axes[1] ?? 0);
    const way = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(down(15) || down(13)) - Number(down(14) || down(12)); // prettier-ignore
    if (way && way !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + way + all.length) % all.length]?.focus();
    }
    was.way = way;
    if (down(0) && !was.go) (document.activeElement as HTMLElement | null)?.click();
    was.go = down(0);
  };
  const one: Input = { x: 0, y: 0, button: false };
  const hands: Hands = {
    get with() {
      return used;
    },
    two: false,
    read(out) {
      const pads = joysticks();
      if (hands.two) {
        by(FIRST, one);
        by(SECOND, second);
        if (pads.length > 1) joy(pads[0]!, one);
        const other = pads.at(-1);
        if (other) joy(other, second);
      } else {
        by(KEYS, one);
        if (pads[0]) joy(pads[0], one);
      }
      if (pad?.shown) {
        if (Math.hypot(pad.x, pad.y) > 0.22) [one.x, one.y] = [pad.x, -pad.y];
        one.button ||= pad.buttons !== 0;
      }
      out.x = one.x;
      out.y = -one.y;
      out.buttons = one.button ? UP_BIT : 0;
    },
    sync(playing) {
      sticks.hidden = !playing;
      const [first] = joysticks();
      pad?.sync(!playing, first ?? null);
      if (first && !playing) browse(first);
    },
    release: () => pad?.release(),
  };
  return hands;
}
