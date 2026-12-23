/** On-screen controls: a floating stick on the left, drag to look and buttons on the right. */
import { Button } from "@vektor/tag-wasm";
import { ui } from "../ui";

/** What the fingers do right now. `lookX`, `lookY` collect pixels until the controls take them. */
export const touch = { x: 0, y: 0, buttons: 0, lookX: 0, lookY: 0 };

export function releaseTouch(): void {
  touch.x = touch.y = touch.buttons = touch.lookX = touch.lookY = 0;
}

/** Thumb travel in CSS pixels from centre to full speed. */
export const RANGE = 52;

/** A thumb that came down at (ax, ay). Past the rim the anchor follows. `y` is forward. */
export function stick(ax: number, ay: number, x: number, y: number) {
  const size = Math.hypot(x - ax, y - ay);
  const over = size > RANGE ? 1 - RANGE / size : 0;
  const nx = ax + (x - ax) * over;
  const ny = ay + (y - ay) * over;
  return { ax: nx, ay: ny, x: (x - nx) / RANGE, y: (ny - y) / RANGE };
}

const TEMPLATE = `
<div class="move" aria-hidden="true"><i><b></b></i><span>Move</span></div>
<div class="look" aria-hidden="true"><span>Look</span></div>
<button type="button" class="pause">Pause</button>
<button type="button" class="hold crouch" data-bit="${Button.crouch}">Crouch</button>
<button type="button" class="hold lunge" data-bit="${Button.lunge}">Lunge</button>
<button type="button" class="hold jump" data-bit="${Button.jump}">Jump</button>`;

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

/**
 * Shows the controls on touch screens and hides them again while keys or a gamepad drive.
 * `#hud.touching` moves the rest of the HUD out of the thumbs' way.
 */
export function createTouchControls(root: HTMLElement, pause: () => void) {
  const el = root.ownerDocument.createElement("div");
  el.className = "touchpad";
  el.innerHTML = TEMPLATE;
  root.append(el);
  const q = <T extends HTMLElement>(s: string): T => el.querySelector<T>(s)!;

  const zone = q(".move");
  const ring = q(".move > i");
  const knob = q(".move b");
  let thumb: number | null = null;
  let ax = 0;
  let ay = 0;
  /** Fingers that turn the view, with where each was last. */
  const looking = new Map<number, [number, number]>();
  /** Fingers on each button. */
  const fingers = new Map<HTMLElement, Set<number>>();

  const release = (): void => {
    thumb = null;
    looking.clear();
    zone.classList.remove("down");
    for (const [button, down] of fingers) {
      down.clear();
      button.classList.remove("down");
    }
    releaseTouch();
  };
  const show = (on: boolean): void => {
    el.hidden = !on;
    root.classList.toggle("touching", on);
    if (!on) release();
  };

  const move = (x: number, y: number): void => {
    const next = stick(ax, ay, x, y);
    ({ ax, ay } = next);
    touch.x = next.x;
    touch.y = next.y;
    const box = zone.getBoundingClientRect();
    ring.style.left = `${ax - box.left}px`;
    ring.style.top = `${ay - box.top}px`;
    knob.style.translate = `${next.x * RANGE}px ${-next.y * RANGE}px`;
  };
  zone.addEventListener("pointerdown", (e) => {
    if (thumb !== null) return;
    thumb = e.pointerId;
    ax = e.clientX;
    ay = e.clientY;
    zone.setPointerCapture(e.pointerId);
    zone.classList.add("down");
    move(ax, ay);
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId === thumb) move(e.clientX, e.clientY);
  });
  const lift = (e: PointerEvent): void => {
    if (e.pointerId !== thumb) return;
    thumb = null;
    touch.x = touch.y = 0;
    zone.classList.remove("down");
  };
  for (const type of ENDS) zone.addEventListener(type, lift);

  // The look area and the buttons turn the view, so a thumb that holds jump can still aim.
  for (const target of el.querySelectorAll<HTMLElement>(".look, .hold")) {
    const bit = Number(target.dataset["bit"] ?? 0);
    const down = new Set<number>();
    if (bit) fingers.set(target, down);
    target.addEventListener("pointerdown", (e) => {
      target.setPointerCapture(e.pointerId);
      looking.set(e.pointerId, [e.clientX, e.clientY]);
      if (!bit) return;
      down.add(e.pointerId);
      target.classList.add("down");
      touch.buttons |= bit;
    });
    target.addEventListener("pointermove", (e) => {
      const last = looking.get(e.pointerId);
      if (!last) return;
      touch.lookX += e.clientX - last[0];
      touch.lookY += e.clientY - last[1];
      last[0] = e.clientX;
      last[1] = e.clientY;
    });
    const end = (e: PointerEvent): void => {
      looking.delete(e.pointerId);
      if (!down.delete(e.pointerId) || down.size > 0) return;
      target.classList.remove("down");
      touch.buttons &= ~bit;
    };
    for (const type of ENDS) target.addEventListener(type, end);
  }
  q(".pause").addEventListener("click", pause);
  // A long press must not open the browser's menu.
  el.addEventListener("contextmenu", (e) => e.preventDefault());

  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    { capture: true },
  );
  addEventListener("keydown", () => show(false));
  addEventListener("blur", release);
  show(matchMedia("(pointer: coarse)").matches);

  return {
    get shown(): boolean {
      return !el.hidden;
    },
    /** Once per frame. */
    sync(pad: Gamepad | null): void {
      if (pad && !el.hidden && pad.buttons.some((b) => b.pressed)) show(false);
      else if (ui.menuOpen && (thumb !== null || looking.size > 0)) release();
    },
  };
}
