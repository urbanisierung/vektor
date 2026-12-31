/** Mouse, fingers, keys and gamepad. All of them end at the desk. */
import { isPhone } from "@vektor/shell";
import type { NightSim } from "../core/sim";
import { F } from "../core/world";
import type { Desk } from "./desk";
import type { Eye } from "./eye";

export type With = "keys" | "mouse" | "pad" | "touch";
export const KEYS = {
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  give: ["Space", "Enter"],
  take: ["KeyX", "Delete"],
  before: ["KeyQ"],
  after: ["KeyE", "Tab"],
  plan: ["KeyT", "KeyC"],
  fast: ["KeyF"],
  slow: ["KeyV"],
  wind: ["KeyZ", "KeyY"],
  again: ["KeyR"],
  night: ["KeyG"],
  nearer: ["Equal", "NumpadAdd"],
  further: ["Minus", "NumpadSubtract"],
  whole: ["Digit0"],
} as const;
type Key = keyof typeof KEYS;
const NAMES = new Map<string, Key>(
  (Object.entries(KEYS) as [Key, readonly string[]][]).flatMap(([k, codes]) => codes.map((c) => [c, k] as const)), // prettier-ignore
);
export interface HandActs {
  playing(): boolean;
  /** During the lesson Enter belongs to its card. */
  lesson(): boolean;
  give(): void;
  take(): void;
  pick(dream: number): void;
  plan(): void;
  speed(fast: boolean): void;
  wind(on: boolean): void;
  again(): void;
  night(): void;
  pause(): void;
  jumped(): void;
  /** Middle of a sleeper, in metres. */
  where(who: number, out: { x: number; y: number }): boolean;
}
export interface Hands {
  readonly with: With;
  /** The player moved the picture and wants to look there: nobody is followed until one is chosen again. */
  free: boolean;
  /** Once a frame. */
  sync(dt: number): void;
  release(): void;
}
/** From button to button. */
const browse = (way: number): void => {
  const all = [...document.querySelectorAll<HTMLElement>(".menu:not([hidden]) :is(button, input):not(:disabled)")]; // prettier-ignore
  const i = all.indexOf(document.activeElement as HTMLElement);
  all[(i + way + all.length) % all.length]?.focus();
};
/** Of the shorter side of the picture: how near one has to be to somebody. */
const REACH = { mouse: 0.09, touch: 0.12 } as const;

export function createHands(
  canvas: HTMLElement,
  sim: NightSim,
  desk: Desk,
  eye: Eye,
  acts: HandActs,
): Hands {
  // prettier-ignore
  let used: With = isPhone() ? "touch" : "mouse";
  const place = { x: 0, y: 0 };
  /** Who is nearest to this place, -1 for nobody. */
  const nearest = (cx: number, cy: number, reach: number): number => {
    const box = canvas.getBoundingClientRect();
    const [px, py] = [cx - box.left, cy - box.top];
    const { world } = sim.night;
    let [best, far] = [-1, (reach * Math.min(box.width, box.height)) ** 2];
    for (let i = 0; i < world.count; i++) {
      if (!acts.where(i, place)) continue;
      eye.picture(place.x, place.y, place);
      const d = (place.x * box.width - px) ** 2 + (place.y * box.height - py) ** 2;
      // Whoever cannot be given it gives way to those next to them.
      const cost = d * (world.can(i, desk.dream) ? 1 : 2.5) + (i === desk.chosen ? -30 : 0);
      if (cost < far) [best, far] = [i, cost];
    }
    return best;
  };

  addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!acts.playing()) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) {
      const dream = desk.bar[Number(digit[1]) - 1];
      if (dream) acts.pick(dream);
      return;
    }
    const key = NAMES.get(e.code);
    if (!key) return;
    if (e.code === "Enter" && acts.lesson()) return;
    e.preventDefault();
    used = "keys";
    if (e.repeat && !["left", "right", "up", "down", "nearer", "further"].includes(key)) return;
    act(key);
  });
  addEventListener("keyup", (e) => {
    if (NAMES.get(e.code) === "wind") acts.wind(false);
  });
  addEventListener("blur", () => acts.wind(false));
  const jump = (dx: number, dy: number): void => {
    desk.jump(dx, dy);
    hands.free = false;
    acts.jumped();
    if (acts.where(desk.chosen, place)) eye.follow(place.x, place.y);
  };
  const act = (key: Key): void => {
    if (key === "left") jump(-1, 0);
    else if (key === "right") jump(1, 0);
    else if (key === "up") jump(0, 1);
    else if (key === "down") jump(0, -1);
    else if (key === "give") acts.give();
    else if (key === "take") acts.take();
    else if (key === "before" || key === "after") {
      desk.cycle(key === "before" ? -1 : 1);
      acts.pick(desk.dream);
    } else if (key === "plan") acts.plan();
    else if (key === "fast" || key === "slow") acts.speed(key === "fast");
    else if (key === "wind") acts.wind(true);
    else if (key === "again") acts.again();
    else if (key === "night") acts.night();
    else if (key === "whole") eye.whole();
    else if (acts.where(desk.chosen, place)) {
      // Nearer to whom is chosen.
      if (key === "nearer" && eye.zoom < 1.05) Object.assign(eye, place);
      eye.nearer(key === "nearer" ? 1.3 : 1 / 1.3, 0.5, 0.5);
    }
  };

  // Mouse and fingers on the picture.
  const down = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (!acts.playing()) return;
    canvas.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size === 1) moved = 0;
    pinch = 0;
    used = e.pointerType === "touch" ? "touch" : "mouse";
    if (used === "touch") hover(e);
  });
  const hover = (e: PointerEvent): void => {
    const who = nearest(e.clientX, e.clientY, REACH[e.pointerType === "touch" ? "touch" : "mouse"]);
    if (who >= 0) desk.chosen = who;
  };
  canvas.addEventListener("pointermove", (e) => {
    if (!acts.playing()) return;
    const at = down.get(e.pointerId);
    if (!at) {
      if (e.pointerType !== "touch") {
        used = "mouse";
        hover(e);
      }
      return;
    }
    const box = canvas.getBoundingClientRect();
    const [dx, dy] = [e.clientX - at.x, e.clientY - at.y];
    moved += Math.abs(dx) + Math.abs(dy);
    [at.x, at.y] = [e.clientX, e.clientY];
    if (moved > 12) {
      eye.drag(dx / box.width / down.size, dy / box.height / down.size);
      hands.free = true;
    }
    if (down.size === 2) {
      const [a, b] = [...down.values()] as [typeof at, typeof at];
      const far = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) eye.nearer(far / pinch, ((a.x + b.x) / 2 - box.left) / box.width, ((a.y + b.y) / 2 - box.top) / box.height); // prettier-ignore
      pinch = far;
      moved = 99;
    }
  });
  const up = (e: PointerEvent): void => {
    if (!down.delete(e.pointerId)) return;
    pinch = 0;
    if (e.type === "pointercancel" || moved > 12 || down.size > 0 || !acts.playing()) return;
    const who = nearest(e.clientX, e.clientY, REACH[e.pointerType === "touch" ? "touch" : "mouse"]);
    if (who < 0) return;
    desk.chosen = who;
    hands.free = false;
    if (e.button === 2) acts.take();
    else acts.give();
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!acts.playing()) return;
      e.preventDefault();
      const box = canvas.getBoundingClientRect();
      eye.nearer(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height); // prettier-ignore
    },
    { passive: false },
  );

  // The gamepad: also from button to button in the menus.
  const was = new Uint8Array(17);
  let stick = 0;
  let held = 0;
  const pad = (dt: number): void => {
    const joy = navigator.getGamepads?.().find((g) => g) ?? null;
    if (!joy) return;
    const fresh = (i: number): boolean => {
      const now = Number(joy.buttons[i]?.pressed ?? false);
      const yes = now === 1 && was[i] === 0;
      was[i] = now;
      return yes;
    };
    const [ax, ay] = [joy.axes[0] ?? 0, joy.axes[1] ?? 0];
    const b = (i: number): number => Number(joy.buttons[i]?.pressed ?? false);
    const [x, y] = [ax + b(15) - b(14), ay + b(13) - b(12)];
    const way = Math.max(Math.abs(x), Math.abs(y)) < 0.5 ? 0 : Math.abs(x) >= Math.abs(y) ? (x > 0 ? 1 : 2) : y > 0 ? 3 : 4; // prettier-ignore
    held = way === stick ? held + dt : 0;
    const turned = way !== 0 && (way !== stick || held > 0.32);
    if (turned) {
      if (held > 0.32) held = 0.17;
      used = "pad";
    }
    stick = way;
    const playing = acts.playing();
    if (!playing) {
      if (turned) browse(way === 1 || way === 3 ? 1 : -1);
      if (fresh(0)) (document.activeElement as HTMLElement | null)?.click();
      for (let i = 1; i < 17; i++) if (i < 12 || i > 15) if (fresh(i) && i === 9) acts.pause();
      return;
    }
    if (turned) jump(way === 1 ? 1 : way === 2 ? -1 : 0, way === 4 ? 1 : way === 3 ? -1 : 0);
    if (fresh(0)) acts.give();
    if (fresh(2)) acts.take();
    if (fresh(3)) acts.plan();
    if (fresh(4)) act("before");
    if (fresh(5)) act("after");
    if (fresh(7)) acts.speed(true);
    if (fresh(1)) acts.speed(false);
    if (fresh(9)) acts.pause();
    fresh(8);
    if (b(6) && !was[6]) acts.wind(true);
    else if (!b(6) && was[6]) acts.wind(false);
    was[6] = b(6);
    const [rx, ry] = [joy.axes[2] ?? 0, joy.axes[3] ?? 0];
    if (Math.abs(ry) > 0.2) eye.nearer(Math.exp(-ry * dt * 1.8), 0.5, 0.5);
    if (Math.abs(rx) > 0.2) eye.drag(-rx * dt * 0.7, 0);
  };
  const hands: Hands = {
    free: false,
    get with() {
      return used;
    },
    sync(dt) {
      pad(dt);
      if (eye.narrow && eye.zoom > 1.05) {
        if (!hands.free && acts.where(desk.chosen, place)) eye.along(place.x, place.y, sim.night.world.get(desk.chosen, F.dir), dt); // prettier-ignore
      } else if (used === "keys" || used === "pad")
        if (acts.where(desk.chosen, place)) eye.follow(place.x, place.y);
    },
    release() {
      down.clear();
      acts.wind(false);
    },
  };
  return hands;
}
