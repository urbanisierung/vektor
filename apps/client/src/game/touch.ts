/** On-screen controls for phones and tablets. Owner: ws/game. */
import { padPrefs } from "@vektor/shell";
import { Button } from "@vektor/sim-wasm";
import { ui } from "./ui";

/** What the fingers hold right now. `readControls` merges it with keys and gamepad. */
export const touch = { steer: 0, throttle: 0, brake: 0, buttons: 0, lookBack: false };

export function releaseTouch(): void {
  touch.steer = touch.throttle = touch.brake = touch.buttons = 0;
  touch.lookBack = false;
}

/** Thumb travel in CSS pixels from centre to full lock. */
const RANGE = 56;

/** Steering from a thumb that came down at `anchor`. Past full lock the anchor follows. */
export function drag(
  anchor: number,
  x: number,
  range: number,
  leftRange = range,
): { anchor: number; steer: number } {
  const next = Math.min(Math.max(anchor, x - range), x + leftRange);
  return { anchor: next, steer: (x - next) / (x < next ? leftRange : range) };
}

/** Shortest travel to a side, for a thumb that came down next to that edge of the screen. */
const MIN_RANGE = 24;

const reach = (room: number): number => Math.min(RANGE, Math.max(MIN_RANGE, room));

/** Size and hand as chosen for all games: the styles read them off the element. */
export function dressPad(el: HTMLElement): void {
  Object.assign(el.dataset, padPrefs());
}

const TEMPLATE = `
<div class="steer" data-hold="steer" aria-label="Steer: drag left or right"><i><b></b></i><span>◀ steer ▶</span></div>
<div class="extras">
  <button type="button" data-hold="horn">Horn</button>
  <button type="button" data-hold="back">Look back</button>
  <button type="button" data-hold="reset">Reset</button>
  <button type="button" class="pause">Pause</button>
</div>
<div class="pedals">
  <button type="button" data-hold="drift">Drift</button>
  <button type="button" data-hold="boost">Boost</button>
  <button type="button" data-hold="brake">Brake</button>
  <button type="button" data-hold="gas">Gas</button>
</div>`;

const HOLDS: Record<string, (down: boolean) => void> = {
  gas: (down) => (touch.throttle = +down),
  brake: (down) => (touch.brake = +down),
  drift: (down) => bit(Button.handbrake, down),
  boost: (down) => bit(Button.boost, down),
  horn: (down) => bit(Button.horn, down),
  reset: (down) => bit(Button.reset, down),
  back: (down) => (touch.lookBack = down),
};

function bit(mask: number, down: boolean): void {
  touch.buttons = down ? touch.buttons | mask : touch.buttons & ~mask;
}

/**
 * Shows the controls on touch screens and hides them again while keys or a gamepad drive.
 * `#hud.touching` moves the rest of the HUD out of the thumbs' way.
 */
export function createTouchControls(root: HTMLElement, pause: () => void) {
  const el = root.ownerDocument.createElement("div");
  el.className = "touchpad";
  el.innerHTML = TEMPLATE;
  dressPad(el);
  root.append(el);
  const abort = new AbortController();
  const { signal } = abort;
  const show = (on: boolean): void => {
    el.hidden = !on;
    root.classList.toggle("touching", on);
    if (!on) release();
  };

  /** The fingers on each control. */
  const fingers = new Map<HTMLElement, Set<number>>();
  const zone = el.querySelector<HTMLElement>(".steer")!;
  const ring = zone.querySelector<HTMLElement>("i")!;
  const knob = ring.querySelector<HTMLElement>("b")!;
  let thumb: number | null = null;
  let anchor = 0;
  let leftRange = RANGE;
  let rightRange = RANGE;

  const release = (): void => {
    for (const [control, down] of fingers) {
      down.clear();
      control.classList.remove("down");
    }
    thumb = null;
    zone.classList.remove("down");
    releaseTouch();
  };

  const steer = (x: number): void => {
    const next = drag(anchor, x, rightRange, leftRange);
    anchor = next.anchor;
    touch.steer = next.steer;
    ring.style.left = `${anchor - zone.getBoundingClientRect().left}px`;
    knob.style.translate = `${next.steer * RANGE}px`;
  };
  zone.addEventListener("pointerdown", (e) => {
    if (thumb !== null) return;
    thumb = e.pointerId;
    anchor = e.clientX;
    leftRange = reach(e.clientX);
    rightRange = reach(innerWidth - e.clientX);
    zone.setPointerCapture(e.pointerId);
    zone.classList.add("down");
    ring.style.top = `${e.clientY - zone.getBoundingClientRect().top}px`;
    steer(e.clientX);
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId === thumb) steer(e.clientX);
  });
  const lift = (e: PointerEvent): void => {
    if (e.pointerId !== thumb) return;
    thumb = null;
    touch.steer = 0;
    zone.classList.remove("down");
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    zone.addEventListener(type, lift);
  }

  const hold = (control: HTMLElement, finger: number, on: boolean): void => {
    const down = fingers.get(control)!;
    if (down.has(finger) === on) return;
    if (on) down.add(finger);
    else down.delete(finger);
    control.classList.toggle("down", down.size > 0);
    HOLDS[control.dataset["hold"]!]!(down.size > 0);
  };
  for (const control of el.querySelectorAll<HTMLElement>("button[data-hold]")) {
    fingers.set(control, new Set());
    control.addEventListener("pointerdown", (e) => {
      control.setPointerCapture(e.pointerId);
      hold(control, e.pointerId, true);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      control.addEventListener(type, (e) => hold(control, e.pointerId, false));
    }
  }
  // A thumb on the gas rolls onto drift or boost and keeps the gas.
  const gas = el.querySelector<HTMLElement>('[data-hold="gas"]')!;
  const beside = [...el.querySelectorAll<HTMLElement>('[data-hold="drift"], [data-hold="boost"]')];
  gas.addEventListener("pointermove", (e) => {
    if (!fingers.get(gas)!.has(e.pointerId)) return;
    const over = el.ownerDocument.elementFromPoint(e.clientX, e.clientY);
    for (const control of beside) hold(control, e.pointerId, control === over);
  });
  const roll = (e: PointerEvent): void => {
    for (const control of beside) hold(control, e.pointerId, false);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    gas.addEventListener(type, roll);
  }
  el.querySelector(".pause")!.addEventListener("pointerup", pause);
  // A long press must not open the browser's menu over the pedals.
  el.addEventListener("contextmenu", (e) => e.preventDefault());

  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    { signal, capture: true },
  );
  addEventListener("keydown", () => show(false), { signal });
  addEventListener("blur", release, { signal });
  show(matchMedia("(pointer: coarse)").matches);

  return {
    /** Once per frame. */
    sync(pad: Gamepad | null): void {
      if (pad?.buttons.some((b) => b.pressed)) show(false);
      else if (ui.menuOpen) release();
    },
    destroy(): void {
      abort.abort();
      release();
      el.remove();
    },
  };
}
