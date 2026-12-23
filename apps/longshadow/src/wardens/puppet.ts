/**
 * Moves the bones of one warden. The machine says how it holds itself (`Machine.pose`); smoothness, feet on the ground,
 * reaching, swinging weights and falling apart are the same for all and live here.
 *
 * In shade no time passes: nothing here moves while `held`.
 */
import { Foe, FoeAct, MOVE_NAMES, MOVES } from "@vektor/longshadow-wasm";
import { chance } from "./shapes";
import { type Kit, type Limb, type Machine, MAX_BONES, rotation } from "./rig";

export type MoveName = keyof typeof MOVES;

/** What `Machine.pose` gets to know. */
export interface State {
  /** One of `FoeAct`, `FoeAct.move` for every move; then see `move`. */
  act: number;
  /** Seconds in this act. */
  since: number;
  move: MoveName | "";
  /** Of a move: 0 the sign, 1 the blow, 2 getting back up. */
  stage: number;
  /** How much of the stage is over, 0..1. */
  done: number;
  /** Seconds of its own life; stands still in shade. */
  time: number;
  /** Metres a second, forwards; and radians a second to the left. */
  speed: number;
  turning: number;
  /** The way it looks, as in the simulation: for a foot that stays where it is while the rest turns. */
  yaw: number;
  /** Metres gone, for wheels. */
  walked: number;
  alarm: number;
  health: number;
  /** `Foe.extra`. */
  extra: number;
  /** 1 right after a hit, then gone within half a second. */
  jolt: number;
  /** Where it strikes, in the model: x to the right, y up, z backwards. */
  aim: Float32Array;
  /** How high the feet of each group are lifted, 0..1: lean over the one that stands. */
  lift: Float32Array;
  /** A number that is always the same for this warden, 0..1. */
  own: number;
}

const HIDDEN = 1e9;
const GRAVITY = 9.8;
const [sin, cos, abs, min, max, hypot] = [
  Math.sin,
  Math.cos,
  Math.abs,
  Math.min,
  Math.max,
  Math.hypot,
];

/** Handed to `Machine.pose`. Angles in radians, from the pose it was built in. */
export class Pose {
  /** How quickly bones follow, 1/s. A blow: 25 or more; an old machine at rest: 4. Default 9. */
  rate = 9;
  readonly turns = new Float32Array(MAX_BONES * 3);
  readonly moves = new Float32Array(MAX_BONES * 3);
  readonly spins = new Float32Array(MAX_BONES * 3);
  /** Per arm: target in the model, and how much of it. */
  readonly goals = new Float32Array(16);
  constructor(private readonly names: ReadonlyMap<string, number>) {}

  private at(bone: string): number {
    const i = this.names.get(bone);
    if (i === undefined) throw new Error(`no bone ${bone}`);
    return i * 3;
  }
  /** `x` lifts what points forwards and swings what hangs down to the front. `y` turns left. `z` lifts the right side. Adds up. */
  turn(bone: string, x: number, y = 0, z = 0): void {
    const o = this.at(bone);
    this.turns[o]! += x;
    this.turns[o + 1]! += y;
    this.turns[o + 2]! += z;
  }
  /** How far a bone is turned so far, `axis` 0 pitch, 1 yaw, 2 roll: to hold something level on a leaning trunk. */
  turned(bone: string, axis: number): number {
    return this.turns[this.at(bone) + axis]!;
  }
  /** Metres, in the parent's axes. */
  move(bone: string, x: number, y: number, z: number): void {
    const o = this.at(bone);
    this.moves[o]! += x;
    this.moves[o + 1]! += y;
    this.moves[o + 2]! += z;
  }
  /** Like `turn`, but exact at once: wheels, gears, drums. */
  spin(bone: string, x: number, y = 0, z = 0): void {
    const o = this.at(bone);
    this.spins[o] = x;
    this.spins[o + 1] = y;
    this.spins[o + 2] = z;
  }
  /** The end of arm `i` (in the order of `Kit.arm`) goes to this point of the model, as far as `much` 0..1 says. */
  reach(i: number, x: number, y: number, z: number, much = 1): void {
    this.goals.set([x, y, z, much], i * 4);
  }
  clear(): void {
    this.rate = 9;
    this.turns.fill(0);
    this.moves.fill(0);
    for (let i = 3; i < 16; i += 4) this.goals[i] = 0;
  }
}

/** What fine and far models of a machine share. */
export interface Plan {
  machine: Machine;
  kit: Kit;
  names: ReadonlyMap<string, number>;
}

export type Ground = (x: number, z: number, near: number) => number;

/** One warden in the world. Reused when another takes its place in the list. */
export class Puppet {
  plan: Plan | undefined;
  /** Bones to the world: rotation by rows, then the pivot. */
  readonly turn = new Float32Array(MAX_BONES * 9);
  readonly at = new Float32Array(MAX_BONES * 3);
  readonly state: State = {
    act: 0,
    since: 0,
    move: "",
    stage: 0,
    done: 0,
    time: 0,
    speed: 0,
    turning: 0,
    yaw: 0,
    walked: 0,
    alarm: 0,
    health: 1,
    extra: 0,
    jolt: 0,
    aim: new Float32Array(3),
    lift: new Float32Array(2),
    own: 0,
  };
  /** Set in the frame in which it starts to break. */
  breaks = false;
  private pose: Pose | undefined;
  private readonly turns = new Float32Array(MAX_BONES * 3);
  private readonly moves = new Float32Array(MAX_BONES * 3);
  private readonly goals = new Float32Array(16);
  private readonly root = new Float32Array(4);
  /** Per leg: where the foot stands xyz, where it came from xyz, how far the step is (1 stands), its length in seconds. */
  private readonly feet = new Float32Array(8 * 8);
  private readonly swing = new Float32Array(MAX_BONES * 4);
  private readonly last = new Float32Array(MAX_BONES * 3);
  private readonly pull = new Float32Array(MAX_BONES * 3);
  /** Per loose bone when broken: where it starts and lands (xyz), axis and angle of its tumble, seconds until it lands, delay. */
  private readonly fall = new Float32Array(MAX_BONES * 13);
  private readonly start = new Float32Array(MAX_BONES * 12);
  private down = false;

  constructor(
    readonly index: number,
    private readonly ground: Ground,
  ) {
    this.root[0] = HIDDEN;
  }

  /** Another warden stands here now. */
  begin(plan: Plan, f: Float32Array, o: number): void {
    this.plan = plan;
    this.pose = new Pose(plan.names);
    this.turns.fill(0);
    this.moves.fill(0);
    this.goals.fill(0);
    this.swing.fill(0);
    this.down = false;
    this.breaks = false;
    this.root[0] = HIDDEN;
    const s = this.state;
    s.own = chance(this.index + 1);
    s.time = s.own * 100;
    s.jolt = s.speed = s.turning = 0;
    s.health = f[o + Foe.health]!;
    s.walked = f[o + Foe.walked]!;
    const broken = f[o + Foe.act] === FoeAct.broken;
    this.read(f, o);
    if (broken) s.act = FoeAct.rest;
    // Come to rest in the pose, so that nothing swings into it when it appears.
    for (let i = 0; i < 40; i++) this.stand(f, o, 0.05);
  }

  private read(f: Float32Array, o: number): void {
    const s = this.state;
    const act = f[o + Foe.act]!;
    s.since = f[o + Foe.since]!;
    s.alarm = f[o + Foe.alarm]!;
    s.extra = f[o + Foe.extra]!;
    if (act >= FoeAct.move) {
      s.act = FoeAct.move;
      s.move = MOVE_NAMES[act - FoeAct.move]!;
      const ticks = MOVES[s.move];
      let left = s.since * 60;
      s.stage = 0;
      while (s.stage < 2 && left >= ticks[s.stage]!) left -= ticks[s.stage++]!;
      s.done = min(left / ticks[s.stage]!, 1);
    } else {
      s.act = act;
      s.move = "";
      s.stage = 0;
      s.done = 0;
    }
    const [c, n] = [cos(f[o + Foe.yaw]!), sin(f[o + Foe.yaw]!)];
    const [x, z] = [f[o + Foe.aim]! - f[o + Foe.pos]!, f[o + Foe.aim + 2]! - f[o + Foe.pos + 2]!];
    s.aim[0] = c * x - n * z;
    s.aim[1] = f[o + Foe.aim + 1]! - f[o + Foe.pos + 1]!;
    s.aim[2] = n * x + c * z;
  }

  /** `f` from `o` on: `Foe`. */
  update(f: Float32Array, o: number, dt: number): void {
    const s = this.state;
    this.breaks = false;
    const held = f[o + Foe.held]! > 0;
    if (f[o + Foe.act] === FoeAct.broken) {
      if (!this.down) {
        this.down = true;
        this.breaks = f[o + Foe.since]! < 0.3;
        this.shatter(f, o);
        s.act = FoeAct.broken;
      }
      this.tumble(f[o + Foe.since]!);
      return;
    }
    if (this.down) this.begin(this.plan!, f, o);
    const health = f[o + Foe.health]!;
    if (health < s.health - 0.001) s.jolt = 1;
    s.health = health;
    if (held && this.root[0] !== HIDDEN) return;
    this.read(f, o);
    this.stand(f, o, dt);
  }

  private stand(f: Float32Array, o: number, dt: number): void {
    const { kit, machine } = this.plan!;
    const { state: s, root, at, turn, turns, moves } = this;
    const pose = this.pose!;
    const [x, y, z, yaw] = [
      f[o + Foe.pos]!,
      f[o + Foe.pos + 1]!,
      f[o + Foe.pos + 2]!,
      f[o + Foe.yaw]!,
    ];
    const fresh = root[0] === HIDDEN || hypot(x - root[0]!, z - root[2]!) > 3;
    const [c, n] = [cos(yaw), sin(yaw)];
    if (fresh) s.speed = s.turning = 0;
    else if (dt > 0) {
      const ahead = (-n * (x - root[0]!) - c * (z - root[2]!)) / dt;
      const by = Math.atan2(sin(yaw - root[3]!), cos(yaw - root[3]!)) / dt;
      const k = 1 - Math.exp(-8 * dt);
      s.speed += (ahead - s.speed) * k;
      s.turning += (by - s.turning) * k;
    }
    root[0] = x;
    root[1] = y;
    root[2] = z;
    root[3] = yaw;
    s.yaw = yaw;
    s.time += dt;
    s.walked = f[o + Foe.walked]!;
    s.jolt = max(0, s.jolt - dt * 2.2);
    this.step(dt, fresh);

    pose.clear();
    machine.pose(pose, s);
    const k = 1 - Math.exp(-pose.rate * dt);
    const count = kit.names.length * 3;
    for (let i = 0; i < count; i++) {
      turns[i]! += (pose.turns[i]! - turns[i]!) * k;
      moves[i]! += (pose.moves[i]! - moves[i]!) * k;
    }
    for (let i = 0; i < kit.arms.length * 4; i += 4) {
      const much = pose.goals[i + 3]!;
      // A goal that has just been set is not dragged over from the last one.
      const q = this.goals[i + 3]! < 0.02 ? 1 : k;
      if (much > 0)
        for (let a = 0; a < 3; a++)
          this.goals[i + a]! += (pose.goals[i + a]! - this.goals[i + a]!) * q;
      this.goals[i + 3]! += (much - this.goals[i + 3]!) * k;
    }

    // Down the tree. Parents come first.
    for (let b = 0; b < kit.names.length; b++) {
      const [t, p] = [b * 9, b * 3];
      SCRATCH[0] = turns[p]! + pose.spins[p]!;
      SCRATCH[1] = turns[p + 1]! + pose.spins[p + 1]!;
      SCRATCH[2] = turns[p + 2]! + pose.spins[p + 2]!;
      const rest = kit.rest[b]!;
      const mother = kit.parents[b]!;
      if (mother < 0) {
        SCRATCH[1] += yaw;
        rotation(SCRATCH, turn, t);
        const [mx, mz] = [moves[p]! + rest[0], moves[p + 2]! + rest[2]];
        at[p] = x + c * mx + n * mz;
        at[p + 1] = y + moves[p + 1]! + rest[1];
        at[p + 2] = z - n * mx + c * mz;
      } else {
        const from = kit.rest[mother]!;
        rotation(SCRATCH, LOCAL, 0);
        times(turn, mother * 9, LOCAL, turn, t);
        carry(
          at,
          p,
          at,
          mother * 3,
          turn,
          mother * 9,
          rest[0] - from[0] + moves[p]!,
          rest[1] - from[1] + moves[p + 1]!,
          rest[2] - from[2] + moves[p + 2]!,
        );
      }
      if (kit.hanging.includes(b)) this.dangle(b, dt, fresh);
      const leg = kit.legs.findIndex((l) => l.end === b);
      if (leg >= 0) this.plant(leg, c, n);
      const arm = kit.arms.findIndex((l) => l.end === b);
      if (arm >= 0 && this.goals[arm * 4 + 3]! > 0.01) {
        const l = kit.arms[arm]!;
        const [g, w] = [arm * 4, this.goals[arm * 4 + 3]!];
        const goals = this.goals;
        const e = b * 3;
        const [gx, gy, gz] = [goals[g]!, goals[g + 1]!, goals[g + 2]!];
        this.bend(
          l,
          at[e]! + (x + c * gx + n * gz - at[e]!) * w,
          at[e + 1]! + (y + gy - at[e + 1]!) * w,
          at[e + 2]! + (z - n * gx + c * gz - at[e + 2]!) * w,
        );
      }
    }
  }

  /** Feet stand where they were put, until the body has gone too far on. */
  private step(dt: number, fresh: boolean): void {
    const { legs, rest, stride } = this.plan!.kit;
    const { feet, root, state: s, ground } = this;
    const [x, y, z, yaw] = [root[0]!, root[1]!, root[2]!, root[3]!];
    const [c, n] = [cos(yaw), sin(yaw)];
    s.lift[0] = s.lift[1] = 0;
    let busy = -1;
    for (let i = 0; i < legs.length; i++) if (feet[i * 8 + 6]! < 1) busy = legs[i]!.group;
    const pace = abs(s.speed) + abs(s.turning) * 0.6;
    const length = min(0.55, max(0.13, (stride * 0.45) / max(pace, 0.3)));
    let worst = -1;
    let need = pace > 0.15 ? 1 : 0.35;
    for (let i = 0; i < legs.length; i++) {
      const o = i * 8;
      const foot = rest[legs[i]!.end]!;
      // Under the body, turned the way it turns.
      const hx = x + c * foot[0] + n * foot[2];
      const hz = z - n * foot[0] + c * foot[2];
      if (fresh || hypot(feet[o]! - hx, feet[o + 2]! - hz) > stride * 3) {
        feet[o] = hx;
        feet[o + 2] = hz;
        feet[o + 1] = ground(hx, hz, y);
        feet[o + 6] = 1;
        continue;
      }
      if (feet[o + 6]! < 1) {
        const left = (1 - feet[o + 6]!) * feet[o + 7]!;
        const lead = s.speed * left + min(stride * 0.5, abs(s.speed) * 0.35) * Math.sign(s.speed);
        const spin = s.turning * left;
        feet[o] = hx - n * lead + spin * (hz - z);
        feet[o + 2] = hz - c * lead - spin * (hx - x);
        feet[o + 1] = ground(feet[o]!, feet[o + 2]!, y);
        feet[o + 6] = min(1, feet[o + 6]! + dt / feet[o + 7]!);
        const up = sin(feet[o + 6]! * Math.PI);
        const g = legs[i]!.group;
        s.lift[g] = max(s.lift[g]!, up);
        continue;
      }
      const off = hypot(feet[o]! - hx, feet[o + 2]! - hz) / (stride * 0.5);
      if (off > need) {
        need = off;
        worst = legs[i]!.group;
      }
    }
    if (busy >= 0 || worst < 0) return;
    for (let i = 0; i < legs.length; i++) {
      if (legs[i]!.group !== worst) continue;
      const o = i * 8;
      feet[o + 3] = feet[o]!;
      feet[o + 4] = feet[o + 1]!;
      feet[o + 5] = feet[o + 2]!;
      feet[o + 6] = 0.001;
      feet[o + 7] = length;
    }
  }

  private plant(i: number, c: number, n: number): void {
    const { kit } = this.plan!;
    const { feet, turn } = this;
    const leg = kit.legs[i]!;
    const o = i * 8;
    const t = feet[o + 6]!;
    const w = t >= 1 ? 1 : t * t * (3 - 2 * t);
    const up = t >= 1 ? 0 : sin(t * Math.PI) * min(0.22, kit.stride * 0.24);
    const ankle = kit.rest[leg.end]![1];
    const from = t >= 1 ? 0 : 3;
    const at = (a: number): number =>
      feet[o + from + a]! + (feet[o + a]! - feet[o + from + a]!) * w;
    this.bend(leg, at(0), at(1) + ankle + up, at(2));
    // Flat on the ground; the toe hangs while it swings.
    SCRATCH[0] = t >= 1 ? 0 : -0.45 * sin(t * Math.PI);
    SCRATCH[1] = Math.atan2(n, c);
    SCRATCH[2] = 0;
    rotation(SCRATCH, turn, leg.end * 9);
  }

  /** Puts the end of a limb there by bending its joint; the bones keep their lengths. */
  private bend(limb: Limb, x: number, y: number, z: number): void {
    const { rest, parents } = this.plan!.kit;
    const { at, turn } = this;
    const [u, l, e] = [limb.upper * 3, limb.lower * 3, limb.end * 3];
    const [r0, r1, r2] = [rest[limb.upper]!, rest[limb.lower]!, rest[limb.end]!];
    const a = hypot(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]);
    const b = hypot(r2[0] - r1[0], r2[1] - r1[1], r2[2] - r1[2]);
    let [dx, dy, dz] = [x - at[u]!, y - at[u + 1]!, z - at[u + 2]!];
    const far = hypot(dx, dy, dz) || 1e-6;
    const d = max(min(far, (a + b) * 0.9985), abs(a - b) + 0.01);
    dx /= far;
    dy /= far;
    dz /= far;
    // The way the joint points, turned with what the limb hangs on.
    const mother = max(parents[limb.upper]!, 0) * 9;
    carry(POLE, 0, ORIGIN, 0, turn, mother, limb.pole[0], limb.pole[1], limb.pole[2]);
    const lean = POLE[0]! * dx + POLE[1]! * dy + POLE[2]! * dz;
    let [px, py, pz] = [POLE[0]! - lean * dx, POLE[1]! - lean * dy, POLE[2]! - lean * dz];
    const pl = hypot(px, py, pz) || 1;
    px /= pl;
    py /= pl;
    pz /= pl;
    const along = (a * a - b * b + d * d) / (2 * d);
    const out = Math.sqrt(max(a * a - along * along, 0));
    at[l] = at[u]! + dx * along + px * out;
    at[l + 1] = at[u + 1]! + dy * along + py * out;
    at[l + 2] = at[u + 2]! + dz * along + pz * out;
    at[e] = at[u]! + dx * d;
    at[e + 1] = at[u + 1]! + dy * d;
    at[e + 2] = at[u + 2]! + dz * d;
    // Each half: from its axes in the model to those it has now, both with the joint's way as the second axis.
    aim(
      turn,
      limb.upper * 9,
      r1[0] - r0[0],
      r1[1] - r0[1],
      r1[2] - r0[2],
      limb.pole,
      at[l]! - at[u]!,
      at[l + 1]! - at[u + 1]!,
      at[l + 2]! - at[u + 2]!,
      px,
      py,
      pz,
    );
    aim(
      turn,
      limb.lower * 9,
      r2[0] - r1[0],
      r2[1] - r1[1],
      r2[2] - r1[2],
      limb.pole,
      at[e]! - at[l]!,
      at[e + 1]! - at[l + 1]!,
      at[e + 2]! - at[l + 2]!,
      px,
      py,
      pz,
    );
  }

  /** A pendulum: what the pivot does shakes it, and it comes to hang straight down again. */
  private dangle(b: number, dt: number, fresh: boolean): void {
    const { at, last, pull, swing, turn, plan } = this;
    const [p, q] = [b * 3, b * 4];
    if (fresh || dt <= 0) {
      for (let a = 0; a < 3; a++) {
        last[p + a] = at[p + a]!;
        pull[p + a] = 0;
      }
      if (fresh) swing.fill(0, q, q + 4);
    } else {
      const { low, rest } = plan!.kit;
      const long = max(0.15, (rest[b]![1] - low[b]![1]) * 0.7);
      for (let a = 0; a < 3; a += 2) {
        const v = (at[p + a]! - last[p + a]!) / dt;
        const push = max(-25, min(25, (v - pull[p + a]!) / dt));
        pull[p + a] = v;
        last[p + a] = at[p + a]!;
        const i = q + a;
        const speed = swing[i + 1]! + ((-push - GRAVITY * sin(swing[i]!)) / long) * dt;
        swing[i + 1] = max(-6, min(6, speed * Math.exp(-1.6 * dt)));
        swing[i] = max(-1.1, min(1.1, swing[i]! + swing[i + 1]! * dt));
      }
    }
    // World axes: it hangs down whatever its mother does, only turned about the upright with her.
    const m = b * 9;
    const yaw = Math.atan2(turn[m + 2]!, turn[m + 8]!);
    SCRATCH[0] = 0;
    SCRATCH[1] = yaw;
    SCRATCH[2] = 0;
    rotation(SCRATCH, LOCAL, 0);
    SCRATCH[0] = -swing[q + 2]!;
    SCRATCH[1] = 0;
    SCRATCH[2] = swing[q]!;
    rotation(SCRATCH, OTHER, 0);
    times(OTHER, 0, LOCAL, turn, m);
  }

  /** From the pose it is in to where every loose part will lie. */
  private shatter(f: Float32Array, o: number): void {
    const { kit } = this.plan!;
    const { at, turn, start, fall, root } = this;
    const count = kit.names.length;
    start.set(turn.subarray(0, count * 9));
    start.set(at.subarray(0, count * 3), MAX_BONES * 9);
    const [x, y, z] = [f[o + Foe.pos]!, f[o + Foe.pos + 1]!, f[o + Foe.pos + 2]!];
    root[0] = HIDDEN;
    for (let b = 0; b < count; b++) {
      if (!kit.loose[b]) continue;
      const q = b * 13;
      const [low, high] = [LOW, HIGH];
      low.fill(1e9);
      high.fill(-1e9);
      for (let i = b; i < count; i++) {
        if (this.cluster(i) !== b || kit.low[i]![0] > 1e8) continue;
        for (let a = 0; a < 3; a++) {
          low[a] = min(low[a]!, kit.low[i]![a]!);
          high[a] = max(high[a]!, kit.high[i]![a]!);
        }
      }
      const rest = kit.rest[b]!;
      if (low[0]! > 1e8) for (let a = 0; a < 3; a++) low[a] = high[a] = rest[a]!;
      const size = (a: number): number => (high[a]! - low[a]!) / 2;
      carry(
        fall,
        q,
        at,
        b * 3,
        turn,
        b * 9,
        (low[0]! + high[0]!) / 2 - rest[0],
        (low[1]! + high[1]!) / 2 - rest[1],
        (low[2]! + high[2]!) / 2 - rest[2],
      );
      // Thin side up, long side anywhere.
      const thin = size(0) <= size(1) && size(0) <= size(2) ? 0 : size(1) <= size(2) ? 1 : 2;
      const way = size((thin + 1) % 3) >= size((thin + 2) % 3) ? (thin + 1) % 3 : (thin + 2) % 3;
      const luck = (k: number): number => chance(this.index * 31 + b * 7 + k);
      const upright = turn[b * 9 + 3 + thin]! < 0 ? -1 : 1;
      const heading =
        Math.atan2(turn[b * 9 + 6 + way]!, turn[b * 9 + way]!) + (luck(0) - 0.5) * 1.8;
      const tip = (luck(1) - 0.5) * 0.24;
      // Rows of LYING: the axes of the model in the world.
      const [lx, ly, lz] = [cos(heading) * cos(tip), sin(tip), sin(heading) * cos(tip)];
      const [ux, uy, uz] = [
        -cos(heading) * sin(tip) * upright,
        cos(tip) * upright,
        -sin(heading) * sin(tip) * upright,
      ];
      const side = 3 - thin - way;
      const right = (thin + 1) % 3 === way ? 1 : -1;
      const put = (axis: number, vx: number, vy: number, vz: number): void => {
        LYING[axis] = vx;
        LYING[3 + axis] = vy;
        LYING[6 + axis] = vz;
      };
      put(way, lx, ly, lz);
      put(thin, ux, uy, uz);
      put(
        side,
        (uy * lz - uz * ly) * right,
        (uz * lx - ux * lz) * right,
        (ux * ly - uy * lx) * right,
      );
      // LYING times the turned back start: the tumble, as axis and angle.
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          let sum = 0;
          for (let k = 0; k < 3; k++) sum += LYING[i * 3 + k]! * turn[b * 9 + j * 3 + k]!;
          OTHER[i * 3 + j] = sum;
        }
      const angle = Math.acos(max(-1, min(1, (OTHER[0]! + OTHER[4]! + OTHER[8]! - 1) / 2)));
      let [ax, ay, az] = [OTHER[7]! - OTHER[5]!, OTHER[2]! - OTHER[6]!, OTHER[3]! - OTHER[1]!];
      if (angle > 3.1) {
        // Half a turn: the axis is the column that does not vanish.
        ax = OTHER[0]! + 1;
        ay = OTHER[1]!;
        az = OTHER[2]!;
        if (hypot(ax, ay, az) < 0.1) [ax, ay, az] = [OTHER[3]!, OTHER[4]! + 1, OTHER[5]!];
        if (hypot(ax, ay, az) < 0.1) [ax, ay, az] = [OTHER[6]!, OTHER[7]!, OTHER[8]! + 1];
      }
      const al = hypot(ax, ay, az) || 1;
      const [ox, oz] = [fall[q]! - x, fall[q + 2]! - z];
      const body = b === 0;
      const go = body ? 0.1 : 0.25 + luck(2) * 0.75;
      const w = Math.atan2(oz, ox) + (luck(3) - 0.5) * 1.6;
      const tx = fall[q]! + cos(w) * go;
      const tz = fall[q + 2]! + sin(w) * go;
      fall[q + 3] = tx;
      fall[q + 4] =
        this.ground(tx, tz, y) + size(thin) * (body ? 0.8 : 0.72) + (body ? 0 : luck(4) * 0.06);
      fall[q + 5] = tz;
      fall[q + 6] = ax / al;
      fall[q + 7] = ay / al;
      fall[q + 8] = az / al;
      fall[q + 9] = angle;
      const high0 = max(0.02, fall[q + 1]! - fall[q + 4]!);
      const jump = body ? 0 : 1.2 * luck(5);
      fall[q + 10] = (jump + Math.sqrt(jump * jump + 2 * GRAVITY * high0)) / GRAVITY;
      fall[q + 11] = body ? 0.12 : 0.35 * luck(6);
      fall[q + 12] = jump;
    }
  }
  private cluster(b: number): number {
    const { loose, parents } = this.plan!.kit;
    let i = b;
    while (!loose[i]) i = parents[i]!;
    return i;
  }
  private tumble(since: number): void {
    const { kit } = this.plan!;
    const { at, turn, start, fall } = this;
    for (let b = 0; b < kit.names.length; b++) {
      const q = this.cluster(b) * 13;
      const [land, wait] = [fall[q + 10]!, fall[q + 11]!];
      const t = max(0, since - wait);
      const w = min(1, t / land);
      // One small bounce, then it settles.
      const after = t - land;
      const hop = after > 0 && after < 0.26 ? sin((after / 0.26) * Math.PI) * 0.05 : 0;
      const rock = after > 0 && after < 0.6 ? sin(after * 21) * 0.05 * (1 - after / 0.6) : 0;
      const high =
        w < 1 ? fall[q + 1]! + fall[q + 12]! * t - (GRAVITY / 2) * t * t : fall[q + 4]! + hop;
      const angle = fall[q + 9]! * w * (2 - w) * 1 + rock;
      axisTurn(OTHER, fall[q + 6]!, fall[q + 7]!, fall[q + 8]!, angle);
      const o = MAX_BONES * 9 + b * 3;
      carry(
        at,
        b * 3,
        ORIGIN,
        0,
        OTHER,
        0,
        start[o]! - fall[q]!,
        start[o + 1]! - fall[q + 1]!,
        start[o + 2]! - fall[q + 2]!,
      );
      at[b * 3]! += fall[q]! + (fall[q + 3]! - fall[q]!) * w;
      at[b * 3 + 1]! += high;
      at[b * 3 + 2]! += fall[q + 2]! + (fall[q + 5]! - fall[q + 2]!) * w;
      for (let i = 0; i < 9; i++) LOCAL[i] = start[b * 9 + i]!;
      times(OTHER, 0, LOCAL, turn, b * 9);
    }
  }

  /** Column-major matrices from the model to the world. */
  write(out: Float32Array): void {
    const { rest } = this.plan!.kit;
    const { at, turn } = this;
    for (let b = 0; b < rest.length; b++) {
      const [o, t, p] = [b * 16, b * 9, b * 3];
      const [x, y, z] = rest[b]!;
      for (let r = 0; r < 3; r++) {
        const [i, j, k] = [turn[t + r * 3]!, turn[t + r * 3 + 1]!, turn[t + r * 3 + 2]!];
        out[o + r] = i;
        out[o + 4 + r] = j;
        out[o + 8 + r] = k;
        out[o + 12 + r] = at[p + r]! - i * x - j * y - k * z;
      }
      out[o + 3] = out[o + 7] = out[o + 11] = 0;
      out[o + 15] = 1;
    }
  }
  /** Where a point of the model on this bone is now. */
  point(out: Float32Array | number[], bone: number, x: number, y: number, z: number): void {
    const r = this.plan!.kit.rest[bone]!;
    carry(out, 0, this.at, bone * 3, this.turn, bone * 9, x - r[0], y - r[1], z - r[2]);
  }
}

const SCRATCH: [number, number, number] = [0, 0, 0];
const LOCAL = new Float32Array(9);
const OTHER = new Float32Array(9);
const LYING = new Float32Array(9);
const POLE = new Float32Array(3);
const ORIGIN = new Float32Array(3);
const [LOW, HIGH] = [new Float32Array(3), new Float32Array(3)];
const [FROM, INTO] = [new Float32Array(9), new Float32Array(9)];

/** out = a * b, 3x3 by rows; `out` may be `a` at another place. */
function times(a: Float32Array, i: number, b: Float32Array, out: Float32Array, o: number): void {
  for (let r = 0; r < 3; r++) {
    const [x, y, z] = [a[i + r * 3]!, a[i + r * 3 + 1]!, a[i + r * 3 + 2]!];
    for (let k = 0; k < 3; k++) out[o + r * 3 + k] = x * b[k]! + y * b[3 + k]! + z * b[6 + k]!;
  }
}
/** out = from + turned (x, y, z). */
function carry(
  out: Float32Array | number[],
  o: number,
  from: Float32Array,
  i: number,
  turn: Float32Array,
  t: number,
  x: number,
  y: number,
  z: number,
): void {
  for (let r = 0; r < 3; r++)
    out[o + r] =
      from[i + r]! + turn[t + r * 3]! * x + turn[t + r * 3 + 1]! * y + turn[t + r * 3 + 2]! * z;
}
/** Columns: along, the part of `p` across it, and the third. */
function frame(
  out: Float32Array,
  x: number,
  y: number,
  z: number,
  px: number,
  py: number,
  pz: number,
): void {
  const l = hypot(x, y, z) || 1;
  const [a, b, c] = [x / l, y / l, z / l];
  const d = a * px + b * py + c * pz;
  let [u, v, w] = [px - d * a, py - d * b, pz - d * c];
  const k = hypot(u, v, w) || 1;
  u /= k;
  v /= k;
  w /= k;
  out[0] = a;
  out[3] = b;
  out[6] = c;
  out[1] = u;
  out[4] = v;
  out[7] = w;
  out[2] = b * w - c * v;
  out[5] = c * u - a * w;
  out[8] = a * v - b * u;
}
/** The turn that takes direction r with pole `pole` to direction d with pole p. */
function aim(
  out: Float32Array,
  o: number,
  rx: number,
  ry: number,
  rz: number,
  pole: readonly [number, number, number],
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
): void {
  frame(FROM, rx, ry, rz, pole[0], pole[1], pole[2]);
  frame(INTO, dx, dy, dz, px, py, pz);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      out[o + i * 3 + j] =
        INTO[i * 3]! * FROM[j * 3]! +
        INTO[i * 3 + 1]! * FROM[j * 3 + 1]! +
        INTO[i * 3 + 2]! * FROM[j * 3 + 2]!;
}
function axisTurn(out: Float32Array, x: number, y: number, z: number, angle: number): void {
  const [c, s] = [cos(angle), sin(angle)];
  const t = 1 - c;
  out[0] = t * x * x + c;
  out[1] = t * x * y - s * z;
  out[2] = t * x * z + s * y;
  out[3] = t * x * y + s * z;
  out[4] = t * y * y + c;
  out[5] = t * y * z - s * x;
  out[6] = t * x * z - s * y;
  out[7] = t * y * z + s * x;
  out[8] = t * z * z + c;
}
