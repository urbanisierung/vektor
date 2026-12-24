/** On-screen controls for every game: a floating stick on the left, drag to look and buttons on the right. */
import "./pad.css";

export interface PadSpec {
  /** Label of the stick; absent: no stick. */
  stick?: string;
  /** Label of the look area; absent: none. */
  look?: string;
  /** Buttons that are held, the main one first. `turns`: a drag on it also looks (default with `look`). */
  holds?: { name: string; label: string; bit: number; turns?: boolean }[];
  taps?: { name: string; label: string; run(): void }[];
}

export interface Pad {
  readonly shown: boolean;
  /** The stick in the unit circle, `y` forward. */
  readonly x: number;
  readonly y: number;
  readonly buttons: number;
  /** Pixels dragged; the game takes and zeroes them. */
  lookX: number;
  lookY: number;
  /** For buttons that only matter at times; hiding lets go. */
  setHolds(name: string, visible: boolean): void;
  release(): void;
  /** Once per frame. */
  sync(menuOpen: boolean, gamepad: Gamepad | null): void;
  destroy(): void;
}

/** How big the controls are and which thumb gets the buttons. One choice for all games. */
export interface PadPrefs {
  size: "small" | "medium" | "large";
  /** `left`: the buttons are under the left thumb, the stick under the right one. */
  hand: "right" | "left";
}

const PREFS = "vektor.pad";
/** Pads on screen, to be told about a change. */
const pads = new Set<HTMLElement>();

export function padPrefs(): PadPrefs {
  let saved: Partial<PadPrefs> = {};
  try {
    saved = (JSON.parse(globalThis.localStorage.getItem(PREFS) ?? "{}") ?? {}) as Partial<PadPrefs>;
  } catch {
    // no storage, or not ours
  }
  return {
    size: saved.size === "small" || saved.size === "large" ? saved.size : "medium",
    hand: saved.hand === "left" ? "left" : "right",
  };
}

export function setPadPrefs(change: Partial<PadPrefs>): void {
  const prefs = { ...padPrefs(), ...change };
  try {
    globalThis.localStorage.setItem(PREFS, JSON.stringify(prefs));
  } catch {
    // private mode: the choice holds until the page goes
  }
  for (const pad of pads) Object.assign(pad.dataset, prefs);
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

const ENDS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

export function createPad(root: HTMLElement, spec: PadSpec): Pad {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const abort = new AbortController();
  const signal = abort.signal;
  const on = <E = PointerEvent>(
    target: EventTarget,
    type: string,
    listen: (e: E) => void,
    capture = false,
  ): void => target.addEventListener(type, listen as EventListener, { capture, signal });
  const make = (tag: string, className: string, parent: HTMLElement, text = ""): HTMLElement => {
    const el = doc.createElement(tag);
    el.className = className;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const button = (className: string, parent: HTMLElement, label: string): HTMLElement => {
    const el = make("button", className, parent, label) as HTMLButtonElement;
    el.type = "button";
    el.setAttribute("aria-label", label);
    return el;
  };
  const area = (className: string, label: string): HTMLElement => {
    const el = make("div", className, pad);
    el.setAttribute("aria-hidden", "true");
    make("span", "pad-label", el, label);
    return el;
  };

  const pad = make("div", "pad", root);
  Object.assign(pad.dataset, padPrefs());
  pads.add(pad);
  /** Fingers that turn the view, with where each was last. */
  const looking = new Map<number, [number, number]>();
  /** The fingers on each button, by its name. */
  const holds = new Map<string, { el: HTMLElement; bit: number; down: Set<number> }>();
  let thumb: number | null = null;
  let ax = 0;
  let ay = 0;
  let zone: HTMLElement | null = null;
  let ring: HTMLElement | null = null;
  let knob: HTMLElement | null = null;

  const state = { x: 0, y: 0, buttons: 0, lookX: 0, lookY: 0 };

  const rest = (): void => {
    thumb = null;
    state.x = state.y = 0;
    zone?.classList.remove("down");
    if (ring) ring.style.left = ring.style.top = "";
    if (knob) knob.style.translate = "";
  };
  const letGo = (name: string): void => {
    const hold = holds.get(name);
    if (!hold) return;
    for (const id of hold.down) looking.delete(id);
    hold.down.clear();
    hold.el.classList.remove("down");
    state.buttons &= ~hold.bit;
  };
  const release = (): void => {
    rest();
    for (const name of holds.keys()) letGo(name);
    looking.clear();
    state.buttons = state.lookX = state.lookY = 0;
  };
  const show = (yes: boolean): void => {
    pad.hidden = !yes;
    root.classList.toggle("touching", yes);
    if (!yes) release();
  };
  const busy = (): boolean => {
    if (thumb !== null || looking.size > 0) return true;
    for (const hold of holds.values()) if (hold.down.size > 0) return true;
    return false;
  };

  if (spec.stick !== undefined) {
    const move = (x: number, y: number): void => {
      const next = stick(ax, ay, x, y);
      ({ ax, ay } = next);
      state.x = next.x;
      state.y = next.y;
      const box = zone!.getBoundingClientRect();
      ring!.style.left = `${ax - box.left}px`;
      ring!.style.top = `${ay - box.top}px`;
      knob!.style.translate = `${next.x * RANGE}px ${-next.y * RANGE}px`;
    };
    zone = area("pad-move", spec.stick);
    ring = make("i", "pad-ring", zone);
    knob = make("b", "pad-knob", ring);
    on(zone, "pointerdown", (e) => {
      if (thumb !== null) return;
      thumb = e.pointerId;
      ax = e.clientX;
      ay = e.clientY;
      zone!.setPointerCapture(e.pointerId);
      zone!.classList.add("down");
      move(ax, ay);
    });
    on(zone, "pointermove", (e) => {
      if (e.pointerId === thumb) move(e.clientX, e.clientY);
    });
    for (const type of ENDS)
      on(zone, type, (e) => {
        if (e.pointerId === thumb) rest();
      });
  }

  /** A finger that comes down on `el` turns the view until it lifts. */
  const turning = (el: HTMLElement): void => {
    on(el, "pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      looking.set(e.pointerId, [e.clientX, e.clientY]);
    });
    on(el, "pointermove", (e) => {
      const last = looking.get(e.pointerId);
      if (!last) return;
      state.lookX += e.clientX - last[0];
      state.lookY += e.clientY - last[1];
      last[0] = e.clientX;
      last[1] = e.clientY;
    });
    for (const type of ENDS) on(el, type, (e) => void looking.delete(e.pointerId));
  };
  if (spec.look !== undefined) turning(area("pad-look", spec.look));

  spec.holds?.forEach(({ name, label, bit, turns = spec.look !== undefined }, slot) => {
    const el = button(`pad-hold ${name}`, pad, label);
    el.dataset["slot"] = String(slot);
    const down = new Set<number>();
    holds.set(name, { el, bit, down });
    if (turns) turning(el);
    on(el, "pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      down.add(e.pointerId);
      el.classList.add("down");
      state.buttons |= bit;
    });
    for (const type of ENDS)
      on(el, type, (e) => {
        if (!down.delete(e.pointerId) || down.size > 0) return;
        el.classList.remove("down");
        state.buttons &= ~bit;
      });
  });

  if (spec.taps) {
    const bar = make("div", "pad-taps", pad);
    for (const { name, label, run } of spec.taps)
      on(button(`pad-tap ${name}`, bar, label), "pointerup", () => run());
  }

  // A long press must not open the browser's menu.
  on<Event>(pad, "contextmenu", (e) => e.preventDefault());
  on(
    win,
    "pointerdown",
    (e) => {
      if (e.pointerType === "touch") show(true);
    },
    true,
  );
  on(win, "keydown", () => show(false));
  on(win, "blur", release);
  show(win.matchMedia?.("(pointer: coarse)").matches ?? false);

  const api = Object.assign(state, {
    setHolds(name: string, visible: boolean): void {
      const hold = holds.get(name);
      if (!hold) return;
      hold.el.hidden = !visible;
      if (!visible) letGo(name);
    },
    release,
    sync(menuOpen: boolean, gamepad: Gamepad | null): void {
      if (gamepad && !pad.hidden) {
        for (const b of gamepad.buttons) if (b.pressed) return show(false);
      }
      if (menuOpen && busy()) release();
    },
    destroy(): void {
      abort.abort();
      release();
      pads.delete(pad);
      pad.remove();
      root.classList.remove("touching");
    },
  });
  return Object.defineProperty(api, "shown", { get: () => !pad.hidden }) as typeof api & Pad;
}
