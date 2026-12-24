/** What the touch controls and the autosave work out from the sim, without the DOM. No allocation per frame. */
import {
  Act,
  Button,
  Foe,
  FoeAct,
  FoeKind,
  FOE_STRIDE,
  FOES_AT,
  Hero,
  MAX_FOES,
  UseKind,
} from "@vektor/longshadow-wasm";
import { useLabel } from "./hud-state";

/** What the screen has to fit right now. */
export interface Moment {
  /** `UseKind` of `Hero.use`, and what the story offers or "". */
  use: number;
  near: string;
  /** The tools she has; `hour`: any hour but the held one. */
  lamp: boolean;
  parasol: boolean;
  striker: boolean;
  hour: boolean;
  act: number;
  fight: boolean;
  locked: boolean;
  spent: boolean;
  /** A talk, a note or the ending is open. */
  talking: boolean;
}

export const blankMoment = (): Moment => ({
  use: UseKind.none,
  near: "",
  lamp: false,
  parasol: false,
  striker: false,
  hour: false,
  act: Act.ground,
  fight: false,
  locked: false,
  spent: false,
  talking: false,
});

const blankPad = () => ({
  jump: false,
  sprint: false,
  use: false,
  lamp: false,
  parasol: false,
  strike: false,
  guard: false,
  dodge: false,
  lock: false,
  hour: false,
  /** Dodge is a dive. */
  dive: false,
  /** The parasol is large, next to jump, where use is otherwise. */
  air: false,
  /** Of the use button. */
  label: "",
});

/** What is on the screen. */
export function padFor(m: Moment, out = blankPad()) {
  const on = !m.talking;
  const water = m.act === Act.swim || m.act === Act.dive;
  const aloft = m.act === Act.air || m.act === Act.glide || m.act === Act.leap;
  out.jump = out.sprint = on;
  out.air = on && m.parasol && aloft;
  out.use = on && !out.air && (m.near !== "" || m.use !== UseKind.none);
  out.lamp = on && m.lamp;
  out.parasol = on && m.parasol;
  out.strike = on && m.striker;
  out.hour = on && m.hour;
  out.guard = on && m.fight && m.parasol;
  out.lock = on && m.fight;
  out.dodge = on && (m.fight || water);
  out.dive = on && water;
  // The story takes use before anything at her feet does.
  if (m.near === "") out.label = useLabel(m.use);
  else if (m.near.startsWith("Talk")) out.label = "Talk";
  else if (m.near.startsWith("Look")) out.label = "Look";
  else if (m.near.startsWith("Read")) out.label = "Read";
  else out.label = "Use";
  return out;
}

const NEAR = 16;
const ALARM = 0.5;
const LINGER = 3;

/** A foe that knows of her is near, or she is locked on. */
export function fighting(floats: Float32Array): boolean {
  if (floats[Hero.lock]! >= 0) return true;
  for (let i = 0; i < MAX_FOES; i++) {
    const at = FOES_AT + i * FOE_STRIDE;
    const act = floats[at + Foe.act];
    if (floats[at + Foe.kind] === FoeKind.none || floats[at + Foe.alarm]! < ALARM) continue;
    if (act === FoeAct.sleep || act === FoeAct.broken || floats[at + Foe.held]! > 0) continue;
    const x = floats[at + Foe.pos]! - floats[Hero.pos]!;
    const y = floats[at + Foe.pos + 1]! - floats[Hero.pos + 1]!;
    const z = floats[at + Foe.pos + 2]! - floats[Hero.pos + 2]!;
    if (x * x + y * y + z * z <= NEAR * NEAR) return true;
  }
  return false;
}

/** `fighting`, and three seconds after it. */
export function createFight() {
  let left = 0;
  return {
    get on(): boolean {
      return left > 0;
    },
    step(floats: Float32Array, dt: number): boolean {
      left = fighting(floats) ? LINGER : Math.max(0, left - dt);
      return left > 0;
    },
    reset(): void {
      left = 0;
    },
  };
}

/** Seconds that the lock button is pressed for her: more than one tick of the sim. */
const PRESS = 0.1;

/** What the touch buttons hold down by themselves. */
export function createLatches() {
  let sprint = false;
  let moving = false;
  let press = 0;
  /** She let go of a foe: no locking on until this fight is over. */
  let off = false;
  let fight = false;
  let locked = false;
  return {
    get bits(): number {
      return (sprint ? Button.sprint : 0) | (press > 0 ? Button.lock : 0);
    },
    see(m: Moment, dt: number): void {
      ({ fight, locked } = m);
      if (!fight) off = false;
      if (m.spent) sprint = false;
      press = locked ? 0 : Math.max(0, press - dt);
    },
    sprint(): void {
      sprint = true;
    },
    /** Whether the stick is pushed now; letting go of it ends the sprint. */
    stick(pushed: boolean): void {
      if (moving && !pushed) sprint = false;
      moving = pushed;
    },
    strike(): void {
      if (fight && !locked && !off) press = PRESS;
    },
    lock(): void {
      off = locked;
      press = 0;
    },
    release(): void {
      sprint = moving = false;
      press = 0;
    },
  };
}

/** Seconds of play between saves. */
const EVERY = 60;

/** When to save besides what happens in the world: every minute and after a fight, never in mid-air. */
export function createSaveClock() {
  let since = 0;
  let fought = false;
  let due = false;
  return {
    step(dt: number, fight: boolean, calm: boolean): boolean {
      since += dt;
      due ||= since >= EVERY || (fought && !fight);
      fought = fight;
      if (!due || !calm) return false;
      since = 0;
      due = false;
      return true;
    },
    saved(): void {
      since = 0;
      due = false;
    },
  };
}
