/** Walking with two thumbs: the shell's pad, and what the game adds to it. */
import { createPad, type Look, type Pad } from "@vektor/shell";
import { Button } from "../walk/walk";

/** Upright, this much is seen from side to side at least, up to a limit from top to bottom. */
const ACROSS = 0.95;
const MOST = 1.9;
const LEVEL = 1.2;
/** A finger goes less far than a mouse. */
const FINGER = 2.5;
const LIMIT = 1.54;

/** The camera's vertical field of view. */
export function fovFor(aspect: number, touching: boolean): number {
  if (!touching || aspect >= 1) return LEVEL;
  return Math.max(LEVEL, Math.min(MOST, 2 * Math.atan(Math.tan(ACROSS / 2) / aspect)));
}

/** Turns the view by what was dragged, and takes it. */
export function drag(
  look: Pick<Look, "yaw" | "pitch" | "sensitivity" | "invert">,
  pad: Pick<Pad, "lookX" | "lookY">,
): void {
  const speed = look.sensitivity * FINGER;
  look.yaw -= pad.lookX * speed;
  const up = pad.lookY * (look.invert ? speed : -speed);
  look.pitch = Math.max(-LIMIT, Math.min(LIMIT, look.pitch + up));
  pad.lookX = pad.lookY = 0;
}

/**
 * The shell's pad takes every key as a keyboard. The keys of the screen's own keyboard, which come
 * from a text field, are not: `restore` is called for those. `make` adds the pad's listener.
 */
export function keepTouch(
  root: { classList: Pick<DOMTokenList, "contains"> },
  win: EventTarget,
  make: () => void,
  restore: () => void,
): void {
  let was = false;
  win.addEventListener("keydown", () => (was = root.classList.contains("touching")), true);
  make();
  win.addEventListener("keydown", (e) => {
    const from = e.target as Partial<Element> | null;
    if (was && from?.closest?.("input, textarea, [contenteditable]")) restore();
  });
}

export interface Touch {
  readonly pad: Pad;
  /** Touch mode. */
  readonly on: boolean;
  /**
   * Once per frame. `away`: something else has the screen. `use`: there is something to use.
   */
  sync(away: boolean, gamepad: Gamepad | null, use: boolean, unread: boolean): void;
}

export function createTouch(
  root: HTMLElement,
  run: { use(): void; phone(): void; book(): void; map(): void; menu(): void },
): Touch {
  let pad!: Pad;
  keepTouch(
    root,
    window,
    () => {
      pad = createPad(root, {
        stick: "Walk",
        look: "Look",
        // Each name is a class, too: `menu`, `book` and the like are taken.
        holds: [
          // It acts when it goes down, below, and holds nothing.
          { name: "do-use", label: "Use", bit: 0 },
          { name: "do-jump", label: "Jump", bit: Button.jump },
          { name: "do-crouch", label: "Crouch", bit: Button.crouch },
        ],
        taps: [
          { name: "do-phone", label: "Phone", run: run.phone },
          { name: "do-book", label: "Handbook", run: run.book },
          { name: "do-map", label: "Map", run: run.map },
          { name: "do-menu", label: "Menu", run: run.menu },
        ],
      });
    },
    // As a finger on the glass would: the pad is shown again.
    () => window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" })),
  );
  const el = root.querySelector<HTMLElement>(":scope > .pad")!;
  const use = el.querySelector<HTMLElement>(".pad-hold.do-use")!;
  const phone = el.querySelector<HTMLElement>(".pad-tap.do-phone")!;
  use.addEventListener("pointerdown", () => run.use());
  // Or the finger that opened something also clicks what lies there now.
  el.addEventListener("touchend", (e) => e.cancelable && e.preventDefault(), { passive: false });

  let gone = false;
  let usable = true;
  let marked = false;
  return {
    pad,
    get on() {
      return root.classList.contains("touching");
    },
    sync(away, gamepad, useful, unread) {
      pad.sync(away, gamepad);
      if (away !== gone) {
        gone = away;
        root.classList.toggle("pad-away", away);
        if (away) pad.release();
      }
      if (useful !== usable) pad.setHolds("do-use", (usable = useful));
      if (unread !== marked) phone.classList.toggle("unread", (marked = unread));
    },
  };
}
