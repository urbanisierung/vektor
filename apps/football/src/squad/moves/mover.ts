/**
 * One body, from what the sim says to bent bones. The way of a frame:
 *   gait (feet, hips, trunk) and arms → the act's own move, written upright → look → springs → `ride`: arms go with the trunk →
 *   `tip`: who lies is laid down → fade from the act before → `reach`: hands, feet and head that must be at a place get there.
 * Model space: the body stands at the origin, looks along -Z, +X is its right. Moves live beside this file, see `MOVES`.
 */
import { About, Act, Body, Flag, Match, Now, Part, Trick } from "@vektor/football-wasm";
import {
  apply,
  bone,
  clamp,
  euler,
  FOOT,
  Foot,
  HAND,
  Hand,
  mix,
  multiply,
  noise,
  P,
  type Pose,
  POSE,
  ramp,
  type Rig,
  rotate,
  standing,
} from "@vektor/people";
import type { Seen } from "../../part";
import { Cloth } from "./cloth";
import { Gait, Is } from "./gait";
import { idle } from "./idle";
import { Kick } from "./kick";
import { swingArm, tip, wrap, sideOf } from "./limbs";
import { FADES, MOVES } from "./moves";

const HEAD = bone("head");
const [HIPS, SPINE, CHEST] = ["hips", "spine", "chest"].map(bone) as [number, number, number];
const THIGHS = [bone("thighL"), bone("thighR")] as const;
/** From the pivot of the head to the middle of the forehead, in metres of an average head. */
const BROW = [0, 0.115, -0.085] as const;
const BREAST = [0, 0.06, -0.12] as const;

export class Mover {
  // --- What a move reads.
  readonly rest: Pose;
  /** Size against a body of 1.7 m. */
  readonly k: number;
  act = -1;
  variant = 0;
  part = 0;
  /** Seconds since the act began; until the ball is met, above 90 for never. */
  since = 0;
  meetIn = 99;
  /** Where the ball is met and where it is, in model space. */
  readonly meet = new Float32Array(3);
  readonly ball = new Float32Array(3);
  /** In the world: what the ball gets when it is met, zero for unknown; and the same places. */
  readonly aim = new Float32Array(3);
  readonly meetAt = new Float32Array(3);
  readonly ballAt = new Float32Array(3);
  readonly ballVel = new Float32Array(3);
  /** Metres to the ball, seconds of own time (never the same for two), seconds in this act by the picture's clock. */
  far = 99;
  time: number;
  own = 0;
  dt = 0;
  speed = 0;
  /** 0 fresh .. 1 worn out. */
  tired = 0;
  owner = false;
  keeper = false;
  /** Jockeys or shields the ball. */
  crouches = false;
  phase = 0;
  /** Of somebody the sim puts off the ground, metres. */
  lift = 0;
  /** Placement in the world, as drawn. */
  x = 0;
  z = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  readonly gait: Gait;
  readonly kick: Kick;

  // --- What a move writes, fresh every frame.
  readonly pose: Pose;
  /** The move writes the feet itself (see `foot` in limbs.ts); else the gait does. */
  ownFeet = false;
  /** Lays the whole pose down: pitch, roll, yaw about a point at this height and this far behind. */
  readonly tip = { pitch: 0, roll: 0, yaw: 0, y: 0, z: 0 };
  /** Jumps by itself: metres off the ground. Set `ownFeet` too. */
  hop = 0;
  /** Hips this much lower than the gait has them, metres; the feet stay. */
  sink = 0;
  /** Hands that must be at a place in model space: xyz and how surely, left then right. */
  readonly hands = new Float32Array(8);
  /** The forehead must be there: xyz and how surely. The body comes with it. */
  readonly brow = new Float32Array(4);
  /** The breastbone must be there: xyz and how surely. */
  readonly chest = new Float32Array(4);
  /** 0 looks where the move turns the head, 1 at the ball. */
  attention = 1;
  /** Look there instead of at the ball, in model space; `gazes` how surely. */
  readonly gaze = new Float32Array(3);
  gazes = 0;
  /** Effort, joy, anger, pain, 0..1. */
  readonly mood: Float32Array;
  /** In the right hand: 0 nothing, 1 yellow, 2 red, 3 flag, 4 whistle. */
  holds = 0;
  /** The ball between the hands, in the world, and how surely it is there. */
  readonly carry = new Float32Array(4);
  /** Which palms carry it: 0 both, 1 the left, 2 the right. */
  carryHand = 0;
  // --- State of moves
  /** Seconds of standing with nothing to do. */
  calm = 0;
  /** The keeper's last dive or catch, see `K` in keeper.ts: what `hold` goes on from. */
  readonly keeping = new Float32Array(17);
  /** How far the picture has moved and turned the body away from the sim's place; moves aim it, it swings back by itself. */
  readonly shift = new Float32Array(2);
  turn = 0;
  shifted = false;

  /** 0..1, own habits. */
  readonly habit: Float32Array;
  private readonly before: Pose;
  private readonly offset = new Float32Array(POSE);
  private fade = 0;
  private fadeFor = 1;
  private footed = false;
  private readonly cloth: Cloth;
  private look = 0;
  private lookUp = 0;
  private eye = 0;
  private eyeUp = 0;
  private glance = 0;
  private nextGlance: number;
  private blink = 2;
  private pant = 0;
  private readonly bend = new Float32Array(6);
  private readonly bendSpeed = new Float32Array(6);
  private readonly root = new Float32Array(3);
  fresh = true;
  private poleYaw = 0;
  private owes = 0;
  private afloat = 0;
  /** Where the match last had them face. */
  private faced = 0;
  private twirled = 1;

  constructor(
    readonly rig: Rig,
    /** The same number: the same habits. */
    readonly seed: number,
  ) {
    this.rest = standing(rig);
    this.pose = this.rest.slice();
    this.before = this.rest.slice();
    this.k = rig.rest[HEAD * 3 + 1]! / 1.525;
    this.habit = Float32Array.from(
      { length: 8 },
      (_, i) => 0.5 + 0.5 * noise(seed * 7.31 + i * 3.7, i, 77),
    );
    const [a, b, c] = this.habit as unknown as [number, number, number];
    this.gait = new Gait(this.k, 0.085 + 0.055 * a, 0.11 * (b - 0.5), 0.94 + 0.12 * c, [
      this.habit[6]!,
      this.habit[3]!,
      this.habit[5]!,
    ]);
    this.kick = new Kick(this);
    this.cloth = new Cloth(rig, seed);
    this.mood = new Float32Array(4);
    this.time = 10 + (seed % 97) * 7.7;
    this.nextGlance = a * 3;
  }

  /** Nobody looks: stands still for a frame and makes up for it in the next. False: something happens, update. */
  pause(seen: Seen, f: number): boolean {
    if (
      seen.cut ||
      this.fresh ||
      this.owes > 0 ||
      this.carry[3]! > 0 ||
      seen.floats[f + Body.meetIn]! < 0.3
    )
      return false;
    this.owes = seen.dt;
    return seen.dt > 0;
  }

  /** `i`: which of the people in `seen`; `f`, `w`: where their floats and words begin. */
  update(seen: Seen, i: number, f: number, w: number): void {
    const { floats, words } = seen;
    const dt = seen.dt + this.owes;
    this.owes = 0;
    const { pose } = this;
    this.dt = dt;
    this.time += dt;
    const act = words[w + About.act]!;
    const px = floats[f]!;
    const pz = floats[f + 2]!;
    const jumped =
      Math.abs(px + this.shift[0]! - this.x) + Math.abs(pz + this.shift[1]! - this.z) > 1.6;
    if (seen.cut || jumped) this.fresh = true;
    if (this.fresh) {
      this.shift.fill(0);
      this.turn = 0;
      this.kick.on = false;
    }
    const begins = act !== this.act || floats[f + Body.since]! < this.since - 0.05;
    this.since = floats[f + Body.since]!;
    const due = this.meetIn;
    this.meetIn = floats[f + Body.meetIn]!;
    this.variant = words[w + About.variant]!;
    const by = this.part;
    this.part = words[w + About.part]!;
    const flags = words[w + About.flags]!;
    this.keeper = (flags & Flag.keeper) !== 0;
    this.crouches = (flags & (Flag.jockeys | Flag.shields)) !== 0;
    this.owner = words[Now.owner] === i;
    this.phase = words[Now.phase]!;
    this.tired = 1 - floats[f + Body.breath]!;
    this.vx = floats[f + Body.vel]!;
    this.vz = floats[f + Body.vel + 2]!;
    this.speed = Math.hypot(this.vx, this.vz);
    this.lift = floats[f + 1]!;
    for (let c = 0; c < 3; c++) {
      to[c] = floats[f + Body.meetAt + c]!;
      this.ballAt[c] = floats[Match.pos + c]!;
      this.ballVel[c] = floats[Match.vel + c]!;
      this.aim[c] = floats[f + Body.aim + c]!;
    }
    // Somebody may touch the ball on its way: a foot follows, but only as fast as feet are.
    const off = Math.hypot(
      to[0]! - this.meetAt[0]!,
      to[1]! - this.meetAt[1]!,
      to[2]! - this.meetAt[2]!,
    );
    const same =
      !begins && !this.fresh && by === this.part && due < 5 && due > 0 && this.meetIn <= due;
    const go = same && off > 0 ? Math.min(1, (this.meetIn < 0.03 ? off : 22 * dt) / off) : 1;
    for (let c = 0; c < 3; c++) this.meetAt[c]! += (to[c]! - this.meetAt[c]!) * go;
    // Whoever the match turns round at once turns quickly instead.
    const faces = floats[f + Body.yaw]!;
    const spun = wrap(faces - this.faced);
    if (!this.fresh && Math.abs(spun) > 0.3) this.turn = wrap(this.turn - spun);
    this.faced = faces;
    const last = this.act;
    this.act = act;
    this.own = begins ? 0 : this.own + dt;

    // The swing at the ball decides where the body has to be for it.
    if (begins || this.fresh) this.kick.begin(px, pz, floats[f + Body.yaw]!, last);
    if (!this.kick.lead(px, pz)) this.settleShift(dt, px, pz);
    this.x = px + this.shift[0]!;
    this.z = pz + this.shift[1]!;
    this.yaw = floats[f + Body.yaw]! + this.turn + this.twirl(begins);
    this.toModel(this.meetAt, this.meet);
    this.toModel(this.ballAt, this.ball);
    this.far = Math.hypot(this.ball[0]!, this.ball[2]!);

    const { gait } = this;
    if (this.fresh) gait.reset(this.x, this.z, this.yaw, this.vx, this.vz, (this.seed * 0.37) % 1);

    pose.set(this.rest);
    this.ownFeet = false;
    this.hop = 0;
    this.sink = 0;
    this.attention = 1;
    this.gazes = 0;
    this.holds = 0;
    this.carry[3] = 0;
    this.carryHand = 0;
    this.hands.fill(0);
    this.brow.fill(0);
    this.chest.fill(0);
    Object.assign(this.tip, NO_TIP);
    this.mood[0] = clamp(gait.sprint * 0.7 + this.tired * 0.4);
    this.mood[1] = this.mood[2] = this.mood[3] = 0;

    gait.guard += (this.stance() - gait.guard) * (1 - Math.exp(-7 * dt));
    this.kick.steps();
    gait.update(
      dt,
      this.x,
      this.z,
      this.yaw,
      this.vx,
      this.vz,
      floats[f + Body.push]!,
      floats[f + Body.push + 2]!,
    );
    this.arms();
    idle(this);
    this.kick.write();
    MOVES[act]?.(this);
    // Whoever got up walks on from where the feet are.
    if (!this.ownFeet && this.footed && !this.kick.on) for (const n of [0, 1]) gait.release(n);
    const lift = this.lift + this.hop;
    if (!this.ownFeet) {
      gait.write(pose, lift);
      pose[P.hips + 1]! -= this.sink;
    }
    this.kick.guide();

    this.breathe(dt);
    this.see(dt);
    this.spring(dt);
    const t = this.tip;
    this.ride();
    tip(pose, t.y * this.k, t.z * this.k, t.pitch, t.roll, t.yaw);

    if (this.fresh) this.fade = 0;
    else if (begins || this.footed !== this.ownFeet) {
      for (let n = 0; n < POSE; n++) this.offset[n] = this.before[n]! - pose[n]!;
      // Angles take the short way.
      for (const o of ANGLES) this.offset[o] = wrap(this.offset[o]!);
      const until = this.meetIn > 0.02 && this.meetIn < 5 ? this.meetIn * 0.85 : 1;
      this.fade = this.fadeFor = Math.min(FADES[act] ?? 0.22, Math.max(until, 0.05));
    }
    if (this.fade > 0) {
      const e = ramp(0, 1, this.fade / this.fadeFor);
      // The gait's own feet never jump, so they need no fade; it would make them slide.
      const n = !this.ownFeet && !this.footed ? P.foot : POSE;
      for (let o = 0; o < n; o++) pose[o]! += this.offset[o]! * e;
      this.fade = Math.max(0, this.fade - dt);
    }
    this.footed = this.ownFeet;

    for (let h = 0; h < 2; h++) {
      const e = this.hands[h * 4 + 3]!;
      const o = P.hand + h * HAND;
      for (let c = 0; c < 3; c++) pose[o + c] = mix(pose[o + c]!, this.hands[h * 4 + c]!, e);
      // Hands lie on the grass, not in it.
      pose[o + 1] = Math.max(pose[o + 1]!, 0.045 - lift);
    }
    this.float(dt);
    this.standOn();
    if (!this.fresh) this.hurry();
    this.before.set(pose);
    const { root, brow } = this;
    root[0] = this.x;
    root[1] = lift;
    root[2] = this.z;
    this.bends();
    apply(this.rig, pose, root, this.yaw);
    this.poleYaw = this.yaw;
    if (brow[3]! > 0) this.bringTo(brow, HEAD, BROW);
    if (this.chest[3]! > 0) this.bringTo(this.chest, CHEST, BREAST);
    if (this.ownFeet) this.leaveFeet(lift);
    if (this.carry[3]! > 0) {
      const one = this.carryHand - 1;
      for (let c = 0; c < 3; c++) {
        const [a, b] = [this.rig.at[PALMS[0]! * 3 + c]!, this.rig.at[PALMS[1]! * 3 + c]!];
        if (one < 0) this.carry[c] = (a + b) / 2;
        else {
          // In one hand it lies beyond the knuckles, on the fingers.
          const k1 = one ? b : a;
          this.carry[c] =
            k1 + 0.6 * (k1 - this.rig.at[WRISTS[one]! * 3 + c]!) + (c === 1 ? 0.05 : 0);
        }
      }
    }
    this.cloth.update(dt, this.fresh, this.vx, this.vz);
    this.fresh = false;
  }

  /** Where a point of a bone is and where it should be: the body follows, the feet stay. */
  private bringTo(to: Float32Array, b: number, point: readonly [number, number, number]): void {
    const { rig, pose, k } = this;
    rotate(v, 0, rig.world, b * 4, point[0], point[1] * k, point[2] * k);
    for (let c = 0; c < 3; c++) v[c]! += rig.at[b * 3 + c]!;
    this.toModel(v, u);
    for (let c = 0; c < 3; c++) {
      const by = clamp(to[c]! - u[c]!, -0.7, 0.7) * to[3]!;
      pose[P.hips + c]! += by;
      pose[P.hand + c]! += by;
      pose[P.hand + HAND + c]! += by;
      // In the air all of the body comes along.
      if (this.ownFeet) {
        pose[P.foot + c]! += by;
        pose[P.foot + FOOT + c]! += by;
      }
    }
    apply(rig, pose, this.root, this.yaw);
  }

  toModel(from: ArrayLike<number>, out: Float32Array): void {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    const dx = from[0]! - this.x;
    const dz = from[2]! - this.z;
    out[0] = c * dx - s * dz;
    out[1] = from[1]!;
    out[2] = s * dx + c * dz;
  }

  /** The body goes back to where the sim has it, as fast as steps can carry it. */
  private settleShift(dt: number, px: number, pz: number): void {
    this.turn *= Math.exp(-6 * dt);
    const { shift, meetIn, part } = this;
    // A ball that is met farther away than a leg is long takes the whole body along.
    const reach =
      part === Part.leftFoot || part === Part.rightFoot
        ? 0.86
        : part === Part.chest || part === Part.head
          ? 0.4
          : 9;
    if (meetIn > 0 && meetIn < 0.4 && this.act !== Act.dive) {
      const x = this.meetAt[0]! - px - this.vx * meetIn;
      const z = this.meetAt[2]! - pz - this.vz * meetIn;
      const far = Math.hypot(x, z);
      const need = Math.min(far - reach * this.k, 0.7);
      if (need > 0 && far < 1.9) {
        const e = Math.min(dt / meetIn, 1);
        shift[0]! += ((x / far) * need - shift[0]!) * e;
        shift[1]! += ((z / far) * need - shift[1]!) * e;
        return;
      }
    }
    const back = Math.exp(-4.2 * dt);
    shift[0]! *= back;
    shift[1]! *= back;
  }

  /** The full turn of a roulette, which the sim leaves to the picture. */
  private twirl(begins: boolean): number {
    if (begins && this.act === Act.trick && this.variant === Trick.roulette) this.twirled = 0;
    if (this.twirled >= 1) return 0;
    this.twirled += this.dt / 0.52;
    return (this.seed & 1 ? 1 : -1) * 2 * Math.PI * ramp(0, 1, this.twirled);
  }

  /** How low and wide they stand: keepers before a shot, defenders against somebody with the ball. */
  private stance(): number {
    if (this.act !== Act.move || this.phase !== 1) return 0;
    const near = ramp(26, 12, this.far);
    if (this.crouches) return 0.75 * ramp(5, 3, this.speed);
    if (this.keeper) return 0.95 * near * ramp(4, 2, this.speed);
    return this.owner ? 0 : 0.55 * ramp(5.5, 2.5, this.far) * ramp(4.5, 2.5, this.speed);
  }

  private arms(): void {
    const { pose, gait, k, time, habit } = this;
    const { run, speed, guard } = gait;
    const still = 1 - ramp(0.1, 0.8, speed);
    const side = ramp(0.4, 1.2, Math.abs(gait.aside) / (Math.abs(gait.ahead) + 0.5)) * run;
    // Standing still they hang; from the first step on they swing as recorded.
    const swings = ramp(0.15, 1.1, speed);
    for (let i = 0; i < 2; i++) {
      const hang = 0.05 + 0.03 * noise(time * 0.23, 11 + i, 4) * still;
      const out = 0.05 + 0.06 * habit[3]!;
      swingArm(pose, k, i, 1, hang, 0.22, out, mix(0.45, 0.8, run));
      const o = P.hand + i * HAND;
      if (swings > 0) {
        const s = sideOf(i);
        gait.arm(i, limb);
        // Clear of the shirt; wider in curves, sideways and on guard, and each in their own way.
        const wide = 0.03 + 0.03 * habit[3]! * run + 0.12 * side + 0.16 * guard;
        const x = s * (0.162 + limb[0]! + wide);
        const to = [
          x * k,
          (1.372 + limb[1]! + 0.1 * guard) * k,
          (0.01 + limb[2]! - 0.1 * guard) * k,
          s * (limb[3]! + 0.25 + 0.5 * guard),
          limb[4]!,
          limb[5]!,
        ] as const;
        for (let c = 0; c < 6; c++) pose[o + c] = mix(pose[o + c]!, to[c]!, swings);
      }
      pose[o + Hand.twist] = mix(0.35, 0.15, run);
    }
    // Arms balance a body that leans.
    const lean = clamp(gait.leanAside / 9, -1, 1) * ramp(1, 4, speed);
    const outer = lean > 0 ? 0 : 1;
    const o = P.hand + outer * HAND;
    pose[o]! += (outer ? 1 : -1) * Math.abs(lean) * 0.16 * k;
    pose[o + 1]! += Math.abs(lean) * 0.12 * k;
  }

  private breathe(dt: number): void {
    const { pose, tired, k } = this;
    const hard = clamp(0.25 * this.gait.run + tired * 1.3);
    this.pant += dt * mix(1.5, 6.2, hard);
    const b = Math.sin(this.pant);
    const deep = mix(0.35, 1.5, hard);
    pose[P.spine]! += 0.013 * b * deep;
    pose[P.jaw]! += 0.1 * ramp(0.3, 0.9, hard) * (0.7 + 0.3 * b);
    for (const o of [P.hand, P.hand + HAND] as const) pose[o + 1]! += 0.005 * b * deep * k;
    pose[P.spine]! -= 0.12 * ramp(0.4, 0.9, tired);
  }

  /** Eyes jump to what they look at, the head follows, the chest takes its part. */
  private see(dt: number): void {
    const { pose, time } = this;
    const g = this.gazes;
    const tx = mix(this.ball[0]!, this.gaze[0]!, g);
    const ty = mix(this.ball[1]! - 1.58 * this.k, this.gaze[1]! - 1.58 * this.k, g);
    const tz = mix(this.ball[2]!, this.gaze[2]!, g);
    let yaw = Math.atan2(-tx, -tz);
    let up = Math.atan2(ty, Math.max(Math.hypot(tx, tz), 0.35));
    this.nextGlance -= dt;
    if (this.nextGlance < 0) {
      this.nextGlance = 0.8 + 3.4 * Math.abs(noise(time * 5.3, 3, this.seed));
      this.glance = Math.max(0, noise(time * 7.1, 4, this.seed)) * (this.far > 12 ? 1.6 : 0.35);
    }
    // From time to time they look round at the others, and nobody looks over the shoulder for long while sprinting.
    let care = this.attention * (1 - 0.6 * this.gait.sprint * ramp(1, 1.9, Math.abs(yaw)));
    if (g < 0.5) care *= 1 - clamp(this.glance);
    if (Math.abs(yaw) > 2.3) care *= 0.25;
    yaw = clamp(yaw, -1.5, 1.5) * care;
    up = clamp(up, -0.62, 0.75) * Math.max(care, 0.2);
    const quick = 1 - Math.exp(-9 * dt);
    const chase = this.fresh ? 1 : quick;
    this.look += (yaw - this.look) * chase;
    this.lookUp += (up - this.lookUp) * chase;
    const jump = this.fresh ? 1 : 1 - Math.exp(-30 * dt);
    this.eye += (clamp(yaw - this.look, -0.55, 0.55) - this.eye) * jump;
    this.eyeUp += (clamp(up - this.lookUp, -0.4, 0.35) - this.eyeUp) * jump;
    const chest = 0.22 * this.attention * (1 - this.gait.sprint * 0.6);
    pose[P.spine + 1]! += this.look * chest;
    pose[P.head + 1]! += this.look * 0.92;
    pose[P.head]! += this.lookUp * 0.85;
    pose[P.head + 2]! += -0.08 * this.look + 0.025 * noise(time * 0.3, 6, this.seed);
    // The head stays level when the trunk bends.
    pose[P.eyes] = this.eye;
    pose[P.eyes + 1] = this.eyeUp + this.lookUp * 0.15;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.6 + 4.5 * Math.abs(noise(time * 4.1, 8, this.seed));
    pose[P.lids] = Math.max(
      pose[P.lids]!,
      0.1,
      ramp(0.14, 0.07, this.blink) * ramp(0, 0.05, this.blink),
    );
  }

  /** Weight: hips' turn and chest swing after what they are asked for, and a little over. */
  private spring(dt: number): void {
    const { pose, bend, bendSpeed } = this;
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = Math.min(dt, 0.1) / n;
    for (let i = 0; i < 6; i++) {
      const to = pose[P.tilt + i]!;
      if (this.fresh) {
        bend[i] = to;
        bendSpeed[i] = 0;
        continue;
      }
      const stiff = i < 3 ? 1100 : 620;
      const damp = 2 * Math.sqrt(stiff) * 0.78;
      for (let s = 0; s < n; s++) {
        bendSpeed[i]! += (stiff * (to - bend[i]!) - damp * bendSpeed[i]!) * h;
        bend[i]! += bendSpeed[i]! * h;
      }
      pose[P.tilt + i] = bend[i]!;
    }
  }

  /** Arms written for an upright body go where the bent trunk takes the shoulders. */
  private ride(): void {
    const { pose, rig } = this;
    const { rest } = rig;
    euler(q, 0, pose[P.tilt]!, pose[P.tilt + 1]!, pose[P.tilt + 2]!);
    const s = P.spine;
    v[0] = pose[P.hips]!;
    v[1] = pose[P.hips + 1]!;
    v[2] = pose[P.hips + 2]!;
    const go = (from: number, to: number): void => {
      const [a, b] = [from * 3, to * 3];
      rotate(
        u,
        0,
        q,
        0,
        rest[b]! - rest[a]!,
        rest[b + 1]! - rest[a + 1]!,
        rest[b + 2]! - rest[a + 2]!,
      );
      for (let c = 0; c < 3; c++) v[c]! += u[c]!;
    };
    go(HIPS, SPINE);
    euler(q, 4, pose[s]! * 0.5, pose[s + 1]! * 0.45, pose[s + 2]! * 0.5);
    multiply(q, 0, q, 0, q, 4);
    go(SPINE, CHEST);
    euler(q, 4, pose[s]! * 0.5, pose[s + 1]! * 0.55, pose[s + 2]! * 0.5);
    multiply(q, 0, q, 0, q, 4);
    for (let i = 0; i < 2; i++) {
      const o = P.hand + i * HAND;
      rotate(
        u,
        0,
        q,
        0,
        pose[o]!,
        pose[o + 1]! - rest[CHEST * 3 + 1]!,
        pose[o + 2]! - rest[CHEST * 3 + 2]!,
      );
      for (let c = 0; c < 3; c++) pose[o + c] = v[c]! + u[c]!;
      rotate(pose, o + Hand.elbow, q, 0, pose[o + 3]!, pose[o + 4]!, pose[o + 5]!);
    }
  }

  /**
   * Where elbows and knees point: when an arm points the way its elbow should, the last bend decides, so that it never
   * flips over; and a foot that turns right round does not take the knee along.
   */
  private bends(): void {
    const { pose, rig } = this;
    const { at } = rig;
    const s = Math.sin(this.poleYaw);
    const c = Math.cos(this.poleYaw);
    for (let i = 0; i < 2; i++) {
      const f = P.foot + i * FOOT;
      const yaw = pose[f + Foot.yaw]!;
      pose[f + Foot.knee]! += sideOf(i) * 0.7 * (yaw - Math.sin(yaw));
      if (this.fresh) continue;
      const o = P.hand + i * HAND + Hand.elbow;
      const [a, e, w] = [ARMS[i]! * 3, ELBOWS[i]! * 3, WRISTS[i]! * 3];
      const [wx, wy, wz] = [at[w]! - at[a]!, at[w + 1]! - at[a + 1]!, at[w + 2]! - at[a + 2]!];
      const [ex, ey, ez] = [at[e]! - at[a]!, at[e + 1]! - at[a + 1]!, at[e + 2]! - at[a + 2]!];
      const along = (wx * ex + wy * ey + wz * ez) / Math.max(wx * wx + wy * wy + wz * wz, 1e-4);
      const [bx, by, bz] = [ex - along * wx, ey - along * wy, ez - along * wz];
      const bent = Math.hypot(bx, by, bz);
      if (bent < 0.004) continue;
      const much = 1.6 / bent;
      // Close to the grass an elbow has to go up.
      const low = 5 * clamp(0.42 - at[a + 1]!, 0, 0.3);
      const one = 1 / Math.max(Math.hypot(pose[o]!, pose[o + 1]!, pose[o + 2]!), 1e-4);
      pose[o] = pose[o]! * one + (c * bx - s * bz) * much;
      pose[o + 1] = pose[o + 1]! * one + by * much + low;
      pose[o + 2] = pose[o + 2]! * one + (s * bx + c * bz) * much;
    }
  }

  /** Whoever lies does so on the grass, not in it: as far as knees, hips or chest were below, the body comes up. */
  private float(dt: number): void {
    const { pose, rig } = this;
    let under = 0;
    if (this.ownFeet && !this.fresh)
      for (const [b, r] of THICK) under = Math.max(under, r + this.afloat - rig.at[b + 1]!);
    this.afloat += (clamp(under, 0, 0.3) - this.afloat) * (1 - Math.exp(-22 * dt));
    if (this.afloat < 0.002) return;
    pose[P.hips + 1]! += this.afloat;
    for (let i = 0; i < 2; i++) {
      pose[P.foot + i * FOOT + 1]! += this.afloat;
      pose[P.hand + i * HAND + 1]! += this.afloat * (1 - this.hands[i * 4 + 3]!);
    }
  }

  /** Nobody's hand or foot is quicker than this, whatever the match does; only the ball is met in time. */
  private hurry(): void {
    const { pose, before, dt } = this;
    const due = this.meetIn < 0.021 && this.meetIn > -0.001;
    for (let n = 0; n < 5; n++) {
      if (due && n > 0 && this.meets(n - 1)) continue;
      const o = n === 0 ? P.hips : n < 3 ? P.hand + (n - 1) * HAND : P.foot + (n - 3) * FOOT;
      const [dx, dy, dz] = [
        pose[o]! - before[o]!,
        pose[o + 1]! - before[o + 1]!,
        pose[o + 2]! - before[o + 2]!,
      ];
      const far = Math.hypot(dx, dy, dz);
      const most = (n === 0 ? 7 : n < 3 ? 14 : 23) * dt;
      if (far <= most) continue;
      const less = 1 - most / far;
      pose[o]! -= dx * less;
      pose[o + 1]! -= dy * less;
      pose[o + 2]! -= dz * less;
    }
  }
  /** Whether it meets the ball: hands 0, 1, feet 2, 3. */
  private meets(n: number): boolean {
    if (n < 2)
      return (
        this.part === Part.bothHands || this.part === (n === 0 ? Part.leftHand : Part.rightHand)
      );
    return this.part === (n === 2 ? Part.leftFoot : Part.rightFoot);
  }

  /** Lowers and moves the hips until every foot that must be somewhere can be there. */
  private standOn(): void {
    const { pose, rig, k, gait } = this;
    const leg = 0.812 * k;
    euler(q, 0, pose[P.tilt]!, pose[P.tilt + 1]!, pose[P.tilt + 2]!);
    for (let n = 0; n < 3; n++)
      for (let i = 0; i < 2; i++) {
        const o = P.foot + i * FOOT;
        const t = THIGHS[i]! * 3;
        rotate(
          u,
          0,
          q,
          0,
          rig.rest[t]!,
          rig.rest[t + 1]! - rig.rest[HIPS * 3 + 1]!,
          rig.rest[t + 2]!,
        );
        const dx = pose[o]! - pose[P.hips]! - u[0]!;
        const dy = pose[o + 1]! - pose[P.hips + 1]! - u[1]!;
        const dz = pose[o + 2]! - pose[P.hips + 2]! - u[2]!;
        const far = Math.hypot(dx, dy, dz);
        const over = far - leg;
        if (over <= 0) continue;
        // How much of it the body does; for the rest a leg is simply not longer than it is.
        const is = gait.feet[i]!.is;
        const pull = this.ownFeet || is === Is.stands ? 1 : this.kick.pull(i);
        const by = (Math.min(over, 0.22 * k) * pull) / far;
        const less = over / far - by;
        pose[o]! -= dx * less;
        pose[o + 1]! -= dy * less;
        pose[o + 2]! -= dz * less;
        pose[P.hips]! += dx * by;
        pose[P.hips + 1]! += dy * by;
        pose[P.hips + 2]! += dz * by;
        for (const h of [P.hand, P.hand + HAND] as const)
          for (let c = 0; c < 3; c++)
            pose[h + c]! +=
              (c === 0 ? dx : c === 1 ? dy : dz) *
              by *
              (1 - this.hands[(h === P.hand ? 0 : 4) + 3]!);
      }
  }

  /** The gait takes the feet over from where a move has left them. */
  private leaveFeet(lift: number): void {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    for (let i = 0; i < 2; i++) {
      const o = P.foot + i * FOOT;
      const { pose } = this;
      const x = pose[o]!;
      const z = pose[o + 2]!;
      this.gait.hold(
        i,
        this.x + c * x + s * z,
        pose[o + 1]! + lift,
        this.z - s * x + c * z,
        this.yaw + pose[o + Foot.yaw]!,
        pose[o + Foot.pitch]!,
        pose[o + Foot.toe]!,
      );
    }
  }
}

const NO_TIP = { pitch: 0, roll: 0, yaw: 0, y: 0, z: 0 };
/** Joints that touch the grass first, and how thick the body is there. */
const THICK = (
  [
    ["shinL", 0.05],
    ["shinR", 0.05],
    ["hips", 0.11],
    ["chest", 0.12],
  ] as const
).map(([name, r]) => [bone(name) * 3, r] as const);
const PALMS = [bone("middle1L"), bone("middle1R")];
const ARMS = [bone("armL"), bone("armR")];
const ELBOWS = [bone("foreL"), bone("foreR")];
const WRISTS = [bone("handL"), bone("handR")];
const ANGLES = [P.tilt, P.head, P.foot + 3, P.foot + FOOT + 3].flatMap((o) => [o, o + 1, o + 2]);
const to = new Float32Array(3);
const limb = new Float32Array(6);
const q = new Float32Array(8);
const v = new Float32Array(3);
const u = new Float32Array(3);
