/**
 * The moments the sound reacts to: from the mood's last stir (the same the stands jump to) and the match's cues.
 * Pure and without allocation per call.
 */
import { CueKind, Phase } from "@vektor/football-wasm";
import { CUE_STRIDE, Cue } from "@vektor/shell";
import type { Stir, StirKind } from "../mood";

export interface Hearing {
  /** Of the last call, -1 for none: the team that scored, the team that nearly did, the `Phase` to whistle. */
  goal: number;
  miss: number;
  whistle: number;
  /** Half or full time began. */
  interval: boolean;
  /** The match blows its own whistle: the phases no longer do. */
  referee: boolean;
  stir: StirKind;
  since: number;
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
  goal: -1,
  miss: -1,
  whistle: -1,
  interval: false,
  referee: false,
  stir: "none",
  since: 99,
});

/** As which phase a whistle of 1, 2 or 3 blasts sounds. */
const BLASTS = [Phase.freeKick, Phase.halfTime, Phase.fullTime] as const;

export function hear(h: Hearing, stir: Stir, cues: Float32Array, count: number): void {
  h.goal = h.miss = h.whistle = -1;
  h.interval = false;
  if (stir.since < 1 && (stir.kind !== h.stir || stir.since < h.since)) {
    if (stir.kind === "goal") h.goal = stir.camp;
    // Who is glad of a save or a miss defended.
    else if ((stir.kind === "save" || stir.kind === "near") && stir.camp < 2)
      h.miss = 1 - stir.camp;
  }
  h.stir = stir.kind;
  h.since = stir.since;
  for (let i = 0; i < count; i++) {
    const o = i * CUE_STRIDE;
    const kind = cues[o + Cue.kind]!;
    const strength = cues[o + Cue.strength]!;
    if (kind === CueKind.whistle) {
      h.referee = true;
      h.whistle = BLASTS[Math.max(0, Math.min(2, Math.round(strength) - 1))]!;
    } else if (kind === CueKind.phase) {
      if (!h.referee && WHISTLES[strength]) h.whistle = strength;
      h.interval ||= strength === Phase.halfTime || strength === Phase.fullTime;
    }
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
