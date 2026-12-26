/** On-screen controls: left thumb steers, right thumb drives, or the phone is tilted. */
import { Button } from "@vektor/formula-wasm";
import { askTilt, lean, tiltSteer } from "@vektor/racing";
import { padPrefs } from "@vektor/shell";
import { prefs, savePrefs } from "./prefs";
import "./touch.css";

export interface Touch {
  /** -1..1, right positive; curved by whoever takes it. */
  readonly steer: number;
  readonly throttle: number;
  readonly brake: number;
  /** Bits of `Button`. */
  readonly buttons: number;
  /** Look back is held. */
  readonly back: boolean;
  readonly shown: boolean;
  /** Fingers on the controls. */
  readonly fingers: number;
  /** Once per frame. */
  sync(paused: boolean, gamepad: Gamepad | null): void;
  destroy(): void;
}

/** Thumb travel in CSS pixels from centre to full lock, and the least of it next to an edge of the screen. */
const RANGE = 56;
const MIN_RANGE = 24;
/** Degrees of tilt for full lock. */
const BANK = 28;
/** How far beside a pedal a thumb still counts as on it. */
const SLACK = 8;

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

/** What the pedals say: the brake wins. */
export function pedals(auto: boolean, throttle: boolean, brake: boolean) {
  return { throttle: brake ? 0 : Number(auto || throttle), brake: Number(brake) };
}

/** `Hands` curves what is not from keys with this power; a tilt has its own curve already. */
export const uncurve = (v: number): number => Math.sign(v) * Math.abs(v) ** (1 / 1.5);

const TEMPLATE = `
<div class="steer" aria-label="Steer: drag left or right"><i><b></b></i><span>Steer</span></div>
<div class="side brake" data-hold="brake" aria-label="Brake"><span>Brake</span></div>
<div class="side throttle" data-hold="throttle" aria-label="Throttle"><span>Throttle</span></div>
<div class="drive">
<button type="button" class="key battery" data-hold="battery">Battery</button>
<button type="button" class="key wings" data-hold="wings">Wings</button>
<button type="button" class="pedal brake" data-hold="brake">Brake</button>
<button type="button" class="pedal throttle" data-hold="throttle">Throttle</button>
</div>
<div class="top">
<button type="button" class="look" data-hold="back">Look back</button>
<button type="button" class="camera">Camera</button>
</div>
<button type="button" class="ask" hidden>Tap to steer by tilting</button>`;

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

/** Whether a finger is on a control, or all but. */
function under(e: PointerEvent, control: HTMLElement): boolean {
  const box = control.getBoundingClientRect();
  return (
    box.width > 0 &&
    e.clientX >= box.left - SLACK &&
    e.clientX <= box.right + SLACK &&
    e.clientY >= box.top - SLACK &&
    e.clientY <= box.bottom + SLACK
  );
}

/** Tilt cannot be had: steer with the thumb, and remember that. */
function thumbInstead(): void {
  prefs.steerBy = "thumb";
  savePrefs();
}

/** iOS gives the tilt only after it was asked for in a tap, once per load. */
let granted = false;

export function createTouch(root: HTMLElement, camera: () => void = () => {}): Touch {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const el = doc.createElement("div");
  el.className = "touchpad";
  el.innerHTML = TEMPLATE;
  el.hidden = true;
  root.append(el);
  const abort = new AbortController();
  const { signal } = abort;
  const on = <E = PointerEvent>(target: EventTarget, type: string, listen: (e: E) => void): void =>
    target.addEventListener(type, listen as EventListener, { signal });
  const find = (selector: string): HTMLElement => el.querySelector<HTMLElement>(selector)!;

  const zone = find(".steer");
  const ring = zone.querySelector("i")!;
  const knob = zone.querySelector("b")!;
  const ask = find(".ask");
  let thumb: number | null = null;
  let anchor = 0;
  let leftRange = RANGE;
  let rightRange = RANGE;
  let dragged = 0;
  let leaned = 0;

  /** Which control each finger is on, and the pedal it came from, which it keeps on a key above. */
  const fingers = new Map<number, { at: HTMLElement; pedal: HTMLElement | null }>();
  const holdable = [...el.querySelectorAll<HTMLElement>("[data-hold]")];
  const state = { throttle: 0, brake: 0, buttons: 0, back: false };

  /** After every change of a finger: what is held. */
  const read = (): void => {
    let throttle = false;
    let brake = false;
    let battery = false;
    let wings = false;
    let back = false;
    for (const control of holdable) {
      let down = false;
      for (const f of fingers.values()) down ||= f.at === control || f.pedal === control;
      control.classList.toggle("down", down);
      if (!down) continue;
      const what = control.dataset["hold"];
      if (what === "throttle") throttle = true;
      else if (what === "brake") brake = true;
      else if (what === "battery") battery = true;
      else if (what === "wings") wings = true;
      else back = true;
    }
    const feet = el.hidden ? { throttle: 0, brake: 0 } : pedals(auto, throttle, brake);
    state.throttle = feet.throttle;
    state.brake = feet.brake;
    state.buttons = (battery ? Button.push : 0) | (wings ? Button.wings : 0);
    state.back = back;
  };

  const rest = (): void => {
    thumb = null;
    dragged = 0;
    zone.classList.remove("down");
    ring.style.left = ring.style.top = "";
    knob.style.translate = "";
  };
  const release = (): void => {
    fingers.clear();
    rest();
    leaned = 0;
    read();
  };

  const move = (x: number): void => {
    const next = drag(anchor, x, rightRange, leftRange);
    anchor = next.anchor;
    dragged = next.steer;
    ring.style.left = `${anchor - zone.getBoundingClientRect().left}px`;
    knob.style.translate = `${next.steer * RANGE}px`;
  };
  on(zone, "pointerdown", (e) => {
    if (thumb !== null) return;
    thumb = e.pointerId;
    anchor = e.clientX;
    const range = RANGE / prefs.sensitivity;
    const reach = (room: number): number => Math.min(range, Math.max(MIN_RANGE, room));
    leftRange = reach(e.clientX);
    rightRange = reach(win.innerWidth - e.clientX);
    zone.setPointerCapture(e.pointerId);
    zone.classList.add("down");
    ring.style.top = `${e.clientY - zone.getBoundingClientRect().top}px`;
    move(e.clientX);
  });
  on(zone, "pointermove", (e) => {
    if (e.pointerId === thumb) move(e.clientX);
  });
  for (const type of ENDS)
    on(zone, type, (e) => {
      if (e.pointerId === thumb) rest();
    });

  const feet = [...el.querySelectorAll<HTMLElement>(".pedal")];
  const above = [...el.querySelectorAll<HTMLElement>(".key")];
  for (const control of holdable) {
    const pedal = control.classList.contains("pedal") ? control : null;
    on(control, "pointerdown", (e) => {
      control.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { at: control, pedal });
      read();
    });
    // A thumb that came down on a pedal rolls to the other, or up onto a key and keeps the pedal.
    if (pedal)
      on(control, "pointermove", (e) => {
        const finger = fingers.get(e.pointerId);
        if (!finger) return;
        const foot = feet.find((it) => under(e, it));
        const key = foot ? undefined : above.find((it) => under(e, it));
        const at = foot ?? key ?? finger.pedal!;
        if (at === finger.at) return;
        finger.at = at;
        if (foot) finger.pedal = foot;
        read();
      });
    for (const type of ENDS)
      on(control, type, (e) => {
        if (fingers.delete(e.pointerId)) read();
      });
  }

  /** iOS sends no `click` for a second finger: a tap is a finger that came down here and lifts. */
  const tap = (button: HTMLElement, run: () => void): void => {
    let finger: number | null = null;
    on(button, "pointerdown", (e) => (finger = e.pointerId));
    on(button, "pointercancel", () => (finger = null));
    on(button, "pointerup", (e) => {
      if (e.pointerId !== finger) return;
      finger = null;
      run();
    });
  };
  tap(find(".camera"), camera);
  tap(ask, () => {
    void askTilt().then((yes) => {
      if (yes) granted = true;
      else thumbInstead();
    });
  });

  on<DeviceOrientationEvent>(win, "deviceorientation", (e) => {
    if (el.hidden || prefs.steerBy !== "tilt" || e.beta === null || e.gamma === null) return;
    const { roll } = lean(e.beta, e.gamma, win.screen.orientation?.angle ?? 0);
    leaned = uncurve(tiltSteer(roll, BANK / prefs.sensitivity));
  });

  let tilt = false;
  let auto = true;
  let asking = false;
  /** Puts the chosen way of steering and driving on screen. */
  const arrange = (): void => {
    tilt = prefs.steerBy === "tilt";
    auto = prefs.autoThrottle;
    release();
    el.dataset["steer"] = prefs.steerBy;
    el.toggleAttribute("data-auto", auto);
  };
  const dress = (): void => void Object.assign(el.dataset, padPrefs());

  const show = (yes: boolean): void => {
    if (yes !== el.hidden) return;
    el.hidden = !yes;
    root.classList.toggle("touching", yes);
    if (yes) dress();
    release();
  };
  win.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    { signal, capture: true },
  );
  on(win, "keydown", () => show(false));
  on(win, "blur", release);
  // A long press must not open the browser's menu over the pedals.
  on<Event>(el, "contextmenu", (e) => e.preventDefault());
  dress();
  arrange();
  show(win.matchMedia?.("(pointer: coarse)").matches ?? false);

  let was = false;
  return {
    get steer() {
      return el.hidden ? 0 : tilt ? leaned : dragged;
    },
    get throttle() {
      return state.throttle;
    },
    get brake() {
      return state.brake;
    },
    get buttons() {
      return state.buttons;
    },
    get back() {
      return state.back;
    },
    get shown() {
      return !el.hidden;
    },
    get fingers() {
      return fingers.size + (thumb === null ? 0 : 1);
    },
    sync(paused, gamepad) {
      if (gamepad && !el.hidden)
        for (let i = 0; i < gamepad.buttons.length; i++)
          if (gamepad.buttons[i]!.pressed) show(false);
      if ((prefs.steerBy === "tilt") !== tilt || prefs.autoThrottle !== auto) arrange();
      if (paused && !was) release();
      // Size and hand may have been changed in the menu.
      if (!paused && was) dress();
      was = paused;
      const needs =
        tilt &&
        !granted &&
        !!(win as { DeviceOrientationEvent?: { requestPermission?: unknown } })
          .DeviceOrientationEvent?.requestPermission;
      if (needs !== asking) ask.hidden = !(asking = needs);
      // Nothing to lean: a setting from another device must not leave the car without a wheel.
      if (tilt && !("DeviceOrientationEvent" in win)) thumbInstead();
    },
    destroy() {
      abort.abort();
      release();
      el.remove();
      root.classList.remove("touching");
    },
  };
}
