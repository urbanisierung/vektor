/** On-screen controls: left thumb for rudder and throttle, right thumb for the stick, or tilt. */
import { Button } from "@vektor/hudson-wasm";
import type { Settings, TouchState } from "./api";
import "./touch.css";

export const touch: TouchState = {
  active: false,
  roll: 0,
  pitch: 0,
  rudder: 0,
  throttle: null,
  buttons: 0,
  menu: false,
  photo: false,
};
/** Where the throttle stands, written by the controls: the left thumb slides on from there. */
export const lever = { throttle: 0.65, held: false };

export function releaseTouch(): void {
  touch.roll = touch.pitch = touch.rudder = touch.buttons = 0;
  touch.throttle = null;
  touch.menu = touch.photo = false;
  lever.held = false;
}

/** Thumb travel in CSS pixels from the middle to full deflection. */
export const RANGE = 52;
/** CSS pixels from idle to full throttle. */
export const TRAVEL = 160;
/** A sideways thumb slips this far up or down without meaning the throttle. */
const SLIP = 8;
/** Degrees of tilt for full deflection, and those that do nothing. */
const BANK = 30;
const CLIMB = 25;
const STILL = 2;
const RAD = Math.PI / 180;

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/** A thumb that came down at (ax, ay). Past the rim the anchor follows. `y` is down the screen. */
export function stick(ax: number, ay: number, x: number, y: number) {
  const size = Math.hypot(x - ax, y - ay);
  const over = size > RANGE ? 1 - RANGE / size : 0;
  const nx = ax + (x - ax) * over;
  const ny = ay + (y - ay) * over;
  return { ax: nx, ay: ny, x: (x - nx) / RANGE, y: (y - ny) / RANGE };
}

/** The throttle after the thumb moved `dy` pixels down from where it came down. */
export function slide(from: number, dy: number): number {
  const moved = Math.sign(dy) * Math.max(0, Math.abs(dy) - SLIP);
  return clamp(from - moved / TRAVEL, 0, 1);
}

/**
 * `deviceorientation` angles as degrees along the screen, turned by `angle`: right edge down is
 * roll, top edge towards the face is pitch. Worked out from where down is, so nothing wraps.
 */
export function lean(beta: number, gamma: number, angle: number) {
  const b = beta * RAD;
  const g = gamma * RAD;
  const x = Math.cos(b) * Math.sin(g);
  const y = -Math.sin(b);
  const z = -Math.cos(b) * Math.cos(g);
  const c = Math.cos(angle * RAD);
  const s = Math.sin(angle * RAD);
  return {
    roll: Math.asin(clamp(c * x - s * y, -1, 1)) / RAD,
    pitch: Math.atan2(-(s * x + c * y), -z) / RAD,
  };
}

const share = (deg: number, full: number): number =>
  Math.abs(deg) <= STILL
    ? 0
    : Math.sign(deg) * Math.min(1, (Math.abs(deg) - STILL) / (full - STILL));

/** The stick from a lean. `rest` is the pitch at which the phone was first held. */
export function tilt(roll: number, pitch: number, rest: number) {
  return { roll: share(roll, BANK), pitch: share(pitch - rest, CLIMB) };
}

const TEMPLATE = `
<div class="thumb power" aria-hidden="true"><i><b></b></i><span>Throttle, rudder</span></div>
<div class="thumb steer" aria-hidden="true"><i><b></b></i><span>Stick</span></div>
<button type="button" class="menu">Menu</button>
<button type="button" class="photo">Photo</button>
<button type="button" class="hold up" data-bit="${Button.flapsUp}">Flaps up</button>
<button type="button" class="hold down-flaps" data-bit="${Button.flapsDown}">Flaps down</button>
<button type="button" class="hold brakes" data-bit="${Button.brakes}">Brakes</button>`;

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

type Orientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

/** Builds the controls, hidden until the screen is touched and again once a key is pressed. */
export function createTouch(root: HTMLElement, settings: Settings): void {
  const el = root.ownerDocument.createElement("div");
  el.className = "touchpad";
  el.innerHTML = TEMPLATE;
  el.hidden = true;
  root.append(el);
  const releases: (() => void)[] = [];

  /** One floating thumb: `move` hears its deflection, `lift` that it has gone. */
  const thumb = (
    selector: string,
    down: () => void,
    move: (x: number, y: number, dy: number) => void,
    lift: () => void,
  ): void => {
    const zone = el.querySelector<HTMLElement>(selector)!;
    const ring = zone.querySelector("i")!;
    const knob = zone.querySelector("b")!;
    let finger: number | null = null;
    let ax = 0;
    let ay = 0;
    let from = 0;
    const to = (x: number, y: number): void => {
      const next = stick(ax, ay, x, y);
      ({ ax, ay } = next);
      const box = zone.getBoundingClientRect();
      ring.style.left = `${ax - box.left}px`;
      ring.style.top = `${ay - box.top}px`;
      knob.style.translate = `${next.x * RANGE}px ${next.y * RANGE}px`;
      move(next.x, next.y, y - from);
    };
    const release = (): void => {
      finger = null;
      zone.classList.remove("down");
      lift();
    };
    zone.addEventListener("pointerdown", (e) => {
      if (finger !== null) return;
      finger = e.pointerId;
      ax = e.clientX;
      ay = from = e.clientY;
      zone.setPointerCapture(e.pointerId);
      zone.classList.add("down");
      down();
      to(ax, ay);
    });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId === finger) to(e.clientX, e.clientY);
    });
    for (const type of ENDS) {
      zone.addEventListener(type, (e) => {
        if (e.pointerId === finger) release();
      });
    }
    releases.push(release);
  };

  let base = 0;
  thumb(
    ".power",
    () => {
      base = lever.throttle;
      lever.held = true;
    },
    (x, _, dy) => {
      touch.rudder = x;
      // Only once it moves, so a resting thumb leaves the keys their say.
      if (Math.abs(dy) > SLIP) touch.throttle = slide(base, dy);
    },
    () => {
      touch.rudder = 0;
      lever.held = false;
    },
  );
  thumb(
    ".steer",
    () => {},
    (x, y) => {
      if (settings.tilt) return;
      touch.roll = x;
      touch.pitch = y;
    },
    () => {
      if (!settings.tilt) touch.roll = touch.pitch = 0;
    },
  );

  for (const button of el.querySelectorAll<HTMLElement>(".hold")) {
    const bit = Number(button.dataset["bit"]);
    const fingers = new Set<number>();
    const release = (): void => {
      fingers.clear();
      button.classList.remove("down");
      touch.buttons &= ~bit;
    };
    button.addEventListener("pointerdown", (e) => {
      button.setPointerCapture(e.pointerId);
      fingers.add(e.pointerId);
      button.classList.add("down");
      touch.buttons |= bit;
    });
    for (const type of ENDS) {
      button.addEventListener(type, (e) => {
        if (fingers.delete(e.pointerId) && fingers.size === 0) release();
      });
    }
    releases.push(release);
  }
  el.querySelector(".menu")!.addEventListener("click", () => (touch.menu = true));
  el.querySelector(".photo")!.addEventListener("click", () => (touch.photo = true));
  // A long press must not open the browser's menu.
  el.addEventListener("contextmenu", (e) => e.preventDefault());

  /** Pitch the phone was held at when tilting began; null until the next reading. */
  let rest: number | null = null;
  let tilting = false;
  let asked = false;
  const release = (): void => {
    for (const r of releases) r();
    releaseTouch();
    rest = null;
  };
  const show = (on: boolean): void => {
    el.hidden = !on;
    touch.active = on;
    root.classList.toggle("touching", on);
    if (!on) release();
  };

  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    { capture: true },
  );
  // iOS gives the tilt only when asked from a tap.
  addEventListener("pointerup", (e) => {
    if (!settings.tilt || asked || e.pointerType !== "touch") return;
    asked = true;
    const orientation = globalThis.DeviceOrientationEvent as Orientation | undefined;
    orientation?.requestPermission?.().catch(() => (asked = false));
  });
  addEventListener("deviceorientation", (e) => {
    if (!settings.tilt || !touch.active) {
      if (tilting) touch.roll = touch.pitch = 0;
      tilting = false;
      rest = null;
      return;
    }
    if (e.beta === null || e.gamma === null) return;
    const now = lean(e.beta, e.gamma, screen.orientation?.angle ?? 0);
    rest ??= now.pitch;
    tilting = true;
    const out = tilt(now.roll, now.pitch, rest);
    touch.roll = out.roll;
    touch.pitch = out.pitch;
  });
  screen.orientation?.addEventListener("change", () => (rest = null));
  addEventListener("keydown", () => show(false));
  addEventListener("blur", release);
}
