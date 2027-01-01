/** On-screen controls: left thumb for rudder and throttle, right thumb for the stick, or tilt. */
import { Aircraft, Button, Flag } from "@vektor/hudson-wasm";
import type { Settings, TouchState } from "./api";
import { safeStorage, saveSettings } from "./settings";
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
/** The least way from a finger on the lever to either end. */
const REACH = 40;
/** A sideways thumb slips this far up or down without meaning the throttle. */
const SLIP = 8;
/** Degrees of tilt for full deflection, and those that do nothing. */
const BANK = 30;
const CLIMB = 25;
const STILL = 2;
const RAD = Math.PI / 180;
/** Thumb deflection that does nothing, and how much finer it is near the middle. */
export const DEAD = 0.08;
const CURVE = 1.5;
/** Metres above the ground from which the brakes are offered. */
const LOW = 10;
/** Set once the way to steer has been asked. */
const ASKED = "hudson.asked-tilt";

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
 * The throttle of a finger on the lever, which came down at `at` and is at `y`: it goes on from `from`, and
 * at the track's `top` it is full, at its `bottom` idle. All in pixels down the screen.
 */
export function reach(from: number, at: number, y: number, top: number, bottom: number): number {
  const up = y < at;
  const room = Math.max(REACH, up ? at - top : bottom - at);
  const share = Math.min(1, Math.abs(y - at) / room);
  return from + ((up ? 1 : 0) - from) * share;
}

/** What the stick takes of a thumb's deflection, -1..1. */
export function curve(v: number): number {
  const size = (Math.max(0, Math.abs(v) - DEAD) / (1 - DEAD)) ** CURVE;
  return size && Math.sign(v) * size;
}

/** The buttons that do something: only the Kite has wheels that brake, the Wasp has no flaps. */
export function useful(machine: number, flags: number, height: number) {
  const down = !(flags & Flag.floats) && ((flags & Flag.touches) !== 0 || height < LOW);
  return { flaps: machine !== Aircraft.heli, brakes: machine === Aircraft.light && down };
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
<div class="thumb power" aria-hidden="true"><i><b></b></i></div>
<div class="thumb steer" aria-hidden="true"><i><b></b></i></div>
<div class="lever" aria-label="Throttle"><span>Full</span><i><b></b><em></em></i><span>Idle</span><output></output></div>
<button type="button" class="menu">Menu</button>
<button type="button" class="view">View</button>
<button type="button" class="more" aria-expanded="false">More</button>
<button type="button" class="camera">Camera</button>
<button type="button" class="hide">Hide text</button>
<button type="button" class="look">Look</button>
<button type="button" class="names">Names</button>
<button type="button" class="guide">Ask</button>
<button type="button" class="photo">Photo</button>
<button type="button" class="level" hidden>Level</button>
<button type="button" class="hold up" data-bit="${Button.flapsUp}">Flaps up</button>
<button type="button" class="hold down-flaps" data-bit="${Button.flapsDown}">Flaps down</button>
<button type="button" class="hold brakes" data-bit="${Button.brakes}" hidden>Brakes</button>
<button type="button" class="save">Save</button>
<button type="button" class="back">Back</button>
<div class="offer" hidden>
<button type="button" class="by-thumb">Steer with your thumb</button>
<button type="button" class="by-tilt">Tilt the phone</button>
</div>
<button type="button" class="ask" hidden>Tap to steer by tilting</button>`;

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

type Orientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

export interface TouchActions {
  /** Hides or shows the display, as H does. */
  hide(): void;
  /** The next glance in the cockpit. */
  look(): void;
  note(text: string): void;
}

/** A key of the camera's, pressed for whoever listens. Not trusted, so it keeps the thumbs' controls. */
function press(code: string): void {
  dispatchEvent(new KeyboardEvent("keydown", { code }));
  dispatchEvent(new KeyboardEvent("keyup", { code }));
}

/** Asked before, or nowhere to remember it. */
const offered = (): boolean => {
  try {
    return safeStorage()?.getItem(ASKED) === "1";
  } catch {
    return true;
  }
};

/** Builds the controls: there on a phone, else once the screen is touched; gone once a key is pressed. */
export function createTouch(root: HTMLElement, settings: Settings, actions: TouchActions) {
  const el = root.ownerDocument.createElement("div");
  el.className = "touchpad";
  el.innerHTML = TEMPLATE;
  el.hidden = true;
  root.append(el);
  const find = (selector: string): HTMLElement => el.querySelector<HTMLElement>(selector)!;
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
      touch.rudder = curve(x);
      // Only once it moves, so a resting thumb leaves the keys their say.
      if (Math.abs(dy) > SLIP) touch.throttle = slide(base, dy);
    },
    () => {
      touch.rudder = 0;
      lever.held = false;
    },
  );
  /** The right thumb is down: it steers, tilt or not. */
  let steering = false;
  thumb(
    ".steer",
    () => (steering = true),
    (x, y) => {
      touch.roll = curve(x);
      touch.pitch = curve(y);
    },
    () => {
      steering = false;
      touch.roll = touch.pitch = 0;
    },
  );

  /** The lever itself: it goes with the finger, from where it stood. */
  const bar = find(".lever");
  const track = find(".lever i");
  {
    let finger: number | null = null;
    let from = 0;
    let at = 0;
    let top = 0;
    let bottom = 0;
    const release = (): void => {
      finger = null;
      lever.held = false;
    };
    bar.addEventListener("pointerdown", (e) => {
      if (finger !== null) return;
      finger = e.pointerId;
      bar.setPointerCapture(e.pointerId);
      from = lever.throttle;
      at = e.clientY;
      ({ top, bottom } = track.getBoundingClientRect());
      lever.held = true;
    });
    bar.addEventListener("pointermove", (e) => {
      if (e.pointerId === finger) touch.throttle = reach(from, at, e.clientY, top, bottom);
    });
    for (const type of ENDS) {
      bar.addEventListener(type, (e) => {
        if (e.pointerId === finger) release();
      });
    }
    releases.push(release);
  }

  /** `useful` hides a button, which lets it go. */
  const holds = new Map<string, { button: HTMLElement; release(): void }>();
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
    holds.set(button.classList[1]!, { button, release });
    releases.push(release);
  }

  /** iOS sends no `click` for a second finger: a tap is a finger that came down here and lifts. */
  const tap = (selector: string, run: () => void): void => {
    const button = find(selector);
    let finger: number | null = null;
    button.addEventListener("pointerdown", (e) => (finger = e.pointerId));
    button.addEventListener("pointercancel", () => (finger = null));
    button.addEventListener("pointerup", (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      run();
    });
  };

  /** Pitch the phone was held at when tilting began; null until the next reading. */
  let rest: number | null = null;
  let tilting = false;
  const orientation = globalThis.DeviceOrientationEvent as Orientation | undefined;
  /** iOS gives the tilt only after it was asked for in a tap, once per load. */
  let granted = !orientation?.requestPermission;
  const refused = (): void => {
    settings.tilt = false;
    saveSettings(settings);
    actions.note("Tilt was not allowed. Steer with your thumb.");
  };
  const ask = (): void => {
    rest = null;
    if (granted) return;
    orientation!.requestPermission!().then(
      (state) => (state === "granted" ? (granted = true) : refused()),
      refused,
    );
  };

  const offer = find(".offer");
  let offering = !!orientation && !offered();
  const chosen = (byTilt: boolean): void => {
    offering = false;
    try {
      safeStorage()?.setItem(ASKED, "1");
    } catch {
      // Asked again next time.
    }
    if (!byTilt) return;
    settings.tilt = true;
    saveSettings(settings);
    ask();
  };
  tap(".by-thumb", () => chosen(false));
  tap(".by-tilt", () => chosen(true));
  tap(".ask", ask);
  tap(".level", () => (rest = null));

  const more = find(".more");
  const setMore = (open: boolean): void => {
    el.classList.toggle("open", open);
    root.classList.toggle("more", open);
    more.setAttribute("aria-expanded", String(open));
  };
  let framing = false;
  const setFraming = (on: boolean): void => {
    framing = on;
    el.classList.toggle("framing", on);
    root.classList.toggle("framing", on);
  };
  /** The photo mode, in and out. */
  const frame = (): void => {
    for (const r of releases) r();
    releaseTouch();
    setMore(false);
    setFraming(!framing);
    press("KeyX");
  };
  tap(".menu", () => (touch.menu = true));
  tap(".photo", () => (touch.photo = true));
  tap(".view", () => press("KeyV"));
  tap(".look", actions.look);
  tap(".names", () => {
    setMore(false);
    press("KeyN");
  });
  tap(".guide", () => {
    setMore(false);
    press("KeyG");
  });
  tap(".more", () => setMore(!el.classList.contains("open")));
  tap(".camera", frame);
  tap(".back", frame);
  tap(".save", () => press("Enter"));
  tap(".hide", () => {
    setMore(false);
    actions.hide();
  });
  // A long press must not open the browser's menu.
  el.addEventListener("contextmenu", (e) => e.preventDefault());

  const release = (): void => {
    for (const r of releases) r();
    releaseTouch();
    rest = null;
  };
  const show = (on: boolean): void => {
    el.hidden = !on;
    touch.active = on;
    root.classList.toggle("touching", on);
    if (on) return;
    setMore(false);
    setFraming(false);
    root.classList.remove("tilting", "offering");
    shown = -1;
    release();
  };

  const level = find(".level");
  const again = find(".ask");
  const output = find(".lever output");
  const [top, bottom] = bar.querySelectorAll("span");
  /** What is on screen, so that nothing is written that did not change. */
  let shown = -1;
  let percent = -1;
  let springs: boolean | null = null;

  addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    { capture: true },
  );
  addEventListener("deviceorientation", (e) => {
    if (!settings.tilt || !touch.active) {
      if (tilting && !steering) touch.roll = touch.pitch = 0;
      tilting = false;
      rest = null;
      return;
    }
    if (e.beta === null || e.gamma === null) return;
    const now = lean(e.beta, e.gamma, screen.orientation?.angle ?? 0);
    rest ??= now.pitch;
    tilting = true;
    if (steering) return;
    const out = tilt(now.roll, now.pitch, rest);
    touch.roll = out.roll;
    touch.pitch = out.pitch;
  });
  screen.orientation?.addEventListener("change", () => (rest = null));
  addEventListener("keydown", (e) => {
    if (e.isTrusted) show(false);
  });
  addEventListener("blur", release);
  if (matchMedia("(pointer: coarse) and (hover: none)").matches) show(true);

  return {
    /** Lets everything go and leaves the photo mode. */
    away(): void {
      if (framing) frame();
      for (const r of releases) r();
      releaseTouch();
    },
    /** Once per frame. `easyHover`: the lever springs back to the middle. */
    sync(machine: number, easyHover: boolean, flags: number, height: number): void {
      if (el.hidden) return;
      if (easyHover !== springs) {
        springs = easyHover;
        bar.classList.toggle("springs", easyHover);
        top!.textContent = easyHover ? "Up" : "Full";
        bottom!.textContent = easyHover ? "Down" : "Idle";
      }
      const now = Math.round(lever.throttle * 100);
      if (now !== percent) {
        // Not on iOS, which has no vibration.
        if (lever.held && (now === 0 || now === 100)) navigator.vibrate?.(10);
        percent = now;
        output.textContent = `${now}%`;
        bar.style.setProperty("--at", String(now / 100));
      }
      // Not beside an instructor: the thumb works, and the question would lie on the dials.
      const offers = offering && !settings.tilt && !root.classList.contains("learning");
      const asks = settings.tilt && !granted;
      const levels = settings.tilt && granted;
      const can = useful(machine, flags, height);
      const next =
        Number(offers) |
        (Number(asks) << 1) |
        (Number(levels) << 2) |
        (Number(can.flaps) << 3) |
        (Number(can.brakes) << 4);
      if (next === shown) return;
      shown = next;
      offer.hidden = !offers;
      again.hidden = !asks;
      level.hidden = !levels;
      root.classList.toggle("tilting", levels);
      root.classList.toggle("offering", offers || asks);
      for (const [name, hold] of holds) {
        hold.button.hidden = name === "brakes" ? !can.brakes : !can.flaps;
        if (hold.button.hidden) hold.release();
      }
    },
  };
}
