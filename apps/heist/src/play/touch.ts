/** On-screen stick and buttons for phones. Dragging anywhere else on the picture turns the aim. */
import { Role, Seat, SEAT_STRIDE, TURRETS } from "@vektor/heist-wasm";
import type { Sim } from "@vektor/shell";

/** Buttons that act once per tap. */
export type Tap = "view" | "map" | "next" | "previous";
export type Hold = "up" | "down" | "special" | "fire";

/** What the fingers do right now. */
export interface TouchState {
  x: number;
  y: number;
  up: boolean;
  down: boolean;
  special: boolean;
  fire: boolean;
  /** Finger travel in pixels since the controls last took it. */
  lookX: number;
  lookY: number;
}

export function touchState(): TouchState {
  return {
    x: 0,
    y: 0,
    up: false,
    down: false,
    special: false,
    fire: false,
    lookX: 0,
    lookY: 0,
  };
}

/** Thumb travel in CSS pixels from centre to full deflection. */
export const STICK_RANGE = 52;

/** Stick position -1..1 from a finger `dx`, `dy` pixels from where it came down; y points up. */
export function stick(dx: number, dy: number, out: { x: number; y: number }): void {
  const length = Math.hypot(dx, dy);
  const k = length > STICK_RANGE ? STICK_RANGE / length : 1;
  out.x = (dx * k) / STICK_RANGE;
  out.y = (-dy * k) / STICK_RANGE;
}

const button = (act: string, label: string, kind: "hold" | "tap"): string =>
  `<button type="button" class="${act}" data-${kind}="${act}">${label}</button>`;

const TEMPLATE = `
<div class="stick" aria-label="Move"><i><b></b></i></div>
<div class="keys">
  ${button("view", "View", "tap")}
  ${button("previous", "Prev", "tap")}
  ${button("map", "Map", "tap")}
  ${button("next", "Next", "tap")}
  ${button("up", "Up", "hold")}
  ${button("special", "Cloak", "hold")}
  ${button("down", "Down", "hold")}
  ${button("fire", "Fire", "hold")}
</div>`;

export function createTouch(root: HTMLElement, canvas: HTMLElement, sim: Sim) {
  const doc = root.ownerDocument;
  const el = doc.createElement("div");
  el.className = "touchpad";
  el.hidden = true;
  el.innerHTML = TEMPLATE;
  root.append(el);
  const abort = new AbortController();
  const { signal } = abort;
  const state = touchState();
  const taps = new Set<Tap>();
  const zone = el.querySelector<HTMLElement>(".stick")!;
  const ring = zone.querySelector<HTMLElement>("i")!;
  const knob = ring.querySelector<HTMLElement>("b")!;
  const special = el.querySelector<HTMLElement>(".special")!;
  const buttons = [...el.querySelectorAll<HTMLButtonElement>("button")];
  canvas.style.touchAction = "none";

  let thumb = -1;
  let originX = 0;
  let originY = 0;
  let finger = -1;
  let lastX = 0;
  let lastY = 0;
  const release = (): void => {
    thumb = finger = -1;
    state.x = state.y = state.lookX = state.lookY = 0;
    state.up = state.down = state.special = state.fire = false;
    knob.style.translate = "";
    for (const b of buttons) b.classList.remove("on");
    taps.clear();
  };

  zone.addEventListener(
    "pointerdown",
    (e) => {
      if (thumb >= 0) return;
      thumb = e.pointerId;
      originX = e.clientX;
      originY = e.clientY;
      zone.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  zone.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== thumb) return;
      stick(e.clientX - originX, e.clientY - originY, state);
      knob.style.translate = `${state.x * STICK_RANGE}px ${-state.y * STICK_RANGE}px`;
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    zone.addEventListener(
      type,
      (e) => {
        if (e.pointerId !== thumb) return;
        thumb = -1;
        state.x = state.y = 0;
        knob.style.translate = "";
      },
      { signal },
    );

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch" || finger >= 0) return;
      finger = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== finger) return;
      state.lookX += e.clientX - lastX;
      state.lookY += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    },
    { signal },
  );
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    canvas.addEventListener(
      type,
      (e) => {
        if (e.pointerId === finger) finger = -1;
      },
      { signal },
    );

  for (const b of buttons) {
    const hold = b.dataset["hold"] as Hold | undefined;
    b.addEventListener(
      "pointerdown",
      (e) => {
        b.setPointerCapture(e.pointerId);
        b.classList.add("on");
        if (hold) state[hold] = true;
        else taps.add(b.dataset["tap"] as Tap);
      },
      { signal },
    );
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
      b.addEventListener(
        type,
        () => {
          b.classList.remove("on");
          if (hold) state[hold] = false;
        },
        { signal },
      );
  }
  // A long press must not open the browser's menu over the buttons.
  el.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  addEventListener("blur", release, { signal });

  let shownKind = "";
  return {
    state,
    /** Whether this button was tapped since the last call. */
    take: (tap: Tap): boolean => taps.delete(tap),
    /** Once per frame: shows the buttons of the own role. */
    sync(on: boolean): void {
      if (el.hidden === on) {
        el.hidden = !on;
        root.classList.toggle("touching", on);
        if (!on) release();
      }
      if (!on) return;
      const at = sim.seat * SEAT_STRIDE;
      const security = sim.floats[at + Seat.role] === Role.security;
      const kind = !security ? "drone" : sim.floats[at + Seat.node]! < TURRETS ? "turret" : "rover";
      if (kind === shownKind) return;
      shownKind = kind;
      el.dataset["kind"] = kind;
      special.textContent = security ? "EMP" : "Cloak";
      state.x = state.y = 0;
    },
    destroy(): void {
      abort.abort();
      release();
      root.classList.remove("touching");
      el.remove();
    },
  };
}
