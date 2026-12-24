/** Putting people into a picture's floats and words, and the ways they walk in scenes. */
import { About, Act, Body, Flag, Match, Now, PLAYER_WORDS } from "@vektor/football-wasm";
import { person, yawTo } from "./shot";

/** No meeting with a ball or a hand. */
export const NEVER = 99;

export const word = (i: number): number => Now.players + i * PLAYER_WORDS;

/** Person `i` on their feet at a place. `vx`, `vz` must be how fast the place changes: the gait comes from it. */
export function place(
  floats: Float32Array,
  i: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  vx: number,
  vz: number,
): void {
  const f = person(i);
  floats[f + Body.pos] = x;
  floats[f + Body.pos + 1] = y;
  floats[f + Body.pos + 2] = z;
  floats[f + Body.vel] = vx;
  floats[f + Body.vel + 1] = 0;
  floats[f + Body.vel + 2] = vz;
  floats[f + Body.push] = floats[f + Body.push + 1] = floats[f + Body.push + 2] = 0;
  floats[f + Body.yaw] = yaw;
  floats[f + Body.breath] = 1;
}

/** What they do. The place to meet stays at the feet unless `meetIn` says there is one. */
export function acting(
  floats: Float32Array,
  words: Uint32Array,
  i: number,
  act: number,
  variant: number,
  since: number,
  meetIn = NEVER,
  mx = 0,
  my = 0,
  mz = 0,
): void {
  const f = person(i);
  floats[f + Body.since] = since;
  floats[f + Body.meetIn] = meetIn;
  floats[f + Body.meetAt] = mx;
  floats[f + Body.meetAt + 1] = my;
  floats[f + Body.meetAt + 2] = mz;
  const w = word(i);
  words[w + About.act] = act;
  words[w + About.variant] = variant;
  words[w + About.part] = 0;
  words[w + About.flags] = 0;
}

/** Not in this picture: under the ground at the tunnel, in a row so that nobody shares a place. */
export function hide(
  floats: Float32Array,
  words: Uint32Array,
  i: number,
  tunnel: readonly number[],
): void {
  place(floats, i, tunnel[0]! + (i - 12), -50, tunnel[2]!, 0, 0, 0);
  acting(floats, words, i, Act.move, 0, 0);
  words[word(i) + About.flags] = Flag.gone;
}

export function ball(floats: Float32Array, y: number): void {
  floats[Match.pos] = floats[Match.pos + 2] = 0;
  floats[Match.pos + 1] = y;
  for (let c = 0; c < 3; c++) floats[Match.vel + c] = floats[Match.spin + c] = 0;
}

/** How far somebody is who walks to `end` and would be at `raw` without stopping: speed falls off over `2 d`. */
export function stopAt(raw: number, end: number, d: number): number {
  const x = raw - (end - d);
  if (x <= 0) return raw;
  return x >= 2 * d ? end : end - d + x - (x * x) / (4 * d);
}
/** Its derivative by `raw`. */
export function stopRate(raw: number, end: number, d: number): number {
  const x = raw - (end - d);
  return x <= 0 ? 1 : x >= 2 * d ? 0 : 1 - x / (2 * d);
}

const TURN = 1.5;
/** A way along +z from (x, z0), round a corner, then along x outwards: at arc length `s`, into out as x, z, direction. */
export function corner(x: number, z0: number, z1: number, s: number, out: Float32Array): void {
  const side = Math.sign(x);
  const straight = z1 - z0 - TURN;
  const bend = (TURN * Math.PI) / 2;
  if (s <= straight) {
    out[0] = x;
    out[1] = z0 + s;
    out[2] = 0;
    out[3] = 1;
  } else if (s < straight + bend) {
    const a = (s - straight) / TURN;
    out[0] = x + side * TURN * (1 - Math.cos(a));
    out[1] = z1 - TURN + TURN * Math.sin(a);
    out[2] = side * Math.sin(a);
    out[3] = Math.cos(a);
  } else {
    out[0] = x + side * (TURN + s - straight - bend);
    out[1] = z1;
    out[2] = side;
    out[3] = 0;
  }
}
/** Arc length of that way up to where it reaches `to` along x. */
export const cornerEnd = (x: number, z0: number, z1: number, to: number): number =>
  z1 - z0 - TURN + (TURN * Math.PI) / 2 + Math.abs(to - x) - TURN;

export const PEOPLE = 25;
const STEP = 1 / 20;
/** Metres between two people, at least, where they did not start closer. */
const APART = 0.75;

/**
 * Ways from wherever people are, worked out once and then read at any time. Each step everybody heads for their
 * goal, and those who come too close are pushed apart. Positions between steps are a smooth curve through them.
 */
export interface Plan {
  /** Set these before `run`, per person. */
  readonly goal: Float32Array;
  readonly pace: Float32Array;
  readonly facing: Float32Array;
  /** Seconds until they set off. */
  readonly delay: Float32Array;
  /** Where they go after a meeting, and when they got to the first goal, or -1. `meets` 1: they wait there. */
  readonly onwards: Float32Array;
  readonly meets: Uint8Array;
  readonly arrived: Float32Array;
  run(count: number, start: Float32Array, velocity: Float32Array, yaw: Float32Array): void;
  /** Into out: x, z, vx, vz, yaw. */
  read(i: number, t: number, out: Float32Array): void;
}

const short = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function createPlan(seconds: number, wait: number): Plan {
  const steps = Math.ceil((seconds + 1) / STEP) + 1;
  const at = new Float32Array(steps * PEOPLE * 3);
  const speed = new Float32Array(PEOPLE * 2);
  const first = new Float32Array(PEOPLE * 2);
  const goal = new Float32Array(PEOPLE * 2);
  const onwards = new Float32Array(PEOPLE * 2);
  const pace = new Float32Array(PEOPLE);
  const facing = new Float32Array(PEOPLE);
  const delay = new Float32Array(PEOPLE);
  const arrived = new Float32Array(PEOPLE);
  const meets = new Uint8Array(PEOPLE);

  /** One person's wish for the next step, taken from where they are at `from` into `to`. */
  function head(i: number, k: number, from: number, to: number): void {
    const t = k * STEP;
    const x = at[from + i * 3]!;
    const z = at[from + i * 3 + 1]!;
    const onward = meets[i] === 1 && arrived[i]! >= 0 && t > arrived[i]! + wait;
    const g = onward ? onwards : goal;
    const dx = g[i * 2]! - x;
    const dz = g[i * 2 + 1]! - z;
    const far = Math.hypot(dx, dz);
    if (meets[i] === 1 && arrived[i]! < 0 && far < 0.2) arrived[i] = t;
    const want = t < delay[i]! ? 0 : Math.min(pace[i]!, far * 1.6);
    let wx = far > 1e-3 ? (dx / far) * want : 0;
    let wz = far > 1e-3 ? (dz / far) * want : 0;
    // Somebody close ahead: keep to the right.
    for (let j = 0; j < PEOPLE; j++) {
      const ox = at[from + j * 3]! - x;
      const oz = at[from + j * 3 + 1]! - z;
      const near = Math.hypot(ox, oz);
      if (j === i || near > 1.6 || ox * wx + oz * wz <= 0) continue;
      const turn = (1.6 - near) * 0.9;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const nx = wx * c - wz * s;
      wz = wx * s + wz * c;
      wx = nx;
    }
    let ax = wx - speed[i * 2]!;
    let az = wz - speed[i * 2 + 1]!;
    const pull = Math.hypot(ax, az);
    if (pull > 5 * STEP) {
      ax *= (5 * STEP) / pull;
      az *= (5 * STEP) / pull;
    }
    at[to + i * 3] = x + (speed[i * 2]! + ax) * STEP;
    at[to + i * 3 + 1] = z + (speed[i * 2 + 1]! + az) * STEP;
  }

  function part(count: number, from: number, to: number): void {
    for (let round = 0; round < 12; round++)
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++) {
          const a = to + i * 3;
          const b = to + j * 3;
          let dx = at[b]! - at[a]!;
          let dz = at[b + 1]! - at[a + 1]!;
          const d = Math.hypot(dx, dz);
          if (d >= APART) continue;
          const before = Math.hypot(
            at[from + j * 3]! - at[from + i * 3]!,
            at[from + j * 3 + 1]! - at[from + i * 3 + 1]!,
          );
          const need = Math.min(APART, before + 0.06);
          if (d >= need) continue;
          if (d < 1e-4) {
            dx = 1e-4;
            dz = 0;
          }
          const push = (need - d) / 2 / Math.max(d, 1e-4);
          at[a] = at[a]! - dx * push;
          at[a + 1] = at[a + 1]! - dz * push;
          at[b] = at[b]! + dx * push;
          at[b + 1] = at[b + 1]! + dz * push;
        }
  }

  return {
    goal,
    onwards,
    pace,
    facing,
    delay,
    meets,
    arrived,
    run(count, start, velocity, yaw) {
      arrived.fill(-1);
      for (let i = 0; i < PEOPLE; i++) {
        // Those who are not there stand far off, out of everybody's way.
        at[i * 3] = i < count ? start[i * 2]! : 1000 + i * 9;
        at[i * 3 + 1] = i < count ? start[i * 2 + 1]! : 1000;
        at[i * 3 + 2] = i < count ? yaw[i]! : 0;
        speed[i * 2] = first[i * 2] = i < count ? velocity[i * 2]! : 0;
        speed[i * 2 + 1] = first[i * 2 + 1] = i < count ? velocity[i * 2 + 1]! : 0;
      }
      for (let k = 1; k < steps; k++) {
        const from = (k - 1) * PEOPLE * 3;
        const to = k * PEOPLE * 3;
        for (let i = 0; i < PEOPLE; i++) {
          at[to + i * 3] = at[from + i * 3]!;
          at[to + i * 3 + 1] = at[from + i * 3 + 1]!;
          if (i < count) head(i, k, from, to);
        }
        part(count, from, to);
        for (let i = 0; i < count; i++) {
          const vx = (at[to + i * 3]! - at[from + i * 3]!) / STEP;
          const vz = (at[to + i * 3 + 1]! - at[from + i * 3 + 1]!) / STEP;
          speed[i * 2] = vx;
          speed[i * 2 + 1] = vz;
          const was = at[from + i * 3 + 2]!;
          const aim = Math.hypot(vx, vz) > 0.35 ? yawTo(vx, vz) : facing[i]!;
          const turn = Math.max(-5 * STEP, Math.min(5 * STEP, short(aim - was)));
          at[to + i * 3 + 2] = was + turn;
        }
      }
    },
    read(i, t, out) {
      const u = Math.max(0, Math.min(steps - 1.001, t / STEP));
      const k = Math.floor(u);
      const s = u - k;
      const b = k * PEOPLE * 3 + i * 3;
      const c = b + PEOPLE * 3;
      for (let axis = 0; axis < 2; axis++) {
        const p = at[b + axis]!;
        const q = at[c + axis]!;
        const m = k === 0 ? first[i * 2 + axis]! * STEP : (q - at[b - PEOPLE * 3 + axis]!) / 2;
        const n = k + 2 < steps ? (at[c + PEOPLE * 3 + axis]! - p) / 2 : q - p;
        const s2 = s * s;
        const s3 = s2 * s;
        out[axis] =
          (2 * s3 - 3 * s2 + 1) * p +
          (s3 - 2 * s2 + s) * m +
          (-2 * s3 + 3 * s2) * q +
          (s3 - s2) * n;
        out[2 + axis] =
          ((6 * s2 - 6 * s) * (p - q) + (3 * s2 - 4 * s + 1) * m + (3 * s2 - 2 * s) * n) / STEP;
      }
      out[4] = at[b + 2]! + short(at[c + 2]! - at[b + 2]!) * s;
    },
  };
}
