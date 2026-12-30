/** The bones that everybody here has, person or beast, and how they carry each other. Facing +z, the left hand at +x. */
import type { V3 } from "@vektor/shell";

const JOINTS = {
  hips: [null, [0, 0.55, 0]],
  chest: ["hips", [0, 0.74, 0]],
  head: ["chest", [0, 1.0, 0.0]],
  earL: ["head", [0.1, 1.42, -0.02]],
  tipL: ["earL", [0.15, 1.72, -0.04]],
  earR: ["head", [-0.1, 1.42, -0.02]],
  tipR: ["earR", [-0.15, 1.72, -0.04]],
  armL: ["chest", [0.19, 0.89, 0]],
  foreL: ["armL", [0.35, 0.72, 0.01]],
  handL: ["foreL", [0.46, 0.56, 0.05]],
  armR: ["chest", [-0.19, 0.89, 0]],
  foreR: ["armR", [-0.35, 0.72, 0.01]],
  handR: ["foreR", [-0.46, 0.56, 0.05]],
  legL: ["hips", [0.11, 0.5, 0]],
  shinL: ["legL", [0.125, 0.29, 0.03]],
  footL: ["shinL", [0.13, 0.09, -0.02]],
  legR: ["hips", [-0.11, 0.5, 0]],
  shinR: ["legR", [-0.125, 0.29, 0.03]],
  footR: ["shinR", [-0.13, 0.09, -0.02]],
  tail: ["hips", [0, 0.52, -0.17]],
  lids: ["head", [0, 1.285, 0.163]],
  scarf: ["chest", [0.05, 0.97, -0.12]],
  end: ["scarf", [0.08, 0.78, -0.2]],
  bag: ["hips", [-0.2, 0.72, -0.02]],
} as const satisfies Record<string, readonly [string | null, V3]>;

export type Bone = keyof typeof JOINTS;
export const BONES = Object.keys(JOINTS) as Bone[];
export const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;
export const REST = BONES.map((b) => JOINTS[b][1] as V3);
const PARENT = BONES.map((b) => {
  const parent = JOINTS[b][0];
  return parent === null ? -1 : B[parent];
});

/** Turns of every bone about its joint, three angles each: about x (nod), y (look round), z (lean). */
export type Pose = Float32Array;
export const createPose = (): Pose => new Float32Array(BONES.length * 3);

/**
 * Writes for each bone the matrix from the rest pose to the world: `x`, `y`, `z` is where the feet stand, `yaw` where it faces,
 * `lift` raises the hips, `size` scales all, `squash` presses it flat and wide.
 */
export function pose(
  out: Float32Array,
  p: Pose,
  x: number,
  y: number,
  z: number,
  yaw: number,
  lift: number,
  size: number,
  squash: number,
): void {
  const wide = size / Math.sqrt(squash);
  const tall = size * squash;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (let b = 0; b < BONES.length; b++) {
    const o = b * 16;
    const parent = PARENT[b]!;
    const [jx, jy, jz] = REST[b]!;
    const [ax, ay, az] = [p[b * 3]!, p[b * 3 + 1]!, p[b * 3 + 2]!];
    const [sx, cx, sy, cy, sz, cz] = [
      Math.sin(ax),
      Math.cos(ax),
      Math.sin(ay),
      Math.cos(ay),
      Math.sin(az),
      Math.cos(az),
    ];
    // Y * X * Z.
    const r0 = cy * cz + sy * sx * sz;
    const r1 = cx * sz;
    const r2 = -sy * cz + cy * sx * sz;
    const r3 = -cy * sz + sy * sx * cz;
    const r4 = cx * cz;
    const r5 = sy * sz + cy * sx * cz;
    const r6 = sy * cx;
    const r7 = -sx;
    const r8 = cy * cx;
    // About the joint: R * (p - j) + j.
    const tx = jx - (r0 * jx + r3 * jy + r6 * jz);
    let ty = jy - (r1 * jx + r4 * jy + r7 * jz);
    const tz = jz - (r2 * jx + r5 * jy + r8 * jz);
    if (parent < 0) {
      ty += lift;
      // Into the world.
      const put = (k: number, vx: number, vy: number, vz: number, w: number): void => {
        out[o + k] = (c * vx + s * vz) * wide + w * x;
        out[o + k + 1] = vy * tall + w * y;
        out[o + k + 2] = (c * vz - s * vx) * wide + w * z;
        out[o + k + 3] = w;
      };
      put(0, r0, r1, r2, 0);
      put(4, r3, r4, r5, 0);
      put(8, r6, r7, r8, 0);
      put(12, tx, ty, tz, 1);
      continue;
    }
    const q = parent * 16;
    for (let k = 0; k < 3; k++) {
      const [m0, m1, m2, m3] = [out[q + k]!, out[q + 4 + k]!, out[q + 8 + k]!, out[q + 12 + k]!];
      out[o + k] = m0 * r0 + m1 * r1 + m2 * r2;
      out[o + 4 + k] = m0 * r3 + m1 * r4 + m2 * r5;
      out[o + 8 + k] = m0 * r6 + m1 * r7 + m2 * r8;
      out[o + 12 + k] = m0 * tx + m1 * ty + m2 * tz + m3;
    }
    out[o + 3] = out[o + 7] = out[o + 11] = 0;
    out[o + 15] = 1;
  }
}
