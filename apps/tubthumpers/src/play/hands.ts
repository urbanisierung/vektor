/** Keys, gamepads and thumbs, for one or two players. */
import { createDevices } from "@vektor/engine";
import { type Controls, createPad, isPhone } from "@vektor/shell";
import { BIT, type TubSim } from "../core/sim";

export type With = "keys" | "pad" | "touch";
export interface Hands {
  readonly with: With;
  /** Looks behind. */
  readonly back: boolean;
  read(out: Controls): void;
  /** Once per frame; the gamepad also goes through the menus. */
  sync(playing: boolean): void;
  release(): void;
}
export const KEYS = {
  up: ["KeyW"],
  left: ["KeyA"],
  down: ["KeyS"],
  right: ["KeyD"],
  hop: ["Space"],
  boost: ["ShiftLeft"],
  thump: ["KeyE", "KeyJ"],
  skid: ["KeyQ", "KeyK"],
  view: ["KeyC"],
  back: ["KeyR"],
} as const;
/** Of the second player; alone one may use the arrows, too. */
export const OTHER = {
  up: ["ArrowUp"],
  left: ["ArrowLeft"],
  down: ["ArrowDown"],
  right: ["ArrowRight"],
  hop: ["Slash", "Minus", "Numpad0"],
  boost: ["ShiftRight"],
  thump: ["Period", "Numpad1"],
  skid: ["Comma", "Numpad2"],
} as const;
interface Held {
  x: number;
  y: number;
  buttons: number;
}
const clamp = (v: number): number => (v < -1 ? -1 : v > 1 ? 1 : v);

const joys = (): (Gamepad | null)[] => navigator.getGamepads?.().filter((g) => g) ?? [];
export function createHands(
  root: HTMLElement,
  sim: TubSim,
  acts: { pause(): void; view(): void; yaw(): number },
): Hands {
  // prettier-ignore
  const { keys } = createDevices();
  const phone = isPhone();
  const sticks = document.createElement("div");
  sticks.className = "sticks";
  sticks.hidden = true;
  root.append(sticks);
  const pad = phone
    ? createPad(sticks, {
        stick: "Steer",
        holds: [
          { name: "act", label: "Hop", bit: BIT.hop },
          { name: "boost", label: "Foam", bit: BIT.boost },
          { name: "thump", label: "Thump", bit: BIT.thump },
        ],
        taps: [{ name: "view", label: "View", run: () => acts.view() }],
      })
    : null;
  let used: With = phone ? "touch" : "keys";
  let back = false;
  const was = { pause: false, way: 0, go: false, view: false };
  addEventListener("keydown", (e) => {
    used = "keys";
    if (e.target === document.body && (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "Slash")) e.preventDefault(); // prettier-ignore
    if (!e.repeat && !sticks.hidden && KEYS.view.includes(e.code as "KeyC") && !(e.target instanceof HTMLInputElement)) acts.view(); // prettier-ignore
  });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") used = "touch";
  });
  const down = (codes: readonly string[]): boolean => {
    for (const c of codes) if (keys.has(c)) return true;
    return false;
  };
  const one: Held = { x: 0, y: 0, buttons: 0 };
  const two: Held = { x: 0, y: 0, buttons: 0 };
  const byKeys = (out: Held, k: typeof KEYS | typeof OTHER): void => {
    const x = Number(down(k.right)) - Number(down(k.left));
    const y = Number(down(k.up)) - Number(down(k.down));
    if (x) out.x = x;
    if (y) out.y = y;
    if (down(k.hop)) out.buttons |= BIT.hop;
    if (down(k.boost)) out.buttons |= BIT.boost;
    if (down(k.thump)) out.buttons |= BIT.thump;
    if (down(k.skid)) out.buttons |= BIT.skid;
  };
  const byPad = (out: Held, joy: Gamepad): boolean => {
    const on = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
    const [px, py] = [Number(on(15)) - Number(on(14)), Number(on(12)) - Number(on(13))];
    let moved = false;
    if (Math.abs(ax) > 0.18) {
      out.x = clamp(ax * 1.1);
      moved = true;
    } else if (px) out.x = px;
    if (Math.abs(ay) > 0.25) {
      out.y = clamp(-ay * 1.15);
      moved = true;
    } else if (py) out.y = py;
    // Triggers drive, as in any other machine; the stick alone does, too.
    const go = (joy.buttons[7]?.value ?? 0) - (joy.buttons[6]?.value ?? 0);
    if (Math.abs(go) > 0.1) out.y = go;
    if (on(0) && !was.go) out.buttons |= BIT.hop;
    if (on(1)) out.buttons |= BIT.boost;
    if (on(2)) out.buttons |= BIT.thump;
    if (on(4) || on(5)) out.buttons |= BIT.skid;
    return moved || joy.buttons.some((b) => b.pressed);
  };
  /** With one camera for two the stick points into the picture: it says where to, not how to turn. */
  const point = (held: Held, seat: number): void => {
    const boat = sim.world.boats[seat];
    if (!boat || (held.x === 0 && held.y === 0)) return;
    const yaw = acts.yaw();
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const size = Math.min(1, Math.hypot(held.x, held.y));
    const wx = c * held.y - s * held.x;
    const wz = s * held.y + c * held.x;
    const l = Math.hypot(boat.fx, boat.fz) || 1;
    const ahead = (wx * boat.fx + wz * boat.fz) / l;
    const right = (wz * boat.fx - wx * boat.fz) / l;
    const angle = Math.atan2(right, ahead);
    if (boat.held) {
      held.x = clamp(angle * 1.9);
      held.y = size * (Math.abs(angle) > 2.2 && boat.speed > 9 ? 0.4 : 1);
    } else if (held.buttons & BIT.hop) {
      held.x = right;
      held.y = ahead;
    } else {
      held.x = clamp(angle * 1.4);
      held.y = 0;
    }
  };
  /** From button to button, and presses it. */
  const browse = (joy: Gamepad): void => {
    const on = (i: number): boolean => joy.buttons[i]?.pressed ?? false;
    const tilt = (joy.axes[0] ?? 0) + (joy.axes[1] ?? 0);
    const way = Math.abs(tilt) > 0.5 ? Math.sign(tilt) : Number(on(15) || on(13)) - Number(on(14) || on(12)); // prettier-ignore
    if (way && way !== was.way) {
      used = "pad";
      const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + way + all.length) % all.length]?.focus();
    }
    was.way = way;
    if (on(0) && !was.go) (document.activeElement as HTMLElement | null)?.click();
    was.go = on(0);
  };
  return {
    get with() {
      return used;
    },
    get back() {
      return back;
    },
    read(out) {
      one.x = one.y = one.buttons = two.x = two.y = two.buttons = 0;
      const pair = sim.second >= 0;
      byKeys(pair ? two : one, OTHER);
      byKeys(one, KEYS);
      back = down(KEYS.back);
      const [a, b] = joys();
      if (a) {
        // One pad and two players: the pad is the second one's.
        const mine = pair && !b ? two : one;
        if (byPad(mine, a)) used = "pad";
        const on = (i: number): boolean => a.buttons[i]?.pressed ?? false;
        if (!on(0)) was.go = false;
        if (on(9) && !was.pause) acts.pause();
        was.pause = on(9);
        if (on(3) && !was.view) acts.view();
        was.view = on(3);
        back ||= on(11);
      }
      if (b && pair) byPad(two, b);
      if (pad?.shown) {
        const size = Math.hypot(pad.x, pad.y);
        if (size > 0.12) {
          const more = Math.min(1.7, 1 / size);
          const [x, y] = [pad.x * more, pad.y * more];
          const held = sim.world.boats[sim.first]?.held ?? true;
          one.x = Math.abs(x) < 0.12 ? 0 : x;
          // A thumb to the side still means go.
          one.y = held ? (y < -0.62 ? -1 : Math.max(y, Math.min(1, Math.abs(x) + 0.35))) : y;
        }
        one.buttons |= pad.buttons;
      }
      if (pair) {
        point(one, sim.first);
        point(two, sim.second);
      }
      out.x = one.x;
      out.y = one.y;
      out.buttons = one.buttons;
      sim.other.x = two.x;
      sim.other.y = two.y;
      sim.other.buttons = two.buttons;
    },
    sync(playing) {
      sticks.hidden = !playing;
      const joy = joys()[0] ?? null;
      pad?.sync(!playing, joy);
      if (joy && !playing) browse(joy);
    },
    release: () => pad?.release(),
  };
}
