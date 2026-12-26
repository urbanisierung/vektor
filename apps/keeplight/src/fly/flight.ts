/**
 * How the paper bird flies: a `Sim` for the shell, 60 steps a second, without allocation. A game, not an aeroplane: it
 * cannot crash or fall, whoever does nothing glides.
 */
import { smooth } from "../world/noise";
import {
  type Controls,
  CUE_STRIDE,
  MAX_CUES,
  MAX_SEATS,
  NAME_BYTES,
  type Sim,
  TICK_HZ,
} from "@vektor/shell";

export const Button = { flap: 1, dive: 2 } as const;
/** Offsets into `Sim.floats`. `flap` is the wings' phase, `warm` how much air carries it, `low` metres to what is below. */
export const Fly = {
  pos: 0,
  yaw: 3,
  pitch: 4,
  bank: 5,
  speed: 6,
  flap: 7,
  beat: 8,
  breath: 9,
  warm: 10,
  low: 11,
  held: 12,
} as const;
const FLOATS = 13;

const DT = 1 / TICK_HZ;
const CRUISE = 15;
const [SLOWEST, FASTEST] = [8, 34];
/** Metres a second lost while gliding. */
const SINK = 0.9;
/** Radians a second at full stick. */
const TURN = 1.25;
const [CLIMB, DIVE] = [0.62, 0.85];
/** Metres above the ground and above the water. */
const [CLEAR, SKIM] = [1.6, 1.1];
/** Of warm air: radius, height, metres a second at its middle. */
export const DRAFT = { radius: 10, high: 60, lift: 7.5 } as const;
const TOWER = { radius: 17, high: 95, lift: 9 } as const;
export const MOST_LIFTS = 700;
const [EDGE, WALL] = [860, 990];
const CEILING = 190;

export interface FlightSim extends Sim {
  /** Lamps that burn: x, y, z, brightness 0..1 each. */
  readonly lifts: Float32Array;
  liftCount: number;
  /** Where it leans to while nobody steers. */
  aim: { x: number; y: number; z: number } | null;
  /** Upside down, for whom likes it: pulling back climbs. */
  invert: boolean;
  place(x: number, y: number, z: number, yaw: number): void;
  /** Comes to rest there and beats its wings softly until `release` or `dash`. */
  hold(x: number, y: number, z: number, yaw: number): void;
  /** Flies on with a push upwards, 0..1. */
  release(push: number): void;
  /** Flies through that point, fast, then on by itself. */
  dash(x: number, y: number, z: number, push?: number): void;
  readonly dashing: boolean;
}

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
/** The short way round. */
export const turnTo = (from: number, to: number): number => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** `height`: of the ground, or of the bed of the sea, which lies at 0. */
export function createFlight(height: (x: number, z: number) => number): FlightSim {
  const floats = new Float32Array(FLOATS);
  const now = new Float64Array(FLOATS);
  const before = new Float64Array(FLOATS);
  const input: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const lifts = new Float32Array(MOST_LIFTS * 4);
  const rest = { on: false, x: 0, y: 0, z: 0, yaw: 0 };
  const target = { left: 0, x: 0, y: 0, z: 0, push: 0 };
  /** While held. */
  const v = new Float64Array(3);
  /** Metres a second upwards that a push still gives. */
  let rise = 0;
  now[Fly.breath] = 1;
  now[Fly.speed] = CRUISE;

  const warmth = (): number => {
    const [x, y, z] = [now[0]!, now[1]!, now[2]!];
    let sum = 0;
    for (let i = 0; i < sim.liftCount; i++) {
      const o = i * 4;
      const [dx, dz] = [x - lifts[o]!, z - lifts[o + 2]!];
      const d = (dx * dx + dz * dz) / (DRAFT.radius * DRAFT.radius);
      const over = (y - lifts[o + 1]!) / DRAFT.high;
      if (d >= 1 || over >= 1) continue;
      sum += (1 - d) * (1 - over * over) * (0.35 + 0.65 * lifts[o + 3]!);
    }
    const d = (x * x + z * z) / (TOWER.radius * TOWER.radius);
    if (d < 1 && y < TOWER.high) sum += (1 - d) * (TOWER.lift / DRAFT.lift);
    return Math.min(1.3, sum);
  };

  const held = (): void => {
    const pull = 7;
    const damp = 5;
    for (let c = 0; c < 3; c++) {
      const goal =
        c === 0 ? rest.x : c === 2 ? rest.z : rest.y + 0.18 * Math.sin(now[Fly.flap]! * 0.5);
      v[c]! += ((goal - now[c]!) * pull - v[c]! * damp) * DT;
      now[c]! += v[c]! * DT;
    }
    now[Fly.speed] = Math.hypot(v[0]!, v[1]!, v[2]!);
    now[Fly.yaw]! += turnTo(now[Fly.yaw]!, rest.yaw) * 3.2 * DT;
    now[Fly.pitch]! += (0.12 - now[Fly.pitch]!) * 4 * DT;
    now[Fly.bank]! -= now[Fly.bank]! * 4 * DT;
    now[Fly.beat]! += (0.55 - now[Fly.beat]!) * 4 * DT;
    now[Fly.breath] = Math.min(1, now[Fly.breath]! + 0.3 * DT);
    now[Fly.held] = Math.min(1, now[Fly.held]! + 2 * DT);
  };

  const free = (): void => {
    let turn = clamp(input.x, -1, 1);
    let climb = clamp(sim.invert ? -input.y : input.y, -1, 1);
    if (input.buttons & Button.dive) climb = -1;
    let flap = (input.buttons & Button.flap) !== 0 && now[Fly.breath]! > 0.02;
    let want = climb * (climb > 0 ? CLIMB : DIVE);
    let agile = 3;
    const [x, y, z] = [now[0]!, now[1]!, now[2]!];
    if (target.left > 0) {
      target.left -= DT;
      const [dx, dy, dz] = [target.x - x, target.y - y, target.z - z];
      const flat = Math.hypot(dx, dz);
      if (flat < 1.2 || target.left <= 0) {
        target.left = 0;
        rise = Math.max(rise, 11 * target.push);
      } else {
        now[Fly.yaw]! += turnTo(now[Fly.yaw]!, Math.atan2(-dx, -dz)) * Math.min(1, 14 * DT);
        want = Math.atan2(dy, flat);
        now[Fly.pitch] = now[Fly.pitch]! + (want - now[Fly.pitch]!) * Math.min(1, 14 * DT);
        agile = 0;
        turn = 0;
        flap = true;
        now[Fly.speed]! += (24 - now[Fly.speed]!) * 4 * DT;
      }
    } else if (sim.aim && Math.abs(turn) < 0.08) {
      const [dx, dz] = [sim.aim.x - x, sim.aim.z - z];
      const off = turnTo(now[Fly.yaw]!, Math.atan2(-dx, -dz));
      if (Math.abs(off) < 1.1) turn = clamp(-off * 1.4, -0.45, 0.45);
      if (Math.abs(climb) < 0.08) {
        const slope = Math.atan2(sim.aim.y - y, Math.max(12, Math.hypot(dx, dz)));
        if (Math.abs(off) < 0.5) want = clamp(slope, -0.4, 0.12);
      }
    }
    // Close to where it is meant to go: slower, tighter and lower, or it would circle there for ever.
    let close = 0;
    if (sim.aim && target.left <= 0 && !(input.buttons & Button.dive) && climb < 0.3) {
      const [dx, dz] = [sim.aim.x - x, sim.aim.z - z];
      close = 1 - smooth(24, 44, Math.hypot(dx, dz));
      const over = y - sim.aim.y;
      if (close > 0 && !flap && over > 6 && climb > -0.08) want = Math.min(want, -0.55 * close);
    }
    // The edge of the sea: the wind turns it round.
    const out = Math.hypot(x, z);
    if (out > EDGE) {
      const off = turnTo(now[Fly.yaw]!, Math.atan2(x, z));
      const by = clamp((out - EDGE) / (WALL - EDGE), 0, 1);
      turn = turn * (1 - by) + clamp(-off * 3, -1, 1) * by * 1.6;
    }
    const speed = now[Fly.speed]!;
    now[Fly.bank]! += (turn * 0.95 - now[Fly.bank]!) * 4.5 * DT;
    // Radians to the left; slower when fast, as with everything that has weight.
    now[Fly.yaw]! -=
      (now[Fly.bank]! / 0.95) * TURN * (1 + 0.9 * close) * clamp(17 / speed, 0.75, 1.3) * DT;
    now[Fly.pitch]! += (want - now[Fly.pitch]!) * agile * DT;

    const warm = warmth();
    now[Fly.warm]! += (warm - now[Fly.warm]!) * 5 * DT;
    const breath = now[Fly.breath]!;
    now[Fly.breath] = clamp(breath + (flap ? -0.19 : 0.12 + 0.6 * now[Fly.warm]!) * DT, 0, 1);
    now[Fly.beat]! += ((flap ? 1 : 0) - now[Fly.beat]!) * 7 * DT;
    const beat = now[Fly.beat]!;
    const pitch = now[Fly.pitch]!;
    const gain =
      -Math.sin(pitch) * (pitch < 0 ? 15 : 9) +
      (CRUISE - 5 * close + 5 * beat - speed) * (0.42 + close);
    now[Fly.speed] = clamp(speed + gain * DT, SLOWEST, FASTEST);
    rise *= Math.exp(-1.1 * DT);
    const ahead = now[Fly.speed]! * Math.cos(pitch);
    let up = now[Fly.speed]! * Math.sin(pitch) + rise;
    up += now[Fly.warm]! * DRAFT.lift * (flap ? 1 : 1 - 0.75 * close);
    up += beat * 4.6 - SINK * (1 - beat);
    if (y > CEILING - 30) up -= clamp((y - CEILING + 30) / 30, 0, 1) * Math.max(0, up);
    const [dx, dz] = [-Math.sin(now[Fly.yaw]!), -Math.cos(now[Fly.yaw]!)];
    now[0]! += dx * ahead * DT;
    now[1]! += up * DT;
    now[2]! += dz * ahead * DT;
    // Sees a slope coming and rises before it.
    const floor = Math.max(SKIM, height(now[0]!, now[2]!) + CLEAR);
    const soon = Math.max(
      SKIM,
      height(now[0]! + dx * ahead * 0.35, now[2]! + dz * ahead * 0.35) + CLEAR,
    );
    const least = Math.max(floor, now[1]! + Math.max(0, soon - now[1]!) * 7 * DT);
    if (now[1]! < least) {
      now[1] = least;
      if (now[Fly.pitch]! < 0) now[Fly.pitch]! *= 1 - 6 * DT;
    }
    now[Fly.held] = Math.max(0, now[Fly.held]! - 2 * DT);
    v[0] = dx * ahead;
    v[1] = up;
    v[2] = dz * ahead;
  };

  const sim: FlightSim = {
    exports: {},
    seats: 1,
    floats,
    words: new Uint32Array(1),
    solids: new Float32Array(0),
    solidCount: 0,
    cues: new Float32Array(MAX_CUES * CUE_STRIDE),
    names: new Uint8Array(MAX_SEATS * NAME_BYTES),
    namesRevision: 0,
    seat: 0,
    status: 0,
    timeScale: 1,
    lifts,
    liftCount: 0,
    aim: null,
    invert: false,
    get dashing() {
      return target.left > 0;
    },
    place(x, y, z, yaw) {
      now.fill(0);
      now[0] = x;
      now[1] = y;
      now[2] = z;
      now[Fly.yaw] = yaw;
      now[Fly.speed] = CRUISE;
      now[Fly.breath] = 1;
      rest.on = false;
      target.left = 0;
      rise = 0;
      before.set(now);
      this.view(1);
    },
    hold(x, y, z, yaw) {
      Object.assign(rest, { on: true, x, y, z, yaw });
      target.left = 0;
      rise = 0;
    },
    release(push) {
      rest.on = false;
      now[Fly.speed] = Math.max(CRUISE, now[Fly.speed]!) + 5 * push;
      rise = 5 + 9 * push;
    },
    dash(x, y, z, push = 0) {
      rest.on = false;
      Object.assign(target, { left: 2.4, x, y, z, push });
      now[Fly.speed] = Math.max(12, now[Fly.speed]!);
    },
    solo() {},
    setControls(c) {
      input.x = c.x;
      input.y = c.y;
      input.buttons = c.buttons;
    },
    step() {
      before.set(now);
      if (rest.on) held();
      else free();
      now[Fly.flap]! += (2.2 + 11 * now[Fly.beat]!) * DT;
      now[Fly.low] = now[1]! - Math.max(0, height(now[0]!, now[2]!));
    },
    view(alpha) {
      for (let i = 0; i < FLOATS; i++) floats[i] = before[i]! + (now[i]! - before[i]!) * alpha;
    },
    takeCues: () => 0,
    setName() {},
    receive() {},
    transmit: () => null,
    disconnect() {},
    soakHash: () => 0,
  };
  return sim;
}
