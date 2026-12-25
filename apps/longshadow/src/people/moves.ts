/** What Tam does with her body: one function per kind of move, each writing a whole pose. */
import { Act, Hero, HeroBit } from "@vektor/longshadow-wasm";
import { Gait, type Ground, type Motion } from "./gait";
import { Holds, type Ray } from "./hold";
import { bump, clamp, curve, mix, noise, ramp } from "@vektor/people";
import { FOOT, Foot, Hand, HAND, P, type Pose, POSE, standing } from "@vektor/people";
import type { Rig } from "@vektor/people";

const LEFT = P.hand;
const RIGHT = P.hand + HAND;
const SHOULDER = 1.372;

/** Turns the whole pose about a point (y up, z behind) by a pitch, then a roll about the way she faces. */
export function tip(pose: Pose, y: number, z: number, pitch: number, roll: number, head = 1): void {
  const [sp, cp] = [Math.sin(pitch), Math.cos(pitch)];
  const [sr, cr] = [Math.sin(roll), Math.cos(roll)];
  const turn = (o: number, py: number, pz: number): void => {
    const [a, b, c] = [pose[o]!, pose[o + 1]! - py, pose[o + 2]! - pz];
    const v = b * cp - c * sp;
    pose[o] = a * cr - v * sr;
    pose[o + 1] = a * sr + v * cr + py;
    pose[o + 2] = b * sp + c * cp + pz;
  };
  turn(P.hips, y, z);
  pose[P.tilt]! += pitch;
  pose[P.tilt + 2]! += roll;
  pose[P.head]! += pitch * head;
  pose[P.head + 2]! += roll * head * 0.6;
  for (let i = 0; i < 2; i++) {
    turn(P.hand + i * HAND, y, z);
    turn(P.hand + i * HAND + Hand.elbow, 0, 0);
    turn(P.foot + i * FOOT, y, z);
    pose[P.foot + i * FOOT + Foot.pitch]! += pitch;
    pose[P.foot + i * FOOT + Foot.roll]! += roll;
  }
}

const setHand = (
  pose: Pose,
  o: number,
  x: number,
  y: number,
  z: number,
  ex: number,
  ey: number,
  ez: number,
  curl: number,
): void => {
  pose[o] = x;
  pose[o + 1] = y;
  pose[o + 2] = z;
  pose[o + 3] = ex;
  pose[o + 4] = ey;
  pose[o + 5] = ez;
  pose[o + Hand.curl] = curl;
};
const setFoot = (pose: Pose, i: number, x: number, y: number, z: number, pitch: number): void => {
  const o = P.foot + i * FOOT;
  pose[o] = x;
  pose[o + 1] = y;
  pose[o + 2] = z;
  pose[o + Foot.pitch] = pitch;
  pose[o + Foot.yaw] = pose[o + Foot.roll] = pose[o + Foot.toe] = 0;
  pose[o + Foot.knee] = 0.12;
};

/** An arm that swings from the shoulder: `a` forward, `bend` of the elbow, `out` from the body. */
function swingArm(pose: Pose, i: number, a: number, bend: number, out: number, k: number): void {
  const side = i === 0 ? -1 : 1;
  const o = P.hand + i * HAND;
  const [l1, l2] = [0.28 * k, 0.245 * k];
  const [s1, c1] = [Math.sin(a), Math.cos(a)];
  const [s2, c2] = [Math.sin(a + bend), Math.cos(a + bend)];
  const x = side * (0.16 * k + out * (l1 * c1 + l2 * 0.4));
  // Forward the hand also comes in front of the body.
  pose[o] = x - side * 0.1 * k * Math.max(0, s2) * clamp(bend);
  pose[o + 1] = SHOULDER * k - l1 * c1 - l2 * c2;
  pose[o + 2] = -(l1 * s1 + l2 * s2);
  pose[o + 3] = side * 0.35;
  pose[o + 4] = -0.15;
  pose[o + 5] = 1;
}

/** Everything about one body that lasts from frame to frame. */
export class Mover {
  readonly gait: Gait;
  readonly holds = new Holds();
  readonly pose: Pose;
  private readonly rest: Pose;
  private readonly offset = new Float32Array(POSE);
  private fade = 0;
  private fadeFor = 1;
  private act = -1;
  private time = 0;
  /** Seconds since she last did something. */
  private calm = 0;
  private weight = 0;
  private weightTo = 0.6;
  private nextShift = 4;
  private glance = 0;
  private glanceUp = 0;
  private glanceTo = 0;
  private glanceUpTo = 0;
  private nextGlance = 2;
  private blink = 3;
  private turning = 0;
  private lastYaw = 0;
  private sway = 0;
  private swayAside = 0;
  private stroke = 0;
  private tired = 0;
  private pant = 0;
  /** Seconds since her hand slipped, -1 before. */
  private slip = -1;
  private fall = 0;
  private readonly grabs = new Float32Array(12);
  /** 0 .. 1: how far the parasol is open, and whether it is in her hands. */
  open = 0;
  readonly k: number;

  constructor(
    rig: Rig,
    private readonly env: { ground: Ground; ray: Ray },
    height = 1.7,
  ) {
    this.k = height / 1.7;
    this.gait = new Gait(this.k);
    this.rest = standing(rig);
    this.pose = this.rest.slice();
  }

  /** Moves on to the next picture. `floats` is the hero of the sim. */
  update(dt: number, floats: Float32Array, m: Motion): void {
    const act = floats[Hero.act]!;
    const since = floats[Hero.since]!;
    const bits = floats[Hero.bits]!;
    this.time += dt;
    if (dt > 0) {
      const rate = clamp(
        Math.atan2(Math.sin(m.yaw - this.lastYaw), Math.cos(m.yaw - this.lastYaw)) / dt,
        -6,
        6,
      );
      this.turning += (rate - this.turning) * (1 - Math.exp(-8 * dt));
    }
    this.lastYaw = m.yaw;
    const { pose, offset } = this;
    if (act !== this.act) {
      offset.set(pose);
      this.enter(act, m);
    }
    const flies = act === Act.glide || (bits & (HeroBit.guards | HeroBit.planted)) !== 0;
    this.open = clamp(this.open + (flies ? dt / 0.32 : -dt / 0.25));

    pose.set(this.rest);
    this.write(act, since, bits, m, dt, floats[Hero.swing]!);
    if (floats[Hero.charge]! > 0 && act === Act.ground) this.draw(floats[Hero.charge]!);
    this.tire(dt, 1 - floats[Hero.breath]!, act);
    this.face(act, dt, m);
    if (act !== this.act) {
      // What the old move still had is carried over and fades.
      for (let i = 0; i < POSE; i++) offset[i]! -= pose[i]!;
      this.fadeFor = this.act < 0 ? 0 : (FADE[act] ?? 0.2);
      this.fade = this.fadeFor;
      this.act = act;
    }
    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt);
      const w = ramp(0, 1, this.fade / this.fadeFor);
      for (let i = 0; i < POSE; i++) pose[i]! += offset[i]! * w;
    }
  }

  private enter(act: number, m: Motion): void {
    const { env, gait } = this;
    if (act === Act.ground || act === Act.dodge) {
      gait.reset(m, env.ground);
      if (this.act >= 0) gait.land(clamp(-this.fall, 0, 13));
    }
    if (act === Act.climb) {
      this.worldOf(m);
      this.holds.grab(m, env.ray, this.grabs);
    }
    if (act === Act.ground) this.calm = 0;
  }
  /** Where hands and feet of the last pose are in the world. */
  private worldOf(m: Motion): void {
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    for (let i = 0; i < 4; i++) {
      const o = i < 2 ? P.hand + i * HAND : P.foot + (i - 2) * FOOT;
      const [x, y, z] = [this.pose[o]!, this.pose[o + 1]!, this.pose[o + 2]!];
      this.grabs[i * 3] = m.x + c * x + s * z;
      this.grabs[i * 3 + 1] = m.y + y;
      this.grabs[i * 3 + 2] = m.z - s * x + c * z;
    }
  }

  private write(
    act: number,
    since: number,
    bits: number,
    m: Motion,
    dt: number,
    swing: number,
  ): void {
    const { pose, k } = this;
    if (act !== Act.ground) this.fall = m.vy;
    switch (act) {
      case Act.air:
        return this.air(m, since);
      case Act.leap:
        return this.leap(m, since);
      case Act.climb:
        this.holds.update(dt, m, this.env.ray);
        this.holds.write(pose, m, k);
        if (bits & HeroBit.rests) this.shakeOut();
        return;
      case Act.mantle:
        return this.mantle(since);
      case Act.glide:
        return this.glide(m, dt);
      case Act.swim:
        return this.swim(m, dt, false);
      case Act.dive:
        return this.swim(m, dt, true);
      case Act.slide:
        return this.slide(m);
      case Act.roll:
        return this.roll(since);
      case Act.down:
        return this.down(since);
      default:
        this.ground(m, dt);
    }
    if (act === Act.strike) this.strike(since, BLOWS[swing] ?? STRIKE, 0.62, 0.42);
    else if (act === Act.heavy) this.strike(since + 0.4, HEAVY, 1.15, 0.85);
    else if (act === Act.throw) this.toss(since);
    else if (act === Act.hurt) this.hurt(since);
    else if (act === Act.reach) this.reach(since);
    else if (act === Act.dodge) this.duck(since);
    if (bits & HeroBit.guards) this.guard();
  }

  private ground(m: Motion, dt: number): void {
    const { pose, gait, k, time } = this;
    gait.update(dt, m, this.env.ground);
    const { speed, run } = gait;
    const walk = ramp(0.2, 1.2, speed) * (1 - run);
    const idle = 1 - ramp(0.1, 0.8, speed);
    this.calm = speed > 0.3 ? 0 : this.calm + dt;

    // Weight goes from one leg to the other, never at the same interval.
    this.nextShift -= dt;
    if (this.nextShift < 0) {
      this.nextShift = 3.5 + 6 * Math.abs(noise(time * 3.7, 1, 5));
      this.weightTo = -Math.sign(this.weightTo) * (0.45 + 0.55 * Math.abs(noise(time * 2.9, 2, 5)));
    }
    this.weight += (this.weightTo - this.weight) * (1 - Math.exp(-2.2 * dt));
    const w = this.weight * idle;
    pose[P.hips]! += w * 0.042 * k;
    pose[P.tilt + 2]! += w * 0.075;
    pose[P.spine + 2]! -= w * 0.1;
    pose[P.tilt + 1]! += w * 0.09;
    const breath = Math.sin(time * 1.55 + 0.4 * noise(time * 0.3, 7, 3));
    const pant = clamp(0.4 + run);
    pose[P.spine]! += 0.012 * breath * pant + 0.02 * idle * noise(time * 0.21, 3, 9);
    pose[P.spine + 1]! += 0.05 * idle * noise(time * 0.17, 4, 9);
    gait.write(pose, m);
    const low = pose[P.hips + 1]! - 0.918 * k;

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const o = P.hand + i * HAND;
      const s = gait.arm(i);
      const hang = 0.06 + 0.03 * noise(time * 0.23, 11 + i, 4) * idle;
      // Runners' elbows are bent, and bend more in front.
      const a = mix(hang + s * 0.42 * walk, -0.32 + s * 0.8, run);
      const bend = mix(0.2 + 0.12 * walk * (1 + s), 1.5 + 0.28 * s, run);
      swingArm(pose, i, a, bend, 0.2 + 0.05 * idle, k);
      pose[o + 1]! += low + 0.004 * breath;
      // The body turns under the arms and takes them along.
      const lead = Math.sin(pose[P.tilt + 1]! + pose[P.spine + 1]!) * side * 0.12;
      pose[o + 2]! -= lead;
      pose[o + 2]! +=
        (Math.sin(pose[P.tilt]!) + Math.sin(pose[P.tilt]! + pose[P.spine]!)) * 0.2 * k;
      pose[o]! += pose[P.hips]!;
      pose[o + Hand.twist] = mix(0.35, 0.1, run);
      pose[o + Hand.curl] = mix(0.42 + 0.1 * noise(time * 0.4, 15 + i, 2), 1.1, run);
      pose[o + Hand.thumb] = mix(0.25, 0.7, run);
    }
    // Standing about, a hand goes to the strap on her shoulder.
    const strap = ramp(2.4, 3.3, this.calm) * ramp(-0.25, 0.15, noise(time * 0.075, 21, 6) + 0.1);
    if (strap > 0) {
      this.hand(LEFT, strap, -0.055, 1.27, -0.175, -1, -0.7, 0.1, 1.25);
      pose[LEFT + Hand.flex]! += 0.5 * strap;
      pose[LEFT + Hand.twist]! += 0.9 * strap;
    }
  }

  /** Brings a hand to a place by `w`, with everything that belongs to it. */
  private hand(
    o: number,
    w: number,
    x: number,
    y: number,
    z: number,
    ex: number,
    ey: number,
    ez: number,
    curl: number,
  ): void {
    const { pose, k } = this;
    const to = [x * k, y * k, z * k, ex, ey, ez];
    for (let c = 0; c < 6; c++) pose[o + c]! += (to[c]! - pose[o + c]!) * w;
    pose[o + Hand.curl]! += (curl - pose[o + Hand.curl]!) * w;
    pose[o + Hand.thumb]! += (curl * 0.6 - pose[o + Hand.thumb]!) * w;
  }

  private air(m: Motion, since: number): void {
    const { pose, k, time } = this;
    const v = Math.hypot(m.vx, m.vz);
    const go = ramp(0.5, 4, v);
    // From the push to the long fall.
    const up = ramp(-1, 4, m.vy);
    const drop = ramp(-6, -13, m.vy);
    const lead = this.gait.phase < 0.5 ? 0 : 1;
    const start = ramp(0, 0.16, since);
    for (let i = 0; i < 2; i++) {
      const first = i === lead;
      const side = i === 0 ? -1 : 1;
      const flap = drop * 0.05 * Math.sin(time * 9 + i * 2.4);
      const y = mix(first ? 0.36 : 0.2, first ? 0.17 : 0.24, 1 - up) + 0.08 * drop + flap;
      const z = mix(
        first ? -0.24 * go - 0.06 : 0.36 * go + 0.08,
        first ? -0.2 * go - 0.05 : 0.16 * go + 0.06,
        1 - up,
      );
      setFoot(
        pose,
        i,
        side * mix(0.09, 0.15, drop) * k,
        mix(0.11, y, start) * k,
        z * k,
        mix(first ? -0.1 : -0.75, -0.35, drop),
      );
      pose[P.foot + i * FOOT + Foot.knee] = 0.18;
      const armUp =
        mix(1.02, 1.34 + 0.06 * Math.sin(time * 11 + i * 3), drop) +
        (first ? -0.05 : 0.12) * up * go;
      setHand(
        pose,
        P.hand + i * HAND,
        side * mix(0.32, 0.52, drop) * k,
        armUp * k,
        (first ? 0.12 : -0.26) * go * k * (1 - drop) - 0.05,
        side,
        -0.4,
        0.8,
        0.35,
      );
    }
    pose[P.hips + 1] = 0.93 * k;
    pose[P.tilt] = -0.16 * go - 0.06 * up;
    pose[P.spine] = -0.14 * go + 0.1 * up - 0.16 * drop;
    pose[P.tilt + 2] = clamp(-this.turning * 0.03, -0.2, 0.2);
    pose[P.head] = -0.1 - 0.35 * drop;
  }

  private leap(m: Motion, since: number): void {
    const { pose, k } = this;
    const t = ramp(0, 0.3, since);
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const aside = clamp((m.vx * c - m.vz * s) / 4, -1, 1);
    const up = clamp(m.vy / 4, -1, 1);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const far = side * aside > 0 ? 1 : 0.4;
      setHand(
        pose,
        P.hand + i * HAND,
        (side * 0.2 + aside * 0.3 * t) * k,
        (1.45 + 0.42 * t * Math.max(up, far * 0.8)) * k,
        -0.26 * k,
        side,
        -0.8,
        0.3,
        0.3,
      );
      setFoot(
        pose,
        i,
        (side * 0.13 - aside * 0.22 * t) * k,
        (0.28 - 0.18 * t * up + (i ? 0.12 : 0)) * k,
        0.05 * k,
        -0.5 * t,
      );
      pose[P.foot + i * FOOT + Foot.knee] = 0.5;
    }
    pose[P.hips + 1] = (0.94 + 0.05 * t) * k;
    pose[P.tilt + 2] = -aside * 0.35 * t;
    pose[P.head] = 0.35 * up;
    pose[P.head + 1] = -aside * 0.6;
  }

  private shakeOut(): void {
    // One arm at a time hangs and is shaken.
    const { time } = this;
    const beat = (time * 0.22) % 2;
    const i = beat < 1 ? 0 : 1;
    const w = Math.sin(Math.PI * (beat % 1)) ** 0.5;
    const side = i === 0 ? -1 : 1;
    const tremble = 0.02 * Math.sin(time * 26) * ramp(0.7, 1, w);
    this.hand(
      P.hand + i * HAND,
      ramp(0.3, 0.9, w),
      side * 0.3 + tremble,
      0.86,
      0.08,
      side,
      0,
      0.6,
      0.3,
    );
  }

  private mantle(since: number): void {
    const { pose, k } = this;
    // Pull, turn the wrists over, push down, a knee, up.
    const t = clamp(since / 0.55);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const y = mix(1.55, 0.78, ramp(0, 0.75, t));
      setHand(
        pose,
        P.hand + i * HAND,
        side * mix(0.24, 0.3, t) * k,
        y * k,
        mix(-0.36, -0.2, ramp(0.3, 0.9, t)) * k,
        side,
        0.3 * t,
        0.9,
        0.35,
      );
      pose[P.hand + i * HAND + Hand.side] = 0.9 * ramp(0.25, 0.6, t) * (1 - ramp(0.8, 1, t));
      const knee = i === 1 ? ramp(0.35, 0.75, t) : ramp(0.7, 1, t);
      setFoot(
        pose,
        i,
        side * 0.12 * k,
        (0.08 + 0.4 * bump(knee - 0.5, 0.4)) * k,
        mix(0.22, -0.02, knee) * k,
        -0.6 * (1 - knee),
      );
      pose[P.foot + i * FOOT + Foot.knee] = 0.45;
    }
    pose[P.hips + 1] = (0.92 - 0.1 * bump(t - 0.7, 0.3)) * k;
    pose[P.tilt] = -0.75 * bump(t - 0.6, 0.35);
    pose[P.spine] = -0.35 * bump(t - 0.6, 0.35);
    pose[P.head] = 0.1;
  }

  /** Both hands on the handle over her head, the body hanging and swinging below. */
  private glide(m: Motion, dt: number): void {
    const { pose, k, time } = this;
    const v = Math.hypot(m.vx, m.vz);
    const want = clamp(v / 9.5) * 0.42 + 0.04 * noise(time * 0.8, 1, 13);
    this.sway += (want - this.sway) * (1 - Math.exp(-3 * dt));
    this.swayAside +=
      (clamp(-this.turning * 0.12, -0.5, 0.5) - this.swayAside) * (1 - Math.exp(-3 * dt));
    setHand(pose, RIGHT, 0.045 * k, 1.8 * k, -0.17 * k, 0.9, -0.2, -0.3, 1.5);
    setHand(pose, LEFT, -0.045 * k, 1.68 * k, -0.17 * k, -0.9, -0.3, -0.3, 1.5);
    for (const o of [LEFT, RIGHT]) {
      pose[o + Hand.thumb] = 0.9;
      pose[o + Hand.twist] = 0.9;
      pose[o + Hand.side] = 0.5;
    }
    pose[P.hips + 1] = 0.9 * k;
    pose[P.tilt] = 0.05;
    pose[P.spine] = 0.12;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const own = noise(time * 0.7, 30 + i, 14);
      setFoot(
        pose,
        i,
        side * (0.07 + 0.02 * own) * k,
        (0.13 + 0.06 * i + 0.05 * own) * k,
        (0.1 + 0.16 * i + 0.06 * own) * k,
        -0.75,
      );
    }
    tip(pose, 1.9 * k, -0.17 * k, -this.sway, this.swayAside * 0.4, 0.35);
    pose[P.head] = 0.02 - 0.14 * clamp(-m.vy / 4);
  }

  private swim(m: Motion, dt: number, under: boolean): void {
    const { pose, k, time } = this;
    const v = Math.hypot(m.vx, m.vz, under ? m.vy : 0);
    const go = ramp(0.25, 1.4, v);
    this.stroke = (this.stroke + dt * mix(0.75, 0.62 + v * 0.1, go)) % 1;
    const s = this.stroke;
    // Breaststroke: the arms pull, come in and shoot forward; then the legs kick, then she glides.
    const pull = ramp(0.05, 0.38, s) * (1 - ramp(0.5, 0.72, s));
    const tuck = bump(s - 0.48, 0.12);
    const draw = bump(s - 0.56, 0.13);
    const kick = bump(s - 0.72, 0.1);
    const tread = Math.sin(time * 3.1);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const wave = Math.sin(time * 2.3 + i * 0.4);
      const x = mix(0.36 + 0.13 * wave, 0.07 + 0.4 * pull * (1 - tuck), go);
      const y = mix(1.17 + 0.03 * Math.cos(time * 2.3), 1.86 - 0.62 * pull - 0.32 * tuck, go);
      const z = mix(-0.32, -0.06 - 0.16 * pull - 0.12 * tuck, go);
      setHand(
        pose,
        P.hand + i * HAND,
        side * x * k,
        y * k,
        z * k,
        side,
        mix(-0.5, 0.1, go),
        0.3,
        0.12,
      );
      pose[P.hand + i * HAND + Hand.twist] = mix(1.3, 1.2 - 0.9 * pull, go);
      const cycle = Math.sin(time * 3.1 + (i ? Math.PI : 0));
      setFoot(
        pose,
        i,
        side * mix(0.16 + 0.07 * cycle, 0.06 + 0.17 * draw + 0.24 * kick, go) * k,
        mix(0.25 + 0.1 * cycle, 0.09 + 0.36 * draw + 0.14 * kick, go) * k,
        mix(0.02 + 0.12 * cycle, 0.05 + 0.2 * draw, go) * k,
        mix(-0.4, -1.15 + 0.9 * draw, go),
      );
      pose[P.foot + i * FOOT + Foot.knee] = mix(0.4, 0.2 + 0.7 * draw, go);
    }
    pose[P.hips + 1] = 0.92 * k;
    pose[P.tilt] = 0;
    pose[P.spine] = 0.12 * go + 0.1 * tuck * go;
    const climb = under ? Math.atan2(m.vy, Math.max(Math.hypot(m.vx, m.vz), 0.3)) : 0;
    const flat = mix(-0.22, under ? -1.5 + climb : -1.18 + 0.2 * tuck, go);
    tip(pose, 1.42 * k, 0, flat, 0.05 * tread * (1 - go), 0);
    // The neck stays at the surface.
    const lift = under ? 0 : 0.02 + 0.05 * tuck * go;
    pose[P.head] = under ? climb * 0.8 - 0.3 * go : 0.08 * go;
    for (const o of [P.hips, LEFT, RIGHT, P.foot, P.foot + FOOT]) pose[o + 1]! += lift - 0.08 * go;
  }

  private slide(m: Motion): void {
    const { pose, k, time } = this;
    const shake = noise(time * 13, 1, 17);
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const steep = clamp(-(m.nx * s + m.nz * c) / Math.max(m.ny, 0.4), -1.4, 1.4);
    const v = Math.hypot(m.vx, m.vz);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const z = i === 0 ? -0.36 : -0.02;
      setFoot(
        pose,
        i,
        side * 0.14 * k,
        0.105 * k - z * -steep * 0.9 + 0.01 * shake,
        z * k,
        0.1 - Math.atan(steep) * 0.9,
      );
      pose[P.foot + i * FOOT + Foot.knee] = 0.3;
      const wave = noise(time * 3, 40 + i, 18);
      setHand(
        pose,
        P.hand + i * HAND,
        side * (0.48 + 0.06 * wave) * k,
        (0.95 + (i ? -0.18 : 0.16) + 0.12 * wave) * k,
        (i ? 0.26 : -0.2) * k,
        side,
        -0.6,
        0.6,
        0.2,
      );
      pose[P.hand + i * HAND + Hand.spread] = 0.9;
    }
    pose[P.hips + 1] = (0.6 + 0.015 * shake) * k;
    pose[P.hips + 2] = 0.12 * k;
    pose[P.tilt] = 0.05 + 0.02 * v;
    pose[P.spine] = -0.42;
    pose[P.tilt + 2] = clamp(this.turning * 0.05, -0.25, 0.25);
    pose[P.head] = -0.25;
  }

  private roll(since: number): void {
    const { pose, k } = this;
    const t = clamp(since / 0.5);
    const ball = ramp(0, 0.22, t) * ramp(1, 0.72, t);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      setFoot(
        pose,
        i,
        side * 0.11 * k,
        mix(0.105, 0.34, ball) * k,
        mix(i ? -0.1 : 0.08, -0.16, ball) * k,
        -0.4 * ball,
      );
      setHand(
        pose,
        P.hand + i * HAND,
        side * mix(0.28, 0.2, ball) * k,
        mix(0.95, 0.52, ball) * k,
        mix(-0.2, -0.42, ball) * k,
        side,
        -0.2,
        0.7,
        0.9,
      );
    }
    pose[P.hips + 1] = mix(0.86, 0.56, ball) * k;
    pose[P.hips + 2] = 0.16 * ball * k;
    pose[P.tilt] = -0.35 - 0.3 * ball;
    pose[P.spine] = -0.3 - 1.0 * ball;
    pose[P.head] = -0.4 - 1.0 * ball;
    const turn = -2 * Math.PI * ramp(0.02, 0.98, t);
    const low = 0.42 * k;
    tip(pose, mix(low + 0.12, low, ball), 0, turn, 0.25 * Math.sin(Math.PI * t), 1);
  }

  private down(since: number): void {
    const { pose, k } = this;
    // To the knees, then over on her side.
    const knees = ramp(0, 0.45, since);
    const lies = ramp(0.4, 1.15, since);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      setFoot(
        pose,
        i,
        side * 0.13 * k,
        mix(0.105, 0.09, knees) * k,
        mix(0.02, 0.42 - 0.12 * i, knees) * k,
        -1.3 * knees,
      );
      setHand(
        pose,
        P.hand + i * HAND,
        side * 0.26 * k,
        mix(0.9, 0.55, knees) * k,
        mix(-0.1, -0.3, lies) * k,
        side,
        -0.4,
        0.8,
        0.5,
      );
    }
    pose[P.hips + 1] = mix(0.9, 0.5, knees) * k;
    pose[P.tilt] = -0.2 * knees;
    pose[P.spine] = -0.5 * knees;
    pose[P.head] = -0.7 * knees;
    pose[P.lids] = lies;
    if (lies > 0) {
      tip(pose, 0.1 * k, 0, 0, 1.42 * lies, 1);
      for (const o of [P.hips, LEFT, RIGHT, P.foot, P.foot + FOOT]) {
        pose[o]! += 0.5 * lies * k;
        pose[o + 1] = Math.max(pose[o + 1]!, (o === P.hips ? 0.15 : 0.07) * k);
      }
    }
  }

  /** There is no gauge: how far she is out of breath shows in how she moves. */
  private tire(dt: number, spent: number, act: number): void {
    const { pose } = this;
    this.tired += (clamp(spent * 1.15) - this.tired) * (1 - Math.exp(-3 * dt));
    const t = this.tired;
    this.pant += dt * mix(1.6, 6.5, t);
    if (t < 0.05) return;
    const breath = Math.sin(this.pant) * t;
    pose[P.spine]! += 0.035 * breath;
    pose[P.head]! += 0.03 * breath;
    pose[P.jaw]! += 0.1 * ramp(0.35, 0.9, t) * (0.7 + 0.3 * Math.sin(this.pant));
    pose[LEFT + 1]! += 0.012 * breath;
    pose[RIGHT + 1]! += 0.012 * breath;
    if (act === Act.ground) {
      pose[P.tilt]! -= 0.1 * t;
      pose[P.spine]! -= 0.16 * t;
      pose[P.head]! += 0.12 * t;
      return;
    }
    if (act !== Act.climb) return;
    // Near the end one hand slips, once, and finds its hold again.
    if (t > 0.88 && this.slip < 0) this.slip = 0;
    if (t < 0.6) this.slip = -1;
    if (this.slip < 0 || this.slip > 1) return;
    this.slip += dt;
    const w = ramp(0, 0.09, this.slip) * ramp(0.95, 0.5, this.slip);
    pose[RIGHT + 1]! -= 0.42 * w;
    pose[RIGHT + 2]! += 0.22 * w;
    pose[RIGHT]! += 0.12 * w;
    pose[P.tilt + 2]! -= 0.16 * w;
    pose[P.hips + 1]! -= 0.05 * w;
  }
  /** Winds up for the heavy blow for as long as it is drawn. */
  private draw(charge: number): void {
    this.strike(0.1 + 0.3 * charge, HEAVY, 1.15, 0.85);
    this.pose[P.hips]! += 0.004 * charge * Math.sin(this.time * 31);
  }
  private strike(since: number, keys: typeof STRIKE, over: number, ends: number): void {
    const { pose, k } = this;
    const at = (i: number): number => keys(since, i);
    const w = ramp(0, 0.08, since) * ramp(over, ends, since);
    this.hand(RIGHT, w, at(1), at(2), at(3), 0.8, -0.5, 0.5, 1.5);
    // The second hand holds the handle's end.
    this.hand(LEFT, w * 0.9, at(1) - 0.1, at(2) - 0.12, at(3) + 0.03, -0.8, -0.6, 0.2, 1.5);
    pose[RIGHT + Hand.side]! += at(4) * w;
    pose[P.spine + 1]! += at(5) * w;
    pose[P.spine]! += at(6) * w;
    pose[P.tilt + 1]! += at(5) * 0.4 * w;
    pose[P.hips + 1]! -= at(7) * w * k;
  }
  private toss(since: number): void {
    const w = ramp(0, 0.1, since) * ramp(0.7, 0.45, since);
    const at = (i: number): number => TOSS(since, i);
    this.hand(RIGHT, w, at(1), at(2), at(3), 0.9, -0.3, 0.4, since > 0.26 ? 0.2 : 1.2);
    this.hand(LEFT, w * 0.8, -0.3, 1.25, -0.4, -1, -0.5, 0.2, 0.3);
    this.pose[P.spine + 1]! += at(4) * w;
  }
  private hurt(since: number): void {
    const { pose, k } = this;
    const w = Math.exp(-since * 5) * ramp(0, 0.05, since);
    pose[P.spine]! += 0.55 * w;
    pose[P.head]! += 0.45 * w;
    pose[P.tilt]! += 0.2 * w;
    pose[P.hips + 1]! -= 0.12 * w * k;
    pose[P.hips + 2]! += 0.08 * w;
    this.hand(LEFT, w, -0.3, 1.25, -0.32, -1, -0.4, 0.2, 0.3);
    this.hand(RIGHT, w, 0.34, 1.12, -0.28, 1, -0.4, 0.2, 0.3);
    pose[P.lids] = w;
  }
  private reach(since: number): void {
    const w = ramp(0, 0.2, since) * ramp(0.75, 0.5, since);
    this.pose[P.spine]! -= 0.4 * w;
    this.pose[P.tilt]! -= 0.25 * w;
    this.pose[P.hips + 1]! -= 0.16 * w * this.k;
    this.hand(RIGHT, w, 0.14, 0.85, -0.55, 0.8, 0, 0.6, 0.7);
  }
  private duck(since: number): void {
    const w = ramp(0, 0.07, since) * ramp(0.42, 0.22, since);
    this.pose[P.hips + 1]! -= 0.24 * w * this.k;
    this.pose[P.spine]! -= 0.4 * w;
    this.hand(LEFT, w, -0.38, 0.95, -0.2, -1, 0, 0.5, 0.4);
    this.hand(RIGHT, w, 0.38, 0.9, -0.15, 1, 0, 0.5, 0.4);
  }
  /** The open parasol held out in front with both hands. */
  private guard(): void {
    const w = ramp(0, 0.6, this.open);
    this.hand(RIGHT, w, 0.1, 1.14, -0.2, 0.9, -0.6, 0.3, 1.5);
    this.hand(LEFT, w, 0.02, 1.22, -0.42, -0.9, -0.7, 0.1, 1.5);
    this.pose[P.spine]! -= 0.12 * w;
    this.pose[P.hips + 1]! -= 0.05 * w * this.k;
  }

  /** Head and eyes: where she goes, what she glances at, blinking. */
  private face(act: number, dt: number, m: Motion): void {
    const { pose, time } = this;
    const v = Math.hypot(m.vx, m.vz);
    this.nextGlance -= dt;
    if (this.nextGlance < 0) {
      this.nextGlance = 1.2 + 3.8 * Math.abs(noise(time * 5.3, 3, 23));
      const wide = v > 1 ? 0.35 : 0.8;
      this.glanceTo = wide * noise(time * 7.1, 4, 23);
      this.glanceUpTo = 0.16 * noise(time * 6.3, 5, 23) - 0.03;
    }
    // Eyes jump there, the head follows.
    const follow = 1 - Math.exp(-4.5 * dt);
    this.glance += (this.glanceTo - this.glance) * follow;
    this.glanceUp += (this.glanceUpTo - this.glanceUp) * follow;
    const free = act === Act.ground || act === Act.glide || act === Act.swim ? 1 : 0.2;
    const eyes = clamp(this.glanceTo - this.glance, -0.5, 0.5);
    pose[P.head + 1]! += this.glance * 0.8 * free + clamp(this.turning * 0.13, -0.6, 0.6) * free;
    pose[P.head]! += this.glanceUp * free;
    pose[P.head + 2]! += 0.03 * noise(time * 0.3, 6, 23) * free;
    pose[P.eyes] = eyes * free;
    pose[P.eyes + 1] = clamp(this.glanceUpTo - this.glanceUp, -0.3, 0.3) * free;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.6 + 4.5 * Math.abs(noise(time * 4.1, 8, 23));
    pose[P.lids] = Math.max(
      pose[P.lids]!,
      0.12,
      ramp(0.16, 0.08, this.blink) * ramp(0, 0.05, this.blink),
    );
  }
}

/** Seconds a move takes to replace the one before. */
const FADE: Readonly<Record<number, number>> = {
  [Act.ground]: 0.16,
  [Act.air]: 0.18,
  [Act.climb]: 0.25,
  [Act.glide]: 0.35,
  [Act.swim]: 0.45,
  [Act.dive]: 0.45,
  [Act.roll]: 0.1,
  [Act.mantle]: 0.15,
  [Act.leap]: 0.12,
  [Act.slide]: 0.25,
  [Act.strike]: 0.06,
  [Act.heavy]: 0.08,
  [Act.hurt]: 0.05,
};
/** Seconds; right hand xyz; the wrist; turn and bend of the chest; how deep she goes. */
const STRIKE = curve([
  [0, 0.3, 1.05, -0.15, 0, 0, 0, 0],
  [0.13, 0.36, 1.52, 0.16, 1.1, -0.65, 0.1, 0.02],
  [0.25, 0.05, 1.1, -0.52, 0.1, 0.35, -0.3, 0.1],
  [0.36, -0.24, 0.86, -0.34, -0.3, 0.75, -0.35, 0.09],
  [0.6, 0.1, 1.0, -0.25, 0, 0.1, -0.05, 0.02],
]);
/** Back from the left, and down from above. */
const BACK = curve([
  [0, -0.1, 1.0, -0.3, 0, 0.1, 0, 0],
  [0.13, -0.3, 1.3, -0.1, -0.9, 0.7, 0, 0.03],
  [0.25, 0.05, 1.1, -0.54, -0.1, -0.1, -0.3, 0.1],
  [0.36, 0.42, 1.0, -0.25, 0.4, -0.6, -0.2, 0.06],
  [0.6, 0.3, 1.0, -0.15, 0, 0, 0, 0],
]);
const OVER = curve([
  [0, 0.3, 1.05, -0.15, 0, 0, 0, 0],
  [0.13, 0.17, 1.78, 0.06, 1.2, -0.2, 0.25, 0],
  [0.25, 0.08, 1.15, -0.56, 0.2, 0.05, -0.35, 0.13],
  [0.36, 0.06, 0.7, -0.46, -0.2, 0.1, -0.65, 0.2],
  [0.6, 0.2, 1.0, -0.2, 0, 0, 0, 0.02],
]);
const BLOWS = [STRIKE, BACK, OVER];
const HEAVY = curve([
  [0, 0.3, 1.05, -0.15, 0, 0, 0, 0],
  [0.4, 0.17, 1.82, 0.12, 1.2, -0.2, 0.32, -0.02],
  [0.54, 0.1, 1.2, -0.56, 0.2, 0.05, -0.3, 0.12],
  [0.64, 0.08, 0.62, -0.46, -0.2, 0.1, -0.75, 0.24],
  [0.85, 0.08, 0.66, -0.42, -0.2, 0.1, -0.65, 0.2],
  [1.15, 0.2, 1.0, -0.25, 0, 0, 0, 0],
]);
const TOSS = curve([
  [0, 0.3, 1.1, -0.1, 0],
  [0.16, 0.4, 1.55, 0.2, -0.7],
  [0.3, 0.16, 1.55, -0.45, 0.4],
  [0.45, -0.1, 1.0, -0.4, 0.7],
  [0.7, 0.2, 1.0, -0.1, 0],
]);
