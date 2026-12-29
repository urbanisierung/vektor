/**
 * Whatever a foot does to the ball: passes, shots, lofts, volleys, pokes, and touches while they run. The sim says when and
 * where the ball is met; this leads the foot there from wherever it is, sets the other one beside the ball and moves the body
 * so that both can reach. After the meeting the leg swings through and the gait takes it back.
 */
import { Act, Part, Trick } from "@vektor/football-wasm";
import { clamp, FOOT, Foot, HAND, mix, P, ramp } from "@vektor/people";
import { ANKLE } from "./gait";
import { handOut, hermite, sideOf, window, wrap } from "./limbs";
import type { Mover } from "./mover";
import { K, SHOT_WIDTH, strike } from "./record";

const enum With {
  inside,
  laces,
  under,
  outside,
  heel,
  /** Reaches out for it and blocks. */
  poke,
  /** On top of it. */
  sole,
}
interface Swing {
  /** How far behind the hip the foot goes first, and how high, metres; toes hang then. */
  back: number;
  high: number;
  hang: number;
  /** Metres per second at the ball. */
  fast: number;
  /** Follow-through: how far, how high, how long. */
  on: number;
  up: number;
  after: number;
  /** Place of the body against the ball at the meeting: behind it, to the side of the standing leg. */
  behind: number;
  beside: number;
  /** Turning of hips and chest, 0..1; the trunk's bend over the ball, radians, backwards positive. */
  wind: number;
  bend: number;
}
const SWINGS: Readonly<Record<Exclude<With, With.sole>, Swing>> = {
  [With.inside]: {
    back: 0.34,
    high: 0.27,
    hang: 0.35,
    fast: 7,
    on: 0.42,
    up: 0.3,
    after: 0.17,
    behind: 0.24,
    beside: 0.16,
    wind: 0.45,
    bend: -0.1,
  },
  [With.laces]: {
    back: 0.55,
    high: 0.56,
    hang: 1.25,
    fast: 14,
    on: 0.72,
    up: 0.82,
    after: 0.27,
    behind: 0.27,
    beside: 0.27,
    wind: 1,
    bend: -0.16,
  },
  [With.under]: {
    back: 0.5,
    high: 0.45,
    hang: 1,
    fast: 11,
    on: 0.62,
    up: 0.72,
    after: 0.22,
    behind: 0.32,
    beside: 0.21,
    wind: 0.8,
    bend: 0.12,
  },
  [With.outside]: {
    back: 0.3,
    high: 0.3,
    hang: 0.6,
    fast: 7,
    on: 0.35,
    up: 0.32,
    after: 0.16,
    behind: 0.22,
    beside: 0.1,
    wind: 0.3,
    bend: -0.1,
  },
  [With.heel]: {
    back: -0.3,
    high: 0.25,
    hang: -0.1,
    fast: 6,
    on: 0.3,
    up: 0.34,
    after: 0.18,
    behind: -0.22,
    beside: 0.17,
    wind: 0.1,
    bend: -0.05,
  },
  [With.poke]: {
    back: 0.05,
    high: 0.2,
    hang: 0,
    fast: 3,
    on: 0.14,
    up: 0.16,
    after: 0.2,
    behind: 0.52,
    beside: 0.12,
    wind: 0.15,
    bend: -0.2,
  },
};
/** How far a kick swings like the recorded shot, 0: not at all, drawn by hand. */
const LIKE: Readonly<Record<Exclude<With, With.sole>, number>> = {
  [With.laces]: 1,
  [With.under]: 0.95,
  [With.inside]: 0.62,
  [With.outside]: 0,
  [With.heel]: 0,
  [With.poke]: 0,
};
/** By `About.variant`: with power, placed with a bend, chipped. */
const SHOTS = [With.laces, With.inside, With.under] as const;
const TRICKS: Readonly<Record<number, With>> = {
  [Trick.dragBack]: With.sole,
  [Trick.roulette]: With.sole,
  [Trick.roll]: With.sole,
  [Trick.flick]: With.under,
  [Trick.heel]: With.outside,
  [Trick.turn]: With.inside,
};
const KICKS: ReadonlySet<number> = new Set([Act.pass, Act.shoot, Act.loft, Act.volley, Act.tackle]);

/** Where a foot is led to, in the world, and how surely. */
interface Touch {
  w: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  knee: number;
}
const touch = (): Touch => ({ w: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, knee: 0 });

export class Kick {
  on = false;
  /** Which foot swings. */
  i = 1;
  private how: Exclude<With, With.sole> = With.inside;
  /** The swing itself takes at most this long before the ball is met; until it starts they run on. */
  private start = 0;
  /** Seconds from the act's beginning to the meeting. */
  private whole = 0.2;
  /** Direction of the ball, unit, on the ground. */
  private dx = 0;
  private dz = -1;
  /** 0..1: how hard. */
  private hard = 0.5;
  /** The foot when it began, relative to the body. */
  private readonly from = new Float32Array(6);
  private readonly shift0 = new Float32Array(2);
  private readonly shift1 = new Float32Array(2);
  private turn0 = 0;
  private turn1 = 0;
  private planted = false;
  /** The step beside the ball had to be shorter than it should. */
  private nearly = false;
  /** Touches without a swing, per foot. */
  private readonly touch = [touch(), touch()] as const;
  private wished = 0;
  /** The foot at the contact, against the body. */
  private cx = 0;
  private cz = 0;
  private last = 1;

  constructor(private readonly me: Mover) {}

  /** On which side the foot of a trick is. */
  trickSide(): number {
    return sideOf(this.last);
  }
  guides(i: number): boolean {
    return this.touch[i]!.w > 0.3 && this.last === i && this.me.meetIn > -0.02;
  }

  /** How much the body goes along so that foot i gets where it must be, 0..1: around the contact only. */
  pull(i: number): number {
    if (this.on) return i === this.i ? window(this.me.meetIn, -0.14, 0, 0.02, 0.16) : 0;
    return this.last === i ? this.touch[i]!.w : 0;
  }

  begin(px: number, pz: number, yaw: number, _last: number): void {
    const { me } = this;
    const feet = me.part === Part.leftFoot || me.part === Part.rightFoot;
    if (!KICKS.has(me.act) || !feet || me.meetIn < 0.03 || me.meetIn > 2) {
      this.end();
      return;
    }
    this.end();
    this.on = true;
    this.planted = false;
    this.i = me.part === Part.leftFoot ? 0 : 1;
    this.whole = me.since + me.meetIn;
    this.start = Math.max(me.since, this.whole - 0.3);
    this.shift0.set(me.shift);
    this.turn0 = me.turn;
    // Where the ball goes; unknown: straight ahead.
    const speed = Math.hypot(me.aim[0]!, me.aim[2]!);
    if (speed > 0.5) {
      this.dx = me.aim[0]! / speed;
      this.dz = me.aim[2]! / speed;
      this.hard = clamp((speed - 6) / 20);
    } else {
      this.dx = -Math.sin(yaw);
      this.dz = -Math.cos(yaw);
      this.hard = me.act === Act.shoot ? 0.8 : 0.4;
    }
    const a = wrap(Math.atan2(-this.dx, -this.dz) - yaw);
    const ks = sideOf(this.i);
    const act = me.act;
    if (act === Act.tackle) this.how = With.poke;
    else if (act === Act.shoot) this.how = SHOTS[me.variant] ?? With.laces;
    else if (act === Act.volley) this.how = With.laces;
    else if (act === Act.loft) this.how = With.under;
    else if (me.variant === 2 || Math.abs(a) > 2.4) this.how = With.heel;
    else if (me.variant === 1) this.how = With.laces;
    else if (a * ks < -0.55) this.how = With.outside;
    else this.how = With.inside;
    // The body turns into the kick as far as the foot does not do it alone.
    const alone = this.how === With.inside ? 0.45 : this.how === With.outside ? 0.7 : 0.12;
    this.turn1 = this.how === With.heel ? wrap(a - Math.PI) : a - clamp(a, -alone, alone);
    if (this.how === With.poke) this.turn1 = clamp(a, -0.6, 0.6) * 0.5;
  }

  /** Where the body has to be when the ball is met, against where the sim will have it; no more than needed. */
  private place(px: number, pz: number): void {
    const { me } = this;
    const s = SWINGS[this.how];
    const ks = sideOf(this.i);
    const { k } = me;
    const left = Math.max(me.meetIn, 0);
    const nx =
      me.meetAt[0]! - this.dx * s.behind * k + this.dz * ks * s.beside * k - px - me.vx * left;
    const nz =
      me.meetAt[2]! - this.dz * s.behind * k - this.dx * ks * s.beside * k - pz - me.vz * left;
    const far = Math.hypot(nx, nz);
    const free = this.how === With.inside ? 0.13 : 0.08;
    const part = far > free ? Math.min(far - free, 1.2, 0.12 + 5 * this.whole) / far : 0;
    this.shift1[0] = nx * part;
    this.shift1[1] = nz * part;
  }

  end(): void {
    const { gait } = this.me;
    if (this.on) gait.release(this.i);
    this.on = false;
    gait.frozen = false;
  }

  /** Moves the body for the kick; false: nothing to do. */
  lead(px: number, pz: number): boolean {
    const { me } = this;
    if (!this.on) return false;
    if (me.meetIn < 0) {
      // Exactly there in the frame in which the ball goes.
      if (me.meetIn < -me.dt) return false;
    } else this.place(px, pz);
    const e = ramp(0, 1, clamp(me.since / this.whole));
    const { shift } = me;
    for (let c = 0; c < 2; c++) shift[c] = mix(this.shift0[c]!, this.shift1[c]!, e);
    me.turn = mix(this.turn0, this.turn1, e);
    return true;
  }

  /** Before the gait: the swinging foot, and the step beside the ball. */
  steps(): void {
    this.touches();
    if (!this.on) return;
    const { me, i } = this;
    const { gait, k } = me;
    // The ball may be there sooner or later than first thought.
    if (me.meetIn > 0 && me.meetIn < 2)
      this.whole = Math.max(me.since + me.meetIn, this.start + 0.02);
    const { whole } = this;
    const t = me.since;
    const s = SWINGS[this.how];
    const ks = sideOf(i);
    const span0 = whole - this.start;
    const other = 1 - i;
    const after = s.after * mix(0.75, 1.15, this.hard);
    if (t > whole + after) {
      // It is through: the gait goes on, the standing foot in the middle of its turn.
      gait.frozen = false;
      gait.release(i);
      this.on = false;
      return;
    }
    if (t < this.start) return;
    const step = (s.behind - (this.how === With.laces ? 0.2 : 0.17)) * k;
    const wide = (this.how === With.laces ? 0.31 : s.beside + 0.11) * k;
    const sx = me.meetAt[0]! - this.dx * step + this.dz * ks * wide;
    const sz = me.meetAt[2]! - this.dz * step - this.dx * ks * wide;
    const left = Math.max(me.meetIn, 0);
    if (Math.hypot(me.meetAt[0]! - me.x, me.meetAt[2]! - me.z) > 1.5 + 9 * left) {
      // Somebody else was there first.
      this.end();
      return;
    }
    if (this.planted && !this.nearly) gait.retarget(other, sx, sz);
    if (!this.planted) {
      const f = gait.feet[i]!;
      const { from } = this;
      from[0] = f.x - me.x;
      from[1] = f.y;
      from[2] = f.z - me.z;
      from[3] = f.yaw;
      from[4] = f.pitch;
      from[5] = f.toe;
      // Beside the ball, toes where it will go.
      this.planted = true;
      gait.frozen = true;
      const time = whole - this.start;
      const yaw =
        Math.atan2(-this.dx, -this.dz) + (this.how === With.heel ? Math.PI : 0) + ks * 0.12;
      // In a tenth of a second nobody makes a long step.
      const f2 = gait.feet[other]!;
      const near = Math.min(
        1,
        (11 * time * 0.68) / Math.max(Math.hypot(sx - f2.x, sz - f2.z), 0.01),
      );
      this.nearly = near < 1;
      gait.stepTo(
        other,
        f2.x + (sx - f2.x) * near,
        f2.z + (sz - f2.z) * near,
        yaw,
        time * 0.68,
        time * 0.32 + Math.min(after * 0.8, 0.32 / Math.max(me.speed, 1)),
      );
    }
    if (t >= whole) {
      gait.frozen = false;
      // The standing foot is in the middle of its stand.
      if (t - me.dt < whole) gait.jump((0.1 + other * 0.5) % 1);
    }

    contact(this.how, me.meetAt, this.dx, this.dz, ks, k, C);
    if (t - me.dt < whole) {
      this.cx = C[0]! - me.x;
      this.cz = C[2]! - me.z;
    }
    // Once it has met the ball it goes along with the body.
    const { cx, cz } = this;
    const { from } = this;
    // A short time leaves less room to swing back.
    const room = clamp((span0 - 0.03) / 0.18, 0.2, 1.1) * mix(0.72, 1.1, this.hard);
    const u = this.start + span0 * 0.52;
    const face = Math.atan2(-this.dx, -this.dz);
    const like = LIKE[this.how];
    if (like > 0) this.swing(t, span0, after, like, face);
    else if (t < u) {
      const e = (t - this.start) / (u - this.start);
      const bx = -this.dx * s.back * room * k + this.dz * -ks * 0.1 * k;
      const bz = -this.dz * s.back * room * k + this.dx * ks * 0.1 * k;
      const soft = ramp(0, 1, e);
      gait.hold(
        i,
        me.x + hermite(from[0]!, 0, bx, 0, e),
        mix(from[1]!, Math.max(s.high * room, 0.14) * k, 1 - (1 - e) * (1 - e)),
        me.z + hermite(from[2]!, 0, bz, 0, e),
        from[3]! + wrap(face - ks * 0.2 - from[3]!) * soft,
        mix(from[4]!, -s.hang * room, soft),
        from[5]! * (1 - soft),
      );
    } else if (t < whole) {
      const span = whole - u;
      const e = (t - u) / span;
      const bx = -this.dx * s.back * room * k + this.dz * -ks * 0.1 * k;
      const bz = -this.dz * s.back * room * k + this.dx * ks * 0.1 * k;
      // As fast as the way there allows without swinging past it.
      const way = Math.hypot(cx - bx, cz - bz);
      const v = Math.min(s.fast * mix(0.7, 1.2, this.hard) * span, way * 2.4);
      gait.hold(
        i,
        me.x + hermite(bx, 0, cx, this.dx * v, e),
        hermite(Math.max(s.high * room, 0.14) * k, 0, C[1]!, 0, e),
        me.z + hermite(bz, 0, cz, this.dz * v, e),
        face - ks * 0.2 + wrap(C[3]! - face + ks * 0.2) * ramp(0, 0.9, e),
        mix(-s.hang * room, C[4]!, ramp(0.1, 0.95, e)),
        0,
      );
    } else {
      const e = clamp((t - whole) / after);
      const far = s.on * mix(0.7, 1.15, this.hard) * k;
      const cross = this.how === With.laces || this.how === With.under ? 0.2 : 0.06;
      const fx = cx + this.dx * far + this.dz * ks * cross * k;
      const fz = cz + this.dz * far - this.dx * ks * cross * k;
      const v = Math.min(s.fast * after * 0.7, far * 2.6);
      gait.hold(
        i,
        me.x + hermite(cx, this.dx * v, fx, 0, e),
        hermite(C[1]!, s.up * 0.8, C[1]! + s.up * mix(0.55, 1.05, this.hard) * k, 0, e),
        me.z + hermite(cz, this.dz * v, fz, 0, e),
        C[3]! + wrap(face + ks * 0.1 - C[3]!) * ramp(0.1, 1, e),
        mix(C[4]!, 0.25, ramp(0.2, 1, e)),
        0,
      );
    }
  }

  /** The clock of the recording, in which 0.3 s pass from the last step to the ball; a match may allow less. */
  private clock(t: number, after: number): number {
    const { whole, start } = this;
    if (t < whole) return ((t - whole) / Math.max(whole - start, 0.05)) * 0.3;
    return ((t - whole) / Math.max(after, 0.05)) * 0.27;
  }

  /** The swinging foot as recorded, brought to this ball: from wherever it is, and through its place at the contact. */
  private swing(t: number, span: number, after: number, like: number, face: number): void {
    const { me, i, from } = this;
    const { k } = me;
    const s = SWINGS[this.how];
    const ks = sideOf(i);
    const tau = this.clock(t, after);
    strike(R, 0);
    const [x0, y0, z0] = [R[K.foot]!, R[K.foot + 1]!, R[K.foot + 2]!];
    strike(R, -0.3);
    const [x1, y1, z1] = [R[K.foot]!, R[K.foot + 1]!, R[K.foot + 2]!];
    strike(R, tau);
    const before = t < this.whole;
    // Less room or less wish: a smaller swing.
    const size = like * k * (before ? clamp(0.45 + span / 0.5) : 1) * mix(0.8, 1.1, this.hard);
    const { dx, dz, cx, cz } = this;
    /** Against the place at the contact: to the side of the kicking leg, and back. */
    const put = (x: number, z: number, c: 0 | 1): number =>
      c === 0 ? -dz * ks * x * size - dx * z * size : dx * ks * x * size - dz * z * size;
    const sx = R[K.foot]! - x0;
    const sz = R[K.foot + 2]! - z0;
    // What the foot was off the recording when it began goes away on the way back.
    const e = before ? 1 - ramp(0, 0.62, (t - this.start) / Math.max(span, 0.05)) : 0;
    const offX = from[0]! - cx - put(x1 - x0, z1 - z0, 0);
    const offZ = from[2]! - cz - put(x1 - x0, z1 - z0, 1);
    const offY = from[1]! - C[1]! - (y1 - y0) * size;
    // The hardest shots end higher than the recorded ones.
    const up = before ? 0 : 0.42 * this.hard * like * ramp(0.02, 0.22, tau) * k;
    const pitch = before
      ? mix(from[4]!, mix(-s.hang, C[4]!, ramp(-0.14, -0.005, tau)), 1 - e)
      : mix(C[4]!, mix(-0.25, 0.2, this.hard), ramp(0.03, 0.25, tau));
    const yaw = before
      ? from[3]! + wrap(face - ks * 0.35 - from[3]!) * (1 - e)
      : C[3]! + wrap(face + ks * 0.25 - C[3]!) * ramp(0.02, 0.22, tau);
    const there = before ? wrap(C[3]! - yaw) * ramp(-0.12, -0.01, tau) : 0;
    me.gait.hold(
      i,
      me.x + cx + put(sx, sz, 0) + offX * e,
      Math.max(C[1]! + (R[K.foot + 1]! - y0) * size + offY * e + up, ANKLE * 0.95 * k),
      me.z + cz + put(sx, sz, 1) + offZ * e,
      yaw + there,
      pitch,
      before ? from[5]! * e : 0,
    );
  }

  /** Hips, chest and arms of a recorded shot, for either foot. */
  private body(like: number, after: number): void {
    const { me, i, whole, start } = this;
    const { pose, k } = me;
    const t = me.since;
    const ks = sideOf(i);
    const end = whole + after;
    const e =
      window(t, start, mix(start, whole, 0.4), whole + after * 0.75, end + 0.24) *
      (this.on || t > whole ? 1 : 0);
    if (e <= 0) return;
    strike(R, this.clock(t, after));
    const w = e * Math.sqrt(like);
    const size = mix(0.6, 1, like) * mix(0.8, 1.05, this.hard);
    // Against the way the ball goes, as far as the legs let the hips turn.
    const face = clamp(wrap(Math.atan2(-this.dx, -this.dz) - me.yaw), -0.7, 0.7);
    const turn = clamp(face + ks * R[K.tilt + 1]! * size, -0.9, 0.9);
    pose[P.tilt]! += (R[K.tilt]! * size - pose[P.tilt]!) * w;
    pose[P.tilt + 1]! += (turn - pose[P.tilt + 1]!) * w;
    pose[P.tilt + 2]! += (ks * R[K.tilt + 2]! * size - pose[P.tilt + 2]!) * w;
    for (let c = 0; c < 3; c++) {
      const to = R[K.spine + c]! * size * (c === 0 ? 1 : ks);
      pose[P.spine + c]! += (to - pose[P.spine + c]!) * w;
    }
    pose[P.hips + 1]! += (R[K.hips + 1]! - 0.84) * size * w * k;
    for (let n = 0; n < 2; n++) {
      // The arm of the kicking side, then the other one.
      const o = P.hand + (n === 0 ? i : 1 - i) * HAND;
      const s = K.own + n * 6;
      const side = n === 0 ? 1 : -1;
      const to = [
        ks * (side * 0.162 + R[s]! * mix(0.75, 1, like)) * k,
        (1.372 + R[s + 1]!) * k,
        (0.01 + R[s + 2]!) * k,
        ks * R[s + 3]!,
        R[s + 4]!,
        R[s + 5]!,
      ] as const;
      for (let c = 0; c < 6; c++) pose[o + c] = mix(pose[o + c]!, to[c]!, w);
    }
  }

  /** Hips, chest and arms of the swing, over what the gait has written. */
  write(): void {
    const { me } = this;
    if (!KICKS.has(me.act) || (me.part !== Part.leftFoot && me.part !== Part.rightFoot)) return;
    const { pose, k } = me;
    const { i, whole } = this;
    const t = me.since;
    const s = SWINGS[this.how];
    const ks = sideOf(i);
    const after = s.after * mix(0.75, 1.15, this.hard);
    const { start } = this;
    const u = start + (whole - start) * 0.52;
    const like = LIKE[this.how];
    const hand = like > 0 ? 0 : 1;
    const wind = hand * window(t, start, u, u, whole + 0.03) * s.wind;
    const swing = hand * window(t, u, whole + 0.07, whole + after * 0.7, whole + after + 0.22);
    const loose = swing * s.wind;
    pose[P.tilt + 1]! += ks * (-0.42 * wind + 0.5 * loose);
    pose[P.spine + 1]! += ks * (0.85 * wind - 0.75 * loose);
    if (like > 0) this.body(like, after);
    pose[P.spine]! +=
      0.2 * wind -
      0.2 * loose +
      s.bend * (like > 0 ? 0.4 : 1) * window(t, start, whole, whole, whole + after + 0.2);
    pose[P.tilt]! += 0.1 * wind + 0.12 * loose;
    const away = clamp((me.meetAt[1]! - 0.3) * 0.8, 0, 0.55);
    pose[P.tilt + 2]! +=
      ks *
      (0.1 * (wind + loose) + away * window(t, start, whole, whole + 0.05, whole + after + 0.2));
    pose[P.spine + 2]! += -ks * 0.05 * (wind + loose);
    // The other arm opens wide and comes across, the arm of the swinging leg goes back.
    const w = hand * clamp(0.35 + s.wind);
    const o = 1 - i;
    handOut(
      pose,
      k,
      o,
      window(t, start, u, u, whole + 0.04) * w,
      0.6,
      1.24,
      0.1,
      1,
      -0.4,
      0.5,
      0.35,
    );
    handOut(pose, k, o, swing * w, 0.12, 1.1, -0.4, 1, -0.5, 0.2, 0.45);
    handOut(
      pose,
      k,
      i,
      window(t, start, u, u, whole + 0.04) * w * 0.7,
      0.42,
      1.0,
      -0.16,
      1,
      -0.5,
      0.6,
      0.4,
    );
    handOut(pose, k, i, swing * w, 0.5, 1.02, 0.3, 0.7, 0.2, 1, 0.35);
    pose[P.foot + i * FOOT + Foot.knee] = mix(
      0.05,
      0.35,
      this.how === With.inside || this.how === With.poke ? 1 : 0,
    );
    me.mood[0] = Math.max(
      me.mood[0]!,
      this.hard * window(t, start, whole, whole + 0.1, whole + 0.5),
    );
    if (this.how === With.poke) {
      me.gait.guard = Math.max(me.gait.guard, 0.6 * window(t, 0, 0.08, whole + 0.1, whole + 0.3));
      pose[P.hips + 1]! -= 0.05 * k;
    }
  }

  /** Touches without a swing: the next one of a dribble, a trap, a trick. The foot is led to the ball out of its stride and back. */
  private touches(): void {
    const { me } = this;
    const { gait, dt } = me;
    gait.haste = 1;
    const i = this.on ? -1 : this.wish();
    for (let n = 0; n < 2; n++) {
      const t = this.touch[n]!;
      const to = n === i ? this.wished : 0;
      // Quick to the ball, but never at once.
      t.w =
        to > t.w
          ? Math.min(to, t.w + dt / clamp(me.meetIn, 0.034, 0.045))
          : Math.max(to, t.w - dt / 0.12);
      if (n === i) continue;
      // It lets go of the ball and comes along with the body.
      t.x += me.vx * dt * 0.9;
      t.z += me.vz * dt * 0.9;
    }
  }

  /** Which foot wants the ball now, or -1; how surely goes into `wished`, where to into its `Touch`. */
  private wish(): number {
    const { me } = this;
    const { gait, k, dt } = me;
    const trick = me.act === Act.trick;
    const trap = me.act === Act.trap;
    if (me.act !== Act.move && !trap && !trick) return -1;
    if (trick && (me.variant === Trick.stepOver || me.variant === Trick.feint)) {
      // The foot that comes from behind.
      if (me.own === 0) this.last = gait.feet[0].y > gait.feet[1].y ? 0 : 1;
      this.wished = window(me.since, 0, 0.09, 0.24, 0.34);
      this.sham(this.last);
      return this.last;
    }
    const { meetIn } = me;
    if (meetIn > 1 || meetIn < -0.13) return -1;
    if (me.part !== Part.leftFoot && me.part !== Part.rightFoot) return -1;
    const i = (this.last = me.part === Part.leftFoot ? 0 : 1);
    const t = this.touch[i]!;
    this.wished = window(meetIn, -0.13, 0, 0, trap ? 0.17 : 0.14);
    if (meetIn > 0.02 && gait.moving) {
      // The foot should be about to come down when the ball is there.
      const stride = gait.stride() / Math.max(me.speed, 0.5);
      const then = (gait.phase + i * 0.5 + meetIn / stride) % 1;
      const off = 0.88 - then - Math.round(0.88 - then);
      gait.haste = clamp(1 + (off * stride) / Math.max(meetIn, 0.08), 0.78, 1.3);
    }
    if (meetIn < -dt) {
      const along = trap ? 0.6 : 1.05;
      t.x += me.vx * dt * along;
      t.z += me.vz * dt * along;
      return i;
    }
    if (this.wished <= 0) return i;

    const at = me.meetAt;
    const ks = sideOf(i);
    const known = Math.hypot(me.aim[0]!, me.aim[2]!) > 0.3 && !trap;
    let dx = known ? me.aim[0]! : trap ? at[0]! - me.x : me.vx;
    let dz = known ? me.aim[2]! : trap ? at[2]! - me.z : me.vz;
    const l = Math.hypot(dx, dz);
    dx = l < 0.1 ? -Math.sin(me.yaw) : dx / l;
    dz = l < 0.1 ? -Math.cos(me.yaw) : dz / l;
    const a = wrap(Math.atan2(-dx, -dz) - me.yaw);
    let how: With = With.laces;
    if (trap || a * ks > 0.35) how = With.inside;
    else if (a * ks < -0.3) how = With.outside;
    if (trick) how = TRICKS[me.variant] ?? how;
    contact(how, at, dx, dz, ks, k, C);
    t.knee = how === With.inside ? 0.4 : 0.05;
    if (trap && at[1]! > 0.55 * k && Math.hypot(at[0]! - me.x, at[2]! - me.z) < 0.64 * k) {
      // The thigh takes it: knee under the ball, the shin hangs.
      const [x, z] = [at[0]! - me.x, at[2]! - me.z];
      const near = Math.min(1, (0.3 * k) / Math.max(Math.hypot(x, z), 0.01));
      C[0] = me.x + x * near;
      C[1] = clamp(at[1]! - 0.44, 0.14, 0.62) * k;
      C[2] = me.z + z * near;
      C[3] = me.yaw;
      C[4] = -0.45;
      t.knee = 0.05;
    }
    this.led(t, C[0]!, C[1]!, C[2]!, C[3]!, Math.max(C[4]!, -0.5));
    return i;
  }

  /** A new place for a foot that is on its way to another one: it is there when the ball is. */
  private led(t: Touch, x: number, y: number, z: number, yaw: number, pitch: number): void {
    const { dt, meetIn } = this.me;
    const e = t.w < 0.02 ? 1 : clamp((1.6 * dt) / Math.max(Math.min(meetIn, 0.2), dt, 1e-3));
    t.x += (x - t.x) * e;
    t.y += (y - t.y) * e;
    t.z += (z - t.z) * e;
    t.yaw += wrap(yaw - t.yaw) * e;
    t.pitch += (pitch - t.pitch) * e;
  }

  /** After the gait has written the feet. */
  guide(): void {
    const { me } = this;
    const { pose } = me;
    for (let i = 0; i < 2; i++) {
      const t = this.touch[i]!;
      const w = t.w;
      if (w <= 0) continue;
      V[0] = t.x;
      V[1] = t.y;
      V[2] = t.z;
      me.toModel(V, V);
      const o = P.foot + i * FOOT;
      for (let c = 0; c < 3; c++) pose[o + c] = mix(pose[o + c]!, V[c]!, w);
      pose[o + Foot.pitch] = mix(pose[o + Foot.pitch]!, t.pitch, w);
      pose[o + Foot.yaw] = pose[o + Foot.yaw]! + wrap(t.yaw - me.yaw - pose[o + Foot.yaw]!) * w;
      pose[o + Foot.toe] = pose[o + Foot.toe]! * (1 - w);
      pose[o + Foot.knee] = mix(pose[o + Foot.knee]!, t.knee, w);
    }
  }

  /** Tricks that never touch the ball. */
  private sham(i: number): void {
    const { me } = this;
    const { k, ball } = me;
    const ks = sideOf(i);
    const t = this.touch[i]!;
    let x = ks * 0.14;
    let y = ANKLE * k;
    let z = -0.1;
    let pitch = 0;
    if (me.variant === Trick.stepOver) {
      // From the inside over the front to the outside.
      const a = mix(-1.3, 1.9, ramp(0.03, 0.27, me.since));
      x = ball[0]! + ks * Math.sin(a) * 0.27;
      z = ball[2]! + 0.06 - Math.cos(a) * 0.26;
      y += 0.13 * Math.cos(a * 0.8);
      pitch = -0.35;
    } else {
      const e = window(me.since, 0, 0.14, 0.16, 0.32);
      y += 0.4 * e * k;
      z += 0.5 * e;
      pitch = -e;
    }
    const s = Math.sin(me.yaw);
    const c = Math.cos(me.yaw);
    t.x = me.x + c * x + s * z;
    t.y = y;
    t.z = me.z - s * x + c * z;
    t.yaw = me.yaw;
    t.pitch = pitch;
    t.knee = 0.1;
  }
}

/** Where the ankle is, how foot and toes turn (x, y, z, yaw, pitch) when this part of the foot touches the ball that will go along d. */
function contact(
  how: With,
  ball: ArrayLike<number>,
  dx: number,
  dz: number,
  ks: number,
  k: number,
  out: Float32Array,
): void {
  const face = Math.atan2(-dx, -dz);
  let yaw = face;
  let pitch = 0;
  let gap = 0.15;
  let low = 0;
  /** From the ankle along the foot to the part that touches. */
  let along = 0.07;
  switch (how) {
    case With.inside:
    case With.poke:
      yaw = face - ks * 1.2;
      pitch = 0.08;
      gap = 0.143;
      along = 0.045;
      break;
    case With.laces:
      yaw = face - ks * 0.22;
      pitch = -0.8;
      break;
    case With.under:
      yaw = face - ks * 0.35;
      pitch = -0.42;
      gap = 0.135;
      low = 0.045;
      along = 0.09;
      break;
    case With.outside:
      yaw = face + ks * 0.8;
      pitch = -0.35;
      break;
    case With.heel:
      yaw = face + Math.PI;
      pitch = -0.15;
      gap = 0.12;
      along = -0.03;
      break;
  }
  if (how === With.sole) {
    out[0] = ball[0]! - dx * 0.02;
    out[1] = ball[1]! + 0.11 + ANKLE * k * 0.92;
    out[2] = ball[2]! - dz * 0.02;
    out[3] = face;
    out[4] = -0.12;
    return;
  }
  const ahead = Math.cos(pitch) * along * k;
  out[0] = ball[0]! - dx * gap + Math.sin(yaw) * ahead;
  out[1] = Math.max(ball[1]! - low - Math.sin(pitch) * along * k, ANKLE * 0.98 * k);
  out[2] = ball[2]! - dz * gap + Math.cos(yaw) * ahead;
  out[3] = yaw;
  out[4] = pitch;
}
const C = new Float32Array(5);
const R = new Float32Array(SHOT_WIDTH);
const V = new Float32Array(3);
