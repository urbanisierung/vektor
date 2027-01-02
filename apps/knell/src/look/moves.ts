/** Attitudes, and how one becomes the other. A blow has four: ready, wound up, through the middle, and where it ends. */
import { mixPose, P, type Pose, pose } from "./rig";

export interface Stroke {
  up: Pose;
  mid: Pose;
  down: Pose;
  /** Where the weight carries it. */
  after: Pose;
}
const { min, max } = Math;
export const clamp = (v: number): number => max(0, min(1, v));
export const smooth = (v: number): number => {
  const t = clamp(v);
  return t * t * (3 - 2 * t);
};
const between = pose();

/** The founder's hammer, and everybody's tools that are held the same way. */
export const EASE = pose();
/** On guard: lower, a foot ahead, the head of the tool in front. */
export const GUARD = pose({ hipY: -0.075, yaw: -0.3, hipYaw: -0.12, headYaw: 0.3, pitch: 0.12, gripX: -0.2, gripY: -0.4, gripZ: 0.24, aimX: 0.42, aimY: 0.62, aimZ: 0.66, footLX: 0.05, footLZ: 0.24, footRX: -0.07, footRZ: -0.22, elbow: 0.2 }); // prettier-ignore

export const STROKES = {
  /** From the right to the left. */
  light: {
    up: pose({ hipY: -0.1, hipYaw: -0.45, yaw: -0.75, headYaw: 0.8, pitch: 0.05, roll: 0.08, gripX: -0.3, gripY: -0.1, gripZ: 0.06, aimX: -0.35, aimY: 0.62, aimZ: -0.7, footLX: 0.04, footLZ: 0.26, footRX: -0.1, footRZ: -0.28, elbow: 0.5 }), // prettier-ignore
    mid: pose({ hipY: -0.13, hipYaw: 0, yaw: 0, headYaw: 0.1, pitch: 0.16, gripX: -0.18, gripY: -0.24, gripZ: 0.36, aimX: -0.6, aimY: 0.1, aimZ: 0.8, footLX: 0.05, footLZ: 0.34, footRX: -0.08, footRZ: -0.3 }), // prettier-ignore
    down: pose({ hipY: -0.13, hipYaw: 0.3, yaw: 0.5, headYaw: -0.45, pitch: 0.18, gripX: 0.02, gripY: -0.3, gripZ: 0.38, aimX: 0.62, aimY: -0.12, aimZ: 0.78, footLX: 0.05, footLZ: 0.36, footRX: -0.08, footRZ: -0.3 }), // prettier-ignore
    after: pose({ hipY: -0.11, hipYaw: 0.45, yaw: 0.8, headYaw: -0.75, pitch: 0.12, roll: -0.08, gripX: 0.12, gripY: -0.24, gripZ: 0.3, aimX: 0.96, aimY: 0.24, aimZ: -0.1, footLX: 0.05, footLZ: 0.36, footRX: -0.06, footRZ: -0.22 }), // prettier-ignore
  },
  /** And back again. */
  back: {
    up: pose({ hipY: -0.11, hipYaw: 0.42, yaw: 0.8, headYaw: -0.75, pitch: 0.1, roll: -0.08, gripX: 0.1, gripY: -0.12, gripZ: 0.24, aimX: 0.62, aimY: 0.62, aimZ: -0.45, footLX: 0.05, footLZ: 0.2, footRX: -0.08, footRZ: -0.1 }), // prettier-ignore
    mid: pose({ hipY: -0.13, hipYaw: 0.05, yaw: 0.1, pitch: 0.16, gripX: -0.05, gripY: -0.22, gripZ: 0.4, aimX: 0.55, aimY: 0.08, aimZ: 0.82, footLX: 0.05, footLZ: 0.1, footRX: -0.1, footRZ: 0.26 }), // prettier-ignore
    down: pose({ hipY: -0.13, hipYaw: -0.3, yaw: -0.4, headYaw: 0.4, pitch: 0.18, gripX: -0.24, gripY: -0.28, gripZ: 0.34, aimX: -0.6, aimY: -0.12, aimZ: 0.78, footLX: 0.05, footLZ: 0, footRX: -0.1, footRZ: 0.3 }), // prettier-ignore
    after: pose({ hipY: -0.1, hipYaw: -0.42, yaw: -0.7, headYaw: 0.75, pitch: 0.12, roll: 0.06, gripX: -0.34, gripY: -0.25, gripZ: 0.2, aimX: -0.95, aimY: 0.2, aimZ: 0.05, footLX: 0.05, footLZ: 0, footRX: -0.1, footRZ: 0.3 }), // prettier-ignore
  },
  /** Over the head and into the ground. */
  slam: {
    up: pose({ hipY: 0.03, hipZ: -0.06, hipPitch: -0.08, yaw: -0.2, headYaw: 0.15, pitch: -0.34, headPitch: 0.24, gripX: -0.1, gripY: 0.27, gripZ: 0.04, aimX: 0.05, aimY: 0.45, aimZ: -0.9, footLX: 0.04, footLZ: 0.24, footRX: -0.1, footRZ: -0.24, footRP: 0.35, footRY: 0.03, elbow: 0.5 }), // prettier-ignore
    mid: pose({ hipY: -0.05, pitch: 0.05, gripX: -0.06, gripY: 0.16, gripZ: 0.4, aimX: 0, aimY: 0.85, aimZ: 0.5, footLX: 0.05, footLZ: 0.36, footRX: -0.1, footRZ: -0.24, elbow: 0.3 }), // prettier-ignore
    down: pose({ hipY: -0.24, hipZ: 0.05, hipPitch: 0.2, pitch: 0.62, headPitch: -0.42, gripX: -0.05, gripY: -0.38, gripZ: 0.42, aimX: 0, aimY: -0.22, aimZ: 0.97, footLX: 0.06, footLZ: 0.42, footRX: -0.1, footRZ: -0.36, footRP: 0.4, footRY: 0.05, elbow: 0.1 }), // prettier-ignore
    after: pose({ hipY: -0.27, hipZ: 0.05, hipPitch: 0.22, pitch: 0.68, headPitch: -0.38, gripX: -0.05, gripY: -0.42, gripZ: 0.38, aimX: 0, aimY: -0.24, aimZ: 0.97, footLX: 0.06, footLZ: 0.42, footRX: -0.1, footRZ: -0.36, footRP: 0.4, footRY: 0.05, elbow: 0.1 }), // prettier-ignore
  },
  /** A short upward tap with the head: meant to meet, not to hurt. */
  tap: {
    up: pose({ hipY: -0.12, yaw: -0.25, hipYaw: -0.1, headYaw: 0.25, pitch: 0.15, gripX: -0.18, gripY: -0.4, gripZ: 0.2, aimX: 0.3, aimY: 0.1, aimZ: 0.95, hold: 0.42, footLZ: 0.24, footRZ: -0.24 }), // prettier-ignore
    mid: pose({ hipY: -0.1, yaw: 0, pitch: 0.02, gripX: -0.12, gripY: -0.25, gripZ: 0.4, aimX: 0.12, aimY: 0.7, aimZ: 0.7, hold: 0.42, footLZ: 0.32, footRZ: -0.26 }), // prettier-ignore
    down: pose({ hipY: -0.06, yaw: 0.2, headYaw: -0.15, pitch: -0.1, gripX: -0.05, gripY: -0.05, gripZ: 0.44, aimX: 0.1, aimY: 0.94, aimZ: 0.32, hold: 0.42, footLZ: 0.34, footRZ: -0.26, footRP: 0.3, footRY: 0.03 }), // prettier-ignore
    after: pose({ hipY: -0.05, yaw: 0.26, headYaw: -0.2, pitch: -0.12, gripX: -0.05, gripY: 0, gripZ: 0.4, aimX: 0.05, aimY: 1, aimZ: 0.05, hold: 0.42, footLZ: 0.34, footRZ: -0.26, footRP: 0.3, footRY: 0.03 }), // prettier-ignore
  },
  thrust: {
    up: pose({ hipY: -0.14, hipZ: -0.12, hipYaw: -0.5, yaw: -0.6, headYaw: 0.9, pitch: 0.1, gripX: -0.32, gripY: -0.24, gripZ: -0.16, aimX: 0.5, aimY: 0.02, aimZ: 0.85, hold: 0.4, footLX: 0.04, footLZ: 0.3, footRX: -0.1, footRZ: -0.3 }), // prettier-ignore
    mid: pose({ hipY: -0.16, hipYaw: -0.2, yaw: -0.2, headYaw: 0.3, pitch: 0.2, gripX: -0.24, gripY: -0.26, gripZ: 0.16, aimX: 0.2, aimY: 0.02, aimZ: 0.98, hold: 0.4, footLZ: 0.44, footRZ: -0.36 }), // prettier-ignore
    down: pose({ hipY: -0.2, hipZ: 0.12, hipYaw: 0.15, yaw: 0.35, headYaw: -0.35, pitch: 0.3, headPitch: -0.2, gripX: -0.16, gripY: -0.18, gripZ: 0.52, aimX: -0.1, aimY: 0, aimZ: 1, hold: 0.1, footLZ: 0.52, footRZ: -0.4, footRP: 0.4, footRY: 0.05 }), // prettier-ignore
    after: pose({ hipY: -0.21, hipZ: 0.13, hipYaw: 0.18, yaw: 0.4, headYaw: -0.38, pitch: 0.33, headPitch: -0.2, gripX: -0.16, gripY: -0.2, gripZ: 0.5, aimX: -0.12, aimY: -0.06, aimZ: 1, hold: 0.1, footLZ: 0.52, footRZ: -0.4, footRP: 0.4, footRY: 0.05 }), // prettier-ignore
  },
  /** All the way round. The turn itself is made by whoever plays it. */
  sweep: {
    up: pose({ hipY: -0.2, hipYaw: -0.7, yaw: -0.85, headYaw: 0.9, pitch: 0.2, gripX: -0.36, gripY: -0.32, gripZ: 0.02, aimX: -0.75, aimY: 0.1, aimZ: -0.65, footLX: 0.12, footLZ: 0.2, footRX: -0.16, footRZ: -0.2, elbow: 0.5 }), // prettier-ignore
    mid: pose({ hipY: -0.22, hipYaw: 0, yaw: 0, pitch: 0.22, gripX: -0.12, gripY: -0.34, gripZ: 0.42, aimX: -0.25, aimY: 0, aimZ: 0.97, footLX: 0.14, footLZ: 0.1, footRX: -0.18, footRZ: -0.1 }), // prettier-ignore
    down: pose({ hipY: -0.2, hipYaw: 0.4, yaw: 0.6, headYaw: -0.6, pitch: 0.2, gripX: 0.05, gripY: -0.32, gripZ: 0.38, aimX: 0.6, aimY: 0, aimZ: 0.8, footLX: 0.14, footLZ: 0.1, footRX: -0.18, footRZ: -0.1 }), // prettier-ignore
    after: pose({ hipY: -0.18, hipYaw: 0.6, yaw: 0.9, headYaw: -0.8, pitch: 0.16, gripX: 0.14, gripY: -0.3, gripZ: 0.3, aimX: 0.95, aimY: 0.05, aimZ: 0.1, footLX: 0.14, footLZ: 0.1, footRX: -0.18, footRZ: -0.1 }), // prettier-ignore
  },
  /** Crouches, and comes flying with the tool ahead. */
  leap: {
    up: pose({ hipY: -0.34, hipZ: -0.1, hipPitch: 0.15, pitch: 0.4, headPitch: -0.45, yaw: -0.4, headYaw: 0.3, gripX: -0.3, gripY: -0.2, gripZ: -0.05, aimX: 0.1, aimY: 0.5, aimZ: -0.8, footLZ: 0.2, footRZ: -0.24, footRP: 0.5, footRY: 0.07, elbow: 0.5 }), // prettier-ignore
    mid: pose({ hipY: 0.05, pitch: 0.1, gripX: -0.12, gripY: 0.18, gripZ: 0.35, aimX: 0, aimY: 0.8, aimZ: 0.5, footLZ: 0.45, footLY: 0.25, footRZ: -0.3, footRY: 0.18, footRP: 0.8 }), // prettier-ignore
    down: pose({ hipY: -0.24, hipZ: 0.05, pitch: 0.5, headPitch: -0.35, gripX: -0.08, gripY: -0.3, gripZ: 0.45, aimX: 0, aimY: -0.15, aimZ: 1, footLZ: 0.42, footRZ: -0.4, footRP: 0.6, footRY: 0.08 }), // prettier-ignore
    after: pose({ hipY: -0.3, hipZ: 0.05, pitch: 0.55, headPitch: -0.35, gripX: -0.08, gripY: -0.36, gripZ: 0.42, aimX: 0, aimY: -0.2, aimZ: 1, footLZ: 0.42, footRZ: -0.4, footRP: 0.6, footRY: 0.08 }), // prettier-ignore
  },
  /** With the shoulder first. */
  charge: {
    up: pose({ hipY: -0.18, hipZ: -0.14, hipYaw: -0.4, yaw: -0.5, headYaw: 0.8, pitch: 0.12, gripX: -0.3, gripY: -0.3, gripZ: 0.05, aimX: 0.3, aimY: 0.85, aimZ: -0.2, footLZ: 0.24, footRZ: -0.34 }), // prettier-ignore
    mid: pose({ hipY: -0.18, hipPitch: 0.15, hipYaw: -0.4, yaw: -0.5, headYaw: 0.7, pitch: 0.42, headPitch: -0.25, gripX: -0.25, gripY: -0.3, gripZ: 0.2, aimX: 0.4, aimY: 0.85, aimZ: 0.1, footLZ: 0.4, footRZ: -0.4, footRP: 0.6, footRY: 0.09 }), // prettier-ignore
    down: pose({ hipY: -0.16, hipPitch: 0.15, hipYaw: -0.3, yaw: -0.35, headYaw: 0.5, pitch: 0.45, headPitch: -0.3, gripX: -0.2, gripY: -0.24, gripZ: 0.3, aimX: 0.45, aimY: 0.8, aimZ: 0.3, footLZ: 0.45, footRZ: -0.4, footRP: 0.6, footRY: 0.09 }), // prettier-ignore
    after: pose({ hipY: -0.16, hipPitch: 0.1, yaw: -0.2, headYaw: 0.2, pitch: 0.4, headPitch: -0.3, gripX: -0.2, gripY: -0.3, gripZ: 0.3, aimX: 0.45, aimY: 0.8, aimZ: 0.3, footLZ: 0.35, footRZ: -0.3 }), // prettier-ignore
  },
  /** Lifts the tool high and strikes the ground with its foot, or its own bell with it. */
  ring: {
    up: pose({ hipY: 0.03, pitch: -0.26, headPitch: -0.2, gripX: -0.12, gripY: 0.16, gripZ: 0.28, aimX: 0.05, aimY: 1, aimZ: -0.1, hold: 0.26, footLZ: 0.1, footRZ: -0.1, elbow: 0.6 }), // prettier-ignore
    mid: pose({ hipY: -0.05, pitch: 0, gripX: -0.12, gripY: -0.1, gripZ: 0.34, aimX: 0.05, aimY: 1, aimZ: 0.1, hold: 0.26 }), // prettier-ignore
    down: pose({ hipY: -0.26, hipPitch: 0.1, pitch: 0.4, headPitch: -0.1, gripX: -0.1, gripY: -0.42, gripZ: 0.36, aimX: 0.04, aimY: 1, aimZ: 0.25, hold: 0.26, footLZ: 0.18, footRZ: -0.2 }), // prettier-ignore
    after: pose({ hipY: -0.28, hipPitch: 0.1, pitch: 0.44, headPitch: -0.12, gripX: -0.1, gripY: -0.42, gripZ: 0.36, aimX: 0.04, aimY: 1, aimZ: 0.25, hold: 0.26, footLZ: 0.18, footRZ: -0.2 }), // prettier-ignore
  },
  /** Beats time in the air, both arms wide. */
  cast: {
    up: pose({ hipY: 0.02, pitch: -0.2, headPitch: -0.1, gripX: -0.42, gripY: 0.14, gripZ: 0.12, aimX: -0.25, aimY: 0.95, aimZ: 0.1, free: 1, leftX: 0.44, leftY: 0.12, leftZ: 0.16, elbow: 0.6 }), // prettier-ignore
    mid: pose({ hipY: -0.03, pitch: 0, gripX: -0.3, gripY: 0.05, gripZ: 0.38, aimX: -0.1, aimY: 0.8, aimZ: 0.6, free: 1, leftX: 0.32, leftY: 0.02, leftZ: 0.4 }), // prettier-ignore
    down: pose({ hipY: -0.1, pitch: 0.26, headPitch: -0.2, gripX: -0.22, gripY: -0.18, gripZ: 0.46, aimX: 0, aimY: 0.3, aimZ: 0.95, free: 1, leftX: 0.24, leftY: -0.2, leftZ: 0.48, footLZ: 0.24, footRZ: -0.18 }), // prettier-ignore
    after: pose({ hipY: -0.11, pitch: 0.28, headPitch: -0.2, gripX: -0.24, gripY: -0.24, gripZ: 0.44, aimX: -0.05, aimY: 0.2, aimZ: 0.98, free: 1, leftX: 0.28, leftY: -0.26, leftZ: 0.44, footLZ: 0.24, footRZ: -0.18 }), // prettier-ignore
  },
  /** Waits with the hammer upright before the body. */
  guard: {
    up: pose({ hipY: -0.12, yaw: -0.15, headYaw: 0.15, pitch: 0.02, gripX: -0.08, gripY: -0.3, gripZ: 0.4, aimX: 0.05, aimY: 1, aimZ: 0.05, hold: 0.36, footLZ: 0.24, footRZ: -0.26, elbow: 0.4 }), // prettier-ignore
    mid: pose({ hipY: -0.12, gripX: -0.08, gripY: -0.3, gripZ: 0.42, aimX: 0.05, aimY: 1, aimZ: 0.1, hold: 0.36, footLZ: 0.24, footRZ: -0.26, elbow: 0.4 }), // prettier-ignore
    down: pose({ hipY: -0.1, gripX: -0.08, gripY: -0.34, gripZ: 0.36, aimX: 0.1, aimY: 1, aimZ: 0.1, hold: 0.36, footLZ: 0.24, footRZ: -0.26, elbow: 0.3 }), // prettier-ignore
    after: pose({ hipY: -0.08, gripX: -0.1, gripY: -0.36, gripZ: 0.32, aimX: 0.2, aimY: 0.95, aimZ: 0.2, hold: 0.36, footLZ: 0.24, footRZ: -0.26 }), // prettier-ignore
  },
} satisfies Record<string, Stroke>;

export const STANCES = {
  low: pose({ hipY: -0.36, hipPitch: 0.35, pitch: 0.55, headPitch: -0.6, yaw: -0.3, gripX: -0.24, gripY: -0.42, gripZ: 0.12, aimX: 0.5, aimY: 0.2, aimZ: 0.6, footLZ: 0.36, footRZ: -0.36, footRP: 0.6, footRY: 0.08 }), // prettier-ignore
  drink: pose({ pitch: -0.12, headPitch: -0.42, free: 1, leftX: 0.02, leftY: 0.13, leftZ: 0.2, gripX: -0.3, gripY: -0.5, gripZ: 0.1, aimX: 0.1, aimY: -0.3, aimZ: 0.9, elbow: 0.7 }), // prettier-ignore
  reach: pose({ hipY: -0.05, pitch: 0.18, headPitch: 0.05, yaw: -0.25, headYaw: 0.2, free: 1, leftX: 0.12, leftY: -0.18, leftZ: 0.5, footLZ: 0.24, footRZ: -0.14 }), // prettier-ignore
  ringing: pose({ hipY: 0, pitch: -0.08, headPitch: -0.12, free: 1, leftX: 0.16, leftY: 0.16, leftZ: 0.42, gripX: -0.32, gripY: -0.38, gripZ: 0.16, aimX: -0.1, aimY: 0.8, aimZ: 0.6 }), // prettier-ignore
  hurt: pose({ hipY: -0.1, hipZ: -0.1, hipPitch: -0.12, pitch: -0.3, roll: 0.16, yaw: 0.3, headPitch: 0.4, gripX: -0.42, gripY: -0.32, gripZ: 0.12, aimX: -0.5, aimY: 0.3, aimZ: 0.7, free: 1, leftX: 0.42, leftY: -0.2, leftZ: 0.26, footLZ: 0.22, footRZ: -0.34, elbow: 0.6 }), // prettier-ignore
  /** Head down, rocking: for those whose bell has been hushed. */
  hushed: pose({ hipY: -0.2, hipPitch: 0.12, pitch: 0.52, headPitch: 0.42, roll: 0.06, gripX: -0.26, gripY: -0.55, gripZ: 0.26, aimX: 0.15, aimY: -0.5, aimZ: 0.85, free: 1, leftX: 0.26, leftY: -0.56, leftZ: 0.24, footLX: 0.1, footLZ: 0.16, footRX: -0.1, footRZ: -0.18 }), // prettier-ignore
  knees: pose({ hipY: -0.5, hipZ: -0.06, pitch: 0.36, headPitch: 0.5, gripX: -0.3, gripY: -0.6, gripZ: 0.2, aimX: 0.2, aimY: -0.4, aimZ: 0.9, free: 1, leftX: 0.3, leftY: -0.62, leftZ: 0.14, footLZ: -0.36, footLP: 1.2, footLY: 0.08, footRZ: -0.4, footRP: 1.2, footRY: 0.08 }), // prettier-ignore
  down: pose({ hipY: -0.8, hipZ: 0.12, hipPitch: 1.25, pitch: 0.2, headPitch: -0.1, headYaw: 0.7, gripX: -0.42, gripY: 0.1, gripZ: 0.12, aimX: -0.4, aimY: 0.9, aimZ: 0.1, free: 1, leftX: 0.4, leftY: 0.12, leftZ: 0.1, footLX: 0.08, footLZ: -0.72, footLP: 1.4, footLY: 0.05, footRX: -0.12, footRZ: -0.68, footRP: 1.4, footRY: 0.05, elbow: 0.9 }), // prettier-ignore
  sit: pose({ hipY: -0.62, hipPitch: -0.1, pitch: 0.42, headPitch: 0.1, gripX: -0.32, gripY: -0.42, gripZ: 0.2, aimX: -0.35, aimY: 0.94, aimZ: 0.1, free: 1, leftX: 0.16, leftY: -0.42, leftZ: 0.44, footLX: 0.08, footLZ: 0.46, footRX: -0.12, footRZ: 0.36, elbow: 0.5 }), // prettier-ignore
} as const;

/** `k` 0 ready to 1 wound up; the last bit is a held breath. */
export function windUp(out: Pose, ready: Pose, s: Stroke, k: number): void {
  out.set(ready);
  const t = clamp(k);
  // Slowly off, quickly there, and it leans on a little further.
  mixPose(out, s.up, smooth(t * 1.12) * (1 + 0.05 * t));
}
/** `k` 0 wound up to 1 where it lands: faster and faster. */
export function stroke(out: Pose, s: Stroke, k: number): void {
  const t = clamp(k) ** 1.6;
  if (t < 0.55) {
    out.set(s.up);
    mixPose(out, s.mid, t / 0.55);
  } else {
    out.set(s.mid);
    mixPose(out, s.down, (t - 0.55) / 0.45);
  }
}
/** `k` 0 just landed to 1 ready again: carried on, held, let go. */
export function settle(out: Pose, s: Stroke, ready: Pose, k: number): void {
  out.set(s.down);
  mixPose(out, s.after, 1 - (1 - clamp(k / 0.22)) ** 3);
  if (k > 0.42) mixPose(out, ready, smooth((k - 0.42) / 0.58));
}
/** Feet and hips of somebody who walks: `phase` in cycles, (fx, fz) the way in the body's space, `long` metres a cycle. */
export function gait(
  out: Pose,
  phase: number,
  fx: number,
  fz: number,
  long: number,
  run: number,
  lift: number,
  much: number,
): void {
  // prettier-ignore
  const stand = 0.6 - 0.22 * run;
  const reach = stand * long * 0.5;
  between.set(out);
  for (const left of [0, 1]) {
    const p = (((phase + left * 0.5) % 1) + 1) % 1;
    let along: number;
    let up = 0;
    let tip = 0;
    if (p < stand) {
      // On the ground: it stays where it is while the body goes on.
      along = reach * (1 - (2 * p) / stand);
      tip = max(0, p / stand - 0.72) * 1.9;
      up = tip * 0.09;
    } else {
      const t = (p - stand) / (1 - stand);
      along = -reach + 2 * reach * smooth(t);
      up = Math.sin(t * Math.PI) * lift + 0.05 * (1 - t);
      tip = 0.55 * (1 - t) - 0.3 * Math.sin(t * Math.PI) * t;
    }
    const o = left ? P.footLX : P.footRX;
    between[o] = (left ? 0.015 : -0.015) + along * fx;
    between[o + 1] = up;
    between[o + 2] = along * fz;
    between[o + 3] = tip * fz;
  }
  const beat = Math.cos(phase * Math.PI * 4);
  const sway = Math.sin(phase * Math.PI * 2);
  between[P.hipY] =
    between[P.hipY]! - 0.035 - 0.03 * run + beat * (0.018 + 0.024 * run) * (run > 0.5 ? -1 : 1);
  between[P.hipX] = between[P.hipX]! + sway * 0.018 * (1 - run * 0.5);
  between[P.hipRoll] = between[P.hipRoll]! + sway * 0.035;
  between[P.hipYaw] = between[P.hipYaw]! - Math.cos(phase * Math.PI * 2) * 0.13 * fz;
  between[P.yaw] = between[P.yaw]! + Math.cos(phase * Math.PI * 2) * (0.17 + 0.12 * run) * fz;
  between[P.pitch] = between[P.pitch]! + (0.05 + 0.24 * run) * fz;
  between[P.headPitch] = between[P.headPitch]! - 0.16 * run * fz;
  between[P.gripY] = between[P.gripY]! + beat * 0.012 * (1 + run);
  mixPose(out, between, clamp(much));
}
