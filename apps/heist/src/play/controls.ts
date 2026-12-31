/** Keyboard, mouse, gamepad and touch to `Controls`, plus the aim and the camera switches in `ui`. */
import { createDevices } from "@vektor/engine";
import {
  Button,
  Role,
  Rover,
  ROVER_STRIDE,
  ROVERS,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  Gun,
  GUN_STRIDE,
  TURRETS,
  GUNS_AT,
  SEATS,
  Phase,
  Match,
  turrets,
} from "@vektor/heist-wasm";
import { type Controls, createLook, type Session, type Sim } from "@vektor/shell";
import { type Action, ACTIONS, type Bindings, type Settings } from "./settings";
import { createRay } from "../ray";
import { aimGain, assist, targetAngles } from "./aim";
import { clampTurretYaw } from "./camera";
import { createTouch, type Tap, type TouchState, usable } from "./touch";
import { ui } from "./ui";

export const NODES = TURRETS + ROVERS;

/** Standard-layout gamepad button indices. */
export const Pad = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  back: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
} as const;

const DEADZONE = 0.14;
/** Radians per second at full stick. */
const STICK_YAW = 3;
const STICK_PITCH = 2;
const MOUSE_LOOK = 0.0022;
/** Seconds after which an unanswered node request is dropped. */
export const NODE_TIMEOUT = 0.5;

/** Zero near the centre, rescaled so the travel stays continuous up to 1. */
export function deadzone(v: number): number {
  const size = Math.abs(v);
  return size <= DEADZONE ? 0 : Math.sign(v) * Math.min(1, (size - DEADZONE) / (1 - DEADZONE));
}

export function held(keys: ReadonlySet<string>, codes: readonly string[]): boolean {
  for (let i = 0; i < codes.length; i++) if (keys.has(codes[i]!)) return true;
  return false;
}

export function actionOf(code: string, bindings: Readonly<Bindings>): Action | null {
  for (let i = 0; i < ACTIONS.length; i++)
    if (bindings[ACTIONS[i]!].includes(code)) return ACTIONS[i]!;
  return null;
}

/** Keys 1-8 are the turrets, 9 and 0 the rovers; -1 for any other key. */
export function nodeOfKey(code: string): number {
  const digit = code.startsWith("Digit") ? Number(code.slice(5)) : NaN;
  return Number.isInteger(digit) ? (digit + 9) % 10 : -1;
}

/** 1 + the seat that operates a node, 0 for nobody. */
export function nodeOperator(floats: Float32Array, node: number): number {
  return floats[GUNS_AT + node * GUN_STRIDE + Gun.operator]!;
}

/** The next node in direction `step` that nobody else has; `from` when there is none. */
export function cycleNode(floats: Float32Array, seat: number, from: number, step: 1 | -1): number {
  for (let i = 1; i < NODES; i++) {
    const node = (from + step * i + NODES * NODES) % NODES;
    const operator = nodeOperator(floats, node);
    if (operator === 0 || operator === seat + 1) return node;
  }
  return from;
}

export function pitchLimits(role: number, node: number): readonly [number, number] {
  if (role !== Role.security) return DRONE_PITCH;
  return node < TURRETS ? TURRET_PITCH : ROVER_PITCH;
}
const DRONE_PITCH = [-1.2, 1.2] as const;
const TURRET_PITCH = [(-80 * Math.PI) / 180, (10 * Math.PI) / 180] as const;
/** For a turret nobody has aimed yet: level, half the picture would be ceiling. */
const TURRET_REST = -0.35;
const ROVER_PITCH = [-0.7, 0.7] as const;

/** Where a node looks now: a turret's gimbal, a rover's nose. */
export function nodeAim(floats: Float32Array, node: number, out: { yaw: number; pitch: number }) {
  if (node < TURRETS) {
    const at = GUNS_AT + node * GUN_STRIDE;
    out.yaw = floats[at + Gun.yaw]!;
    out.pitch = floats[at + Gun.pitch]! || TURRET_REST;
  } else {
    const at = ROVERS_AT + (node - TURRETS) * ROVER_STRIDE + Rover.rot;
    const x = floats[at]!;
    const y = floats[at + 1]!;
    const z = floats[at + 2]!;
    const w = floats[at + 3]!;
    out.yaw = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y));
    out.pitch = 0;
  }
}

export interface NodeSwitch {
  /** The wanted node's bits for `Controls.buttons`, 0 when there is nothing to ask. */
  readonly bits: number;
  /** Once per frame. Follows `ui.node`, turns the aim with the node, and gives up in time. */
  update(dt: number, floats: Float32Array, seat: number): void;
}

/**
 * The hand-over between turrets and rovers. The aim is taken over together with the request, so that
 * the sim never turns the new turret to where the old one looked.
 */
export function createNodeSwitch(): NodeSwitch {
  let asked = 0;
  let age = 0;
  let current = -1;
  const before = { yaw: 0, pitch: 0 };
  return {
    get bits() {
      return ui.node > 0 ? ui.node << Button.nodeShift : 0;
    },
    update(dt, floats, seat) {
      const node = floats[seat * SEAT_STRIDE + Seat.node]!;
      if (current < 0) {
        current = node;
        nodeAim(floats, node, ui);
      }
      if (ui.node !== asked) {
        asked = ui.node;
        age = 0;
        if (asked > 0 && asked - 1 !== node) {
          before.yaw = ui.yaw;
          before.pitch = ui.pitch;
          nodeAim(floats, asked - 1, ui);
        }
      } else if (asked > 0) age += dt;
      if (node !== current) {
        // Taken over by ourselves: the aim is already there. Otherwise follow the new node.
        if (node !== asked - 1) nodeAim(floats, node, ui);
        current = node;
      }
      if (asked > 0 && (node === asked - 1 || age > NODE_TIMEOUT)) {
        if (node !== asked - 1) {
          ui.yaw = before.yaw;
          ui.pitch = before.pitch;
        }
        asked = ui.node = 0;
      }
    },
  };
}

export interface Held {
  keys: ReadonlySet<string>;
  /** Mouse buttons while locked, as `MouseEvent.buttons`. */
  mouse: number;
  pad: Pick<Gamepad, "axes" | "buttons"> | null;
  /** Gamepad buttons to ignore until released, a bit each. */
  muted: number;
  touch: TouchState;
}

/** Fills `out.x`, `out.y` and `out.buttons` (without the node bits) from what is held down. */
export function mix(role: number, input: Held, bindings: Readonly<Bindings>, out: Controls): void {
  const { keys, pad, touch } = input;
  const pressed = (i: number): boolean =>
    !(input.muted & (1 << i)) && (pad?.buttons[i]?.value ?? 0) > 0.25;
  const x =
    +held(keys, bindings.right) -
    +held(keys, bindings.left) +
    deadzone(pad?.axes[0] ?? 0) +
    touch.x;
  const y =
    +held(keys, bindings.forward) -
    +held(keys, bindings.back) -
    deadzone(pad?.axes[1] ?? 0) +
    touch.y;
  out.x = Math.max(-1, Math.min(1, x));
  out.y = Math.max(-1, Math.min(1, y));
  let buttons = 0;
  if (held(keys, bindings.special) || pressed(Pad.a) || touch.special) buttons |= Button.special;
  if (role === Role.drone) {
    if (held(keys, bindings.up) || pressed(Pad.rt) || touch.up) buttons |= Button.up;
    if (held(keys, bindings.down) || pressed(Pad.lt) || touch.down) buttons |= Button.down;
  } else if (role === Role.security) {
    if (input.mouse & 1 || held(keys, bindings.fire) || pressed(Pad.rt) || touch.fire)
      buttons |= Button.fire;
  }
  out.buttons = buttons;
}

/** The drone nearest the crosshair that a guard at `node` can see, else null. */
export function createSight(sim: Sim) {
  const ray = createRay(sim, true);
  const best = { yaw: 0, pitch: 0 };
  const at = { yaw: 0, pitch: 0 };
  return (node: number, aim: { yaw: number; pitch: number }) => {
    const { floats, words } = sim;
    const g = GUNS_AT + node * GUN_STRIDE;
    const x = floats[g]!;
    const y = floats[g + 1]!;
    const z = floats[g + 2]!;
    let off = Infinity;
    for (let i = 0; i < SEATS; i++) {
      const s = i * SEAT_STRIDE;
      if (floats[s + Seat.role] !== Role.drone || !floats[s + Seat.alive]) continue;
      if (floats[s + Seat.cloaked]! > 0 || (words[Match.escaped]! >>> i) & 1) continue;
      const dx = floats[s + Seat.pos]!;
      const dy = floats[s + Seat.pos + 1]!;
      const dz = floats[s + Seat.pos + 2]!;
      targetAngles(x, y, z, dx, dy, dz, at);
      const miss = Math.hypot(Math.sin((at.yaw - aim.yaw) / 2) * 2, at.pitch - aim.pitch);
      if (miss >= off) continue;
      const far = Math.hypot(dx - x, dy - y, dz - z);
      if (ray(x, y, z, (dx - x) / far, (dy - y) / far, (dz - z) / far, far) < far - 0.5) continue;
      off = miss;
      best.yaw = at.yaw;
      best.pitch = at.pitch;
    }
    return off < Infinity ? best : null;
  };
}

export interface PlayControls {
  read(out: Controls): void;
  /** Once per frame, also while paused. */
  update(dt: number): void;
  /** Is it held right now, on the keyboard or by the mouse? */
  down(action: Action): boolean;
  /** Take the mouse, from a click or a key press. */
  lock(): void;
  destroy(): void;
}

/** Listens on the window and the canvas; puts the touch pads into `#hud`. */
export function createControls(
  canvas: HTMLElement,
  settings: Settings,
  sim: Sim,
  session: Pick<Session, "paused">,
): PlayControls {
  const doc = canvas.ownerDocument;
  const devices = createDevices();
  const abort = new AbortController();
  const { signal } = abort;
  const root = doc.getElementById("hud")!;
  const taps: Tap[] = [];
  const pad = createTouch(root, sim, (tap) => taps.push(tap));
  const sight = createSight(sim);
  const node = createNodeSwitch();
  const inMatch = (): boolean => {
    const phase = sim.words[Match.phase]!;
    return phase === Phase.playing || phase === Phase.countdown;
  };
  const look = createLook(canvas, (locked) => {
    if (!locked && !ui.menuOpen && !ui.map && !ui.touch && inMatch()) ui.wantMenu = true;
  });
  const role = (): number => sim.floats[sim.seat * SEAT_STRIDE + Seat.role]!;
  const lock = (): void => {
    if (!ui.touch && !look.locked) look.lock();
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let muted = 0;
  let before = 0;
  let shownRole = -1;
  let phase = -1;
  let mapOpen = false;
  let wheelAt = 0;
  const input: Held = { keys: devices.keys, mouse: 0, pad: null, muted: 0, touch: pad.state };

  const step = (by: 1 | -1): void => {
    if (role() !== Role.security) return;
    const from = ui.node > 0 ? ui.node - 1 : sim.floats[sim.seat * SEAT_STRIDE + Seat.node]!;
    ui.node = 1 + cycleNode(sim.floats, sim.seat, from, by);
  };
  const act = (action: Action | null): void => {
    if (ui.menuOpen) return;
    if (action === "view" && role() === Role.drone) ui.onboard = !ui.onboard;
    else if (action === "map") ui.map = !ui.map;
    else if (action === "next") step(1);
    else if (action === "previous") step(-1);
  };

  addEventListener(
    "keydown",
    (e) => {
      ui.touch = false;
      if (ui.menuOpen) return;
      // Space, arrows and Ctrl shortcuts must not scroll or leave the page mid-flight.
      if (actionOf(e.code, settings.bindings)) e.preventDefault();
      if (e.repeat) return;
      const wanted = nodeOfKey(e.code);
      if (wanted >= 0 && role() === Role.security) ui.node = 1 + wanted;
      else act(actionOf(e.code, settings.bindings));
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!ui.menuOpen && !ui.map && e.pointerType === "mouse") lock();
    },
    { signal },
  );
  addEventListener(
    "wheel",
    (e) => {
      if (ui.menuOpen || e.timeStamp - wheelAt < 90 || e.deltaY === 0) return;
      wheelAt = e.timeStamp;
      step(e.deltaY > 0 ? 1 : -1);
    },
    { signal, passive: true },
  );
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  // Another tab or a call: wait for the player.
  doc.addEventListener(
    "visibilitychange",
    () => {
      if (doc.visibilityState === "hidden" && !ui.menuOpen) ui.wantMenu = true;
    },
    { signal },
  );
  ui.touch = pad.shown;

  return {
    lock,
    down: (action) =>
      held(devices.keys, settings.bindings[action]) ||
      (action === "fire" && (look.buttons & 1) !== 0),
    read(out) {
      const gamepad = devices.gamepad();
      if (ui.menuOpen) {
        out.x = out.y = out.buttons = 0;
      } else {
        pad.read();
        input.mouse = look.buttons;
        input.pad = gamepad;
        input.muted = muted;
        mix(role(), input, settings.bindings, out);
        if (role() === Role.security) out.buttons |= node.bits;
      }
      out.yaw = ui.yaw;
      out.pitch = ui.pitch;
    },
    update(dt) {
      ui.calm = calm.matches;
      const gamepad = devices.gamepad();
      let now = 0;
      if (gamepad)
        for (let i = 0; i < gamepad.buttons.length && i < 16; i++)
          if (gamepad.buttons[i]!.pressed) now |= 1 << i;
      // What closed a menu must not act in the game until it is let go.
      muted = ui.menuOpen ? now : muted & now;
      const pressed = now & ~before;
      before = now;

      const own = role();
      // Sides change between rounds, and every round starts anew.
      const current = sim.words[Match.phase]!;
      const newRound = current !== phase && current === Phase.countdown;
      phase = current;
      if (own !== shownRole || newRound) {
        shownRole = own;
        ui.node = 0;
        ui.map = false;
        ui.onboard = false;
        if (own === Role.security)
          nodeAim(sim.floats, sim.floats[sim.seat * SEAT_STRIDE + Seat.node]!, ui);
        else {
          // In a new round the sim may still hold the last aim: the drones start looking ahead.
          ui.yaw = newRound ? 0 : sim.floats[sim.seat * SEAT_STRIDE + Seat.yaw]!;
          ui.pitch = 0;
        }
      }
      ui.aimed = true;
      ui.zoom = own === Role.security && !ui.menuOpen && (look.buttons & 2) !== 0;
      if (!ui.menuOpen) {
        if (pressed & (1 << Pad.y)) act("view");
        // In a lesson this button skips a step.
        if (pressed & (1 << Pad.back) && !ui.lesson) act("map");
        if (pressed & (1 << Pad.rb)) act("next");
        if (pressed & (1 << Pad.lb)) act("previous");
        for (const tap of taps) {
          if (tap === "pause") ui.wantMenu = true;
          else act(tap);
        }
      }
      taps.length = 0;
      // The floor plan needs a free mouse.
      if (ui.map !== mapOpen) {
        mapOpen = ui.map;
        if (own === Role.security) {
          if (mapOpen) look.unlock();
          else if (!ui.menuOpen) lock();
        }
      }
      if (ui.menuOpen && look.locked) look.unlock();

      const invert = settings.invertY ? -1 : 1;
      look.sensitivity = MOUSE_LOOK * settings.sensitivity * (ui.zoom ? 0.45 : 1);
      if (!ui.menuOpen && !session.paused) {
        const stick = settings.sensitivity * dt;
        ui.yaw += look.yaw - deadzone(gamepad?.axes[2] ?? 0) * STICK_YAW * stick;
        ui.pitch += invert * (look.pitch - deadzone(gamepad?.axes[3] ?? 0) * STICK_PITCH * stick);
        const { lookX, lookY, fire } = pad.state;
        const drag = Math.hypot(lookX, lookY);
        let share = 1;
        if (own === Role.security && ui.touch) {
          const mine = sim.floats[sim.seat * SEAT_STRIDE + Seat.node]!;
          const target = ui.node === 0 ? sight(mine, ui) : null;
          if (target) share = assist(ui, target, dt, fire || drag > 0);
        }
        const gain = aimGain(drag / Math.max(dt, 1e-3)) * share * settings.sensitivity;
        ui.yaw -= lookX * gain;
        ui.pitch -= invert * lookY * gain;
      }
      look.yaw = look.pitch = 0;
      pad.state.lookX = pad.state.lookY = 0;
      if (own === Role.security) node.update(dt, sim.floats, sim.seat);
      const at = sim.floats[sim.seat * SEAT_STRIDE + Seat.node]!;
      // A turret turns only so far: the aim must not run on past its stop.
      if (own === Role.security && at < TURRETS && ui.node === 0)
        ui.yaw = clampTurretYaw(ui.yaw, turrets[at]!.yaw);
      const [min, max] = pitchLimits(own, at);
      ui.pitch = Math.max(min, Math.min(max, ui.pitch));
      const gun = GUNS_AT + at * GUN_STRIDE;
      pad.sync(
        !ui.menuOpen && !ui.map && current !== Phase.results,
        usable(
          sim.floats,
          sim.seat,
          sim.words[Match.escaped]!,
          current === Phase.playing,
          sim.floats[gun + Gun.emp]! >= 1,
        ),
        gamepad,
      );
      ui.touch = pad.shown;
    },
    destroy() {
      abort.abort();
      devices.destroy();
      pad.destroy();
    },
  };
}
