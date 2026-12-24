/** The pads of the three things one can be: a drone, a turret, a rover. */
import { Button, Role, Seat, SEAT_STRIDE, TURRETS } from "@vektor/heist-wasm";
import { createPad, type Pad, type PadSpec, type Sim } from "@vektor/shell";

/** Buttons that act once per tap. */
export type Tap = "view" | "map" | "next" | "previous" | "pause";
export type Kind = "drone" | "turret" | "rover";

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

export function padKind(floats: Float32Array, seat: number): Kind {
  const at = seat * SEAT_STRIDE;
  if (floats[at + Seat.role] !== Role.security) return "drone";
  return floats[at + Seat.node]! < TURRETS ? "turret" : "rover";
}

const answer = { up: false, down: false, view: false, fire: false, special: false };

/**
 * Which buttons can do something now. `emp`: the own EMP charge is full. One object, filled anew
 * every call: nothing is allocated per frame.
 */
export function usable(
  floats: Float32Array,
  seat: number,
  escaped: number,
  playing: boolean,
  emp = false,
): Readonly<typeof answer> {
  const at = seat * SEAT_STRIDE;
  const drone = floats[at + Seat.role] === Role.drone;
  const flies = playing && drone && floats[at + Seat.alive]! > 0 && !((escaped >>> seat) & 1);
  const free = flies && !floats[at + Seat.stunned];
  const guard = playing && !drone;
  answer.up = answer.down = free;
  answer.view = flies;
  answer.fire = guard;
  answer.special = drone ? free && floats[at + Seat.cloak]! >= 1 : guard && emp;
  return answer;
}

function specOf(kind: Kind, tap: (t: Tap) => void): PadSpec {
  const button = (name: Tap, label: string) => ({ name, label, run: () => tap(name) });
  const pause = button("pause", "Pause");
  if (kind === "drone")
    return {
      stick: "Fly",
      look: "Look",
      holds: [
        // Not "up" and "down": the kit marks a pressed button with the class `down`.
        { name: "climb", label: "Up", bit: Button.up },
        { name: "sink", label: "Down", bit: Button.down },
        { name: "special", label: "Cloak", bit: Button.special },
      ],
      taps: [button("view", "View"), button("map", "Map"), pause],
    };
  return {
    ...(kind === "rover" && { stick: "Drive" }),
    look: "Aim",
    holds: [
      { name: "fire", label: "Fire", bit: Button.fire },
      { name: "special", label: "EMP", bit: Button.special },
    ],
    taps: [button("previous", "Prev"), button("next", "Next"), button("map", "Map"), pause],
  };
}

export function createTouch(root: HTMLElement, sim: Sim, tap: (t: Tap) => void) {
  const el = root.appendChild(root.ownerDocument.createElement("div"));
  el.className = "touchpad";
  // Until a match runs.
  el.hidden = true;
  const state = touchState();
  let kind: Kind = "drone";
  let pad: Pad = createPad(el, specOf(kind, tap));
  let view: HTMLElement | null = el.querySelector(".pad-tap.view");

  return {
    state,
    /** Fingers are what the player uses. */
    get shown(): boolean {
      return pad.shown;
    },
    /** Takes over what the fingers do. */
    read(): void {
      const { buttons } = pad;
      state.x = pad.x;
      state.y = pad.y;
      state.up = (buttons & Button.up) !== 0;
      state.down = (buttons & Button.down) !== 0;
      state.special = (buttons & Button.special) !== 0;
      state.fire = (buttons & Button.fire) !== 0;
      state.lookX += pad.lookX;
      state.lookY += pad.lookY;
      pad.lookX = pad.lookY = 0;
    },
    /** Once per frame. `on`: in play, with nothing over the picture. */
    sync(on: boolean, can: ReturnType<typeof usable>, gamepad: Gamepad | null): void {
      const next = padKind(sim.floats, sim.seat);
      if (next !== kind) {
        kind = next;
        pad.destroy();
        pad = createPad(el, specOf(kind, tap));
        view = el.querySelector(".pad-tap.view");
      }
      el.dataset["kind"] = kind;
      if (el.hidden === on) {
        el.hidden = !on;
        if (!on) pad.release();
      }
      pad.sync(!on, gamepad);
      pad.setHolds("climb", can.up);
      pad.setHolds("sink", can.down);
      pad.setHolds("fire", can.fire);
      pad.setHolds("special", can.special);
      if (view && view.hidden === can.view) view.hidden = !can.view;
      root.classList.toggle("touching", pad.shown);
      this.read();
    },
    destroy(): void {
      pad.destroy();
      root.classList.remove("touching");
      el.remove();
    },
  };
}
