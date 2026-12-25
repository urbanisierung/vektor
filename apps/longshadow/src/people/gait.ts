/**
 * Feet that stand where they were put. A step begins when its turn in the stride comes, when the foot is left too far
 * behind, or when somebody who stands has turned; it ends where the body will be, on the ground that is there.
 */
import { clamp, mix, ramp } from "@vektor/people";
import { Foot, FOOT, P, type Pose } from "@vektor/people";

/** What a body does, in the world. */
export interface Motion {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  /** Away from the ground or the wall, unit. */
  nx: number;
  ny: number;
  nz: number;
}

/** Height of the ground near a point at about height y. */
export type Ground = (x: number, y: number, z: number) => number;

const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Of a foot flat on the ground: the ankle's height, the ball ahead of it, the heel behind. */
const ANKLE = 0.105;
const BALL = 0.13;
const HEEL = 0.054;
const LEG = 0.778;

interface Step {
  /** Under the ankle, on the ground. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  fromX: number;
  fromY: number;
  fromZ: number;
  fromYaw: number;
  /** 0 .. 1 in the air, below 0: it stands. */
  t: number;
  /** How far the heel was up when it left. */
  heel: number;
}
const step = (): Step => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  fromX: 0,
  fromY: 0,
  fromZ: 0,
  fromYaw: 0,
  t: -1,
  heel: 0,
});

/** Metres per two steps, and the part of the time a foot stands. */
export const strideAt = (v: number, k = 1): number => 1.15 * v ** 0.575 * k ** 0.6;
export const standsAt = (v: number): number =>
  v < 2.2 ? mix(0.64, 0.54, clamp(v / 2.2)) : mix(0.42, 0.27, ramp(2.2, 7, v));

export class Gait {
  readonly feet = [step(), step()] as const;
  /** Where in the stride, 0 .. 1: the left foot comes down at 0, the right one at 0.5. */
  phase = 0;
  speed = 0;
  /** 0 walks .. 1 runs. */
  run = 0;
  /** Which way it goes against the way it faces: ahead and to the right, metres per second. */
  ahead = 0;
  aside = 0;
  private moving = false;
  private pushX = 0;
  private pushZ = 0;
  private lastX = 0;
  private lastZ = 0;
  /** Smoothed acceleration, ahead and to the right. */
  leanAhead = 0;
  leanAside = 0;
  private drop = 0;
  private dropSpeed = 0;
  /** Width of the stance and size of the body. */
  constructor(
    private readonly k = 1,
    private readonly wide = 0.098,
    private readonly stagger = 0.03,
  ) {}

  /** Puts both feet under the body at once. */
  reset(m: Motion, ground: Ground): void {
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      this.home(f, i, m, 0, 0);
      f.y = ground(f.x, m.y, f.z);
      f.t = -1;
      f.heel = 0;
    }
    this.lastX = m.vx;
    this.lastZ = m.vz;
    this.pushX = this.pushZ = 0;
    this.moving = false;
  }
  /** Knees give after a landing, metres per second. */
  land(speed: number): void {
    this.dropSpeed -= speed * 0.32;
  }

  private home(f: Step, i: number, m: Motion, aheadX: number, aheadZ: number): void {
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    // On a line when running.
    const x = (i === 0 ? -1 : 1) * mix(this.wide, 0.045, this.run) * this.k;
    const z = this.moving ? 0 : (i === 0 ? -1 : 1) * this.stagger;
    f.x = m.x + c * x + s * z + aheadX;
    f.z = m.z - s * x + c * z + aheadZ;
    f.yaw = m.yaw + (i === 0 ? 1 : -1) * mix(0.16, 0.05, this.run);
  }

  update(dt: number, m: Motion, ground: Ground): void {
    const { k } = this;
    const v = Math.hypot(m.vx, m.vz);
    this.speed = v;
    this.run = ramp(1.9, 3.2, v);
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    this.ahead = -(m.vx * s + m.vz * c);
    this.aside = m.vx * c - m.vz * s;
    if (dt > 0) {
      const soft = 1 - Math.exp(-9 * dt);
      this.pushX += ((m.vx - this.lastX) / dt - this.pushX) * soft;
      this.pushZ += ((m.vz - this.lastZ) / dt - this.pushZ) * soft;
      this.lastX = m.vx;
      this.lastZ = m.vz;
      this.leanAhead = -(this.pushX * s + this.pushZ * c);
      this.leanAside = this.pushX * c - this.pushZ * s;
      this.dropSpeed += (-260 * this.drop - 24 * this.dropSpeed) * dt;
      this.drop = clamp(this.drop + this.dropSpeed * dt, -0.34, 0.03);
    }
    const stands = standsAt(v);
    const beat = v / strideAt(Math.max(v, 0.3), k);
    const was = this.moving;
    this.moving = v > (was ? 0.2 : 0.35);
    if (this.moving && !was) {
      // The foot that is farther behind goes first.
      const [a, b] = this.feet;
      const behind = (f: Step): number => (f.x - m.x) * m.vx + (f.z - m.z) * m.vz;
      this.phase = stands - (behind(a) < behind(b) ? 0 : 0.5);
    }
    if (this.moving) this.phase += beat * dt;
    this.phase -= Math.floor(this.phase);

    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      const other = this.feet[1 - i]!;
      const p = (this.phase + i * 0.5) % 1;
      const pace = this.moving ? Math.max(beat / (1 - stands), 1.6) : 3.1;
      if (f.t < 0) {
        const away = Math.hypot(f.x - m.x, f.z - m.z);
        let go: boolean;
        if (this.moving) go = p >= stands || away > 0.78 * k;
        else {
          const [x, z, yaw] = [f.x, f.z, f.yaw];
          this.home(f, i, m, 0, 0);
          const off = Math.hypot(f.x - x, f.z - z) + Math.abs(wrap(f.yaw - yaw)) * 0.16;
          f.x = x;
          f.z = z;
          f.yaw = yaw;
          go = other.t < 0 && off > 0.085 * k;
        }
        if (go) {
          f.fromX = f.x;
          f.fromY = f.y;
          f.fromZ = f.z;
          f.fromYaw = f.yaw;
          f.heel = this.heelUp(i);
          f.t = 0;
        }
      }
      if (f.t >= 0) {
        f.t += pace * dt;
        const left = Math.max(0, 1 - f.t) / pace;
        // It comes down ahead of the body by half of what it will be passed by.
        const lead = this.moving ? left + (stands / beat) * mix(0.5, 0.4, this.run) : 0;
        this.home(f, i, m, m.vx * lead, m.vz * lead);
        f.y = ground(f.x, m.y, f.z);
        if (f.t >= 1) {
          f.t = -1;
          f.heel = 0;
        }
      }
    }
  }

  /** How far a standing foot has rolled over its ball, radians. */
  private heelUp(i: number): number {
    if (!this.moving) return 0;
    const p = ((this.phase + i * 0.5) % 1) / standsAt(this.speed);
    return ramp(0.5, 1, p) * mix(0.55, 0.85, this.run) * ramp(0.2, 1.2, this.speed);
  }

  /** Writes feet and hips. */
  write(pose: Pose, m: Motion): void {
    const { k, run, speed } = this;
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const walk = ramp(0.2, 1.3, speed) * (1 - run);
    const stands = standsAt(speed);
    // Slope of the ground along and across the way they face.
    const steep = Math.max(m.ny, 0.5);
    const ahead = (m.nx * s + m.nz * c) / steep;
    const aside = -(m.nx * c - m.nz * s) / steep;
    let low = Infinity;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      const o = P.foot + i * FOOT;
      let { x, y, z, yaw } = f;
      let pitch: number;
      let toe = 0;
      if (f.t < 0) {
        const p = ((this.phase + i * 0.5) % 1) / stands;
        const up = this.heelUp(i);
        const strike = this.moving ? 0.34 * walk * ramp(0.2, 0, p) : 0;
        pitch = strike - up;
        toe = up;
      } else {
        const t = Math.min(f.t, 1);
        const e = mix(t, t * t * (3 - 2 * t), 0.75);
        x = mix(f.fromX, f.x, e);
        z = mix(f.fromZ, f.z, e);
        yaw = f.fromYaw + wrap(f.yaw - f.fromYaw) * e;
        const far = Math.hypot(f.x - f.fromX, f.z - f.fromZ);
        const high = mix(0.03 + 0.05 * clamp(far / 0.8), 0.14 + 0.042 * speed, run) * k;
        // Up early, and over an edge before it.
        const arc = Math.sin(Math.PI * t ** 0.8);
        y = mix(f.fromY, f.y, ramp(0, 0.6, f.y > f.fromY ? t : t - 0.3)) + high * arc;
        const kick = mix(0.25 * walk, 1.05, run) * Math.sin(Math.PI * clamp(t * 1.5)) ** 1;
        pitch = -f.heel * ramp(0.45, 0, t) - kick + (0.3 * walk + 0.1 * run) * ramp(0.45, 0.95, t);
        toe = f.heel * ramp(0.35, 0, t);
      }
      // Around the ball when the heel is up, around the heel when the toes are.
      const pivot = pitch < 0 ? BALL : -HEEL;
      const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)];
      const up = ANKLE * cp - pivot * sp;
      const back = ANKLE * sp + pivot * cp - pivot;
      const [dx, dz] = [x - m.x + Math.sin(yaw) * back * k, z - m.z + Math.cos(yaw) * back * k];
      pose[o] = c * dx - s * dz;
      pose[o + 1] = y - m.y + up * k;
      pose[o + 2] = s * dx + c * dz;
      const flat = f.t < 0 ? 1 : ramp(0.8, 1, f.t) + ramp(0.2, 0, f.t);
      pose[o + Foot.pitch] = pitch + Math.atan(ahead) * flat;
      pose[o + Foot.yaw] = wrap(yaw - m.yaw);
      pose[o + Foot.roll] = Math.atan(aside) * flat;
      pose[o + Foot.toe] = toe;
      pose[o + Foot.knee] = mix(0.12, 0.02, run);
      // The hips cannot be higher than a standing leg allows.
      if (f.t < 0) {
        const flatAway = Math.hypot(pose[o]! * 0.55, pose[o + 2]!);
        const reach = Math.sqrt(Math.max((LEG * k) ** 2 - flatAway ** 2, 0.04));
        low = Math.min(low, pose[o + 1]! + reach + 0.045 * k);
      }
    }

    // Over the standing leg highest in a walk, lowest in a run.
    const middle = Math.cos(4 * Math.PI * (this.phase - stands / 2));
    const sway = Math.cos(2 * Math.PI * (this.phase - stands / 2));
    const bob = (0.017 * walk - 0.036 * run) * middle - 0.012 * walk - 0.045 * run;
    pose[P.hips]! += -sway * 0.021 * walk * k;
    pose[P.hips + 1] = Math.min(0.918 * k + bob * k + this.drop, low);
    pose[P.hips + 2]! += -0.02 * run;
    const turn = Math.sin(2 * Math.PI * (this.phase - stands / 2));
    const swing = 0.13 * walk + 0.2 * run;
    const forward = clamp(this.ahead / 4, -1, 1);
    // The side whose foot is behind lags; the chest turns against it.
    pose[P.tilt + 1]! += -turn * swing * forward;
    pose[P.spine + 1]! += turn * swing * 1.75 * forward;
    pose[P.tilt + 2]! += sway * (0.05 * walk + 0.035 * run);
    pose[P.spine + 2]! += -sway * (0.07 * walk + 0.05 * run);
    const lean =
      clamp(this.leanAhead * 0.013, -0.3, 0.28) + 0.03 * walk + 0.028 * run * Math.abs(this.ahead);
    pose[P.tilt]! -= lean * 0.55 + clamp(Math.atan(ahead) * 0.25, -0.15, 0.15) - this.drop * 0.5;
    pose[P.spine]! -= lean * 0.6 - this.drop * 1.3;
    const side = clamp(this.leanAside * 0.02, -0.3, 0.3);
    pose[P.tilt + 2]! -= side;
    pose[P.hips + 1]! -= Math.abs(side) * 0.05;
    pose[P.hips + 2]! -= lean * 0.04;
  }

  /** Swing of the arm on side i, -1 behind .. 1 in front: against the leg of that side. */
  arm(i: number): number {
    // A foot is farthest ahead when it comes down, at the start of its own round; its arm is behind then.
    return -Math.cos(2 * Math.PI * (this.phase + i * 0.5 - 0.02));
  }
}
