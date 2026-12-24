/**
 * Whatever a foot does to the ball: passes, shots, lofts, volleys, pokes, and touches while they run. The sim says when and
 * where the ball is met; this leads the foot there from wherever it is, sets the other one beside the ball and moves the body
 * so that both can reach. After the meeting the leg swings through and the gait takes it back.
 */
import { Act, Part } from "@vektor/football-wasm";
import { clamp, FOOT, Foot, mix, P, ramp } from "@vektor/people";
import { ANKLE } from "./gait";
import { handOut, hermite, sideOf, window, wrap } from "./limbs";
import type { Mover } from "./mover";

const enum With {
  inside,
  laces,
  under,
  outside,
  heel,
  /** Reaches out for it and blocks. */
  poke,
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
const SWINGS: Readonly<Record<With, Swing>> = {
  [With.inside]: { back: 0.34, high: 0.27, hang: 0.35, fast: 7, on: 0.42, up: 0.3, after: 0.17, behind: 0.24, beside: 0.16, wind: 0.45, bend: -0.1 },
  [With.laces]: { back: 0.55, high: 0.56, hang: 1.25, fast: 14, on: 0.72, up: 0.82, after: 0.22, behind: 0.3, beside: 0.2, wind: 1, bend: -0.16 },
  [With.under]: { back: 0.5, high: 0.45, hang: 1, fast: 11, on: 0.62, up: 0.72, after: 0.22, behind: 0.32, beside: 0.21, wind: 0.8, bend: 0.12 },
  [With.outside]: { back: 0.3, high: 0.3, hang: 0.6, fast: 7, on: 0.35, up: 0.32, after: 0.16, behind: 0.22, beside: 0.1, wind: 0.3, bend: -0.1 },
  [With.heel]: { back: -0.3, high: 0.25, hang: -0.1, fast: 6, on: 0.3, up: 0.34, after: 0.18, behind: -0.22, beside: 0.17, wind: 0.1, bend: -0.05 },
  [With.poke]: { back: 0.05, high: 0.2, hang: 0, fast: 3, on: 0.14, up: 0.16, after: 0.2, behind: 0.52, beside: 0.12, wind: 0.15, bend: -0.2 },
};
const KICKS: ReadonlySet<number> = new Set([Act.pass, Act.shoot, Act.loft, Act.volley, Act.tackle]);

export class Kick {
  on = false;
  /** Which foot swings. */
  i = 1;
  private how: With = With.inside;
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
  /** Of a touch without an act: how surely the foot is led, and which. */
  private touch = 0;
  private touching = 1;
  /** Of the last touch: seconds since. */
  private readonly at = new Float32Array(5);

  constructor(private readonly me: Mover) {}

  guides(i: number): boolean {
    return this.touch > 0.3 && this.touching === i;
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
    const f = me.gait.feet[this.i]!;
    this.from.set([f.x - me.x, f.y, f.z - me.z, f.yaw, f.pitch, f.toe]);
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
    else if (act === Act.shoot || act === Act.volley) this.how = With.laces;
    else if (act === Act.loft) this.how = With.under;
    else if (Math.abs(a) > 2.2) this.how = With.heel;
    else if (a * ks < -0.55) this.how = With.outside;
    else this.how = With.inside;
    // The body turns into the kick as far as the foot does not do it alone.
    const alone = this.how === With.inside ? 0.45 : this.how === With.outside ? 0.7 : 0.12;
    this.turn1 = this.how === With.heel ? wrap(a - Math.PI) : a - clamp(a, -alone, alone);
    if (this.how === With.poke) this.turn1 = clamp(a, -0.6, 0.6) * 0.5;
    const s = SWINGS[this.how];
    const reach = 0.4 + 0.6 * me.k;
    // Places the body, but no more than needed.
    const free = this.how === With.inside ? 0.13 : 0.08;
    const bx = me.meetAt[0]! - this.dx * s.behind * reach - this.dz * -ks * -s.beside * reach;
    const bz = me.meetAt[2]! - this.dz * s.behind * reach - this.dx * ks * -s.beside * reach;
    const nx = bx - (px + me.vx * me.meetIn);
    const nz = bz - (pz + me.vz * me.meetIn);
    const far = Math.hypot(nx, nz);
    const part = far > free ? (far - free) / far : 0;
    const most = Math.min(1, 1.25 / Math.max(far * part, 0.01));
    this.shift1.set([nx * part * most, nz * part * most]);
  }

  end(): void {
    const { gait } = this.me;
    if (this.on) gait.release(this.i);
    this.on = false;
    gait.frozen = false;
  }

  /** Moves the body for the kick; false: nothing to do. */
  lead(_px: number, _pz: number, _yaw: number): boolean {
    if (!this.on || this.me.meetIn < 0) return false;
    const e = ramp(0, 1, clamp(this.me.since / this.whole));
    const { shift } = this.me;
    for (let c = 0; c < 2; c++) shift[c] = mix(this.shift0[c]!, this.shift1[c]!, e);
    this.me.turn = mix(this.turn0, this.turn1, e);
    return true;
  }

  /** Before the gait: the swinging foot, and the step beside the ball. */
  steps(): void {
    this.touches();
    if (!this.on) return;
    const { me, whole, i } = this;
    const { gait, k } = me;
    const t = me.since;
    const s = SWINGS[this.how];
    const ks = sideOf(i);
    const other = 1 - i;
    const after = s.after * mix(0.75, 1.15, this.hard);
    if (t > whole + after) {
      // It is through: the gait goes on, the standing foot in the middle of its turn.
      gait.frozen = false;
      gait.release(i);
      this.on = false;
      return;
    }
    if (!this.planted) {
      // Beside the ball, toes where it will go.
      this.planted = true;
      gait.frozen = true;
      const [bx, bz] = [me.meetAt[0]!, me.meetAt[2]!];
      const back = (s.behind - (this.how === With.laces ? 0.2 : 0.17)) * k;
      const wide = (s.beside + 0.11) * k;
      const yaw = Math.atan2(-this.dx, -this.dz) + (this.how === With.heel ? Math.PI : 0) + ks * 0.12;
      gait.stepTo(
        other,
        bx - this.dx * back + this.dz * ks * wide,
        bz - this.dz * back - this.dx * ks * wide,
        yaw,
        whole * 0.68,
        whole * 0.32 + after * 0.8,
      );
    }
    if (t >= whole) {
      gait.frozen = false;
      // The standing foot is in the middle of its stand.
      if (t - me.dt < whole) gait.phase = (0.12 + other * 0.5) % 1;
    }

    contact(this.how, me.meetAt, this.dx, this.dz, ks, k, C);
    const cx = C[0]! - me.x;
    const cz = C[2]! - me.z;
    const { from } = this;
    // A short time leaves less room to swing back.
    const room = clamp(whole / 0.21, 0.45, 1.1) * mix(0.72, 1.1, this.hard);
    const u = whole * 0.52;
    const face = Math.atan2(-this.dx, -this.dz);
    if (t < u) {
      const e = t / u;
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
    const u = whole * 0.52;
    const wind = window(t, 0, u, u, whole + 0.03) * s.wind;
    const swing = window(t, u, whole + 0.07, whole + after * 0.7, whole + after + 0.22);
    const loose = swing * s.wind;
    pose[P.tilt + 1]! += ks * (-0.42 * wind + 0.5 * loose);
    pose[P.spine + 1]! += ks * (0.85 * wind - 0.75 * loose);
    pose[P.spine]! += 0.2 * wind - 0.2 * loose + s.bend * window(t, 0, whole, whole, whole + after + 0.2);
    pose[P.tilt]! += 0.1 * wind + 0.12 * loose;
    const away = clamp((me.meetAt[1]! - 0.3) * 0.8, 0, 0.55);
    pose[P.tilt + 2]! += ks * (0.1 * (wind + loose) + away * window(t, 0, whole, whole + 0.05, whole + after + 0.2));
    pose[P.spine + 2]! += -ks * 0.05 * (wind + loose);
    // The other arm opens wide and comes across, the arm of the swinging leg goes back.
    const w = clamp(0.35 + s.wind);
    const o = 1 - i;
    handOut(pose, k, o, window(t, 0, u, u, whole + 0.04) * w, 0.6, 1.24, 0.1, 1, -0.4, 0.5, 0.35);
    handOut(pose, k, o, swing * w, 0.12, 1.1, -0.4, 1, -0.5, 0.2, 0.45);
    handOut(pose, k, i, window(t, 0, u, u, whole + 0.04) * w * 0.7, 0.42, 1.0, -0.16, 1, -0.5, 0.6, 0.4);
    handOut(pose, k, i, swing * w, 0.5, 1.02, 0.3, 0.7, 0.2, 1, 0.35);
    pose[P.foot + i * FOOT + Foot.knee] = mix(0.05, 0.35, this.how === With.inside || this.how === With.poke ? 1 : 0);
    me.mood[0] = Math.max(me.mood[0]!, this.hard * window(t, 0, whole, whole + 0.1, whole + 0.5));
    if (this.how === With.poke) {
      me.gait.guard = Math.max(me.gait.guard, 0.6 * window(t, 0, 0.08, whole + 0.1, whole + 0.3));
      pose[P.hips + 1]! -= 0.05 * k;
    }
  }

  /** Touches without an act: the next one of a dribble, a trap. The foot that is in the air is led to the ball in its stride. */
  private touches(): void {
    const { me } = this;
    const { gait } = me;
    this.touch = 0;
    gait.haste = 1;
    if (this.on || (me.act !== Act.move && me.act !== Act.trap) || me.meetIn > 1 || me.meetIn < -0.16) return;
    if (me.part !== Part.leftFoot && me.part !== Part.rightFoot) return;
    const trap = me.act === Act.trap;
    if (me.meetIn > 0 || me.since < me.dt * 1.5) {
      this.touching = me.part === Part.leftFoot ? 0 : 1;
      this.at.set([me.meetAt[0]!, me.meetAt[1]!, me.meetAt[2]!]);
    }
    const i = this.touching;
    if (gait.moving && me.meetIn > 0.02) {
      // The foot should be about to come down when the ball is there.
      const stride = gait.stride() / Math.max(me.speed, 0.5);
      const then = (gait.phase + i * 0.5 + me.meetIn / stride) % 1;
      const off = 0.88 - then - Math.round(0.88 - then);
      gait.haste = clamp(1 + (off * stride) / Math.max(me.meetIn, 0.08), 0.78, 1.3);
    }
    const before = trap ? 0.16 : 0.13;
    this.touch = window(me.meetIn, -0.13, 0, 0, before);
  }

  /** After the gait has written the feet. */
  guide(): void {
    if (this.touch <= 0) return;
    const { me, at } = this;
    const { k, pose } = me;
    const i = this.touching;
    const ks = sideOf(i);
    const trap = me.act === Act.trap;
    let how = With.laces;
    const known = Math.hypot(me.aim[0]!, me.aim[2]!) > 0.3 && !trap;
    let dx = known ? me.aim[0]! : trap ? at[0]! - me.x : me.vx;
    let dz = known ? me.aim[2]! : trap ? at[2]! - me.z : me.vz;
    const l = Math.hypot(dx, dz);
    if (l < 0.1) {
      dx = -Math.sin(me.yaw);
      dz = -Math.cos(me.yaw);
    } else {
      dx /= l;
      dz /= l;
    }
    const a = wrap(Math.atan2(-dx, -dz) - me.yaw);
    if (trap || a * ks > 0.35) how = With.inside;
    else if (a * ks < -0.3) how = With.outside;
    V[0] = at[0]!;
    V[1] = at[1]!;
    V[2] = at[2]!;
    contact(how, V, dx, dz, ks, k, C);
    // A trapping foot gives way with the ball; a pushing one goes on.
    const past = Math.max(0, -me.meetIn);
    const on = trap ? -0.9 * past : 1.6 * past;
    C[0]! += dx * on;
    C[2]! += dz * on;
    me.toModel(C, V);
    const o = P.foot + i * FOOT;
    const w = this.touch;
    for (let c = 0; c < 3; c++) pose[o + c] = mix(pose[o + c]!, V[c]!, w);
    pose[o + Foot.pitch] = mix(pose[o + Foot.pitch]!, Math.max(C[4]!, -0.5), w);
    pose[o + Foot.yaw] = pose[o + Foot.yaw]! + wrap(C[3]! - me.yaw - pose[o + Foot.yaw]!) * w;
    pose[o + Foot.toe] = pose[o + Foot.toe]! * (1 - w);
    if (how === With.inside) pose[o + Foot.knee] = mix(pose[o + Foot.knee]!, 0.4, w);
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
  const ahead = Math.cos(pitch) * along * k;
  out[0] = ball[0]! - dx * gap + Math.sin(yaw) * ahead;
  out[1] = Math.max(ball[1]! - low - Math.sin(pitch) * along * k, ANKLE * 0.98 * k);
  out[2] = ball[2]! - dz * gap + Math.cos(yaw) * ahead;
  out[3] = yaw;
  out[4] = pitch;
}
const C = new Float32Array(5);
const V = new Float32Array(3);
