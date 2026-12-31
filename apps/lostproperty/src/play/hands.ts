/** Keys, mouse, gamepad and fingers, and what they mean. */
import { createDevices } from "@vektor/engine";
import type { Controls } from "@vektor/shell";
import type { Command } from "./play";

export interface Hands {
  read(out: Controls): void;
  /** Once a frame: asks the gamepad. */
  sync(playing: boolean): void;
}
interface Acts {
  command(c: Command): void;
  reveal(on: boolean): void;
  hover(x: number | null, y?: number): void;
  tap(x: number, y: number, twice: boolean): void;
  ringAt(x: number, y: number): void;
  menu(): void;
  /** Can the picture be played with now? */
  playing(): boolean;
}
export const KEYS = {
  up: ["KeyW"],
  left: ["KeyA"],
  down: ["KeyS"],
  right: ["KeyD"],
} as const;
const COMMANDS: Readonly<Record<string, Command>> = {
  Space: "do",
  KeyE: "do",
  Enter: "do",
  KeyF: "ring",
  KeyB: "bag",
  KeyI: "bag",
  Tab: "next",
  ArrowRight: "next",
  ArrowDown: "next",
  ArrowLeft: "prev",
  ArrowUp: "prev",
  KeyH: "hint",
  KeyJ: "journal",
  Escape: "back",
};
const LONG = 430;
/** What the arrows and the stick go through: the uppermost thing that asks for an answer. */
const ASKING = [".coach-keys:not([hidden])", ".menu:not([hidden])", ".ring:not([hidden])", ".talk:not([hidden])", ".second:not([hidden])"]; // prettier-ignore
function asking(): HTMLElement | null {
  for (const s of ASKING) {
    const e = document.querySelector<HTMLElement>(`#hud ${s}`);
    if (e && !e.closest("[hidden]")) return e;
  }
  const bag = document.querySelector<HTMLElement>("#hud .bag");
  return bag?.contains(document.activeElement) ? bag : null;
}
function browse(by: number): boolean {
  const box = asking();
  if (!box) return false;
  const all = [...box.querySelectorAll<HTMLElement>(":is(button, input):not(:disabled)")].filter((b) => b.offsetParent !== null || b.getClientRects().length > 0); // prettier-ignore
  const at = all.indexOf(document.activeElement as HTMLElement);
  const next = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length];
  next?.focus();
  next?.scrollIntoView({ block: "nearest" });
  return all.length > 0;
}

export function createHands(root: HTMLElement, canvas: HTMLElement, acts: Acts): Hands {
  const { keys } = createDevices();
  addEventListener("keydown", (e) => {
    const field = e.target instanceof HTMLInputElement;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector("#hud .coach-keys:not([hidden])")) return;
    const lesson = document.querySelector("#hud .coach:not([hidden])") !== null;
    const onButton = document.activeElement instanceof HTMLButtonElement;
    if (e.code.startsWith("Arrow") && !(field && /Left|Right/.test(e.code))) {
      if (browse(/Right|Down/.test(e.code) ? 1 : -1)) {
        e.preventDefault();
        return;
      }
    }
    if (field) return;
    if (/^(Digit|Numpad)[1-9]$/.test(e.code) && !e.repeat) {
      const n = Number(e.code.at(-1)) - 1;
      const talk = document.querySelector("#hud .talk:not([hidden])");
      if (talk && acts.playing()) talk.querySelectorAll("button")[n]?.click();
      return;
    }
    // A button that has the focus is what these two keys mean.
    if (onButton && (e.code === "Space" || e.code === "Enter")) return;
    if (!acts.playing()) {
      const book = e.code === "KeyJ" && document.querySelector("#hud .journal:not([hidden])");
      if ((e.code === "Escape" || book) && !e.repeat) acts.menu();
      return;
    }
    if (e.code === "KeyR") {
      if (!e.repeat) acts.reveal(true);
      return;
    }
    // In a lesson Enter turns its pages.
    if (lesson && e.code === "Enter") return;
    let c = COMMANDS[e.code];
    if (!c) return;
    if (e.code === "Tab" && e.shiftKey) c = "prev";
    if (e.code === "Tab" && asking()) return;
    e.preventDefault();
    if (!e.repeat || c === "next" || c === "prev") acts.command(c);
  });
  addEventListener("keyup", (e) => {
    if (e.code === "KeyR") acts.reveal(false);
  });
  addEventListener("blur", () => acts.reveal(false));

  let down: { x: number; y: number; id: number } | null = null;
  let timer = 0;
  /** The finger has opened the ring, and is still there: letting go is not a click on what lies under it now. */
  let long = false;
  canvas.addEventListener("touchend", (e) => long && e.preventDefault(), { passive: false });
  let last = { x: 0, y: 0, at: -1e9 };
  canvas.style.touchAction = "none";
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") acts.hover(e.clientX, e.clientY);
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) clearTimeout(timer);
  });
  canvas.addEventListener("pointerleave", () => acts.hover(null));
  canvas.addEventListener("pointerdown", (e) => {
    if (!acts.playing()) return;
    (document.activeElement as HTMLElement | null)?.blur();
    if (e.button === 2) {
      acts.ringAt(e.clientX, e.clientY);
      return;
    }
    if (e.button !== 0) return;
    if (e.pointerType !== "touch") acts.hover(e.clientX, e.clientY);
    long = false;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId };
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!down) return;
      acts.ringAt(down.x, down.y);
      down = null;
      long = true;
    }, LONG);
  });
  addEventListener("pointercancel", () => {
    clearTimeout(timer);
    down = null;
  });
  addEventListener("pointerup", (e) => {
    if (!down || e.pointerId !== down.id) return;
    clearTimeout(timer);
    const { x, y } = down;
    down = null;
    const twice = e.timeStamp - last.at < 380 && Math.hypot(x - last.x, y - last.y) < 40;
    last = { x, y, at: e.timeStamp };
    acts.tap(x, y, twice);
  });

  const held = (codes: readonly string[]): number => Number(codes.some((c) => keys.has(c)));
  const was = new Uint8Array(17);
  let tilted = 0;
  return {
    read(out) {
      out.x = held(KEYS.right) - held(KEYS.left);
      out.y = held(KEYS.up) - held(KEYS.down);
      const pads = navigator.getGamepads?.() ?? [];
      for (const pad of pads) {
        if (!pad) continue;
        const [ax, ay] = [pad.axes[0] ?? 0, pad.axes[1] ?? 0];
        if (Math.hypot(ax, ay) > 0.25) [out.x, out.y] = [ax, -ay];
      }
      out.buttons = 0;
    },
    sync(playing) {
      const pads = navigator.getGamepads?.() ?? [];
      for (const pad of pads) {
        if (!pad) continue;
        const lean = Math.abs(pad.axes[1] ?? 0) > Math.abs(pad.axes[0] ?? 0) ? (pad.axes[1] ?? 0) : (pad.axes[0] ?? 0); // prettier-ignore
        const tilt = Math.abs(lean) > 0.55 ? Math.sign(lean) : 0;
        if (tilt && tilt !== tilted) browse(tilt);
        tilted = tilt;
        for (let i = 0; i < 17; i++) {
          const on = Number(pad.buttons[i]?.pressed ?? false);
          const before = was[i]!;
          was[i] = on;
          if (on === before) continue;
          if (i === 6) acts.reveal(on === 1);
          if (!on) continue;
          const way = i === 13 || i === 15 ? 1 : i === 12 || i === 14 ? -1 : 0;
          if (way) {
            if (!browse(way) && playing) acts.command(way > 0 ? "next" : "prev");
            continue;
          }
          if (i === 0) {
            const at = document.activeElement;
            if (at instanceof HTMLButtonElement && asking()?.contains(at)) at.click();
            else if (playing) acts.command("do");
          } else if (!playing) {
            if (i === 9 || i === 1) acts.menu();
          } else if (i === 1 || i === 9) {
            if (i === 9) acts.menu();
            else if (asking()) acts.command("back");
          } else if (i === 2) acts.command("ring");
          else if (i === 3) acts.command("bag");
          else if (i === 4) acts.command("prev");
          else if (i === 5) acts.command("next");
          else if (i === 7) acts.command("hint");
          else if (i === 8 && !document.querySelector("#hud .coach")) acts.command("journal");
        }
        return;
      }
    },
  };
}
