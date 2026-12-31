/** Keys, gamepad and thumbs. They write straight into the input of the simulation. */
import { createDevices } from "@vektor/engine";
import { createPad, isPhone } from "@vektor/shell";
import { ahead } from "../core/car";
import type { CitySim } from "../core/sim";
import type { Input } from "../core/world";

export type With = "keys" | "pad" | "touch";
export const KEYS = {
  up: ["KeyW", "ArrowUp"],
  left: ["KeyA", "ArrowLeft"],
  down: ["KeyS", "ArrowDown"],
  right: ["KeyD", "ArrowRight"],
  hand: ["Space"],
  run: ["ShiftLeft", "ShiftRight"],
  use: ["KeyE", "Enter"],
  spray: ["KeyF"],
  next: ["KeyQ"],
  horn: ["KeyH"],
  coat: ["KeyC"],
  map: ["KeyM", "Tab"],
  radio: ["KeyR"],
} as const;
export type Action = "use" | "spray" | "next" | "horn" | "coat";
const ACTIONS: readonly Action[] = ["use", "spray", "next", "horn", "coat"];
const BIT = { spray: 1, use: 2, brake: 4 } as const;
export interface Hands {
  readonly with: With;
  /** Steers to where one points, instead of turning a wheel. */
  compass: boolean;
  /** Before the steps of a frame. */
  read(): void;
  sync(playing: boolean): void;
  release(): void;
}
const joy = (): Gamepad | null => navigator.getGamepads?.().find((g) => g) ?? null;
const point = (input: Input, x: number, z: number, inCar: boolean): void => {
  input.x = x;
  input.z = z;
  input.compass = inCar;
};
export function createHands(
  root: HTMLElement,
  sim: CitySim,
  acts: { pause(): void; map(): void; radio(): void },
): Hands {
  // prettier-ignore
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  let used: With = phone ? "touch" : "keys";
  /** Pressed and let go again between two frames: counts all the same. */
  const quick: Record<Action, number> = { use: 0, spray: 0, next: 0, horn: 0, coat: 0 };
  const pad = phone
    ? createPad(sticks, {
        stick: "Walk and drive",
        holds: [
          { name: "act", label: "Paint", bit: BIT.spray },
          { name: "use", label: "Use", bit: BIT.use },
          { name: "brake", label: "Brake", bit: BIT.brake },
        ],
        taps: [
          { name: "next", label: "Colour", run: () => void (quick.next = 2) },
          { name: "horn", label: "Horn", run: () => void (quick.horn = 8) },
          { name: "coat", label: "Coat", run: () => void (quick.coat = 2) },
          { name: "map", label: "Map", run: () => acts.map() },
          { name: "radio", label: "Radio", run: () => acts.radio() },
        ],
      })
    : null;
  const was = { pause: false, map: false, radio: false, way: 0, go: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target instanceof HTMLInputElement) return;
    if (!sticks.hidden && (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "Tab")) e.preventDefault(); // prettier-ignore
    if (e.repeat) return;
    if (sticks.hidden) {
      // The key that has opened the map puts it away, too.
      if (e.code === "KeyM" && root.querySelector(".menu.chart:not([hidden])")) acts.map();
      return;
    }
    for (const a of ACTIONS) if ((KEYS[a] as readonly string[]).includes(e.code)) quick[a] = 2;
    if (KEYS.map.includes(e.code as "KeyM")) acts.map();
    if (KEYS.radio.includes(e.code as "KeyR")) acts.radio();
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  const down = (codes: readonly string[]): boolean => {
    for (const c of codes) if (keys.has(c)) return true;
    return false;
  };
  const browse = (j: Gamepad): void => {
    const press = (i: number): boolean => j.buttons[i]?.pressed ?? false;
    const tilt = (j.axes[0] ?? 0) + (j.axes[1] ?? 0);
    const way = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(press(15) || press(13)) - Number(press(14) || press(12)); // prettier-ignore
    if (way && way !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + way + all.length) % all.length]?.focus();
    }
    was.way = way;
    if (press(0) && !was.go) (document.activeElement as HTMLElement | null)?.click();
    was.go = press(0);
  };
  const hands: Hands = {
    compass: false,
    get with() {
      return used;
    },
    read() {
      const { input } = sim;
      const v = sim.world.me.car;
      const right = Number(down(KEYS.right)) - Number(down(KEYS.left));
      const onward = Number(down(KEYS.up)) - Number(down(KEYS.down));
      input.x = right;
      input.z = -onward;
      input.compass = hands.compass && v !== null;
      input.turn = right;
      input.gas = input.compass ? 0 : onward;
      input.hand = down(KEYS.hand);
      input.run = down(KEYS.run);
      for (const a of ACTIONS) input[a] = down(KEYS[a]) || quick[a] > 0;
      const j = joy();
      if (j) {
        const on = (i: number): boolean => j.buttons[i]?.pressed ?? false;
        const [ax, ay] = [j.axes[0] ?? 0, j.axes[1] ?? 0];
        const go = (j.buttons[7]?.value ?? 0) - (j.buttons[6]?.value ?? 0);
        if (Math.hypot(ax, ay) > 0.22) {
          used = "pad";
          if (v && !hands.compass) input.turn = Math.abs(ax) > 0.14 ? ax : 0;
          else point(input, ax, ay, v !== null);
          if (!v && Math.hypot(ax, ay) > 0.92) input.run = true;
        }
        if (Math.abs(go) > 0.06) {
          used = "pad";
          input.gas = go;
        }
        if (on(0)) input[v ? "hand" : "run"] = true;
        input.use ||= on(2);
        input.spray ||= on(1);
        input.next ||= on(3);
        input.horn ||= on(4);
        input.coat ||= on(5);
        if (on(9) && !was.pause) acts.pause();
        was.pause = on(9);
        const map = on(8) || on(12);
        if (map && !was.map) acts.map();
        was.map = map;
        if (on(13) && !was.radio) acts.radio();
        was.radio = on(13);
      }
      if (pad?.shown) {
        const size = Math.hypot(pad.x, pad.y);
        if (size > 0.14) {
          point(input, pad.x, -pad.y, v !== null);
          input.gas = 0;
          input.run = size > 0.86;
        } else if (v && used === "touch") point(input, 0, 0, true);
        input.spray ||= (pad.buttons & BIT.spray) !== 0;
        input.use ||= (pad.buttons & BIT.use) !== 0;
        if (pad.buttons & BIT.brake) {
          input.hand = true;
          if (v && ahead(v) > 1) input.gas = -1;
        }
      }
      for (const a of ACTIONS) if (quick[a] > 0) quick[a]--;
    },
    sync(playing) {
      sticks.hidden = !playing;
      sticks.classList.toggle("suitcase", sim.world.owned.suitcase);
      const j = joy();
      pad?.sync(!playing, j);
      if (j && !playing) browse(j);
    },
    release() {
      pad?.release();
      for (const a of ACTIONS) quick[a] = 0;
      Object.assign(sim.input, { x: 0, z: 0, turn: 0, gas: 0, hand: false, run: false, use: false, spray: false, next: false, horn: false, coat: false }); // prettier-ignore
    },
  };
  return hands;
}
