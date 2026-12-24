/**
 * What the sound hears of a match: a mood per camp and moments. Stands in for `mood.ts`: to replace it,
 * fill `Heard` from there. Pure and without allocation per call.
 */
import { CueKind, Match, Now, Phase } from "@vektor/football-wasm";
import { CUE_STRIDE, Cue } from "@vektor/shell";

export interface Heard {
  /** Home, away: 0..1. */
  tension: [number, number];
  /** -1..1. */
  joy: [number, number];
}
export interface Hearing extends Heard {
  /** Of the last call, -1 for none: the team that scored, the team that nearly did, the `Phase` to whistle. */
  goal: number;
  miss: number;
  whistle: number;
  /** A shot on its way, and for how long it still counts. */
  shot: number;
  shotLeft: number;
}

/** Start and length in seconds of each blast, per phase that begins. */
export const WHISTLES: Partial<Record<number, readonly (readonly [number, number])[]>> = {
  [Phase.kickOff]: [[0.6, 0.7]],
  [Phase.freeKick]: [[0, 0.28]],
  [Phase.penalty]: [
    [0, 0.25],
    [0.35, 0.7],
  ],
  [Phase.goal]: [[0.15, 0.9]],
  [Phase.halfTime]: [
    [0, 0.35],
    [0.55, 1.1],
  ],
  [Phase.fullTime]: [
    [0, 0.35],
    [0.55, 0.35],
    [1.1, 1.6],
  ],
};

export const createHearing = (): Hearing => ({
  tension: [0, 0],
  joy: [0, 0],
  goal: -1,
  miss: -1,
  whistle: -1,
  shot: -1,
  shotLeft: 0,
});

/** Half of the pitch's length, `HALF_LENGTH` in crates/football/src/pitch.rs. */
const LINE = 52.5;
/** The team that attacks towards the sign of x. */
const attacking = (x: number, half: number): number => (x > 0 === (half === 0) ? 0 : 1);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function near(h: Hearing, team: number): void {
  h.miss = team;
  h.shot = -1;
  h.joy[team] = Math.max(-1, h.joy[team]! - 0.25);
}

export function hear(
  h: Hearing,
  floats: Float32Array,
  words: Uint32Array,
  cues: Float32Array,
  count: number,
  dt: number,
): void {
  h.goal = h.miss = h.whistle = -1;
  if (h.shot >= 0 && (h.shotLeft -= dt) <= 0) h.shot = -1;
  const half = words[Now.half]!;
  for (let i = 0; i < count; i++) {
    const o = i * CUE_STRIDE;
    const kind = cues[o + Cue.kind]!;
    const x = cues[o + Cue.pos]!;
    const strength = cues[o + Cue.strength]!;
    if (kind === CueKind.kick) {
      const team = cues[o + Cue.seat]! < 11 ? 0 : 1;
      const side = (team === 0) === (half === 0) ? 1 : -1;
      const towards = cues[o + Cue.dir]! * side;
      const deep = LINE - x * side;
      const z = cues[o + Cue.pos + 2]! + (cues[o + Cue.dir + 2]! * deep) / Math.max(1, towards);
      if (strength > 15 && towards > 8 && deep < 32 && Math.abs(z) < 8) {
        h.shot = team;
        h.shotLeft = 2.5;
      }
    } else if (kind === CueKind.frame) {
      near(h, attacking(x, half));
    } else if (kind === CueKind.save) {
      if (h.shot >= 0) near(h, h.shot);
    } else if (kind === CueKind.phase) {
      if (WHISTLES[strength]) h.whistle = strength;
      if (strength === Phase.goal) {
        const team = attacking(x, half);
        h.goal = team;
        h.shot = -1;
        h.joy[team] = 1;
        h.joy[1 - team] = -0.8;
      } else if (h.shot >= 0 && (strength === Phase.goalKick || strength === Phase.corner)) {
        near(h, h.shot);
      }
    }
  }
  const owner = words[Now.owner]! < 22 ? words[Now.owner]! : words[Now.last]!;
  const x = floats[Match.pos]!;
  const wide = 1 - 0.4 * clamp01((Math.abs(floats[Match.pos + 2]!) - 12) / 22);
  for (let t = 0; t < 2; t++) {
    const side = (t === 0) === (half === 0) ? 1 : -1;
    const has = owner < 22 && (owner < 11 ? 0 : 1) === t ? 1 : 0.35;
    const danger = words[Now.phase] === Phase.play ? clamp01((x * side - 8) / 36) * wide * has : 0;
    // Quick to rise, slow to settle.
    const rate = danger > h.tension[t]! ? 2.5 : 0.6;
    h.tension[t] = h.tension[t]! + (danger - h.tension[t]!) * (1 - Math.exp(-rate * dt));
    h.joy[t] = h.joy[t]! * Math.exp(-dt / 18);
  }
}

/** Where a place in the world is heard from the camera: `pan` -1..1, `level` 0..1. */
export function place(
  out: { pan: number; level: number },
  eye: ArrayLike<number>,
  target: ArrayLike<number>,
  x: number,
  y: number,
  z: number,
): void {
  const fx = target[0]! - eye[0]!;
  const fz = target[2]! - eye[2]!;
  const dx = x - eye[0]!;
  const dz = z - eye[2]!;
  const far = Math.hypot(dx, y - eye[1]!, dz);
  // Right of the view, flat on the ground.
  const side = (dz * fx - dx * fz) / (Math.hypot(fx, fz) || 1);
  out.pan = Math.max(-1, Math.min(1, (1.6 * side) / (far || 1)));
  out.level = Math.max(0.2, Math.min(1, 70 / (20 + far)));
}
