/**
 * Feet that stand where they were put, from a walk to a sprint, ahead, sideways and backwards. A foot is in one of three
 * states: it stands (fixed on the grass, rolling over heel and ball), it flies (relative to the body, so it lands where the
 * body needs it), or a move holds it. The stride advances with the way made, so slow motion is slow by itself.
 */
import { clamp, FOOT, Foot, mix, P, type Pose, ramp } from "@vektor/people";
import { hermite, sideOf, wrap } from "./limbs";
import { flight, S, stride, STRIDE_WIDTH } from "./record";

/** Of a foot flat on the ground: the ankle's height, the ball of the foot ahead of it, the heel behind. */
export const ANKLE = 0.105;
export const BALL = 0.13;
export const HEEL = 0.054;

export const enum Is {
  stands,
  flies,
  held,
}
export interface Step {
  is: Is;
  /** The ankle in the world, y above the grass, and how the foot is turned: now. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  toe: number;
  /** Where it stands or will stand: under the ankle. */
  px: number;
  pz: number;
  pyaw: number;
  /** In the air: 0..1, how it left relative to the body, and where in the stride that was. */
  t: number;
  fromX: number;
  fromY: number;
  fromZ: number;
  fromYaw: number;
  fromPitch: number;
  fromToe: number;
  fromPhase: number;
  /** Seconds of a step to a planned place; 0: lands by the stride. */
  plan: number;
  /** Must not leave the ground before this many seconds have passed. */
  pin: number;
}
const step = (): Step => ({
  is: Is.stands,
  x: 0,
  y: ANKLE,
  z: 0,
  yaw: 0,
  pitch: 0,
  toe: 0,
  px: 0,
  pz: 0,
  pyaw: 0,
  t: 0,
  fromX: 0,
  fromY: 0,
  fromZ: 0,
  fromYaw: 0,
  fromPitch: 0,
  fromToe: 0,
  fromPhase: 0,
  plan: 0,
  pin: 0,
});

/** Metres per two steps, and the share of the time a foot stands (also in bake/motion.py). */
export const strideAt = (v: number): number => 1.13 * v ** 0.62;
export const standsAt = (v: number): number =>
  v < 2.2 ? mix(0.64, 0.5, clamp(v / 2.2)) : mix(0.37, 0.2, clamp((v - 2) / 7));

export class Gait {
  readonly feet = [step(), step()] as const;
  /** The stride as recorded, now: how each channel of `S` differs from its mean, and the means. */
  readonly now = new Float32Array(STRIDE_WIDTH);
  readonly mean = new Float32Array(STRIDE_WIDTH);
  /** How much they run like each of the recorded people. */
  private readonly manner: Float32Array;
  /** Where in the stride, 0..1: the left foot comes down at 0, the right one at 0.5. */
  phase = 0;
  /** What the phase has jumped by: hips and arms make up for it slowly. */
  private slip = 0;
  speed = 0;
  /** 0 walks .. 1 runs; 0 .. 1 sprints. */
  run = 0;
  sprint = 0;
  /** Ahead and to the right against the way they face, metres per second. */
  ahead = 0;
  aside = 0;
  /** How far the hips turn towards the way they go, radians. */
  hips = 0;
  /** Acceleration, smoothed, ahead and to the right. */
  leanAhead = 0;
  leanAside = 0;
  moving = false;
  /** A move times the steps itself. */
  frozen = false;
  /** Wider and lower stance: keepers, defenders; 0..1. */
  guard = 0;
  /** The stride runs this much faster, to meet a ball in step. */
  haste = 1;
  /** Knees give after a landing. */
  private drop = 0;
  private dropSpeed = 0;
  // The body, as of the last update.
  private x = 0;
  private z = 0;
  private yaw = 0;
  private vx = 0;
  private vz = 0;
  private pushX = 0;
  private pushZ = 0;
  private leadX = 0;
  private leadZ = 0;

  constructor(
    private readonly k: number,
    /** Metres: half the width of the stance, and how far one foot stands ahead. */
    private readonly wide = 0.105,
    private readonly stagger = 0.03,
    /** Own length of stride, about 1. */
    private readonly own = 1,
    /** 0..1, habits that make the manner of running. */
    [a, b, c]: readonly [number, number, number] = [0.5, 0.5, 0.5],
  ) {
    const third = (a + b + c) / 3;
    this.manner = Float32Array.from([a, b, c], (h) => clamp(1.7 * (h - third), -0.8, 1.1));
  }

  /** The stride goes on from another moment. */
  jump(phase: number): void {
    const by = phase - this.phase;
    this.slip = wrapTurn(this.slip - by);
    this.phase = phase - Math.floor(phase);
  }

  land(speed: number): void {
    this.dropSpeed -= speed * 0.3;
  }

  /** Where a foot wants to come down, relative to the body, into `home`. */
  private aim(i: number): void {
    const { k, run, moving, guard } = this;
    const side = sideOf(i);
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    const line = clamp(Math.abs(this.ahead) / (Math.abs(this.aside) + 0.8));
    const narrow = mix(mix(this.wide, 0.12, 0.5), 0.05, run * line);
    const x = side * mix(narrow, 0.24, guard) * k;
    const z = moving ? 0 : side * this.stagger;
    home[0] = c * x + s * z + this.leadX;
    home[1] = -s * x + c * z + this.leadZ;
    home[2] = this.yaw + this.hips - side * mix(0.17, 0.05, run) * (1 - 0.4 * guard);
  }

  /** How far ahead of the body feet come down; speed may jump, this must not. */
  private reachOut(much: number): void {
    // Runners land close to the body and leave far behind it; less far ahead when they push off, further when they brake.
    const half = this.moving
      ? (mix(0.44, 0.35, this.run) * standsAt(this.speed) * this.stride()) /
        Math.max(this.speed, 0.3)
      : 0;
    const lean = this.moving ? 0.021 : 0.012;
    this.leadX += (this.vx * half - this.pushX * lean - this.leadX) * much;
    this.leadZ += (this.vz * half - this.pushZ * lean - this.leadZ) * much;
  }

  stride(): number {
    const back = this.ahead < 0 ? 0.72 : 1;
    const cross = Math.abs(this.aside) > Math.abs(this.ahead) ? 0.72 : 1;
    // Walkers differ more than runners: a group must not march in step.
    const own = this.own * mix(this.own, 1, this.run);
    return strideAt(Math.max(this.speed, 0.35)) * this.k ** 0.6 * own * Math.min(back, cross);
  }

  /** Both feet under the body at once, in the middle of the stride. */
  reset(x: number, z: number, yaw: number, vx: number, vz: number, phase: number): void {
    Object.assign(this, { x, z, yaw, vx, vz, pushX: 0, pushZ: 0, drop: 0, dropSpeed: 0 });
    this.phase = phase;
    this.slip = 0;
    this.frozen = false;
    this.speed = Math.hypot(vx, vz);
    this.moving = this.speed > 0.35;
    this.ahead = -(vx * Math.sin(yaw) + vz * Math.cos(yaw));
    this.aside = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    this.run = ramp(1.9, 3.2, this.speed);
    this.sprint = ramp(5, 8.5, this.speed);
    this.reachOut(1);
    const stands = standsAt(this.speed);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      this.aim(i);
      f.plan = f.pin = 0;
      const p = (phase + i * 0.5) % 1;
      const way = this.moving ? Math.min(p, stands) * this.stride() : 0;
      const v = Math.max(this.speed, 0.1);
      f.px = x + home[0]! - (vx / v) * way;
      f.pz = z + home[1]! - (vz / v) * way;
      f.pyaw = home[2]!;
      f.is = Is.stands;
      this.settle(f, i);
      if (this.moving && p > stands) this.lift(f, i, stands);
    }
  }

  private lift(f: Step, i: number, phase = (this.phase + i * 0.5) % 1): void {
    f.is = Is.flies;
    f.t = 0;
    f.fromX = f.x - this.x;
    f.fromY = f.y;
    f.fromZ = f.z - this.z;
    f.fromYaw = f.yaw;
    f.fromPitch = f.pitch;
    f.fromToe = f.toe;
    f.fromPhase = phase;
    f.plan = 0;
  }
  /** Steps to a place in the world within `seconds`, from wherever the foot is, and stays there for `pin` seconds. */
  stepTo(i: number, x: number, z: number, yaw: number, seconds: number, pin: number): void {
    const f = this.feet[i]!;
    if (
      f.is === Is.stands &&
      Math.hypot(f.px - x, f.pz - z) < 0.07 &&
      Math.abs(wrap(f.pyaw - yaw)) < 0.5
    ) {
      f.pin = seconds + pin;
      return;
    }
    this.lift(f, i);
    f.plan = Math.max(seconds, 0.04);
    f.px = x;
    f.pz = z;
    f.pyaw = yaw;
    f.pin = pin;
  }
  /** Moves the goal of a planned step that is on its way. */
  retarget(i: number, x: number, z: number): void {
    const f = this.feet[i]!;
    if (f.is === Is.flies && f.plan > 0) {
      f.px = x;
      f.pz = z;
    }
  }
  /** A move puts the foot there this frame. */
  hold(i: number, x: number, y: number, z: number, yaw: number, pitch: number, toe: number): void {
    const f = this.feet[i]!;
    f.is = Is.held;
    Object.assign(f, { x, y, z, yaw, pitch, toe });
  }
  /** The stride takes the foot back from where it is. */
  release(i: number): void {
    const f = this.feet[i]!;
    if (f.is !== Is.held) return;
    if (f.y < 0.13 * this.k && Math.abs(f.pitch) < 0.2) {
      // It is on the ground already.
      f.is = Is.stands;
      f.pin = 0;
      f.px = f.x;
      f.pz = f.z;
      f.pyaw = f.yaw;
    } else this.lift(f, i);
  }

  update(
    dt: number,
    x: number,
    z: number,
    yaw: number,
    vx: number,
    vz: number,
    pushX: number,
    pushZ: number,
  ): void {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = vx;
    this.vz = vz;
    const v = (this.speed = Math.hypot(vx, vz));
    // Speed may jump, when somebody is stopped; the way they run must not.
    const ease = 1 - Math.exp(-15 * dt);
    this.run += (ramp(1.9, 3.2, v) - this.run) * ease;
    this.sprint += (ramp(5, 8.5, v) - this.sprint) * ease;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const turn = 1 - Math.exp(-20 * dt);
    this.ahead += (-(vx * s + vz * c) - this.ahead) * turn;
    this.aside += (vx * c - vz * s - this.aside) * turn;
    const soft = 1 - Math.exp(-11 * dt);
    this.pushX += (pushX - this.pushX) * soft;
    this.pushZ += (pushZ - this.pushZ) * soft;
    this.leanAhead = -(this.pushX * s + this.pushZ * c);
    this.leanAside = this.pushX * c - this.pushZ * s;
    // Hips look where they run, or straight away from it when they go backwards.
    let to = v > 0.5 ? Math.atan2(-this.aside, this.ahead) : 0;
    if (Math.abs(to) > 1.95) to = wrap(to - Math.PI);
    this.hips +=
      (clamp(to, -0.95, 0.95) * 0.75 * ramp(0.5, 2, v) - this.hips) * (1 - Math.exp(-9 * dt));
    if (dt > 0) {
      this.dropSpeed += (-230 * this.drop - 23 * this.dropSpeed) * dt;
      this.drop = clamp(this.drop + this.dropSpeed * dt, -0.36, 0.02);
    }

    const stands = standsAt(v);
    this.slip *= Math.exp(-9 * dt);
    const beat = (v / this.stride()) * this.haste;
    const was = this.moving;
    this.moving = v > (was ? 0.22 : 0.38);
    if (this.moving && !was && !this.frozen) {
      // The foot that is farther behind goes first.
      const [a, b] = this.feet;
      const behind = (f: Step): number => (f.x - x) * vx + (f.z - z) * vz;
      const first = a.is !== Is.stands ? 0 : b.is !== Is.stands ? 1 : behind(a) < behind(b) ? 0 : 1;
      this.jump(stands - (first === 0 ? 0 : 0.5));
    }
    this.reachOut(1 - Math.exp(-16 * dt));
    if (this.moving && !this.frozen) this.phase += beat * dt;
    this.phase -= Math.floor(this.phase);

    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      const other = this.feet[1 - i]!;
      const p = (this.phase + i * 0.5) % 1;
      if (f.is === Is.held) continue;
      if (f.is === Is.stands) {
        f.pin -= dt;
        const away = Math.hypot(f.px - x, f.pz - z);
        let go = false;
        if (this.moving)
          go =
            (p >= stands && !this.frozen) ||
            away > 0.82 * this.k ||
            Math.abs(wrap(f.pyaw - yaw - this.hips)) > 1.15;
        else if (!this.frozen && other.is === Is.stands) {
          this.aim(i);
          const off =
            Math.hypot(f.px - x - home[0]!, f.pz - z - home[1]!) +
            Math.abs(wrap(f.pyaw - home[2]!)) * 0.16;
          go = off > 0.1 * this.k;
        }
        const split = other.is === Is.stands ? Math.hypot(f.px - other.px, f.pz - other.pz) : 0;
        if (away > 1.0 * this.k || split > 1.25 * this.k) {
          f.pin = 0;
          // The one that is farther behind.
          if (split > 1.25 * this.k) go = go || (f.px - other.px) * vx + (f.pz - other.pz) * vz < 0;
        }
        if (go && f.pin <= 0) this.lift(f, i, this.moving && p < stands ? stands * 0.999 : p);
      }
      if (f.is === Is.flies) {
        if (f.plan > 0) f.t += dt / f.plan;
        else if (this.moving && !this.frozen) {
          // Lands when its turn comes; when it left late, a little later.
          const left = Math.max(1 - f.fromPhase, 0.16);
          f.t += (beat * dt) / left;
        } else f.t += dt / 0.3;
        this.fly(f, i);
        if (f.t < 1) continue;
        if (f.plan <= 0) {
          this.aim(i);
          f.px = x + home[0]!;
          f.pz = z + home[1]!;
          f.pyaw = home[2]!;
        }
        f.plan = 0;
        f.is = Is.stands;
        // Its own stride begins now, should it have come at another moment.
        if (this.moving && !this.frozen && other.is !== Is.stands) this.jump((1 - i * 0.5) % 1);
      }
      this.settle(f, i);
    }
    this.record();
  }

  /** What is recorded of this moment of the stride, for hips, trunk and arms. */
  private record(): void {
    stride(this.now, this.mean, this.speed, this.phase + this.slip, this.manner, this.run);
  }

  private fly(f: Step, i: number): void {
    const { k, run, sprint, speed } = this;
    const t = Math.min(f.t, 1);
    if (f.plan > 0) {
      home[0] = f.px - this.x;
      home[1] = f.pz - this.z;
      home[2] = f.pyaw;
    } else this.aim(i);
    // It trails after it has left and reaches out before it lands.
    const drift =
      f.plan > 0 ? 0 : 0.3 * ((1 - standsAt(speed)) * this.stride()) * (this.moving ? 1 : 0);
    const v = Math.max(speed, 0.3);
    const dx = (-this.vx / v) * drift;
    const dz = (-this.vz / v) * drift;
    // As recorded where the stride has the foot to itself.
    // Sprinters, whom nobody recorded, lift their knees higher.
    const free =
      f.plan > 0 || !this.moving
        ? 0
        : ramp(0.5, 1.6, this.ahead) * (1 - 0.8 * ramp(3.8, 7.5, speed));
    flight(air, speed, t);
    const go = air[0]!;
    f.x =
      this.x +
      mix(hermite(f.fromX, dx, home[0]!, dx * 0.8, t), f.fromX + (home[0]! - f.fromX) * go, free);
    f.z =
      this.z +
      mix(hermite(f.fromZ, dz, home[1]!, dz * 0.8, t), f.fromZ + (home[1]! - f.fromZ) * go, free);
    const far = Math.hypot(home[0]! - f.fromX, home[1]! - f.fromZ);
    const ease = t * t * (3 - 2 * t);
    f.yaw = f.fromYaw + wrap(home[2]! - f.fromYaw) * ease;
    const back = this.ahead < -0.5 ? 0.45 : Math.abs(this.aside) > Math.abs(this.ahead) ? 0.4 : 1;
    const walk = 0.035 + 0.05 * clamp(far / 0.8);
    const high =
      f.plan > 0
        ? 0.05 + 0.18 * clamp(far - 0.2)
        : mix(walk, (0.2 + 0.27 * ramp(2.5, 7.5, speed)) * back, run) * k;
    // The heel comes up early, the knee carries it through, then it drops.
    const arc = Math.sin(Math.PI * t ** mix(0.85, 0.72, run));
    f.y = mix(
      mix(f.fromY, ANKLE * k, ramp(0, 0.75, t)) + high * arc,
      mix(f.fromY, ANKLE * k, t) + air[1]! * k,
      free,
    );
    const slow = ramp(0.2, 1.3, speed) * (1 - run);
    const hang = f.plan > 0 ? 0.25 : mix(0.22 * slow, 0.95 + 0.25 * sprint, run) * back;
    const lands = this.strike();
    f.pitch = mix(
      f.fromPitch * ramp(0.5, 0, t) -
        hang * Math.sin(Math.PI * clamp(t * 1.35)) +
        lands * ramp(0.5, 1, t),
      mix(f.fromPitch, mix(air[2]!, lands, ramp(0.7, 1, t)), ramp(0, 0.25, t)),
      free,
    );
    f.toe = f.fromToe * ramp(0.3, 0, t);
  }

  /** Toes up when the heel comes down first: in a walk, and when they brake. */
  private strike(): number {
    const walk = ramp(0.2, 1.3, this.speed) * (1 - this.run) * (this.ahead > 0 ? 1 : 0);
    const brake = this.moving ? clamp(-(this.leanAhead * Math.sign(this.ahead)) / 9) : 0;
    return 0.32 * walk + 0.34 * brake + 0.06 * this.run * (1 - this.sprint);
  }

  /** The ankle of a standing foot, which rolls over heel and ball. */
  private settle(f: Step, i: number): void {
    const { k } = this;
    let up = 0;
    let down = 0;
    if (this.moving) {
      const p = clamp(((this.phase + i * 0.5) % 1) / standsAt(this.speed));
      up =
        ramp(mix(0.58, 0.45, this.run), 1, p) *
        mix(0.6, 0.9, this.run) *
        ramp(0.2, 1.2, this.speed);
      // Sprinters hardly touch down with the heel.
      up = Math.max(up, 0.16 * this.sprint);
      down = this.strike() * ramp(0.22, 0, p);
      if (this.frozen) up *= 0.6;
    }
    // A body that has gone on pulls the heel up.
    const away = Math.hypot(f.px - this.x, f.pz - this.z);
    up = Math.max(up, ramp(0.42, 0.75, away / k) * 0.8);
    f.pitch = down * (up > 0.05 ? 0 : 1) - up;
    f.toe = up;
    f.yaw = f.pyaw;
    roll(f, k);
  }

  /** Writes feet and hips; the hips also sink so far that both legs reach. */
  write(pose: Pose, lift: number): void {
    const { k, run, speed, sprint } = this;
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i]!;
      const o = P.foot + i * FOOT;
      const dx = f.x - this.x;
      const dz = f.z - this.z;
      pose[o] = c * dx - s * dz;
      pose[o + 1] = f.y - lift;
      pose[o + 2] = s * dx + c * dz;
      pose[o + Foot.pitch] = f.pitch;
      pose[o + Foot.yaw] = wrap(f.yaw - this.yaw);
      pose[o + Foot.roll] = 0;
      pose[o + Foot.toe] = f.toe;
      pose[o + Foot.knee] = mix(0.14, 0.02, run) + 0.25 * this.guard;
    }
    const walk = ramp(0.2, 1.3, speed) * (1 - run);
    const push = Math.hypot(this.leanAhead, this.leanAside);
    const low =
      mix(0.026, 0.02, sprint) * run + 0.0085 * push * ramp(0.3, 2, speed) + 0.13 * this.guard;
    const { now } = this;
    // Of somebody who goes ahead; backwards the hips turn the other way, sideways hardly.
    const much = clamp(speed / 1.1);
    const way = clamp(this.ahead / Math.max(speed, 0.6), -1, 1) * much;
    const more = 1 + 0.25 * sprint;
    pose[P.hips]! += now[S.hips]! * much * k;
    pose[P.hips + 1] = (0.918 + 0.04 * walk + now[S.hips + 1]! * much - low) * k + this.drop;
    pose[P.hips + 2]! += now[S.hips + 2]! * way * k;
    for (let n = 0; n < 3; n++) {
      const by = (n === 1 ? way : much) * more;
      pose[P.tilt + n]! += now[S.tilt + n]! * by;
      pose[P.spine + n]! += now[S.spine + n]! * by;
    }
    pose[P.tilt + 1]! += this.hips;
    pose[P.spine + 1]! -= this.hips * 0.8;

    // The body leans into what it does: half by the hips' way, half by the feet's (see `aim`).
    const cruise = 0.03 * walk + (0.09 + 0.03 * sprint) * run * clamp(this.ahead / 3, -0.6, 1);
    const fore =
      clamp(this.leanAhead * 0.046, -0.26, 0.5) *
        ramp(0, 1.2, speed + Math.abs(this.leanAhead) * 0.2) +
      cruise;
    const side = clamp(this.leanAside * 0.045, -0.42, 0.42) * ramp(0.4, 2.5, speed);
    pose[P.tilt]! -= fore * 0.62 - this.drop * 0.6 + 0.16 * this.guard;
    pose[P.spine]! -= fore * 0.38 - this.drop * 1.2 + 0.24 * this.guard;
    pose[P.tilt + 2]! -= side * 0.8;
    pose[P.spine + 2]! += side * 0.1;
    pose[P.hips]! += Math.sin(side) * 0.3 * k;
    pose[P.hips + 2]! -= Math.sin(fore) * 0.22 * k;
  }

  /** Swing of the arm on side i, -1 behind .. 1 in front: against the leg of that side. */
  swing(i: number): number {
    return -Math.cos(2 * Math.PI * (this.phase + this.slip + i * 0.5 - 0.02));
  }

  /**
   * The arm on side i as recorded, into `out`: wrist from the shoulder (x away from the body, of a body of 1.7 m), and where
   * the elbow points. The other arm does the same half a stride later.
   */
  arm(i: number, out: Float32Array): void {
    let { now, mean } = this;
    if (i === 1) {
      stride(other, middle, this.speed, this.phase + this.slip + 0.5, this.manner, this.run);
      now = other;
      mean = middle;
    }
    // Faster than anybody recorded they swing wider; backwards the other way round.
    const swing = (1 + 0.45 * this.sprint) * clamp(this.ahead / 1.4, -0.8, 1);
    for (let c = 0; c < 6; c++) {
      const o = S.wrist + c;
      out[c] = (mean[o]! + now[o]! * swing) * (c === 0 || c === 3 ? -1 : 1);
    }
  }
}

/** Into -0.5..0.5. */
const wrapTurn = (a: number): number => a - Math.round(a);
const home = new Float32Array(3);
const air = new Float32Array(3);
const other = new Float32Array(STRIDE_WIDTH);
const middle = new Float32Array(STRIDE_WIDTH);

/** Puts the ankle of a standing foot: around the ball of the foot when the heel is up, around the heel when the toes are. */
function roll(f: Step, k: number): void {
  const pivot = f.pitch < 0 ? BALL : -HEEL;
  const sp = Math.sin(f.pitch);
  const cp = Math.cos(f.pitch);
  const back = ANKLE * sp + pivot * cp - pivot;
  f.x = f.px + Math.sin(f.pyaw) * back * k;
  f.y = (ANKLE * cp - pivot * sp) * k;
  f.z = f.pz + Math.cos(f.pyaw) * back * k;
}
