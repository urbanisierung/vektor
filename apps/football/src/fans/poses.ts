/**
 * What a supporter's body can look like, as angles of eleven bones. The GPU goes from one pose to another; far away
 * the first `PICTURED` are shown as pictures of the same body.
 */
import { FAN_POSE_FLOATS } from "@vektor/engine";

type Arm = readonly [forward: number, out: number, elbow: number, twist: number];
interface Shape {
  /** Of the hips against somebody who stands: up, back. Metres. */
  hips?: readonly [number, number];
  /** Of the chest: forward, left. */
  lean?: number;
  turn?: number;
  /** Of the head: down. */
  nod?: number;
  arms: readonly [left: Arm, right: Arm];
  /** Thigh forward, knee bent: left, then right. */
  legs?: readonly [number, number, number, number];
  /** A scarf held between both hands: how high it is, metres. */
  scarf?: number;
  /** 1 a phone in the right hand, 2 a camera with a long lens before the face. */
  holds?: number;
}

const both = (arm: Arm): readonly [Arm, Arm] => [arm, arm];
const HANG: Arm = [0.04, 0.1, 0.22, 0.2];
const SEATED = { hips: [-0.39, 0.25], legs: [1.5, 1.42, 1.44, 1.36] } as const;
const OPEN: Arm = [0.25, 0.41, 1.67, 0.31];
const SHUT: Arm = [0.45, 0.07, 1.52, 0.78];

/** In the order of the constants in the engine's fans_act.wgsl. */
export const POSES = {
  sit: { ...SEATED, lean: 0.02, arms: both([0.22, 0.14, 1.03, 0.65]) },
  lean: { ...SEATED, lean: 0.62, nod: -0.42, arms: both([0.72, 0.08, 1.35, 0.72]) },
  stand: { arms: both(HANG) },
  open: { arms: both(OPEN), lean: 0.04 },
  shut: { arms: both(SHUT), lean: 0.04 },
  up: { arms: both([2.95, 0.42, 0.25, 0.4]), lean: -0.08, nod: -0.15 },
  fist: {
    arms: [
      [0.3, 0.3, 1.6, 0.5],
      [2.6, 0.28, 0.65, 0.53],
    ],
    lean: 0.1,
    turn: 0.18,
  },
  head: { arms: both([2.72, 0.7, 1.95, 1.4]), lean: -0.06, nod: -0.1 },
  scarf: { arms: both([2.95, 0.5, 0.12, 0.3]), scarf: 0.2, nod: -0.08 },
  phone: { arms: [HANG, [1.15, 0, 1.64, 0.53]], holds: 1 },
  sitOpen: { ...SEATED, lean: 0.12, arms: both(OPEN) },
  sitShut: { ...SEATED, lean: 0.12, arms: both(SHUT) },
  /** From here on without pictures: for those beside the pitch. */
  crossed: {
    arms: [
      [0.27, -0.02, 1.57, 1.26],
      [0.22, 0, 1.7, 1.2],
    ],
  },
  behind: { arms: both([-0.38, 0.26, 1.02, 1.6]) },
  point: { arms: [HANG, [1.5, 0.35, 0.1, 0]], lean: 0.05, turn: 0.1 },
  crouch: {
    hips: [-0.5, 0.1],
    legs: [1.5, 1.95, 0.35, 1.9],
    lean: 0.3,
    nod: -0.2,
    arms: both([0.91, 0, 2.05, 0.68]),
    holds: 2,
  },
  stool: {
    hips: [-0.55, 0.2],
    legs: [1.75, 1.75, 1.7, 1.65],
    lean: 0.35,
    nod: -0.3,
    arms: both([0.51, 0.03, 0.8, 0.65]),
  },
} satisfies Record<string, Shape>;
export const PICTURED = 12;
export const poseIndex = (name: keyof typeof POSES): number => Object.keys(POSES).indexOf(name);

/** As `Pose` in fans_body.wgsl. */
export function packPoses(): Float32Array<ArrayBuffer> {
  const all: Shape[] = Object.values(POSES);
  const out = new Float32Array(all.length * FAN_POSE_FLOATS);
  all.forEach((s, i) => {
    const [up, back] = s.hips ?? [0, 0];
    out.set(
      [
        up,
        back,
        s.lean ?? 0,
        s.turn ?? 0,
        ...s.arms[0],
        ...s.arms[1],
        ...(s.legs ?? [0.03, 0.05, -0.03, 0.04]),
        s.nod ?? 0,
        s.scarf ?? 0,
        s.holds ?? 0,
        0,
      ],
      i * FAN_POSE_FLOATS,
    );
  });
  return out;
}
