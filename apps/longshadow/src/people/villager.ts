/** One person of the valley: works, notices Tam, talks, or stands held in the frost until a lamp comes. */
import type { Engine } from "@vektor/engine";
import {
  type Body,
  carry,
  createBody,
  createProp,
  type Held,
  local,
  type Materials,
} from "./actor";
import { flows, type Name, opens, plaited } from "./cast";
import { Cloth } from "./cloth";
import type { Part } from "./figures";
import { clamp, mix, noise, ramp } from "@vektor/people";
import { apply, FOOT, Hand, HAND, P, standing } from "@vektor/people";
import { bone, createRig, rotate, type Rig, toMatrices } from "@vektor/people";
import { Limbs, STANCES, type Thing } from "./work";

/** What a villager sees of the world in a frame. */
export interface Around {
  dt: number;
  time: number;
  /** Tam's head. */
  tam: Float32Array;
  /** Where her lamp shines; `lamp` false: it does not. */
  light: Float32Array;
  lamp: boolean;
  /** A talk is open. */
  busy: boolean;
  midnight: boolean;
}

/** The lamp wakes what is this near. */
const WAKES = 6;
const NOTICES = 7;
const HANDS = [bone("handL"), bone("handR")] as const;
const HEAD = bone("head");
const CHEST = bone("chest");
/** Beyond this the coat hangs still and the body is bent more rarely. */
export const NEAR = 22;

export interface Built {
  rest: Float32Array;
  parts: readonly Part[];
}

export class Villager {
  readonly rig: Rig;
  /** By level of detail, 0 the finest. */
  private readonly bodies: (Body | null)[] = [null, null];
  private shown: Body | null = null;
  private readonly limbs: Limbs;
  private readonly cloth: Cloth | null;
  private readonly things: { thing: Thing; prop: Held; local: Float32Array }[];
  private candle: Held | null = null;
  private readonly root = new Float32Array(3);
  private yaw = 0;
  private home = 0;
  private t: number;
  private clock: number;
  /** 0 held .. 1 awake. */
  awake = 1;
  private notices = 0;
  private speaks = 0;
  private looks = 0;
  private looksUp = 0;
  private turned = 0;
  private readonly lift = new Float32Array(2);
  /** Sits on somebody's arm. */
  carried = false;
  private frozen = false;
  private settle = 0;
  private blink = 2;

  constructor(
    private readonly engine: Engine,
    private readonly materials: Materials,
    readonly name: Name,
    { rest: bones }: Pick<Built, "rest">,
    private readonly ground: (x: number, y: number, z: number) => number,
  ) {
    this.rig = createRig(bones);
    const rest = standing(this.rig);
    this.limbs = new Limbs(rest.slice(), rest, this.rig.rest[HEAD * 3 + 1]! / 1.525);
    this.cloth =
      flows(name) || plaited(name)
        ? new Cloth(
            this.rig,
            opens(name),
            { hem: flows(name), scarf: false, plait: plaited(name) },
            7,
          )
        : null;
    const { things = [], held = 0 } = STANCES[name];
    this.things = things.map((thing) => ({
      thing,
      prop: createProp(engine, materials, thing.prop, STANCES[name].held !== undefined),
      local: placed(thing, this.limbs.k),
    }));
    this.t = held;
    this.clock = name.length * 3.7 + name.charCodeAt(0);
  }

  /** Stands here from now on. */
  put(x: number, y: number, z: number, yaw: number): void {
    this.root.set([x, y, z]);
    this.yaw = this.home = yaw;
    this.frozen = false;
    this.settle = 0;
    this.lift.fill(0);
  }
  get at(): Float32Array {
    return this.root;
  }
  get facing(): number {
    return this.yaw;
  }

  has(level: number): boolean {
    return !!this.bodies[level];
  }
  dress(level: number, { parts }: Built): void {
    this.bodies[level] ??= createBody(
      this.engine,
      this.materials,
      parts,
      STANCES[this.name].held !== undefined,
    );
  }
  /** Gives a body back until `dress`; what they are doing goes on. */
  undress(level: number): void {
    const body = this.bodies[level];
    if (!body) return;
    if (body === this.shown) this.hide();
    body.remove();
    this.bodies[level] = null;
  }

  hide(): void {
    this.shown?.show(false, false, 1);
    this.shown = null;
    for (const { prop } of this.things) prop.show(false);
    this.candle?.show(false);
    this.frozen = false;
  }

  /** `held`: the hour has stopped for this person, unless a lamp is near. `far`: metres to the camera. */
  update(a: Around, held: boolean, far: number): void {
    const { rig, limbs, root } = this;
    const level = far < NEAR ? 0 : 1;
    const body = this.bodies[level] ?? this.bodies[1 - level];
    if (!body) return;
    if (body !== this.shown) {
      this.shown?.show(false, false, 1);
      this.shown = body;
      // Its bones are not set yet.
      this.frozen = false;
    }
    const lit =
      a.lamp &&
      Math.hypot(a.light[0]! - root[0]!, a.light[1]! - root[1]! - 1, a.light[2]! - root[2]!) <
        WAKES;
    const wakes = !held || lit;
    // Back into the moment in which the hour caught them, then still.
    this.awake = clamp(this.awake + (wakes ? a.dt / 0.7 : -a.dt / 1.1));
    if (this.settle === 0 && !wakes) this.awake = 0;
    const still = this.awake === 0;
    body.show(true, still, still ? 1 << 20 : far > 70 ? 3 : far > 45 ? 2 : 1);
    if (still && this.frozen) return;
    this.settle += 1;

    const stance = STANCES[this.name];
    const { pose, k } = limbs;
    this.clock += a.dt;
    const dx = a.tam[0]! - root[0]!;
    const dz = a.tam[2]! - root[2]!;
    const away = Math.hypot(dx, dz);
    const sees = wakes && away < NOTICES ? 1 : 0;
    this.notices += (sees - this.notices) * (1 - Math.exp(-3 * a.dt));
    const near = this.notices;
    // Work stops while somebody is there.
    if (!held) this.t += a.dt * (1 - ramp(0.2, 0.9, near));
    else if (!still) this.t += a.dt * this.awake * 0.6;
    if (still) this.t = stance.held ?? 0;

    // Towards Tam: first the eyes, then the head, then the body, with small steps.
    const to = Math.atan2(-dx, -dz);
    let off = to - this.home;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    const goal = stance.anchored
      ? 0
      : clamp(off, -1.9, 1.9) * ramp(0.35, 0.9, near) * ramp(0.35, 0.8, Math.abs(off));
    const rate = 1 - Math.exp(-2.6 * a.dt);
    const change = (goal - this.turned) * rate;
    this.turned += change;
    this.yaw = this.home + this.turned;
    limbs.reset();
    stance.pose(limbs, this.t);
    this.live(near, change / Math.max(a.dt, 0.004));
    const left =
      clamp(off - this.turned, -1.15, 1.15) *
      ramp(0.05, 0.5, near) *
      ramp(2.6, 2, Math.abs(off - this.turned));
    const dy = a.tam[1]! - (rig.at[HEAD * 3 + 1]! + 0.06);
    const high = clamp(Math.atan2(dy, Math.max(0.6, away)), -0.6, 0.6) * ramp(0.05, 0.5, near);
    const follow = 1 - Math.exp(-6 * a.dt);
    this.looks += (left - this.looks) * follow;
    this.looksUp += (high - this.looksUp) * follow;
    const w = near * 0.9;
    pose[P.head] = mix(pose[P.head]!, this.looksUp, w);
    pose[P.head + 1] = mix(pose[P.head + 1]!, this.looks * 0.85, w);
    pose[P.eyes] = clamp((left - this.looks) * 0.8 + this.looks * 0.15, -0.5, 0.5);
    if (!still) {
      this.speaks +=
        ((a.busy && near > 0.6 && away < 4 ? 1 : 0) - this.speaks) * (1 - Math.exp(-4 * a.dt));
      this.talk(stance.talks);
      this.blinks(a.dt);
    }
    if (a.midnight && !held) {
      limbs.hand(0, [-0.15, 1.2, -0.42], [-1, -0.7, 0.3], 0.9);
    }
    if (!this.carried) this.stand();
    apply(rig, pose, root, this.yaw);
    // From afar it stays as it fell at first.
    const first = still || this.settle === 1;
    if (this.cloth && (first || far < NEAR * 1.6)) {
      if (first) for (let i = 0; i < 40; i++) this.cloth.update(1 / 60, 1.2, 0.4, 0.7);
      else this.cloth.update(a.dt, 0.8, 0.3, a.time);
    }
    toMatrices(rig, body.matrices);
    this.show(a.midnight && !held, k);
    this.frozen = still && this.settle > 1;
  }

  /** Breath, weight and small steps while turning. */
  private live(near: number, turning: number): void {
    const { pose, k } = this.limbs;
    const t = this.clock;
    const w = this.awake;
    const breath = Math.sin(t * 1.5) * w;
    pose[P.spine]! += 0.012 * breath;
    pose[P.hips]! += 0.014 * noise(t * 0.13, 7, 1) * w * k;
    pose[P.tilt + 2]! += 0.02 * noise(t * 0.13, 7, 1) * w;
    pose[P.head + 1]! += 0.1 * noise(t * 0.21, 3, 6) * w * (1 - near);
    for (let i = 0; i < 2; i++) pose[P.hand + i * HAND + 1]! += 0.004 * breath;
    const steps = clamp(Math.abs(turning) * 1.6);
    if (steps < 0.02) return;
    for (let i = 0; i < 2; i++)
      pose[P.foot + i * FOOT + 1]! += 0.05 * k * steps * Math.max(0, Math.sin(t * 9 + i * Math.PI));
  }

  /** Mouth and hands: the hands beat with the words and rest between them. */
  private talk(hands: string): void {
    const s = this.speaks;
    if (s < 0.02) return;
    const { pose, k } = this.limbs;
    const t = this.clock;
    const says = ramp(-0.25, 0.1, noise(t * 0.7, 9, 9)) * s;
    pose[P.jaw]! += says * (0.05 + 0.09 * Math.abs(Math.sin(t * 8.3) * Math.sin(t * 5.1 + 1)));
    pose[P.head]! += 0.05 * says * noise(t * 1.9, 5, 9);
    pose[P.head + 2]! += 0.08 * s * noise(t * 0.6, 6, 9);
    for (let i = 0; i < 2; i++) {
      if (!hands.includes(i === 0 ? "L" : "R")) continue;
      const side = i === 0 ? -1 : 1;
      const o = P.hand + i * HAND;
      const up = says * ramp(-0.35, 0.15, noise(t * 0.45, 20 + i * 4, 9));
      const beat = noise(t * 1.8, 30 + i, 9);
      const to = [
        side * (0.24 + 0.07 * noise(t * 0.8, 40 + i, 9)),
        1.14 + 0.09 * beat,
        -0.33 - 0.05 * noise(t * 1.1, 50 + i, 9),
        side,
        -0.8,
        0.25,
      ];
      for (let c = 0; c < 6; c++) pose[o + c] = mix(pose[o + c]!, to[c]! * (c < 3 ? k : 1), up);
      pose[o + Hand.curl] = mix(pose[o + Hand.curl]!, 0.35 + 0.25 * beat, up);
      pose[o + Hand.twist] = mix(pose[o + Hand.twist]!, 0.9 + 0.6 * beat, up);
    }
  }
  private blinks(dt: number): void {
    const { pose } = this.limbs;
    this.blink -= dt;
    if (this.blink < 0) this.blink = 1.8 + 4 * Math.abs(noise(this.clock * 4.1, 8, 23));
    const shut = ramp(0.16, 0.08, this.blink) * ramp(0, 0.05, this.blink);
    pose[P.lids] = Math.max(pose[P.lids]!, 0.1, shut);
  }

  /** Feet on the ground as it is there. */
  private stand(): void {
    const { pose } = this.limbs;
    const { root, lift } = this;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    if (this.settle <= 1 || Math.abs(this.turned) > 0.01)
      for (let i = 0; i < 2; i++) {
        const o = P.foot + i * FOOT;
        const [x, z] = [pose[o]!, pose[o + 2]!];
        const y = this.ground(root[0]! + c * x + s * z, root[1]!, root[2]! - s * x + c * z);
        lift[i] = clamp(y - root[1]!, -0.3, 0.3);
      }
    const low = Math.min(lift[0]!, lift[1]!, 0);
    pose[P.hips + 1]! += low;
    for (let i = 0; i < 2; i++) {
      pose[P.foot + i * FOOT + 1]! += lift[i]!;
      pose[P.hand + i * HAND + 1]! += low;
    }
  }

  private show(midnight: boolean, k: number): void {
    const { rig, root } = this;
    for (const { thing, prop, local: to } of this.things) {
      prop.show(!(midnight && thing.at !== "fixed" && thing.at !== "R"), this.awake === 0);
      const out = prop.matrix;
      if (thing.at === "fixed") {
        fixed(out, root, this.yaw, to);
      } else if (thing.at === "chest") carry(out, rig, CHEST, to);
      else if (thing.at === "R" || thing.at === "L") {
        const i = thing.at === "R" ? 1 : 0;
        palm(rig, i, k, a);
        aim(out, a, thing, this.yaw);
      } else {
        const first = thing.at === "RL" || thing.at === "span" ? 1 : 0;
        palm(rig, first, k, a);
        palm(rig, 1 - first, k, b);
        if (thing.at === "span") span(out, a, b);
        else between(out, a, b, this.yaw);
      }
      prop.commit();
    }
    this.candle?.show(midnight);
    if (midnight) {
      this.candle ??= createProp(this.engine, this.materials, "candle");
      palm(rig, 0, k, a);
      aim(this.candle.matrix, a, CANDLE, this.yaw);
      this.candle.commit();
    }
  }
  /** Of the candle at midnight. */
  get flame(): Float32Array | undefined {
    return this.candle?.matrix;
  }
}

const placed = ({ place = [0, 0, 0], up = [0, 1, 0], front = [0, 0, -1] }: Thing, k: number) =>
  local([place[0] * k, place[1] * k, place[2] * k], up, front);
const CANDLE: Thing = { prop: "candle", at: "L", up: [0, 1, 0] };
const a = new Float32Array(3);
const b = new Float32Array(3);
const v = new Float32Array(3);
/** Middle of a closed hand. */
function palm(rig: Rig, i: number, k: number, out: Float32Array): void {
  const h = HANDS[i]!;
  const side = i === 0 ? -1 : 1;
  rotate(
    v,
    0,
    rig.world,
    h * 4,
    side * (0.42 * 0.075 - 0.034) * k,
    (-0.9075 * 0.075 - 0.01) * k,
    -0.004 * k,
  );
  for (let c = 0; c < 3; c++) out[c] = rig.at[h * 3 + c]! + v[c]!;
}
/** Turns a direction of the model into the world and builds the frame. */
function aim(out: Float32Array, at: Float32Array, thing: Thing, yaw: number): void {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const turn = (d: readonly [number, number, number]): [number, number, number] => [
    c * d[0] + s * d[2],
    d[1],
    -s * d[0] + c * d[2],
  ];
  const move = turn(thing.place ?? [0, 0, 0]);
  out.set(
    local(
      [at[0]! + move[0], at[1]! + move[1], at[2]! + move[2]],
      turn(thing.up ?? [0, 1, 0]),
      turn(thing.front ?? [0, 0.01, -1]),
    ),
  );
}
function fixed(out: Float32Array, root: Float32Array, yaw: number, to: Float32Array): void {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  for (let col = 0; col < 4; col++) {
    const [x, y, z] = [to[col * 4]!, to[col * 4 + 1]!, to[col * 4 + 2]!];
    out[col * 4] = c * x + s * z + (col === 3 ? root[0]! : 0);
    out[col * 4 + 1] = y + (col === 3 ? root[1]! : 0);
    out[col * 4 + 2] = -s * x + c * z + (col === 3 ? root[2]! : 0);
  }
  out[15] = 1;
}
function between(out: Float32Array, from: Float32Array, to: Float32Array, yaw: number): void {
  out.set(
    local(
      [from[0]!, from[1]!, from[2]!],
      [to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!],
      [-Math.sin(yaw), 0.02, -Math.cos(yaw)],
    ),
  );
}
/** Hangs between the right palm and the left. */
function span(out: Float32Array, right: Float32Array, left: Float32Array): void {
  const [x, y, z] = [right[0]! - left[0]!, right[1]! - left[1]!, right[2]! - left[2]!];
  const l = Math.hypot(x, y, z);
  // Up is what is left of the vertical.
  const up: [number, number, number] = [
    (-x * y) / (l * l),
    1 - (y * y) / (l * l),
    (-z * y) / (l * l),
  ];
  out.set(
    local(
      [(right[0]! + left[0]!) / 2, (right[1]! + left[1]!) / 2, (right[2]! + left[2]!) / 2],
      up,
      [z / l, 0, -x / l],
    ),
  );
}
