/** The match as it is shown, turned into marks on the grass and spray. */
import { type Effects, ParticleKind, type Turf, TurfMark } from "@vektor/engine";
import {
  About,
  Act,
  Body,
  Flag,
  Match,
  Now,
  PLAYER_FLOATS,
  PLAYER_WORDS,
  PLAYERS,
} from "@vektor/football-wasm";
import type { Seen } from "../part";

const PRESSES = 1500;
const TEARS = 160;
const SLIDES = 14;
/** Kind, both ends, radius, strength. */
const MARK = 7;
const DRAIN = 150;
/** Just inside the lines' outside. */
const EDGE_X = 51.9;
const EDGE_Z = 33.4;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export function createTraces(
  turf: Pick<Turf, "mark">,
  effects: Pick<Effects, "emit">,
  seen: Pick<Seen, "floats" | "words" | "replay">,
): {
  /** `wet`, `snow` 0..1. No allocation. */
  update(dt: number, wet: number, snow: number): void;
  /** Marks a match has left by `clock` seconds (0..5400), for a picture that begins in the middle. Deterministic. */
  before(clock: number): void;
} {
  /** Per player: the last place, the way since the last step, the last `meetIn`. */
  const lastX = new Float32Array(PLAYERS);
  const lastZ = new Float32Array(PLAYERS);
  const way = new Float32Array(PLAYERS);
  const meet = new Float32Array(PLAYERS);
  const known = new Uint8Array(PLAYERS);
  const moving = new Uint8Array(PLAYERS);
  const foot = new Uint8Array(PLAYERS);
  /** x, z, vertical speed. */
  const ball = new Float32Array(3);
  let ballKnown = false;
  let ballHigh = false;
  let replayed = seen.replay;

  const queue = new Float32Array((PRESSES + TEARS + SLIDES) * MARK);
  let queued = 0;
  let drained = 0;
  let seed = 0;

  // Of this frame.
  let marking = true;
  let damp = false;
  let snowed = 0;
  let rain = false;

  /** A foot along `yaw` at `side` metres right of the way (dx, dz). */
  function print(
    x: number,
    z: number,
    dx: number,
    dz: number,
    yaw: number,
    side: number,
    strength: number,
    tear: number,
  ) {
    if (!marking) return;
    const cx = x - dz * side;
    const cz = z + dx * side;
    const ax = -Math.sin(yaw);
    const az = -Math.cos(yaw);
    turf.mark(
      TurfMark.press,
      cx - ax * 0.12,
      cz - az * 0.12,
      cx + ax * 0.12,
      cz + az * 0.12,
      0.05,
      strength,
    );
    if (damp) {
      turf.mark(
        TurfMark.sweep,
        cx - ax * 0.12,
        cz - az * 0.12,
        cx + ax * 0.12,
        cz + az * 0.12,
        0.05,
        snowed > 0 ? 0.8 : 0.35,
      );
    }
    if (tear > 0) {
      turf.mark(
        TurfMark.tear,
        cx - ax * 0.06,
        cz - az * 0.06,
        cx + ax * 0.06,
        cz + az * 0.06,
        0.04,
        tear,
      );
    }
  }

  /** `amount` of rain water; in snow a tenth of it as powder, if this event throws any. */
  function spray(x: number, z: number, vx: number, vz: number, amount: number, powder: boolean) {
    if (rain) effects.emit(ParticleKind.splash, x, 0.05, z, vx * 0.3, 1.2, vz * 0.3, amount);
    else if (snowed > 0 && powder) {
      effects.emit(ParticleKind.smoke, x, 0.05, z, vx * 0.3, 1.2, vz * 0.3, amount / 10);
    }
  }

  function player(i: number, dt: number) {
    const { floats, words } = seen;
    const f = Match.players + i * PLAYER_FLOATS;
    const w = Now.players + i * PLAYER_WORDS;
    if (words[w + About.flags]! & Flag.gone) {
      known[i] = 0;
      return;
    }
    const x = floats[f + Body.pos]!;
    const y = floats[f + Body.pos + 1]!;
    const z = floats[f + Body.pos + 2]!;
    const vx = floats[f + Body.vel]!;
    const vz = floats[f + Body.vel + 2]!;
    const speed = Math.hypot(vx, vz);
    const act = words[w + About.act]!;
    const meetIn = floats[f + Body.meetIn]!;
    const px = lastX[i]!;
    const pz = lastZ[i]!;
    const moved = Math.hypot(x - px, z - pz);
    const had = known[i] !== 0;
    const before = meet[i]!;
    lastX[i] = x;
    lastZ[i] = z;
    meet[i] = meetIn;
    known[i] = 1;
    if (!had || moved > 1.5) {
      way[i] = 0;
      moving[i] = 0;
      return;
    }

    const kick = act === Act.shoot || act === Act.loft;
    if ((kick || act === Act.slide) && before > 0 && meetIn <= 0) {
      const mx = floats[f + Body.meetAt]!;
      const mz = floats[f + Body.meetAt + 2]!;
      const hash = Math.sin(mx * 12.9898 + mz * 78.233) * 43758.5453;
      if (marking && (!kick || hash - Math.floor(hash) < 0.5)) {
        const yaw = floats[f + Body.yaw]!;
        const ax = -Math.sin(yaw) * 0.075;
        const az = -Math.cos(yaw) * 0.075;
        turf.mark(TurfMark.tear, mx - ax, mz - az, mx + ax, mz + az, 0.05, 0.7);
      }
      if (kick && !rain) spray(mx, mz, vx, vz, 14, true);
    }

    const slides = act === Act.slide && floats[f + Body.since]! > 0.1 && speed > 1;
    if (slides || act === Act.fall || (act === Act.dive && y < 0.1)) {
      moving[i] = 0;
      way[i] = 0;
      if (moved < 0.005) return;
      if (marking) {
        turf.mark(TurfMark.tear, px, pz, x, z, 0.2, slides ? 0.55 : 0.25);
        turf.mark(TurfMark.press, px, pz, x, z, 0.35, 1);
        turf.mark(TurfMark.sweep, px, pz, x, z, 0.35, 1);
      }
      spray(x, z, vx, vz, 160 * dt, true);
      return;
    }
    if (y >= 0.05) return;

    const yaw = floats[f + Body.yaw]!;
    const dx = speed > 0.2 ? vx / speed : -Math.sin(yaw);
    const dz = speed > 0.2 ? vz / speed : -Math.cos(yaw);
    const strength = 0.55 + 0.35 * clamp(speed / 8, 0, 1);
    if (speed < 0.2) {
      if (moving[i]) {
        print(x, z, dx, dz, yaw, -0.09, strength, 0);
        print(x, z, dx, dz, yaw, 0.09, strength, 0);
      }
      moving[i] = 0;
      way[i] = 0;
      return;
    }
    if (speed > 0.5) moving[i] = 1;
    way[i] = way[i]! + moved;
    const step = 0.7 + 1.2 * clamp((speed - 1.5) / 6.5, 0, 1);
    if (way[i]! < step) return;
    way[i] = way[i]! % step;
    foot[i] = foot[i]! ^ 1;
    const push = Math.hypot(floats[f + Body.push]!, floats[f + Body.push + 2]!);
    const tear = push > 7 ? 0.25 + 0.25 * clamp((push - 7) / 8, 0, 1) : 0;
    print(x, z, dx, dz, yaw, foot[i] ? 0.09 : -0.09, strength, tear);
    if (speed > 5) spray(x, z, vx, vz, 4, false);
  }

  function roll(dt: number) {
    const { floats } = seen;
    const x = floats[Match.pos]!;
    const y = floats[Match.pos + 1]!;
    const z = floats[Match.pos + 2]!;
    const vx = floats[Match.vel]!;
    const vz = floats[Match.vel + 2]!;
    const speed = Math.hypot(vx, vz);
    const px = ball[0]!;
    const pz = ball[1]!;
    const fall = ball[2]!;
    const had = ballKnown;
    ball[0] = x;
    ball[1] = z;
    ball[2] = floats[Match.vel + 1]!;
    ballKnown = true;
    if (!had || Math.hypot(x - px, z - pz) > 2.5) {
      ballHigh = y > 0.25;
      return;
    }
    if (y > 0.25) ballHigh = true;
    if (y >= 0.13) return;
    if (speed > 0.5 && marking) {
      turf.mark(TurfMark.press, px, pz, x, z, 0.05, 0.4);
      if (damp) turf.mark(TurfMark.sweep, px, pz, x, z, 0.06, Math.min(1, 0.4 + snowed));
    }
    if (speed > 6) spray(x, z, vx, vz, (40 * dt * speed) / 10, false);
    if (ballHigh && fall < -4) {
      if (marking) turf.mark(TurfMark.press, x, z, x, z, 0.12, 1);
      spray(x, z, vx, vz, 14, true);
    }
    ballHigh = false;
  }

  /** 0..1, mulberry32. */
  function random() {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A mark of `length` somewhere, more often before the goals and in the middle. */
  function lay(kind: number, length: number, radius: number, strength: number) {
    const where = random();
    let x: number;
    let z: number;
    if (where < 0.35) {
      x = (random() < 0.5 ? -1 : 1) * (52 - 14 * random() * random());
      z = (random() + random() - 1) * 10;
    } else if (where < 0.65) {
      x = (random() + random() - 1) * 20;
      z = (random() + random() - 1) * 18;
    } else {
      x = (random() * 2 - 1) * EDGE_X;
      z = (random() * 2 - 1) * EDGE_Z;
    }
    const a = random() * Math.PI * 2;
    const hx = (Math.cos(a) * length) / 2;
    const hz = (Math.sin(a) * length) / 2;
    const at = queued * MARK;
    queue[at] = kind;
    queue[at + 1] = clamp(x - hx, -EDGE_X, EDGE_X);
    queue[at + 2] = clamp(z - hz, -EDGE_Z, EDGE_Z);
    queue[at + 3] = clamp(x + hx, -EDGE_X, EDGE_X);
    queue[at + 4] = clamp(z + hz, -EDGE_Z, EDGE_Z);
    queue[at + 5] = radius;
    queue[at + 6] = strength;
    queued++;
  }

  return {
    update(dt, wet, snow) {
      if (seen.replay !== replayed) {
        replayed = seen.replay;
        known.fill(0);
        ballKnown = false;
      }
      marking = !seen.replay;
      damp = wet > 0 || snow > 0;
      snowed = snow;
      rain = wet > 0.5 && snow === 0;
      if (marking) {
        const end = Math.min(queued, drained + DRAIN);
        for (; drained < end; drained++) {
          const at = drained * MARK;
          turf.mark(
            queue[at] as Parameters<Turf["mark"]>[0],
            queue[at + 1]!,
            queue[at + 2]!,
            queue[at + 3]!,
            queue[at + 4]!,
            queue[at + 5]!,
            queue[at + 6]!,
          );
        }
      }
      for (let i = 0; i < PLAYERS; i++) player(i, dt);
      roll(dt);
    },
    before(clock) {
      const share = clamp(clock / 5400, 0, 1);
      queued = 0;
      drained = 0;
      seed = 1;
      for (let i = Math.round(PRESSES * share); i > 0; i--) {
        lay(TurfMark.press, 0.24, 0.05, 0.55 + 0.35 * random());
      }
      for (let i = Math.round(TEARS * share); i > 0; i--) {
        lay(TurfMark.tear, 0.12, 0.05 + 0.04 * random(), 0.3 + 0.4 * random());
      }
      for (let i = Math.round(SLIDES * share); i > 0; i--) {
        lay(TurfMark.tear, 1.5 + 1.5 * random(), 0.2, 0.55);
      }
    },
  };
}
