/** On-screen controls: the shared pad with what the moment needs on it, and the hour as its own button. */
import { Button } from "@vektor/longshadow-wasm";
import { createPad, RANGE } from "@vektor/shell";
import { blankMoment, createLatches, padFor, type Moment } from "./controls-state";
import "./input.css";

/**
 * What the fingers do right now, read by the controls. `lookX`, `lookY` collect pixels until they are
 * taken. `hourX`, `hourY` are the drag on the hour button and stay after it is let go; `hourPick` is an
 * hour tapped on the open ring, -1 for none, until it is taken. `menu` is written by the controls.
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
  hourPick: -1,
  menu: false,
};

export function releaseTouch(): void {
  touch.x = touch.y = touch.buttons = touch.lookX = touch.lookY = touch.hourX = touch.hourY = 0;
  touch.hour = false;
  touch.hourPick = -1;
}

/** A drag in CSS pixels as a pick in the unit circle, `y` up. */
export function aim(dx: number, dy: number) {
  const size = Math.max(RANGE, Math.hypot(dx, dy));
  return { x: dx / size, y: -dy / size };
}

/** A finger on the hour that moves less than this has tapped it. */
const TAP = 10;
/** As far from the name of an hour as a tap still picks it. */
const REACH = 44;

/** Jump first: it is the largest. */
const HOLDS = [
  { name: "jump", label: "Jump", bit: Button.jump },
  { name: "sprint", label: "Sprint", bit: Button.sprint },
  { name: "use", label: "Use", bit: Button.use },
  { name: "lamp", label: "Lamp", bit: Button.lamp },
  { name: "parasol", label: "Parasol", bit: Button.parasol },
  { name: "strike", label: "Strike", bit: Button.strike },
  { name: "guard", label: "Guard", bit: Button.guard },
  { name: "dodge", label: "Dodge", bit: Button.dodge },
  { name: "lock", label: "Lock", bit: Button.lock },
] as const;

const rename = (button: HTMLElement, text: string): void => {
  button.textContent = text;
  button.setAttribute("aria-label", text);
};

/**
 * Shows the controls on touch screens and hides them again while keys or a gamepad drive.
 * `.touching` on the root moves the rest of the HUD out of the thumbs' way.
 */
export function createTouchControls(root: HTMLElement, pause: () => void, map: () => void) {
  const pad = createPad(root, {
    stick: "Move",
    look: "",
    holds: [...HOLDS],
    taps: [
      { name: "map", label: "Map", run: map },
      { name: "pause", label: "Pause", run: pause },
    ],
  });
  const el = root.querySelector<HTMLElement>(".pad")!;
  const holds = HOLDS.map(({ name }) => ({
    name,
    el: el.querySelector<HTMLElement>(`.pad-hold.${name}`)!,
  }));
  const find = (name: (typeof HOLDS)[number]["name"]): HTMLElement =>
    holds.find((h) => h.name === name)!.el;
  const use = find("use");
  const dodge = find("dodge");
  const parasol = find("parasol");
  const sprint = find("sprint");

  const latches = createLatches();
  find("sprint").addEventListener("pointerdown", () => latches.sprint());
  find("strike").addEventListener("pointerdown", () => latches.strike());
  find("lock").addEventListener("pointerdown", () => latches.lock());

  const make = (tag: string, className: string, text = ""): HTMLElement => {
    const made = root.ownerDocument.createElement(tag);
    made.className = className;
    made.textContent = text;
    el.append(made);
    return made;
  };
  const hour = make("button", "pad-hour", "Hour") as HTMLButtonElement;
  hour.type = "button";
  hour.hidden = true;
  /** Over everything while a tap has left the ring open. */
  const catcher = make("div", "pad-catch");
  catcher.hidden = true;

  /** The finger on the hour button, where it came down, and whether it has moved away. */
  let picking: number | null = null;
  let hx = 0;
  let hy = 0;
  let dragged = false;
  let tapping: number | null = null;

  const close = (): void => {
    picking = tapping = null;
    touch.hour = false;
    catcher.hidden = true;
    hour.classList.remove("down");
  };
  // Without the default no mouse events follow the finger: they would aim the ring.
  hour.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (picking !== null) return;
    picking = e.pointerId;
    hx = e.clientX;
    hy = e.clientY;
    dragged = false;
    hour.setPointerCapture(e.pointerId);
    hour.classList.add("down");
    touch.hour = true;
    touch.hourX = touch.hourY = 0;
  });
  hour.addEventListener("pointermove", (e) => {
    if (e.pointerId !== picking) return;
    dragged ||= Math.hypot(e.clientX - hx, e.clientY - hy) >= TAP;
    if (!dragged) return;
    const pick = aim(e.clientX - hx, e.clientY - hy);
    touch.hourX = pick.x;
    touch.hourY = pick.y;
  });
  hour.addEventListener("pointerup", (e) => {
    if (e.pointerId !== picking) return;
    if (dragged) return close();
    picking = null;
    catcher.hidden = false;
  });
  for (const type of ["pointercancel", "lostpointercapture"] as const)
    hour.addEventListener(type, (e) => {
      if (e.pointerId === picking) close();
    });

  /** The hour whose name on the ring of the display is nearest to the finger, -1 for none. */
  const hourAt = (x: number, y: number): number => {
    let best = -1;
    let near = REACH;
    root.querySelectorAll(".ls-hours > span").forEach((spot, i) => {
      const r = spot.getBoundingClientRect();
      const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
      if (d >= near) return;
      near = d;
      best = i;
    });
    return best;
  };
  catcher.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    tapping = e.pointerId;
  });
  catcher.addEventListener("pointerup", (e) => {
    if (e.pointerId !== tapping) return;
    touch.hourPick = hourAt(e.clientX, e.clientY);
    close();
  });

  const release = (): void => {
    latches.release();
    close();
    releaseTouch();
  };
  addEventListener("blur", release);

  const view = padFor(blankMoment());
  let label = "Use";
  let diving = false;

  return {
    get shown(): boolean {
      return pad.shown;
    },
    /** Before the controls are polled. */
    read(): void {
      if (!pad.shown) return;
      latches.stick(pad.x !== 0 || pad.y !== 0);
      touch.x = pad.x;
      touch.y = pad.y;
      touch.buttons = pad.buttons | latches.bits;
      touch.lookX += pad.lookX;
      touch.lookY += pad.lookY;
      pad.lookX = pad.lookY = 0;
    },
    /** Once per frame. */
    sync(gamepad: Gamepad | null, moment: Moment, dt: number): void {
      pad.sync(touch.menu, gamepad);
      if (!pad.shown || touch.menu) release();
      latches.see(moment, dt);
      padFor(moment, view);
      for (const hold of holds) {
        // What a finger holds stays until it is let go, unless somebody speaks.
        const on = view[hold.name] || (!moment.talking && hold.el.classList.contains("down"));
        if (hold.el.hidden === on) pad.setHolds(hold.name, on);
      }
      if (hour.hidden === view.hour) {
        hour.hidden = !view.hour;
        if (!view.hour) close();
      }
      el.classList.toggle("talking", moment.talking);
      sprint.classList.toggle("latched", (latches.bits & Button.sprint) !== 0);
      parasol.classList.toggle("large", view.air);
      if (view.use && view.label !== label) rename(use, (label = view.label));
      if (view.dive !== diving) {
        diving = view.dive;
        rename(dodge, diving ? "Dive" : "Dodge");
      }
    },
  };
}
