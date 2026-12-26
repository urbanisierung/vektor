/**
 * The pit crews: who services a car at its box, and their guns, jacks, wheels and noses. Everything a crew does is a
 * function of the seconds that the car has stood (cars/service.ts), so a replay can seek.
 *
 * A crew is moved in the axes of the stopped car, on the ground: x right, y up, -z ahead.
 */
import {
  type Batch,
  type Character,
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type MeshId,
  type Rgb,
  type SkinId,
  type Transforms,
} from "@vektor/engine";
import {
  Car,
  CAR_STRIDE,
  CARS,
  compoundOf,
  has,
  Pit,
  pitOf,
  Status,
  Word,
} from "@vektor/formula-wasm";
import {
  apply,
  ARM,
  bone,
  BONES,
  createRig,
  Foot,
  FOOT,
  frame as aimAt,
  Hand,
  HAND,
  mix,
  Mould,
  multiply,
  P,
  type Pose,
  ramp,
  type Rig,
  type Skinned,
  solve,
  standing,
  toMatrices,
  turnTo,
} from "@vektor/people";
import { Mesher, type V3 } from "@vektor/shell";
import { helmet } from "../cars/driver";
import { FLAP, frontFlaps, frontHalf } from "../cars/front";
import { type Frame, frame, move, put, stretch, turnX, turnY, turnZ } from "../cars/matrix";
import { split } from "../cars/mesh";
import { LIFT, liftAt, NOSE, OFF, ON, servedBy, workTime } from "../cars/service";
import { GROUND } from "../cars/skin";
import { COMPOUNDS, TEAMS } from "../cars/teams";
import { cover, mark, rim, tyre, WHEELS, WIDER } from "../cars/wheel";
import { teamOf } from "../names";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { mouldDriver, REST } from "./drivers";

// ---------------------------------------------------------------------------------------------------------------------
// Bodies: the drivers' overalls with only the bones that a crew needs, several people in one skin.

const SIDES = ["L", "R"] as const;
/** The bones that are kept: everything but face, fingers and loose cloth. */
export const KEPT: readonly number[] = [
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  ...SIDES.flatMap((s) => ["clav", "arm", "fore", "twist", "hand"].map((n) => n + s)),
  ...SIDES.flatMap((s) => ["thigh", "shin", "foot", "toe"].map((n) => n + s)),
].map(bone);
export const USED = KEPT.length;
const HEAD_AT = KEPT.indexOf(bone("head"));
/** Materials of a body: the team's two colours, and what is dark on everybody. */
export const LOOKS = ["main", "side", "dark"] as const;
type Look = (typeof LOOKS)[number];

export const crewSize = (lean: boolean): number => (lean ? 10 : 14);
/** People in one skin; a crew is two of them. */
const groupSize = (lean: boolean): number => crewSize(lean) / 2;

/** Where the middle of a closed hand lies from the wrist in the rest pose: along the arm and into the palm. */
const PALM = { along: 0.078, deep: 0.03 };

/** A closed glove around the palm's middle, bound to the hand. */
function mouldFist(side: number): Skinned {
  const m = new Mould(0.06);
  const hand = bone(side < 0 ? "handL" : "handR");
  const wrist = REST.subarray(hand * 3, hand * 3 + 3);
  // Along the arm, into the palm; the third way is z.
  const [ax, ay, bx, by] = [side * ARM[0], ARM[1], side * ARM[1], -ARM[0]];
  /** Middle of the glove: along, deep, half width, half thickness. From the cuff around the grip. */
  const PATH = [
    [-0.03, 0.0, 0.033, 0.029],
    [0.02, -0.002, 0.037, 0.025],
    [0.07, -0.002, 0.048, 0.028],
    [0.108, 0.014, 0.047, 0.027],
    [0.108, 0.044, 0.044, 0.026],
    [0.08, 0.054, 0.039, 0.022],
    [0.058, 0.038, 0.012, 0.006],
  ] as const;
  const at = (v: number, i: number): number => {
    const f = v * (PATH.length - 1);
    const k = Math.min(PATH.length - 2, Math.floor(f));
    return mix(PATH[k]![i]!, PATH[k + 1]![i]!, f - k);
  };
  m.sheet({
    nu: 8,
    nv: 9,
    closed: true,
    flip: side > 0,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const du = at(Math.min(1, v + 0.08), 0) - at(Math.max(0, v - 0.08), 0);
      const dd = at(Math.min(1, v + 0.08), 1) - at(Math.max(0, v - 0.08), 1);
      const l = Math.hypot(du, dd) || 1;
      const thick = Math.cos(a) * at(v, 3);
      const along = at(v, 0) + (dd / l) * thick;
      const deep = at(v, 1) - (du / l) * thick;
      out[0] = wrist[0]! + ax * along + bx * deep;
      out[1] = wrist[1]! + ay * along + by * deep;
      out[2] = wrist[2]! - Math.sin(a) * at(v, 2);
    },
    pull: () => [[hand, 1]],
  });
  return m.build();
}

/** One person, of each look: joints as places in `KEPT`. */
export function mouldPerson(lean: boolean): Record<Look, Skinned> {
  const driver = mouldDriver(lean ? 0.13 : 0.15).skins;
  const parts: Record<Look, Skinned[]> = {
    main: [driver.main],
    side: [driver.side, driver.trim],
    dark: [driver.dark, driver.shoe, driver.sole, mouldFist(-1), mouldFist(1)],
  };
  const place = new Map(KEPT.map((b, i) => [b, i]));
  const join = (list: readonly Skinned[]): Skinned => {
    const vertices: number[] = [];
    const joints: number[] = [];
    const weights: number[] = [];
    const indices: number[] = [];
    for (const s of list) {
      // A sheet keeps the points of the cells it leaves out: only those that are used go on.
      const kept = new Map<number, number>();
      for (const v of s.mesh.indices) {
        let to = kept.get(v);
        if (to === undefined) {
          kept.set(v, (to = vertices.length / 8));
          for (let c = 0; c < 8; c++) vertices.push(s.mesh.vertices[v * 8 + c]!);
          for (let k = v * 4; k < v * 4 + 4; k++) {
            const weight = s.weights[k]!;
            const at = place.get(s.joints[k]!);
            if (weight > 0 && at === undefined) throw new Error("a bone that the crew leaves out");
            joints.push(at ?? 0);
            weights.push(weight);
          }
        }
        indices.push(to);
      }
    }
    return {
      mesh: { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) },
      joints: new Uint8Array(joints),
      weights: new Uint8Array(weights),
    };
  };
  return { main: join(parts.main), side: join(parts.side), dark: join(parts.dark) };
}

/** `n` people in one mesh; the bones of the k-th follow those of the one before. */
function crowd(one: Skinned, n: number): Skinned {
  const vertices = one.mesh.vertices.length;
  const joints = one.joints.length;
  const out = {
    mesh: {
      vertices: new Float32Array(vertices * n),
      indices: new Uint32Array(one.mesh.indices.length * n),
    },
    joints: new Uint8Array(joints * n),
    weights: new Uint8Array(joints * n),
  };
  for (let k = 0; k < n; k++) {
    out.mesh.vertices.set(one.mesh.vertices, vertices * k);
    out.weights.set(one.weights, joints * k);
    for (let i = 0; i < joints; i++) out.joints[joints * k + i] = one.joints[i]! + USED * k;
    const first = (vertices / 8) * k;
    for (let i = 0; i < one.mesh.indices.length; i++)
      out.mesh.indices[one.mesh.indices.length * k + i] = one.mesh.indices[i]! + first;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// The stop: who is where when.

export const Job = { gun: 0, jack: 1, off: 2, on: 3 } as const;
type JobName = (typeof Job)[keyof typeof Job];
/** Who does what, at which wheel (front left, front right, rear left, rear right) or end (front, rear). */
const roster = (lean: boolean): (readonly [JobName, number])[] => {
  const wheels = (job: JobName) => [0, 1, 2, 3].map((w) => [job, w] as const);
  const jacks = [0, 1].map((j) => [Job.jack, j] as const);
  return [...wheels(Job.gun), ...jacks, ...(lean ? [] : wheels(Job.off)), ...wheels(Job.on)];
};

/** Of a hub from the middle of the car, and of its nut. */
const hubX = (w: number): number => Math.abs(WHEELS[w]![0]);
const nutX = (w: number): number => hubX(w) + (w < 2 ? 0.14 : 0.14 * WIDER) + 0.005;
const HUB_Y = WHEELS[0]![1] - GROUND;
/** Where the jacks take the car, front and rear. */
const JACK_Z = [-2.56, 2.32] as const;

/** What a person is doing right now; one is enough, as it is used at once. Places in the car's axes. */
const act = {
  x: 0,
  z: 0,
  yaw: 0,
  hips: 0.93,
  lean: 0,
  head: 0,
  /** 0 standing, 1 on the right knee. */
  kneel: 0,
  /** Metres between the feet, along the way they face. */
  stride: 0,
  /** Lifts the feet in turn while the person moves. */
  step: 0,
  /** Each hand, left first: place of the palm, way of the fingers, way of the palm, how much it counts. */
  hand: new Float64Array(20),
};
const HANDW = 10;

function rest(x: number, z: number, yaw: number): void {
  act.x = x;
  act.z = z;
  act.yaw = yaw;
  act.hips = 0.945;
  act.lean = 0.04;
  act.head = 0;
  act.kneel = 0;
  act.stride = 0;
  act.step = 0;
  act.hand.fill(0);
}
function grip(
  s: number,
  w: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
): void {
  const h = act.hand;
  const o = s * HANDW;
  h[o] = x;
  h[o + 1] = y;
  h[o + 2] = z;
  h[o + 3] = dx;
  h[o + 4] = dy;
  h[o + 5] = dz;
  h[o + 6] = px;
  h[o + 7] = py;
  h[o + 8] = pz;
  h[o + 9] = w;
}
/** Moves a hand on towards another hold. */
function towards(
  s: number,
  t: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  px: number,
  py: number,
  pz: number,
): void {
  if (t <= 0) return;
  const h = act.hand;
  const o = s * HANDW;
  h[o] = mix(h[o]!, x, t);
  h[o + 1] = mix(h[o + 1]!, y, t);
  h[o + 2] = mix(h[o + 2]!, z, t);
  h[o + 3] = mix(h[o + 3]!, dx, t);
  h[o + 4] = mix(h[o + 4]!, dy, t);
  h[o + 5] = mix(h[o + 5]!, dz, t);
  h[o + 6] = mix(h[o + 6]!, px, t);
  h[o + 7] = mix(h[o + 7]!, py, t);
  h[o + 8] = mix(h[o + 8]!, pz, t);
  h[o + 9] = mix(h[o + 9]!, 1, t);
}
const facing = (x: number, z: number, tx: number, tz: number): number => Math.atan2(x - tx, z - tz);
const hop = (t: number, a: number, b: number): number =>
  t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI * 2) : 0;

const nlerp = (out: Float32Array, a: Float32Array, i: number, b: Float32Array, t: number) => {
  const d = a[i]! * b[0]! + a[i + 1]! * b[1]! + a[i + 2]! * b[2]! + a[i + 3]! * b[3]!;
  const s = d < 0 ? -1 : 1;
  let sum = 0;
  for (let c = 0; c < 4; c++) {
    out[c] = a[i + c]! * (1 - t) + b[c]! * s * t;
    sum += out[c]! * out[c]!;
  }
  const l = Math.sqrt(sum) || 1;
  for (let c = 0; c < 4; c++) out[c]! /= l;
};

/** Two hands on a wheel at `x, y, z`, from its `end` (-1 ahead of it, 1 behind). */
const onWheel = (w: number, x: number, y: number, z: number, end: number, hold: number): void => {
  const sx = w % 2 ? 1 : -1;
  const wide = w < 2 ? 1 : WIDER;
  const outer = Math.cos(act.yaw) * sx > 0 ? 1 : 0;
  grip(outer, hold, x + sx * 0.165 * wide, y - 0.01, z + end * 0.26, 0, 0.15, -end, -sx, 0, 0);
  grip(1 - outer, hold, x + sx * 0.05, y + 0.365, z + end * 0.1, -sx * 0.3, 0, -end, 0, -1, 0);
};

export interface Choreography {
  readonly count: number;
  readonly jobs: readonly (readonly [JobName, number])[];
  /** `KEPT` bones of everybody, one person after another, as `toMatrices` writes them, in the car's axes. */
  readonly matrices: Float32Array;
  /** Bones of everybody, where they are. */
  readonly at: readonly Float32Array[];
  /** Six to a person: middle of each hand; where it is meant to be; and two, how much that counts. */
  readonly palms: Float32Array;
  readonly wants: Float32Array;
  readonly held: Float32Array;
  /** Four guns: tip x, y, z, roll. */
  readonly guns: Float32Array;
  /** Two jacks: x, z, height of the handle's end. */
  readonly jacks: Float32Array;
  /** Four wheels, old then new: x, y, z, roll, 1 while the crew draws it, how far it has fallen over. */
  readonly wheels: Float32Array;
  /** The nose: ahead and up from where it belongs, 1 while the crew draws it. */
  readonly nose: Float32Array;
  /**
   * `t`: seconds of work. `come`: 0 the car is far, 1 it is all but there. `left`: seconds since it drove off.
   * `broken`: the nose is to be changed.
   */
  pose(t: number, come: number, left: number, broken: boolean): void;
}

export function createChoreography(lean: boolean): Choreography {
  const jobs = roster(lean);
  const count = jobs.length;
  const matrices = new Float32Array(count * USED * 16);
  const rigs: Rig[] = jobs.map(() => createRig(REST.slice()));
  const calm = standing(rigs[0]!);
  const pose: Pose = calm.slice();
  const tmp = new Float32Array(BONES * 16);
  const palms = new Float32Array(count * 6);
  const wants = new Float32Array(count * 6);
  const held = new Float32Array(count * 2);
  const guns = new Float32Array(16);
  const jacks = new Float32Array(6);
  const wheels = new Float32Array(48);
  const nose = new Float32Array(3);

  const HANDS = SIDES.map((e) => bone(`hand${e}`));
  const FORE = SIDES.map((e) => bone(`fore${e}`));
  const TWIST = SIDES.map((e) => bone(`twist${e}`));
  /** Undoes how a hand lies in the rest pose. */
  const flat = [-1, 1].map((side) => {
    const q = new Float32Array(4);
    aimAt(q, 0, side * ARM[0], ARM[1], 0, side * ARM[1], -ARM[0], 0);
    for (let c = 0; c < 3; c++) q[c]! *= -1;
    return q;
  });
  const q = new Float32Array(4);
  const want = new Float32Array(4);
  const half = new Float32Array(4);
  const root = [0, 0, 0];

  /** Turns `act` into the bones of person `i`. */
  const body = (i: number): void => {
    const rig = rigs[i]!;
    const cos = Math.cos(act.yaw);
    const sin = Math.sin(act.yaw);
    const k = act.kneel;
    pose.set(calm);
    pose[P.hips] = 0;
    pose[P.hips + 1] = act.hips;
    pose[P.hips + 2] = 0.04 * k + 0.06 * Math.max(0, act.lean);
    pose[P.tilt] = -act.lean * 0.45;
    pose[P.spine] = -act.lean * 0.55;
    pose[P.head] = act.head;
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      const f = P.foot + s * FOOT;
      // Crouching wants the feet apart; on a knee the left one is ahead and the right one behind on its toes.
      const low = ramp(0.93, 0.55, act.hips);
      pose[f] = side * (0.12 + 0.07 * Math.max(low, k));
      pose[f + 1] = 0.105 + (s ? 0.07 * k : 0) + 0.08 * Math.max(0, side * act.step);
      pose[f + 2] = mix(side * act.stride * 0.5, s ? 0.46 : -0.24, k);
      pose[f + Foot.pitch] = s ? -1.15 * k : 0;
      pose[f + Foot.toe] = s ? 1.05 * k : 0;
      pose[f + Foot.knee] = 0.16 + 0.2 * low * (1 - k);
    }
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      const h = P.hand + s * HAND;
      const o = s * HANDW;
      const w = act.hand[o + 9]!;
      // Hanging, but lower and farther forward with the trunk.
      pose[h + 1]! += act.hips - 0.945 - 0.08 * act.lean;
      pose[h + 2]! -= 0.3 * act.lean;
      pose[h + Hand.elbow] = side * 0.55;
      pose[h + Hand.elbow + 1] = -0.35;
      pose[h + Hand.elbow + 2] = 0.7;
      pose[h + Hand.twist] = mix(pose[h + Hand.twist]!, 0, w);
      if (w <= 0) continue;
      // The wrist, so that the middle of the closed hand is where it is wanted.
      const d = o + 3;
      const dl = Math.hypot(act.hand[d]!, act.hand[d + 1]!, act.hand[d + 2]!) || 1;
      const [dx, dy, dz] = [act.hand[d]! / dl, act.hand[d + 1]! / dl, act.hand[d + 2]! / dl];
      let [px, py, pz] = [act.hand[d + 3]!, act.hand[d + 4]!, act.hand[d + 5]!];
      const along = px * dx + py * dy + pz * dz;
      px -= along * dx;
      py -= along * dy;
      pz -= along * dz;
      const pl = Math.hypot(px, py, pz) || 1;
      const x = act.hand[o]! - dx * PALM.along - (px / pl) * PALM.deep - act.x;
      const y = act.hand[o + 1]! - dy * PALM.along - (py / pl) * PALM.deep;
      const z = act.hand[o + 2]! - dz * PALM.along - (pz / pl) * PALM.deep - act.z;
      pose[h] = mix(pose[h]!, cos * x - sin * z, w);
      pose[h + 1] = mix(pose[h + 1]!, y, w);
      pose[h + 2] = mix(pose[h + 2]!, sin * x + cos * z, w);
      pose[h + Hand.curl] = 0;
    }
    root[0] = act.x;
    root[2] = act.z;
    apply(rig, pose, root, act.yaw);
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      const o = s * HANDW;
      const w = act.hand[o + 9]!;
      const hand = HANDS[s]!;
      if (w > 0) {
        aimAt(
          q,
          0,
          act.hand[o + 3]!,
          act.hand[o + 4]!,
          act.hand[o + 5]!,
          act.hand[o + 6]!,
          act.hand[o + 7]!,
          act.hand[o + 8]!,
        );
        multiply(want, 0, q, 0, flat[s]!, 0);
        nlerp(half, rig.world, hand * 4, want, w);
        turnTo(rig, hand, FORE[s]!, half);
        solve(rig, hand, hand + 1);
        // The wrist turns half as much.
        nlerp(want, rig.world, FORE[s]! * 4, half, 0.5);
        turnTo(rig, TWIST[s]!, FORE[s]!, want);
        solve(rig, TWIST[s]!, TWIST[s]! + 1);
      }
      // Where the middle of the hand has come to.
      const r = hand * 4;
      const [x, y, z, rw] = [
        rig.world[r]!,
        rig.world[r + 1]!,
        rig.world[r + 2]!,
        rig.world[r + 3]!,
      ];
      const vx = side * (ARM[0] * PALM.along + ARM[1] * PALM.deep);
      const vy = ARM[1] * PALM.along - ARM[0] * PALM.deep;
      const tx = 2 * (-z * vy);
      const ty = 2 * (z * vx);
      const tz = 2 * (x * vy - y * vx);
      const p = i * 6 + s * 3;
      palms[p] = rig.at[hand * 3]! + vx + rw * tx + y * tz - z * ty;
      palms[p + 1] = rig.at[hand * 3 + 1]! + vy + rw * ty + z * tx - x * tz;
      palms[p + 2] = rig.at[hand * 3 + 2]! + rw * tz + x * ty - y * tx;
      for (let c = 0; c < 3; c++) wants[p + c] = act.hand[o + c]!;
      held[i * 2 + s] = w;
    }
    toMatrices(rig, tmp);
    for (let b = 0; b < USED; b++) {
      const from = KEPT[b]! * 16;
      const to = (i * USED + b) * 16;
      for (let c = 0; c < 16; c++) matrices[to + c] = tmp[from + c]!;
    }
  };

  const gunner = (w: number, t: number, come: number, left: number): void => {
    const sx = w % 2 ? 1 : -1;
    const z = WHEELS[w]![2];
    const nutY = HUB_Y + liftAt(t, w < 2);
    const nut = sx * nutX(w);
    // Back from the nut: in, loosen, out of the way, tighten, out.
    let back = 0.14 * (1 - ramp(0, 0.14, t));
    back = mix(back, 0.36, ramp(0.42, 0.56, t));
    back = mix(back, 0, ramp(1.34, 1.46, t));
    back = mix(back, 0.09, ramp(1.8, 1.96, t));
    back = mix(back, 0.03, ramp(2.6, 3, t));
    let signal = ramp(1.76, 1.92, t) * (1 - ramp(2.3, 2.6, t));
    if (w === 2) {
      // The slow wheel: once more.
      back = mix(back, 0, ramp(3.4, 3.55, t));
      back = mix(back, 0.09, ramp(4.4, 4.55, t));
      signal = Math.max(signal, ramp(4.45, 4.62, t) * (1 - ramp(5, 5.3, t)));
    }
    const works = back < 0.004 && left <= 0 ? 1 : 0;
    const rise = ramp(0.05, 0.7, left);
    const away = ramp(0.15, 0.9, left);
    rest(sx * (nutX(w) + 0.66 + 0.35 * away), z + 0.04, (sx * Math.PI) / 2);
    const down = come * (1 - rise);
    act.kneel = down;
    act.hips = mix(0.93, 0.46, down);
    act.lean = mix(0.12, 0.8, down) - 0.05 * signal;
    act.head = mix(0, 0.22, down) + 0.1 * signal;
    act.step = hop(left, 0.15, 0.9);
    // Forward and to the right of who kneels there.
    const fx = -sx;
    const rz = -sx;
    const gx = nut + sx * back;
    const gy = nutY - 0.05 * ramp(0, 0.3, back) + works * 0.004 * Math.sin(t * 90 + w);
    grip(1, 1, gx + sx * 0.27, gy - 0.085, z, fx, 0, 0, 0, 0, -rz);
    grip(0, 1, gx + sx * 0.14, gy + 0.062, z, 0, -0.15, rz, 0, -1, 0);
    towards(0, signal, act.x + fx * 0.22, 1.36, z - rz * 0.3, 0, 1, 0, fx, 0, 0);
    // Standing up with the gun at the hip.
    towards(1, rise, act.x + fx * 0.24, 0.86, act.z + rz * 0.24, fx, -0.3, 0, 0, 0, -rz);
    if (rise > 0) act.hand[9] = 1 - rise;
    if (w === 1) {
      const up = ramp(0.35, 0.65, left) * ramp(2.4, 1.9, left);
      const beat = Math.abs(Math.sin(left * 9));
      towards(0, up, act.x + fx * 0.12, 1.7 + 0.22 * beat, act.z - rz * 0.3, 0, 1, 0, fx, 0, 0);
    }
    const o = w * 4;
    const h = act.hand;
    // The gun is where the right hand has it.
    guns[o] = h[HANDW]! - sx * 0.27;
    guns[o + 1] = h[HANDW + 1]! + 0.085;
    guns[o + 2] = h[HANDW + 2]!;
    guns[o + 3] = works * 0.06 * Math.sin(t * 70 + w * 2);
  };

  const jackman = (j: number, t: number, left: number): void => {
    // Away from the middle of the car.
    const e = j ? 1 : -1;
    const waits = 1 - ramp(0, 0.11 + 0.02 * j, t);
    const aside = ramp(1.98, 2.32, t);
    const x = (j ? 1.2 : 0) * waits + (j ? 1.45 : -1.45) * aside;
    const z = JACK_Z[j]! + e * ((j ? 0.45 : 0.4) * waits + 0.15 * aside);
    const share = liftAt(t, j === 0) / LIFT;
    const hy = mix(mix(1.02, 0.62, share), 0.8, aside);
    jacks[j * 3] = x;
    jacks[j * 3 + 1] = z;
    jacks[j * 3 + 2] = hy;
    const rise = ramp(0.05, 0.7, left);
    const end = z + e * 0.98;
    const yaw = j ? 0 : Math.PI;
    rest(x + (j ? 0.3 : -0.3) * ramp(0.2, 1, left), end + e * 0.4, yaw);
    act.hips = mix(mix(0.9, 0.76, share), 0.945, rise);
    act.lean = mix(0.34 + 0.34 * share, 0.04, rise);
    act.head = 0.15 * (1 - rise);
    act.stride = 0.42 * (1 - rise) + 0.1;
    act.step = hop(t, 0, 0.13) + hop(t, 1.98, 2.32) + hop(left, 0.2, 1);
    const r = Math.cos(yaw);
    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      grip(s, 1 - rise, x + side * r * 0.17, hy, end, 0, -0.1, -e, 0, -1, 0);
    }
    if (j === 1) {
      const up = ramp(0.45, 0.8, left) * ramp(2.6, 2.1, left);
      const beat = Math.abs(Math.sin(left * 8.2 + 1));
      towards(1, up, act.x + 0.28, 1.72 + 0.22 * beat, act.z - 0.15, 0, 1, 0, 0, 0, -1);
    }
  };

  const changer = (
    job: JobName,
    w: number,
    t: number,
    come: number,
    left: number,
    broken: boolean,
  ): void => {
    const sx = w % 2 ? 1 : -1;
    const front = w < 2;
    // The old wheel leaves to the end of the car, the new one comes from between the wheels.
    const end = (front ? -1 : 1) * (job === Job.off ? 1 : -1);
    const hz = WHEELS[w]![2];
    const hy = HUB_Y + liftAt(t, front);
    const hx = hubX(w);
    const noses = broken && front && job === (lean ? Job.on : Job.off);
    let x: number;
    let y: number;
    let z: number;
    let hold = 1;
    if (job === Job.off) {
      const out = ramp(0.45, 0.62, t);
      const along = ramp(0.6, 0.95, t);
      x = sx * (hx + 0.17 * out + 0.16 * along);
      z = hz + end * 0.66 * along;
      y = mix(hy, HUB_Y, along);
      if (broken && front) x += sx * 0.55 * ramp(2, 2.35, t);
    } else {
      const slide = ramp(0.9, 1.22, t);
      const push = ramp(1.22, 1.4, t);
      x = sx * mix(mix(hx + 0.38, hx + 0.19, slide), hx, push);
      z = hz + end * 0.62 * (1 - slide);
      y = mix(0.43, hy, slide);
    }
    const rise = ramp(0.08, 0.75, left);
    const step = job === Job.on ? ramp(1.72, 1.98, t) * (1 - ramp(2.6, 2.95, t)) : 0;
    const px = x + sx * (0.38 + 0.22 * step + 0.3 * ramp(0.2, 1, left));
    const pz = z + end * (0.66 + 0.16 * step);
    rest(px, pz, facing(px, pz, x, z));
    const down = come * (1 - rise);
    act.hips = mix(0.93, 0.53, down) + 0.14 * step;
    act.lean = mix(0.15, 0.82, down) - 0.4 * step;
    act.head = 0.18 * down;
    act.stride = 0.36;
    act.kneel = 0;
    act.step =
      job === Job.off ? hop(t, 0.6, 0.95) : hop(t, 0.9, 1.22) + hop(t, 1.72, 1.98) * (1 - rise);
    hold = (1 - step) * (1 - rise) * mix(0.65, 1, come);
    onWheel(w, x, y, z, end, hold);

    // Where the old wheel stays, and the new one.
    const o = (job === Job.off ? w : 4 + w) * 6;
    wheels[o] = x;
    wheels[o + 1] = y;
    wheels[o + 2] = z;
    wheels[o + 3] = 0;
    wheels[o + 4] = (job === Job.off ? t >= OFF[0] : t < ON[1]) ? 1 : 0;

    if (!noses) return;
    const go = ramp(2, 2.42, t);
    const off = ramp(NOSE[0], 3.2, t) - ramp(4.4, NOSE[1], t);
    const lifted = ramp(NOSE[0], 2.7, t) * (1 - ramp(5, NOSE[1], t));
    const dz = -0.62 * off;
    const dy = 0.09 * lifted;
    const nx = sx * (1.29 + 0.3 * ramp(5.45, 5.9, t) + 0.3 * ramp(0.2, 1, left));
    const nz = -2.44 + dz;
    const x0 = act.x;
    const z0 = act.z;
    rest(mix(x0, nx, go), mix(z0, nz, go), 0);
    act.yaw = facing(act.x, act.z, sx * 0.6, -2.55 + dz);
    const stand = Math.max(rise, ramp(5.4, 5.75, t));
    act.kneel = go * (1 - stand);
    act.hips = mix(0.6, 0.93, stand) - 0.17 * go * (1 - stand);
    act.lean = mix(0.95, 0.1, stand);
    act.head = 0.2;
    act.step = hop(t, 2, 2.42) + hop(t, 2.5, 3.2) - hop(t, 4.4, 5.3);
    const near = go * (1 - stand);
    const outer = sx > 0 ? (Math.cos(act.yaw) > 0 ? 1 : 0) : Math.cos(act.yaw) > 0 ? 0 : 1;
    grip(outer, near, sx * 0.93, 0.19 + dy, -2.56 + dz, 0, -0.5, -1, -sx, 0, 0);
    grip(1 - outer, near, sx * 0.93, 0.33 + dy, -2.27 + dz, -sx * 0.4, -0.3, -1, 0, -1, 0);
    nose[0] = dz;
    nose[1] = dy;
    nose[2] = t >= NOSE[0] && t < NOSE[1] ? 1 : 0;
  };

  return {
    count,
    jobs,
    matrices,
    at: rigs.map((rig) => rig.at),
    palms,
    wants,
    held,
    guns,
    jacks,
    wheels,
    nose,
    pose(t, come, left, broken) {
      nose[2] = 0;
      wheels.fill(0);
      for (let i = 0; i < count; i++) {
        const [job, w] = jobs[i]!;
        if (job === Job.gun) gunner(w, t, come, left);
        else if (job === Job.jack) jackman(w, t, left);
        else changer(job, w, t, come, left, broken);
        body(i);
      }
      if (!lean) return;
      // Nobody takes the old wheel: it rolls away along the car.
      for (let w = 0; w < 4; w++) {
        const sx = w % 2 ? 1 : -1;
        const end = w < 2 ? -1 : 1;
        const out = ramp(0.45, 0.6, t);
        const roll = ramp(0.58, 1.3, t);
        const o = w * 6;
        const hy = HUB_Y + liftAt(t, w < 2);
        wheels[o] = sx * (hubX(w) + 0.2 * out + 0.3 * roll);
        // At the end of its way it falls on its side.
        const fall = ramp(1.2, 1.6, t) ** 2;
        wheels[o + 1] = mix(mix(hy, HUB_Y, ramp(0.55, 0.75, t)), 0.15, fall);
        wheels[o + 5] = fall;
        wheels[o + 2] = WHEELS[w]![2] + end * 0.95 * roll;
        wheels[o + 3] = (-sx * end * 0.95 * roll) / 0.355;
        wheels[o + 4] = t >= OFF[0] ? 1 : 0;
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Drawing.

const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;

/** Where a helmet's own origin, the neck, lies on a body. */
const NECK_AT = REST[bone("head") * 3 + 1]! - 0.028;
const HEAD_Z = REST[bone("head") * 3 + 2]! - 0.002;
const onHead = (mesh: MeshData): MeshData => {
  const vertices = mesh.vertices.slice();
  for (let i = 0; i < vertices.length; i += 8) {
    vertices[i + 1]! += NECK_AT;
    vertices[i + 2]! += HEAD_Z;
  }
  return { vertices, indices: mesh.indices };
};
/** A stripe over a helmet, from the chin's back over the crown. */
function stripe(): MeshData {
  const m = new Mould(1);
  m.sheet({
    nu: 3,
    nv: 14,
    flip: true,
    at(u, v, out) {
      const up = mix(0.45, Math.PI + 0.7, v);
      const side = (u - 0.5) * 0.056;
      const wide = Math.sqrt(1 - (side / 0.125) ** 2);
      out[0] = side;
      out[1] = 0.105 + Math.sin(up) * 0.137 * wide;
      out[2] = -Math.cos(up) * 0.152 * wide;
    },
    pull: () => [[0, 1]],
  });
  return m.build().mesh;
}

/** A wheel gun: nose at the origin, the nut's way -x. Right hand on the pistol grip, left one on the handle on top. */
function gunMeshes(): { body: MeshData; dark: MeshData } {
  const body = new Mesher();
  const dark = new Mesher();
  const o: V3 = [0, 0, 0];
  dark.lathe(
    [
      [0, 0.001],
      [0, 0.032],
      [0.07, 0.032],
      [0.085, 0.024],
      [0.11, 0.024],
    ],
    10,
    o,
    "x",
  );
  body.lathe(
    [
      [0.1, 0.001],
      [0.1, 0.046],
      [0.13, 0.058],
      [0.3, 0.058],
      [0.35, 0.046],
      [0.36, 0.001],
    ],
    10,
    o,
    "x",
  );
  dark.pipe(
    [
      [0.25, -0.04, 0],
      [0.285, -0.145, 0],
    ],
    0.021,
    7,
  );
  dark.pipe(
    [
      [0.11, 0.05, 0],
      [0.13, 0.075, 0],
      [0.19, 0.075, 0],
      [0.21, 0.05, 0],
    ],
    0.012,
    6,
  );
  return { body: body.build(40), dark: dark.build(40) };
}

/** A trolley jack: the saddle over the origin, its handle's side +z. The handle is apart, one metre long from its pivot. */
function jackMeshes(): { frame: MeshData; dark: MeshData; handle: MeshData; saddle: MeshData } {
  const body = new Mesher();
  const saddle = new Mesher();
  const dark = new Mesher();
  const handle = new Mesher();
  for (const x of [-0.16, 0.16]) {
    body.pipe(
      [
        [x * 0.5, 0.05, -0.1],
        [x, 0.07, 0.06],
        [x, 0.13, 0.34],
      ],
      0.022,
      7,
    );
    dark.lathe(
      [
        [-0.03, 0.001],
        [-0.03, 0.06],
        [0.03, 0.06],
        [0.03, 0.001],
      ],
      10,
      [x * 1.15, 0.06, 0.28],
      "x",
    );
  }
  body.pipe(
    [
      [-0.17, 0.13, 0.32],
      [0.17, 0.13, 0.32],
    ],
    0.026,
    7,
  );
  body.box([0, 0.075, 0], [0.11, 0.022, 0.09], 0.008);
  // What goes up under the car.
  saddle.pipe(
    [
      [0, 0, 0],
      [0, 0.11, 0],
    ],
    0.032,
    8,
  );
  saddle.box([0, 0.118, 0], [0.085, 0.012, 0.07], 0.004);
  handle.pipe(
    [
      [0, 0, 0],
      [0, 0, 1],
    ],
    0.022,
    7,
  );
  handle.pipe(
    [
      [-0.23, 0, 1],
      [0.23, 0, 1],
    ],
    0.019,
    7,
  );
  return {
    frame: body.build(40),
    dark: dark.build(40),
    handle: handle.build(40),
    saddle: saddle.build(40),
  };
}

/** One metre of hose along +z. */
function hoseMesh(): MeshData {
  const m = new Mesher();
  m.pipe(
    [
      [0, 0, -0.04],
      [0, 0, 1.04],
    ],
    0.016,
    6,
  );
  return m.build(40);
}
const HOSE = 12;

/** Metres from the camera beyond which nothing is done. */
const SEEN = 250;
/** A crew waits for a car that is coming, within so far of its box; after it has gone it stays for so long a way. */
const COMING = 60;
const GONE = 40;

/** A set of matrices of one kind of thing, written together. */
interface Set {
  readonly gpu: Transforms;
  readonly data: Float32Array<ArrayBuffer>;
  readonly every: Uint32Array<ArrayBuffer>;
}
/** What of a slot wears a team's colours. */
interface Kit {
  characters: Character[];
  batches: Batch[];
}
interface Slot {
  /** Of which box, -1 none; which car. */
  box: number;
  car: number;
  readonly moves: Choreography;
  /** The first character of each group, whose bones all others of it share. */
  readonly like: (Character | undefined)[];
  /** By look and group: characters that a new team only recolours. */
  readonly twins: Map<string, Character>;
  readonly sets: Record<Thing, Set>;
  /** Drawn whatever the team. */
  neutral: Batch[];
  marks: (Batch | undefined)[];
  readonly kits: (Kit | undefined)[];
  /** What is shown: the team, -1 nothing; the compound. */
  team: number;
  compound: number;
}
type Thing = "helmet" | "gun" | "hose" | "jack" | "handle" | "wheel" | "nose";

const shown = (list: readonly { visible: boolean }[], visible: boolean): void => {
  for (let i = 0; i < list.length; i++) list[i]!.visible = visible;
};

export function createCrew(stage: Stage, lean: boolean): Part {
  const { engine, sim, view, road } = stage;
  const small = lean || isLean(engine.context.quality.tier);
  const people = crewSize(small);
  const group = groupSize(small);
  const served = servedBy(sim);

  // All materials at once, with the page.
  const material = (m: Material): MaterialId => engine.addMaterial(m);
  const woven = (hex: string): MaterialId => {
    const [r, g, b] = linear(hex);
    return material({
      baseColor: [r * 1.15, g * 1.15, b * 1.15],
      roughness: 1,
      layer: SURFACES["car-cloth"]!,
    });
  };
  const gloss = (hex: string, roughness: number): MaterialId =>
    material({ baseColor: linear(hex), roughness, clearcoat: 0.8 });
  const dark = woven("#191a1f");
  const teamed = TEAMS.map(({ colors }) => ({
    main: woven(colors[0]),
    side: woven(colors[1]),
    dark,
    shell: gloss(colors[0], 0.3),
    second: gloss(colors[1], 0.3),
  }));
  const visor = material({
    baseColor: [0.05, 0.065, 0.1],
    metallic: 0.85,
    roughness: 0.07,
    clearcoat: 1,
  });
  const black = material({ baseColor: [0.012, 0.012, 0.014], roughness: 0.5 });
  const steel = material({ baseColor: [0.4, 0.4, 0.42], roughness: 0.28, metallic: 1 });
  const wall = material({ baseColor: [0.014, 0.014, 0.015], roughness: 0.62 });
  const tread = material({ baseColor: [0.012, 0.012, 0.013], roughness: 0.45 });
  const marked = COMPOUNDS.map((c) => material({ baseColor: linear(c.color), roughness: 0.6 }));

  // The ten boxes: where a car is to stop, on the road.
  const pit = road.facts.pit;
  const places: number[] = [];
  for (let i = 0; i < 10; i++) {
    const s = (pit.first + pit.step * i) % road.length;
    places.push(s, pit.boxD, s + 1, pit.boxD);
  }
  const found = road.at(places);
  /** x, y of the ground, z, yaw. */
  const boxes = new Float64Array(40);
  for (let i = 0; i < 10; i++) {
    const a = i * 16;
    boxes.set(
      [
        found[a]!,
        found[a + 1]!,
        found[a + 2]!,
        Math.atan2(found[a]! - found[a + 8]!, found[a + 2]! - found[a + 10]!),
      ],
      i * 4,
    );
  }

  interface Meshes {
    skins: Record<Look, SkinId>;
    shell: MeshId[];
    stripe: MeshId[];
    visor: MeshId[];
    gunBody: MeshId[];
    gunDark: MeshId[];
    jackFrame: MeshId[];
    jackDark: MeshId[];
    saddle: MeshId[];
    handle: MeshId[];
    hose: MeshId[];
    side: MeshId[];
    tread: MeshId[];
    rim: MeshId[];
    cover: MeshId[];
    marks: MeshId[][];
    nose: MeshId[];
    noseCarbon: MeshId[];
    flaps: MeshId[];
  }
  const made: Partial<Meshes> = {};
  const add = (...meshes: MeshData[]): MeshId[] =>
    meshes.flatMap((m) => split(m)).map((m) => engine.addMesh(m));
  /** Made when first needed, a slice each frame. */
  const slices: (() => void)[] = [
    () => {
      const one = mouldPerson(small);
      made.skins = Object.fromEntries(
        LOOKS.map((look) => [
          look,
          engine.addSkin({ ...crowd(one[look], group), bones: group * USED }),
        ]),
      ) as Record<Look, SkinId>;
    },
    () => {
      const lid = helmet("helmetA", 1);
      made.shell = add(onHead(lid.paint.build()));
      made.visor = add(onHead(lid.visor.build()));
      made.stripe = add(onHead(stripe()));
      const gun = gunMeshes();
      made.gunBody = add(gun.body);
      made.gunDark = add(gun.dark);
      const jack = jackMeshes();
      made.jackFrame = add(jack.frame);
      made.jackDark = add(jack.dark);
      made.saddle = add(jack.saddle);
      made.handle = add(jack.handle);
      made.hose = add(hoseMesh());
    },
    () => {
      const t = tyre(1);
      made.side = add(t.side.build());
      made.tread = add(t.tread.build());
      made.rim = add(rim(1).build());
      made.cover = add(cover(1, false).build());
      made.marks = COMPOUNDS.map((c) =>
        add(mark({ strokes: c.strokes, cover: c.cover, band: [0.296, 0.318] }, false, 1).build()),
      );
      const halves = [-1, 1].map((side) => frontHalf(side, small ? 2 : 1));
      made.nose = add(...halves.map((h) => h.paint.build()));
      made.noseCarbon = add(
        ...halves
          .flatMap((h) => [h.carbon, h.matte].filter((s) => s.triangles))
          .map((s) => s.build()),
      );
      made.flaps = add(...[-1, 1].map((side) => frontFlaps(side, small ? 2 : 1).build()));
    },
  ];
  let done = 0;
  const work = (): boolean => {
    if (done < slices.length) slices[done++]!();
    return done === slices.length;
  };

  const createSet = (n: number): Set => ({
    gpu: engine.createTransforms(n),
    data: new Float32Array(n * 16),
    every: Uint32Array.from({ length: n }, (_, i) => i),
  });
  const batches = (
    meshes: readonly MeshId[],
    of: MaterialId,
    set: Set,
    instances = set.every,
  ): Batch[] =>
    meshes.map((mesh) => {
      const batch = engine.addBatch({ mesh, material: of, transforms: set.gpu, instances });
      batch.visible = false;
      return batch;
    });

  const createSlot = (): Slot => {
    const sets = {
      helmet: createSet(people),
      gun: createSet(4),
      hose: createSet(4 * HOSE),
      // Two frames, then their saddles.
      jack: createSet(4),
      handle: createSet(2),
      wheel: createSet(8),
      // The nose, and its flaps.
      nose: createSet(2),
    };
    const m = made as Meshes;
    return {
      box: -1,
      car: -1,
      moves: createChoreography(small),
      like: [],
      twins: new Map(),
      sets,
      neutral: [
        ...batches(m.visor, visor, sets.helmet),
        ...batches(m.gunDark, black, sets.gun),
        ...batches(m.hose, black, sets.hose),
        ...batches(m.jackDark, black, sets.jack, Uint32Array.of(0, 1)),
        ...batches(m.saddle, black, sets.jack, Uint32Array.of(2, 3)),
        ...batches(m.handle, steel, sets.handle),
        ...batches(m.side, wall, sets.wheel),
        ...batches(m.tread, tread, sets.wheel),
        ...batches(m.rim, steel, sets.wheel),
        ...batches(m.noseCarbon, black, sets.nose, Uint32Array.of(0)),
      ],
      marks: [],
      kits: [],
      team: -1,
      compound: -1,
    };
  };

  const createKit = (slot: Slot, team: number): Kit => {
    const m = made as Meshes;
    const look = teamed[team]!;
    const characters: Character[] = [];
    for (let g = 0; g < 2; g++)
      for (const part of LOOKS) {
        // Another team's over the same shape: no more memory.
        const twin = `${part} ${g}`;
        const character = engine.addCharacter(
          m.skins[part],
          look[part],
          slot.twins.get(twin) ?? slot.like[g],
        );
        slot.twins.set(twin, character);
        character.visible = false;
        slot.like[g] ??= character;
        characters.push(character);
      }
    const { sets } = slot;
    return {
      characters,
      batches: [
        ...batches(m.shell, look.shell, sets.helmet),
        ...batches(m.stripe, look.second, sets.helmet),
        ...batches(m.gunBody, look.second, sets.gun),
        ...batches(m.jackFrame, look.second, sets.jack, Uint32Array.of(0, 1)),
        ...batches(m.cover, look.second, sets.wheel),
        ...batches(m.nose, look.shell, sets.nose, Uint32Array.of(0)),
        ...batches(m.flaps, look.shell, sets.nose, Uint32Array.of(1)),
      ],
    };
  };

  /** Shows a slot in a team's colours with a compound, or not at all. */
  const wear = (slot: Slot, team: number, compound: number): void => {
    if (team !== slot.team) {
      const old = slot.kits[slot.team];
      if (old) {
        shown(old.characters, false);
        shown(old.batches, false);
      }
      if (team >= 0) {
        const kit = (slot.kits[team] ??= createKit(slot, team));
        shown(kit.characters, true);
        shown(kit.batches, true);
      }
      shown(slot.neutral, team >= 0);
      slot.team = team;
    }
    const want = team >= 0 ? compound : -1;
    if (want === slot.compound) return;
    for (let c = 0; c < COMPOUNDS.length; c++) {
      if (c === want)
        slot.marks[c] ??= batches((made as Meshes).marks[c]!, marked[c]!, slot.sets.wheel)[0];
      const batch = slot.marks[c];
      if (batch) batch.visible = c === want;
    }
    slot.compound = want;
  };

  // Where a crew stands: x, ground, z, and the car's way.
  let ax = 0;
  let ay = 0;
  let az = 0;
  let yaw = 0;
  let cos = 1;
  let sin = 0;
  const f: Frame = frame();
  /** `f` at a place of the crew's own, with its axes. */
  const local = (x: number, y: number, z: number): void => {
    f[0] = cos;
    f[1] = 0;
    f[2] = -sin;
    f[3] = 0;
    f[4] = 1;
    f[5] = 0;
    f[6] = sin;
    f[7] = 0;
    f[8] = cos;
    f[9] = ax;
    f[10] = ay;
    f[11] = az;
    move(f, x, y, z);
  };
  /** Bones from the crew's axes into the world. */
  const world = (out: Float32Array, o: number, m: Float32Array, i: number, n: number): void => {
    for (let k = 0; k < n * 16; k += 4) {
      const x = m[i + k]!;
      const y = m[i + k + 1]!;
      const z = m[i + k + 2]!;
      const w = m[i + k + 3]!;
      out[o + k] = cos * x + sin * z + w * ax;
      out[o + k + 1] = y + w * ay;
      out[o + k + 2] = cos * z - sin * x + w * az;
      out[o + k + 3] = w;
    }
  };

  const hose = new Float64Array(12);
  const point = (u: number, out: Float64Array): void => {
    const v = 1 - u;
    const a = v * v * v;
    const b = 3 * v * v * u;
    const c = 3 * v * u * u;
    const d = u * u * u;
    for (let k = 0; k < 3; k++)
      out[k] = a * hose[k]! + b * hose[3 + k]! + c * hose[6 + k]! + d * hose[9 + k]!;
  };
  const from = new Float64Array(3);
  const to = new Float64Array(3);
  /** Segments of the hose of one gun, from its end down to the ground and away. */
  const lay = (data: Float32Array, w: number, x: number, y: number, z: number): void => {
    const sx = w % 2 ? 1 : -1;
    const hz = WHEELS[w]![2];
    hose[0] = x;
    hose[1] = y;
    hose[2] = z;
    hose[3] = x + sx * 0.3;
    hose[4] = y - 0.1;
    hose[5] = z + 0.45;
    hose[6] = sx * 1.9;
    hose[7] = -0.05;
    hose[8] = hz + 0.75;
    hose[9] = sx * 3.6;
    hose[10] = 0.02;
    hose[11] = hz + 0.45;
    point(0, from);
    for (let i = 0; i < HOSE; i++) {
      point((i + 1) / HOSE, to);
      const dx = to[0]! - from[0]!;
      const dy = Math.max(0.017, to[1]!) - Math.max(0.017, from[1]!);
      const dz = to[2]! - from[2]!;
      const long = Math.hypot(dx, dy, dz) || 1e-6;
      local(from[0]!, Math.max(0.017, from[1]!), from[2]!);
      turnY(f, Math.atan2(dx, dz));
      turnX(f, -Math.asin(dy / long));
      stretch(f, 1, 1, long);
      put(data, w * HOSE + i, f);
      from.set(to);
    }
  };

  const write = (slot: Slot): void => {
    const { moves, sets } = slot;
    for (let g = 0; g < 2; g++)
      world(slot.like[g]!.matrices, 0, moves.matrices, g * group * USED * 16, group * USED);
    for (let i = 0; i < people; i++)
      world(sets.helmet.data, i * 16, moves.matrices, (i * USED + HEAD_AT) * 16, 1);
    for (let w = 0; w < 4; w++) {
      const sx = w % 2 ? 1 : -1;
      const o = w * 4;
      const x = moves.guns[o]!;
      const y = moves.guns[o + 1]!;
      const z = moves.guns[o + 2]!;
      local(x, y, z);
      if (sx < 0) turnY(f, Math.PI);
      turnX(f, moves.guns[o + 3]!);
      put(sets.gun.data, w, f);
      lay(sets.hose.data, w, x + sx * 0.35, y, z);
    }
    for (let j = 0; j < 2; j++) {
      const x = moves.jacks[j * 3]!;
      const z = moves.jacks[j * 3 + 1]!;
      const up = moves.jacks[j * 3 + 2]! - 0.13;
      local(x, 0, z);
      if (j === 0) turnY(f, Math.PI);
      put(sets.jack.data, j, f);
      move(f, 0, liftAt(clock, j === 0), 0);
      put(sets.jack.data, 2 + j, f);
      local(x, 0, z);
      if (j === 0) turnY(f, Math.PI);
      move(f, 0, 0.13, 0.32);
      turnX(f, -Math.atan2(up, 0.66));
      stretch(f, 1, 1, Math.hypot(up, 0.66));
      put(sets.handle.data, j, f);
    }
    for (let i = 0; i < 8; i++) {
      const o = i * 6;
      if (!moves.wheels[o + 4]) {
        sets.wheel.data.fill(0, i * 16, i * 16 + 16);
        continue;
      }
      const w = i % 4;
      local(moves.wheels[o]!, moves.wheels[o + 1]!, moves.wheels[o + 2]!);
      if (w % 2 === 0) turnY(f, Math.PI);
      // Over to the outside.
      turnZ(f, (-moves.wheels[o + 5]! * Math.PI) / 2);
      turnX(f, moves.wheels[o + 3]!);
      if (w >= 2) stretch(f, WIDER, 1, 1);
      put(sets.wheel.data, i, f);
    }
    if (moves.nose[2]) {
      local(0, -GROUND + moves.nose[1]!, moves.nose[0]!);
      put(sets.nose.data, 0, f);
      move(f, 0, FLAP.front[0], FLAP.front[1]);
      put(sets.nose.data, 1, f);
    } else sets.nose.data.fill(0);
    sets.helmet.gpu.write(sets.helmet.data);
    sets.gun.gpu.write(sets.gun.data);
    sets.hose.gpu.write(sets.hose.data);
    sets.jack.gpu.write(sets.jack.data);
    sets.handle.gpu.write(sets.handle.data);
    sets.wheel.gpu.write(sets.wheel.data);
    sets.nose.gpu.write(sets.nose.data);
  };

  const slots: (Slot | undefined)[] = [];
  const most = small ? 1 : 2;
  /** Seconds since each car drove off; where it stood (x, ground, z, yaw), and with what nose. */
  const left = new Float64Array(CARS);
  const stood = new Float64Array(CARS * 4);
  const known = new Uint8Array(CARS);
  const broke = new Uint8Array(CARS);
  /** Of each box: which car its crew is for, -1 none, how much it matters, and how far the camera is. */
  const cars = new Int32Array(10);
  const score = new Float64Array(10);
  const wanted = new Int32Array(2);
  let clock = 0;

  const choose = (dt: number): void => {
    const { floats, words } = sim;
    const eye = engine.camera.position;
    cars.fill(-1);
    for (let car = 0; car < words[Word.count]!; car++) {
      const status = words[Word.status + car]!;
      const state = pitOf(status);
      if (state !== Pit.standing && state !== Pit.out) known[car] = 0;
      left[car] = state === Pit.out ? left[car]! + dt : 0;
      if (has(status, Status.gone) || state < Pit.in) continue;
      const o = car * CAR_STRIDE;
      const box = car % 10;
      const far = Math.hypot(
        floats[o + Car.pos]! - boxes[box * 4]!,
        floats[o + Car.pos + 2]! - boxes[box * 4 + 2]!,
      );
      if (state === Pit.in && far > COMING) continue;
      if (state === Pit.out && far > GONE) continue;
      const seen = Math.hypot(
        boxes[box * 4]! - eye[0]!,
        boxes[box * 4 + 1]! - eye[1]!,
        boxes[box * 4 + 2]! - eye[2]!,
      );
      if (seen > SEEN) continue;
      // Who stands is served first, then who comes, then who leaves.
      const rank = state === Pit.standing ? 3 : state === Pit.in ? 2 : 1;
      const other = cars[box]!;
      if (other >= 0) {
        const s = pitOf(words[Word.status + other]!);
        if ((s === Pit.standing ? 3 : s === Pit.in ? 2 : 1) >= rank) continue;
      }
      cars[box] = car;
      score[box] = car === view.car ? -1 : seen;
    }
    wanted.fill(-1);
    for (let k = 0; k < most; k++) {
      let best = -1;
      for (let box = 0; box < 10; box++)
        if (cars[box]! >= 0 && box !== wanted[0] && (best < 0 || score[box]! < score[best]!))
          best = box;
      wanted[k] = best;
    }
  };

  /** Where the crew of a car is, and what it is doing. */
  const drive = (slot: Slot): void => {
    const { floats, words } = sim;
    const car = slot.car;
    const box = slot.box * 4;
    const o = car * CAR_STRIDE;
    const status = words[Word.status + car]!;
    const state = pitOf(status);
    const dx = floats[o + Car.pos]! - boxes[box]!;
    const dz = floats[o + Car.pos + 2]! - boxes[box + 2]!;
    const far = Math.hypot(dx, dz);
    let come = 1;
    if (state === Pit.out && known[car]) {
      ax = stood[car * 4]!;
      ay = stood[car * 4 + 1]!;
      az = stood[car * 4 + 2]!;
      yaw = stood[car * 4 + 3]!;
    } else {
      // From the box on to where the car really comes to stand.
      const near = state === Pit.out ? 0 : 1 - ramp(1.2, 6, far);
      const r = o + Car.rot;
      const [x, y, z, w] = [floats[r]!, floats[r + 1]!, floats[r + 2]!, floats[r + 3]!];
      const way = Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
      let turn = way - boxes[box + 3]!;
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
      ax = boxes[box]! + dx * near;
      ay = mix(boxes[box + 1]!, floats[o + Car.pos + 1]! + GROUND, near);
      az = boxes[box + 2]! + dz * near;
      yaw = boxes[box + 3]! + turn * near;
      if (state === Pit.in) come = 1 - ramp(20, 50, far);
    }
    cos = Math.cos(yaw);
    sin = Math.sin(yaw);
    if (state === Pit.standing) {
      stood[car * 4] = ax;
      stood[car * 4 + 1] = ay;
      stood[car * 4 + 2] = az;
      stood[car * 4 + 3] = yaw;
      known[car] = 1;
      broke[car] = floats[o + Car.aero]! < 0.97 || has(status, Status.broken) ? 1 : 0;
    }
    clock = state === Pit.in ? 0 : workTime(floats[o + Car.stood]!, floats[o + Car.penalty]!);
    slot.moves.pose(clock, come, left[car]!, broke[car] === 1 && state !== Pit.in);
  };

  const update = (dt: number): void => {
    served.fill(0);
    choose(dt);
    // A slot stays with its box.
    for (let i = 0; i < most; i++) {
      const slot = slots[i];
      if (slot && slot.box !== wanted[0] && slot.box !== wanted[1]) {
        wear(slot, -1, -1);
        slot.box = -1;
      }
    }
    if (wanted[0]! < 0 && wanted[1]! < 0) return;
    if (!work()) return;
    for (let k = 0; k < most; k++) {
      const box = wanted[k]!;
      if (box < 0) continue;
      let slot: Slot | undefined;
      for (let i = 0; i < most; i++) if (slots[i]?.box === box) slot = slots[i];
      for (let i = 0; !slot && i < most; i++) {
        slot = slots[i] ??= createSlot();
        if (slot.box >= 0) slot = undefined;
      }
      if (!slot) continue;
      slot.box = box;
      slot.car = cars[box]!;
      const car = slot.car;
      wear(
        slot,
        teamOf(car, sim.words[Word.own]!, view.team),
        Math.min(COMPOUNDS.length - 1, compoundOf(sim.words[Word.status + car]!)),
      );
      drive(slot);
      write(slot);
      served[car] = 1;
    }
  };

  if (small) {
    // On phones with the page: buffers that grow later need room for two of them.
    while (done < slices.length) work();
    const first = (slots[0] = createSlot());
    first.kits[0] = createKit(first, 0);
  }
  return {
    update,
    async settle() {
      while (done < slices.length) work();
    },
  };
}
