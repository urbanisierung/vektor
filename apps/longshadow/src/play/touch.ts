/** On-screen controls: a floating stick on the left, drag to look and buttons on the right. */
import { Button } from "@vektor/longshadow-wasm";
import "./input.css";

/**
 * What the fingers do right now, read by the controls. `lookX`, `lookY` collect pixels until they are
 * taken. `hourX`, `hourY` are the drag on the hour button and stay after it is let go. `menu` is
 * written by the controls.
 */
export const touch = {
  x: 0,
  y: 0,
  buttons: 0,
  lookX: 0,
  lookY: 0,
  hour: false,
  hourX: 0,
  hourY: 0,
  menu: false,
};

export function releaseTouch(): void {
  touch.x = touch.y = touch.buttons = touch.lookX = touch.lookY = touch.hourX = touch.hourY = 0;
  touch.hour = false;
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

/** A drag in CSS pixels as a pick in the unit circle, `y` up. */
export function aim(dx: number, dy: number) {
  const size = Math.max(RANGE, Math.hypot(dx, dy));
  return { x: dx / size, y: -dy / size };
}

const TEMPLATE = `
<div class="move" aria-hidden="true"><i><b></b></i><span>Move</span></div>
<div class="look" aria-hidden="true"><span>Look</span></div>
<button type="button" class="pause">Pause</button>
<button type="button" class="map">Map</button>
<button type="button" class="hold hour">Hour</button>
<button type="button" class="hold parasol" data-bit="${Button.parasol}">Parasol</button>
<button type="button" class="hold lamp" data-bit="${Button.lamp}">Lamp</button>
<button type="button" class="hold use" data-bit="${Button.use}">Use</button>
<button type="button" class="hold lock" data-bit="${Button.lock}">Lock</button>
<button type="button" class="hold strike" data-bit="${Button.strike}">Strike</button>
<button type="button" class="hold jump" data-bit="${Button.jump}">Jump</button>
<button type="button" class="hold dodge" data-bit="${Button.dodge}">Dodge</button>
<button type="button" class="hold sprint" data-bit="${Button.sprint}">Sprint</button>
<button type="button" class="hold guard" data-bit="${Button.guard}">Guard</button>`;

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

/**
 * Shows the controls on touch screens and hides them again while keys or a gamepad drive.
 * `.touching` on the root moves the rest of the HUD out of the thumbs' way.
 */
export function createTouchControls(root: HTMLElement, pause: () => void, map: () => void) {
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
  /** The finger that holds the hour ring, and where it came down. */
  let picking: number | null = null;
  let hx = 0;
  let hy = 0;

  const release = (): void => {
    thumb = picking = null;
    looking.clear();
    zone.classList.remove("down");
    q(".hour").classList.remove("down");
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
  for (const target of el.querySelectorAll<HTMLElement>(".look, .hold[data-bit]")) {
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

  const hour = q(".hour");
  hour.addEventListener("pointerdown", (e) => {
    if (picking !== null) return;
    picking = e.pointerId;
    hx = e.clientX;
    hy = e.clientY;
    hour.setPointerCapture(e.pointerId);
    hour.classList.add("down");
    touch.hour = true;
    touch.hourX = touch.hourY = 0;
  });
  hour.addEventListener("pointermove", (e) => {
    if (e.pointerId !== picking) return;
    const pick = aim(e.clientX - hx, e.clientY - hy);
    touch.hourX = pick.x;
    touch.hourY = pick.y;
  });
  const drop = (e: PointerEvent): void => {
    if (e.pointerId !== picking) return;
    picking = null;
    touch.hour = false;
    hour.classList.remove("down");
  };
  for (const type of ENDS) hour.addEventListener(type, drop);

  q(".pause").addEventListener("click", pause);
  q(".map").addEventListener("click", map);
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
      else if (touch.menu && (thumb !== null || picking !== null || looking.size > 0)) release();
    },
  };
}
