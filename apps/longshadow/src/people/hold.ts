/** Hands and feet on a wall: each keeps its hold until its turn comes, then reaches for the next one. */
import type { Motion } from "./gait";
import { clamp, mix, ramp } from "@vektor/people";
import { FOOT, Foot, Hand, HAND, P, type Pose } from "@vektor/people";

/** Metres to the first thing from a point along a direction, at most `max`. */
export type Ray = (
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  max: number,
) => number;

/** To the right and up from between her feet: left and right hand, left and right foot. */
const REST = [
  [-0.25, 1.66],
  [0.25, 1.7],
  [-0.17, 0.3],
  [0.17, 0.24],
] as const;
/** Metres of way for one round of all four. */
const ROUND = 0.72;
/** When in the round each lets go: left hand and right foot, then the others. */
const TURN = [0, 0.5, 0.62, 0.12] as const;
const SWING = 0.3;

export class Holds {
  /** World, xyz each. */
  readonly at = new Float32Array(12);
  private readonly from = new Float32Array(12);
  private readonly t = new Float32Array(4).fill(-1);
  private round = 0;
  private readonly right = new Float32Array(3);
  private readonly up = new Float32Array(3);

  private axes(m: Motion): void {
    // Right along the wall is up x normal; the wall's own up is square to both.
    const l = Math.hypot(m.nx, m.nz) || 1;
    this.right[0] = m.nz / l;
    this.right[1] = 0;
    this.right[2] = -m.nx / l;
    const [rx, rz] = [this.right[0], this.right[2]];
    // normal x right
    this.up[0] = m.ny * rz;
    this.up[1] = m.nz * rx - m.nx * rz;
    this.up[2] = -m.ny * rx;
  }
  private want(i: number, m: Motion, ray: Ray, ahead: number, out: Float32Array): void {
    const { right, up } = this;
    const [x, y] = REST[i]!;
    const jitter = 0.05 * Math.sin(i * 2.1 + m.y * 5 + m.x * 3);
    const p = (c: number, pos: number, v: number): number =>
      pos + right[c]! * (x + jitter) + up[c]! * (y + jitter) + v * ahead;
    const [px, py, pz] = [p(0, m.x, m.vx), p(1, m.y, m.vy), p(2, m.z, m.vz)];
    const back = 0.45;
    const far = ray(px + m.nx * back, py + m.ny * back, pz + m.nz * back, -m.nx, -m.ny, -m.nz, 1.3);
    // Nothing there: as deep as the body's own wall.
    const deep = (far >= 1.3 ? back + 0.32 : far) - back - (i < 2 ? 0.03 : 0.06);
    out[i * 3] = px - m.nx * deep;
    out[i * 3 + 1] = py - m.ny * deep;
    out[i * 3 + 2] = pz - m.nz * deep;
  }
  /** Takes hold with all four, from wherever they are (world). */
  grab(m: Motion, ray: Ray, from: Float32Array): void {
    this.axes(m);
    this.from.set(from);
    for (let i = 0; i < 4; i++) {
      this.want(i, m, ray, 0, this.at);
      this.t[i] = 0;
    }
  }
  update(dt: number, m: Motion, ray: Ray): void {
    this.axes(m);
    const v = Math.hypot(m.vx, m.vy, m.vz);
    const pace = Math.max(v / ROUND, 0.9);
    const was = this.round;
    if (v > 0.1) this.round = (this.round + (v / ROUND) * dt) % 1;
    for (let i = 0; i < 4; i++) {
      const turn = TURN[i]!;
      const passed =
        was <= this.round ? was <= turn && turn < this.round : turn >= was || turn < this.round;
      if (this.t[i]! < 0 && passed && v > 0.1) {
        for (let c = 0; c < 3; c++) this.from[i * 3 + c] = this.at[i * 3 + c]!;
        this.t[i] = 0;
        this.want(i, m, ray, (ROUND / Math.max(v, 0.2)) * (SWING + 0.5 * (1 - SWING)), this.at);
      }
      if (this.t[i]! >= 0) {
        this.t[i]! += (pace / SWING) * dt;
        if (this.t[i]! >= 1) this.t[i] = -1;
      }
    }
  }
  write(pose: Pose, m: Motion, k: number): void {
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    let [mx, my] = [0, 0];
    for (let i = 0; i < 4; i++) {
      const o = i < 2 ? P.hand + i * HAND : P.foot + (i - 2) * FOOT;
      const t = this.t[i]!;
      const e = t < 0 ? 1 : ramp(0, 1, t);
      const off = t < 0 ? 0 : 0.11 * Math.sin(Math.PI * t);
      const w = (a: number, n: number): number =>
        mix(this.from[i * 3 + a]!, this.at[i * 3 + a]!, e) + n * off;
      const [dx, dy, dz] = [w(0, m.nx) - m.x, w(1, m.ny) - m.y, w(2, m.nz) - m.z];
      const [x, z] = [c * dx - s * dz, s * dx + c * dz];
      const side = i % 2 ? 1 : -1;
      if (i < 2) {
        // The wrist is below and behind the fingers that hold.
        pose[o] = x * 0.96;
        pose[o + 1] = dy - 0.13 * k;
        pose[o + 2] = z + 0.045 * k;
        pose.set(side < 0 ? OUT_LEFT : OUT_RIGHT, o + Hand.elbow);
        pose[o + Hand.flex] = -0.35;
        pose[o + Hand.twist] = 1.35;
        pose[o + Hand.side] = 0;
        pose[o + Hand.curl] = t < 0 ? 0.85 : 0.35;
        pose[o + Hand.thumb] = 0.2;
        pose[o + Hand.spread] = 0.6;
        mx += x * 0.5;
        my += dy * 0.5;
      } else {
        pose[o] = x;
        pose[o + 1] = dy + 0.05 * k;
        pose[o + 2] = z + 0.14 * k;
        pose[o + Foot.pitch] = 0.28;
        pose[o + Foot.yaw] = -side * 0.35;
        pose[o + Foot.roll] = 0;
        pose[o + Foot.toe] = 0.25;
        pose[o + Foot.knee] = 0.75;
      }
    }
    // Along the wall, which may lean.
    const high = 0.95 * k + clamp(my - 1.66, -0.2, 0.2) * 0.25;
    const away = 0.05 * k;
    const [hx, hz] = [this.up[0]! * high + m.nx * away, this.up[2]! * high + m.nz * away];
    pose[P.hips] = c * hx - s * hz + clamp(mx * 0.5, -0.12, 0.12);
    pose[P.hips + 1] = this.up[1]! * high + m.ny * away;
    pose[P.hips + 2] = s * hx + c * hz;
    pose[P.tilt] = 0.04 - Math.asin(clamp(m.ny, -0.4, 0.9));
    const uneven = clamp((pose[P.hand + HAND + 1]! - pose[P.hand + 1]!) * 0.5, -0.3, 0.3);
    pose[P.tilt + 2] = -uneven * 0.4;
    pose[P.spine + 2] = uneven * 0.9;
    pose[P.spine] = -0.06;
    pose[P.head] = 0.32 + clamp(m.vy * 0.15, -0.6, 0.3);
    pose[P.head + 1] = -clamp(mx, -0.3, 0.3);
  }
}
const OUT_LEFT = new Float32Array([-0.9, -0.8, 0.4]);
const OUT_RIGHT = new Float32Array([0.9, -0.8, 0.4]);
