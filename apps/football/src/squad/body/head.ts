/**
 * The head of a footballer, with the neck: mixed from the shapes of anatomy.bin, with eyes and hair of its own. Points are given
 * against the middle between the eyes and behind them, in metres of a head of size 1.
 */
import {
  bone,
  EYES,
  Mould,
  type P3,
  type Pull,
  ramp,
  type Skinned,
  strongest,
} from "@vektor/people";
import { type Anatomy, getAnatomy, reachOf, shaped, take, together } from "./anatomy";
import { FACE_BONES } from "./express";
import { mouldHairOf } from "./hair";
import type { Level } from "./mould";
import { boneRest, HEIGHT, type Person } from "./person";
import { Region, shiftOf } from "./regions";

/** Height of the slit between the lips. */
export const MOUTH = -0.0713;
/** Radius of an eyeball at 1.80 m. */
const BALL = 0.0148;

export interface HeadPlace {
  /** The middle of the head in the rest pose, and its size. */
  at: P3;
  size: number;
}
export const placeOf = (rest: Float32Array, head: number): HeadPlace => {
  const o = bone("head") * 3;
  const size = (head * HEIGHT) / 1.7;
  return { at: [0, rest[o + 1]! + EYES * size, rest[o + 2]! - 0.004], size };
};

/** Bones of the face near a point, weights up to 0.9 in all. */
export function facePull(x: number, y: number, z: number): Pull {
  if (z > -0.04) return [];
  const out: Pull = [];
  let sum = 0;
  for (const b of FACE_BONES) {
    const d = Math.hypot(x - b.at[0], y - b.at[1], z - b.at[2]) / b.r;
    if (d > 1.8) continue;
    let w = Math.exp(-d * d * 1.2) * 0.9;
    // The upper lip leaves the lower one alone.
    if (b.name.startsWith("upperLip")) w *= ramp(MOUTH - 0.001, MOUTH + 0.001, y);
    out.push([b.bone, w]);
    sum += w;
  }
  if (sum <= 0) return [];
  const most = Math.min(0.9, sum);
  for (const p of out) p[1] *= most / sum;
  return out;
}

/** What is the same for all heads: where each point is painted and who pulls it. */
interface Plan {
  uv: (readonly [number, number])[];
  pull: number[][];
}
const plans = new WeakMap<Anatomy, Plan>();
function planOf(anatomy: Anatomy): Plan {
  let plan = plans.get(anatomy);
  if (plan) return plan;
  const { at: place, size } = placeOf(boneRest(0, 1), 1);
  plan = { uv: [], pull: [] };
  const { at, joints, weights } = anatomy;
  for (let i = 0; i < anatomy.count; i++) {
    const [x, y, z] = [0, 1, 2].map((c) => (at[i * 3 + c]! - place[c]!) / size) as P3;
    // Unrolled around the middle; height over 0.3 m. As paint.wgsl reads it.
    plan.uv.push([0.5 + Math.atan2(x, -z) / (Math.PI * 2), 0.5 - y / 0.3]);
    const face = facePull(x, y, z);
    const left = 1 - face.reduce((s, [, w]) => s + w, 0);
    for (let k = 0; k < 4; k++) face.push([joints[i * 4 + k]!, (weights[i * 4 + k]! / 255) * left]);
    plan.pull.push(strongest(face));
  }
  plans.set(anatomy, plan);
  return plan;
}

/** An eyeball whose paint is a disc seen from the front. */
function eyes(m: Mould, middles: Float32Array, size: number, fine: number): void {
  const n = Math.max(8, Math.round(24 * fine));
  m.shift = shiftOf(Region.eye);
  for (const side of [0, 1]) {
    const b = bone(side ? "eyeR" : "eyeL");
    m.sheet({
      nu: n,
      nv: Math.round(n * 0.6),
      closed: true,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const r = v * 1.75;
        // The cornea stands out.
        const R = BALL * size * (1 + 0.045 * ramp(0.46, 0.18, r));
        out[0] = middles[side * 3]! + Math.sin(r) * Math.cos(a) * R;
        out[1] = middles[side * 3 + 1]! + Math.sin(r) * Math.sin(a) * R;
        out[2] = middles[side * 3 + 2]! - Math.cos(r) * R;
      },
      uv(u, v) {
        const a = u * Math.PI * 2;
        // The paint's iris reaches to 0.5; this one is larger, so its iris must be smaller.
        const r = (v * 1.75 * 1.18) / 7.2;
        return [0.25 + r * Math.cos(a), 0.25 - r * Math.sin(a)];
      },
      pull: () => [[b, 1]],
    });
  }
}

export function mouldHeadOf(p: Person, level: Level): Skinned {
  const anatomy = getAnatomy();
  const { joints, weights, pieces, count } = anatomy;
  const plan = planOf(anatomy);
  const place = placeOf(boneRest(p.kind, p.head), p.head);
  const points = shaped(anatomy, p.shape);
  // Heads of another size, down to where the neck begins.
  const from = placeOf(boneRest(p.kind, 1), 1);
  for (let i = 0; i < points.length; i += 3) {
    const w = ramp(from.at[1] - 0.2, from.at[1] - 0.13, points[i + 1]!);
    for (let c = 0; c < 3; c++) {
      const to = place.at[c]! + (points[i + c]! - from.at[c]!) * p.head;
      points[i + c]! += (to - points[i + c]!) * w;
    }
  }
  const skin = take({
    points,
    indices: pieces.head[level]!,
    finest: pieces.head[2]!,
    joints,
    weights,
    uv: (i) => plan.uv[i]!,
    pull: (i) => plan.pull[i]!,
    around: 1,
    shift: shiftOf(Region.face),
    // What lies below the collar stays inside the shirt.
    grow: (i) => -0.012 * ramp(1.5, 1.455, points[i * 3 + 1]!),
  });
  const parts = [skin];
  if (level === 2)
    parts.push(
      take({
        points,
        indices: pieces.lash[2]!,
        finest: pieces.lash[2]!,
        joints,
        weights,
        uv: (i) => [2 + 0.1 * points[i * 3]!, 0.7],
        around: 9,
        shift: shiftOf(Region.lock),
      }),
    );
  const m = new Mould();
  if (level > 0) eyes(m, points.subarray(count * 3), p.head, level === 2 ? 1 : 0.4);
  mouldHairOf(m, p, place, reachOf(points, pieces.head[2]!, place.at, place.size), level);
  if (!m.empty) parts.push(m.build());
  return together(parts);
}
