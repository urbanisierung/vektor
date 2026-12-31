/** Bodies on the stage: each remembers how it stood a moment ago, and where its feet are. */
import type { Character, Engine } from "@vektor/engine";
import type { Foe } from "../core/foe";
import type { World } from "../core/world";
import { HEAD_NAMES } from "../core/tuning";
import type { Kit } from "./kit";
import { type Plan, hammer } from "./body";
import { clamp, EASE, gait, GUARD, settle, smooth, STANCES, type Stroke, stroke, STROKES, windUp } from "./moves"; // prettier-ignore
import { B, mixPose, P, type Pose, pose } from "./rig";
import type { Stuff } from "./stuff";

const { sin, cos, hypot, atan2, max, min, exp, PI } = Math;
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const lerpAngle = (a: number, b: number, k: number): number => {
  const d = ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI)) - PI;
  return a + d * k;
};
/** One foot that stands where it was put until the body is too far off. */
interface Foot {
  x: number;
  z: number;
  fromX: number;
  fromZ: number;
  t: number;
}
export class Actor {
  private readonly bodies: Character[];
  private readonly slots: { first: number; on: number }[] = [];
  readonly want = pose();
  private readonly now = pose();
  private readonly feet: [Foot, Foot] = [
    { x: 0, z: 0, fromX: 0, fromZ: 0, t: 1 },
    { x: 0, z: 0, fromX: 0, fromZ: 0, t: 1 },
  ];
  private readonly tail = new Float32Array(4);
  private readonly tailV = new Float32Array(4);
  phase = 0;
  /** Of the walk: 0 none to 1. */
  private walks = 0;
  private lx = 0;
  private lz = 0;
  private lyaw = 0;
  private fresh = true;
  shown = false;
  /** Whom it plays. */
  who: unknown = null;
  readonly matrices: Float32Array;

  constructor(
    engine: Engine,
    private readonly kit: Kit,
    readonly plan: Plan,
    like?: Actor,
  ) {
    this.bodies = plan.skins.map(({ skin, material }, i) =>
      engine.addCharacter(skin, material, like?.bodies[i]),
    );
    this.matrices = this.bodies[0]!.matrices as Float32Array;
    for (const b of this.bodies) b.visible = false;
  }
  /** Its rigid things, one slot each, from movers that all of its kind share. */
  carry(first: number, on: number): void {
    this.slots.push({ first, on });
  }
  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.fresh = true;
    this.who = null;
    for (const b of this.bodies) b.visible = false;
    for (const s of this.slots) this.kit.hide(s.first);
  }
  cut(): void {
    this.fresh = true;
  }
  /**
   * Puts `want` on the bones. `rate`: how fast attitudes follow, a second. `long`: metres of a pair of steps.
   */
  show(
    dt: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    rate: number,
    long: number,
    lift: number,
    size = this.plan.size,
    still = false,
  ): void {
    // prettier-ignore
    const { now, want, feet, tail, tailV } = this;
    const { frame } = this.plan.rig;
    const fresh = this.fresh || hypot(x - this.lx, z - this.lz) > 3;
    const [s, c] = [sin(yaw), cos(yaw)];
    const [mx, mz] = fresh || dt <= 0 ? [0, 0] : [(x - this.lx) / dt, (z - this.lz) / dt];
    const speed = hypot(mx, mz);
    const walks = !still && speed > 0.35 * size ? 1 : 0;
    this.walks += (walks - this.walks) * (fresh ? 1 : 1 - exp(-dt * 11));
    if (fresh) now.set(want);
    else mixPose(now, want, 1 - exp(-dt * rate));
    const p = out;
    p.set(now);
    if (this.walks > 0.02 && !still) {
      const stretch = long * size * (0.62 + 0.16 * min(5, speed / size));
      this.phase += (speed * dt) / stretch;
      const v = speed || 1;
      const [fx, fz] = [(c * mx - s * mz) / v, (s * mx + c * mz) / v];
      gait(
        p,
        this.phase,
        fx,
        fz,
        stretch / size,
        smooth((speed / size - 3.6) / 1.8),
        lift,
        this.walks,
      );
    }
    // Feet of somebody who does not walk stay where they are, one steps after the other.
    for (let i = 0; i < 2; i++) {
      const o = i ? P.footLX : P.footRX;
      const side = (i ? 1 : -1) * frame.legX;
      const [ax, az] = [(side + p[o]!) * size, p[o + 2]! * size];
      const [wx, wz] = [x + c * ax + s * az, z + c * az - s * ax];
      const f = feet[i as 0 | 1];
      if (fresh || still || this.walks > 0.5) {
        f.x = f.fromX = wx;
        f.z = f.fromZ = wz;
        f.t = 1;
        if (still || fresh) continue;
        continue;
      }
      const off = hypot(wx - f.x, wz - f.z);
      const other = feet[(1 - i) as 0 | 1];
      if (f.t >= 1 && off > 0.17 * size && other.t >= 1) {
        f.t = 0;
        f.fromX = f.x;
        f.fromZ = f.z;
      }
      if (f.t < 1) {
        f.t = min(1, f.t + dt / 0.15);
        const k = smooth(f.t);
        f.x = lerp(f.fromX, wx, k);
        f.z = lerp(f.fromZ, wz, k);
      }
      const [dx, dz] = [(f.x - x) / size, (f.z - z) / size];
      p[o] = c * dx - s * dz - side;
      p[o + 2] = s * dx + c * dz;
      p[o + 1] = p[o + 1]! + sin(f.t * PI) * 0.09;
    }
    // Cloth behind: a weight on a string.
    const turn = fresh || dt <= 0 ? 0 : lerpAngle(0, yaw - this.lyaw, 1) / dt;
    const ahead = s * mx + c * mz;
    const goal = [clamp(ahead * 0.17) * 1.5 - p[P.pitch]! * 0.6 - p[P.hipPitch]!, max(-0.7, min(0.7, -turn * 0.09)), clamp(ahead * 0.12) * 0.5 - p[P.pitch]! * 0.2, max(-0.6, min(0.6, -turn * 0.07))]; // prettier-ignore
    for (let i = 0; i < 4; i++) {
      if (fresh) {
        tail[i] = goal[i]!;
        tailV[i] = 0;
        continue;
      }
      const h = min(dt, 0.033);
      const flutter = sin(this.phase * 12.5 + i * 1.3) * 0.05 * min(1, speed * 0.25);
      tailV[i] = (tailV[i]! + (goal[i]! + flutter - tail[i]!) * 90 * h) * exp(-h * 9);
      tail[i] = tail[i]! + tailV[i]! * h;
    }
    this.lx = x;
    this.lz = z;
    this.lyaw = yaw;
    this.fresh = false;
    const { rig } = this.plan;
    const first = this.matrices;
    rig.solve(first, p, x, y, z, yaw, size, tail);
    for (let i = 1; i < this.bodies.length; i++)
      (this.bodies[i]!.matrices as Float32Array).set(first);
    if (!this.shown) for (const b of this.bodies) b.visible = true;
    this.shown = true;
    const m = this.kit.matrices;
    for (const { first: slot, on } of this.slots)
      if (on < 0) m.set(rig.tool, slot * 16);
      else for (let i = 0; i < 16; i++) m[slot * 16 + i] = first[on * 16 + i]!;
  }
  /** Where a place on the body at rest is now; bone -1 is the tool. */
  where(bone: number, x: number, y: number, z: number, to: Float32Array): void {
    const m = bone < 0 ? this.plan.rig.tool : this.matrices;
    const o = max(0, bone) * 16;
    for (let i = 0; i < 3; i++)
      to[i] = m[o + i]! * x + m[o + 4 + i]! * y + m[o + 8 + i]! * z + m[o + 12 + i]!;
  }
}
const out: Pose = pose();

/** Which stroke belongs to which movement of the founder. */
const FOUNDERS = { light: STROKES.light, light2: STROKES.back, light3: STROKES.slam, heavy: STROKES.slam, tap: STROKES.tap } as const; // prettier-ignore

export class FounderActor {
  readonly actor: Actor;
  private readonly heads: number[];
  private guard = 0;
  constructor(
    engine: Engine,
    private readonly kit: Kit,
    s: Stuff,
    plan: Plan,
  ) {
    this.actor = new Actor(engine, kit, plan);
    for (const { model, on } of plan.rigid)
      this.actor.carry(kit.mover(model), on === "tool" ? -1 : B[on]);
    this.heads = HEAD_NAMES.map((h) => kit.mover(hammer(s, h)));
  }
  update(w: World, alpha: number, dt: number, time: number): void {
    const { actor } = this;
    const { want } = actor;
    const x = lerp(w.px, w.x, alpha);
    const y = lerp(w.py, w.y, alpha);
    const z = lerp(w.pz, w.z, alpha);
    const yaw = lerpAngle(w.pyaw, w.yaw, alpha);
    const t = w.t + (w.freeze > 0 ? 0 : alpha - 1);
    const still = w.freeze > 0 ? 0.04 : 1;
    const danger = w.lock || w.boss ? 1 : 0;
    this.guard += (danger - this.guard) * (1 - exp(-dt * 5));
    ready.set(EASE);
    mixPose(ready, GUARD, this.guard);
    // Breath: deep when there is little of it.
    const tired = 1 - w.breath / 100;
    const puff = sin(time * (1.7 + tired * 2.6));
    ready[P.pitch] = ready[P.pitch]! + puff * (0.012 + 0.03 * tired) + tired * 0.08;
    ready[P.gripY] = ready[P.gripY]! + puff * 0.008;
    let rate = 13;
    const size = 1;
    if (w.act === "swing") {
      const s: Stroke = FOUNDERS[w.move];
      const { wind, hits, rest } = w.swing;
      const turn = w.move === "tap" ? 0 : 7;
      rate = 38;
      if (t < wind - turn) {
        windUp(want, ready, s, t / max(1, wind - turn));
        // Holding it: everything trembles.
        if (w.charge > 0) {
          want[P.gripY] = want[P.gripY]! + sin(time * 61) * 0.008 * w.charge + 0.03 * w.charge;
          want[P.hipY] = want[P.hipY]! - 0.06 * w.charge;
          want[P.pitch] = want[P.pitch]! - 0.1 * w.charge;
        }
      } else if (t < wind + 1) {
        stroke(want, s, turn ? (t - wind + turn) / (turn + 1) : t / (wind + 1));
        rate = 90;
      } else settle(want, s, ready, (t - wind - 1) / (hits + rest));
    } else if (w.act === "dodge") {
      const k = t / 30;
      const v = hypot(w.vx, w.vz) || 1;
      const [fx, fz] = [
        (cos(yaw) * w.vx - sin(yaw) * w.vz) / v,
        (sin(yaw) * w.vx + cos(yaw) * w.vz) / v,
      ];
      want.set(STANCES.low);
      const flat = sin(clamp(k / 0.75) * PI);
      want[P.pitch] = 0.42 * fz * flat + 0.2;
      want[P.hipPitch] = 0.32 * fz * flat;
      want[P.hipRoll] = -0.34 * fx * flat;
      want[P.roll] = 0.18 * fx * flat;
      want[P.hipY] = -0.16 - 0.26 * flat;
      want[P.footLX] = 0.06 + 0.3 * max(0, fx) * flat;
      want[P.footRX] = -0.06 - 0.3 * max(0, -fx) * flat;
      want[P.footLZ] = 0.1 + fz * 0.34 * cos(k * PI);
      want[P.footRZ] = -0.1 - fz * 0.34 * cos(k * PI);
      want[P.footLY] = sin(clamp(k / 0.5) * PI) * 0.12;
      want[P.footRY] = sin(clamp((k - 0.1) / 0.6) * PI) * 0.16;
      if (k > 0.7) mixPose(want, ready, smooth((k - 0.7) / 0.3));
      rate = 30;
    } else if (w.act === "drink") {
      want.set(ready);
      mixPose(want, STANCES.drink, smooth(t / 16) * (1 - smooth((t - 44) / 14)));
    } else if (w.act === "tone") {
      want.set(ready);
      mixPose(want, STANCES.ringing, smooth(t / 12) * (1 - smooth((t - 22) / 12)));
      want[P.leftX] = want[P.leftX]! + sin(t * 0.9) * 0.05;
      rate = 20;
    } else if (w.act === "use") {
      want.set(ready);
      mixPose(want, STANCES.reach, smooth(t / 9) * (1 - smooth((t - 15) / 11)));
    } else if (w.act === "hurt") {
      want.set(ready);
      const side = sin(atan2(w.fromX - x, w.fromZ - z) - yaw);
      mixPose(want, STANCES.hurt, (1 - smooth((t - 9) / 17)) * 1);
      want[P.roll] = want[P.roll]! * 0.3 - side * 0.3 * (1 - smooth(t / 20));
      rate = 34;
    } else if (w.act === "fallen") {
      want.set(STANCES.knees);
      if (t > 42) {
        want.set(STANCES.knees);
        mixPose(want, STANCES.down, smooth((t - 42) / 26) ** 1.5);
      }
      rate = 10;
    } else want.set(ready);
    if (w.resting) {
      want.set(STANCES.sit);
      want[P.pitch] = want[P.pitch]! + sin(time * 1.4) * 0.015;
      rate = 5;
    }
    const tick = dt * still;
    const planted = w.act === "dodge" || w.act === "fallen";
    actor.show(tick, x, y, z, yaw, rate, 1.55, 0.11, size, planted);
    const head = HEAD_NAMES.indexOf(w.p.head);
    const m = this.kit.matrices;
    for (let i = 0; i < this.heads.length; i++)
      if (i === head) m.set(actor.plan.rig.tool, this.heads[i]! * 16);
      else this.kit.hide(this.heads[i]!);
  }
  hide(): void {
    this.actor.hide();
    for (const h of this.heads) this.kit.hide(h);
  }
}
const ready = pose();

/** Ticks before the toll in which the arm comes down, for so heavy a body. */
const WHIP = 10;
/** What a foe on two legs does now, as an attitude. Returns how fast it takes it. */
export function foePose(
  want: Pose,
  f: Foe,
  alpha: number,
  time: number,
  heavy: number,
): { rate: number; spin: number } {
  const stand = f.doing === "sleep" ? EASE : GUARD;
  ready.set(stand);
  const own = f.id * 1.7;
  const breath = sin(time * 1.5 + own);
  ready[P.pitch] = ready[P.pitch]! + breath * 0.02 + (f.doing === "sleep" ? 0.12 : 0);
  ready[P.headPitch] =
    ready[P.headPitch]! + (f.doing === "sleep" ? 0.3 + 0.06 * sin(time * 0.7 + own) : 0);
  ready[P.roll] = ready[P.roll]! + sin(time * 0.9 + own) * 0.03;
  let spin = 0;
  let rate = 9;
  const { now } = f;
  const t = f.t + (alpha - 1) * f.pace;
  if ((f.doing === "wind" || f.doing === "strike" || f.doing === "rest") && now) {
    const s: Stroke = STROKES[now.pose === "swing" ? "light" : now.pose];
    const whip = WHIP * heavy;
    if (f.doing === "wind") {
      const from = f.toll - whip;
      if (t < from) {
        windUp(want, ready, s, t / max(1, min(from, 26 * heavy)));
        // Each beat goes through the whole body: one sees it count.
        let last = 0;
        for (const b of now.beats) if (b <= t) last = b;
        const beat = exp(-(t - last) * 0.16);
        want[P.hipY] = want[P.hipY]! - beat * 0.07;
        want[P.headPitch] = want[P.headPitch]! + beat * 0.2;
        want[P.gripY] = want[P.gripY]! + (1 - beat) * 0.03;
        rate = 20;
      } else {
        const k = (t - from) / whip;
        stroke(want, s, k);
        rate = 60;
        if (now.pose === "sweep") spin = smooth(k) * PI * 1.2;
      }
    } else if (f.doing === "strike") {
      want.set(s.down);
      mixPose(want, s.after, clamp(t / 6));
      rate = 50;
      if (now.pose === "sweep") spin = PI * 1.2 + smooth(t / 6) * PI * 0.5;
    } else {
      settle(want, s, ready, clamp(0.22 + (t / max(1, now.rest)) * 0.78));
      rate = 16;
      if (now.pose === "sweep") spin = PI * 1.7 + smooth(t / 14) * PI * 0.3;
    }
  } else if (f.doing === "hushed") {
    want.set(STANCES.hushed);
    want[P.roll] = sin(t * 0.055) * 0.13;
    want[P.hipX] = sin(t * 0.055) * 0.05;
    rate = 12;
    if (f.long - t < 22) mixPose(want, ready, smooth(1 - (f.long - t) / 22));
  } else if (f.doing === "reel") {
    want.set(STANCES.hurt);
    want[P.pitch] = want[P.pitch]! - 0.1;
    const k = smooth((t - 14) / max(8, f.long - 18));
    mixPose(want, ready, k);
    rate = 24;
  } else if (f.doing === "fall") {
    want.set(STANCES.knees);
    if (t > 24) mixPose(want, STANCES.down, smooth((t - 24) / 24) ** 1.6);
    rate = 12;
  } else want.set(ready);
  if (f.hit > 0 && f.up) {
    const k = f.hit / 8;
    want[P.pitch] = want[P.pitch]! - 0.24 * k;
    want[P.headPitch] = want[P.headPitch]! + 0.3 * k;
    want[P.yaw] = want[P.yaw]! + (f.id % 2 ? 0.2 : -0.2) * k;
    rate = max(rate, 30);
  }
  answer.rate = rate;
  answer.spin = spin;
  return answer;
}
const answer = { rate: 0, spin: 0 };
