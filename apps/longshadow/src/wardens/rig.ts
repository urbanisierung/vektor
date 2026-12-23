/** Builds a machine: bones, and rigid parts on them. A model stands at the origin, looks along -z, feet at y = 0. */
import type { SkinDesc } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Pose, State } from "./puppet";
import { chance } from "./shapes";

/** Left end and width of the strips in the layer `wardendull`, in metres. The strips run along v. */
const STRIPS = {
  ash: [0.01, 0.48],
  iron: [0.508, 0.109],
  leather: [0.631, 0.113],
  rope: [0.755, 0.115],
  straw: [0.88, 0.115],
} as const;
export type Stuff = "bronze" | keyof typeof STRIPS | "glow";
/** Each is one draw call: metal, everything dull, and what shines by itself. */
export const SKINS = ["metal", "dull", "glow"] as const;
export type SkinName = (typeof SKINS)[number];

export interface PartLook {
  /** Moves and turns the part (pitch, yaw, roll; see `Pose.turn`) before it goes on its bone. */
  at?: V3;
  turn?: V3;
  /** Edges sharper than this stay hard, degrees. Default 32. */
  crease?: number;
  /** The other end hangs on this bone: the part bends between the two, along its longest side. */
  to?: number;
}
export interface Limb {
  upper: number;
  lower: number;
  end: number;
  /** Where the knee or elbow points. */
  pole: V3;
  /** Legs: 0 and 1 take turns. */
  group: number;
}

export const MAX_BONES = 72;

export class Kit {
  readonly names: string[] = [];
  readonly parents: number[] = [];
  /** Place of each pivot in the model. */
  readonly rest: V3[] = [];
  readonly loose: boolean[] = [];
  readonly legs: Limb[] = [];
  readonly arms: Limb[] = [];
  /** Bones that swing by their own weight. */
  readonly hanging: number[] = [];
  /** Metres that a foot goes in one step. */
  stride = 0.7;
  /** Half the lengths and the middle of what is on each bone, in the model. */
  readonly low: [number, number, number][] = [];
  readonly high: [number, number, number][] = [];
  private readonly skins = new Map<
    SkinName,
    { v: number[]; i: number[]; j: number[]; w: number[] }
  >();
  private pieces = 0;

  /** `fine` false: the model for afar, about 1500 triangles. It has the same bones; leave out what is smaller than a hand. */
  constructor(readonly fine: boolean) {}

  /**
   * Adds a bone; parents come first. `at` is where it turns, in the model. The first is the body. `loose`: falls
   * apart from its parent when the machine breaks.
   */
  bone(name: string, parent: string | null, at: V3, loose = false): number {
    if (this.names.includes(name)) throw new Error(`two bones ${name}`);
    this.names.push(name);
    this.parents.push(parent === null ? -1 : this.of(parent));
    this.rest.push(at);
    this.loose.push(loose || parent === null);
    this.low.push([1e9, 1e9, 1e9]);
    this.high.push([-1e9, -1e9, -1e9]);
    if (this.names.length > MAX_BONES) throw new Error("too many bones");
    return this.names.length - 1;
  }
  of(name: string): number {
    const i = this.names.indexOf(name);
    if (i < 0) throw new Error(`no bone ${name}`);
    return i;
  }
  /** This bone and what is below it hangs from its pivot and swings when the machine moves. */
  hang(name: string): void {
    this.hanging.push(this.of(name));
  }
  /** Three bones as a leg that finds the ground by itself. The end's pivot is the ankle. */
  leg(upper: string, lower: string, end: string, group: 0 | 1, pole: V3): void {
    this.legs.push(this.limb(upper, lower, end, group, pole));
  }
  /** Three bones that can reach for a point, see `Pose.reach`. The end's pivot is what gets there. */
  arm(upper: string, lower: string, end: string, pole: V3): void {
    this.arms.push(this.limb(upper, lower, end, 0, pole));
  }
  private limb(upper: string, lower: string, end: string, group: number, pole: V3): Limb {
    return { upper: this.of(upper), lower: this.of(lower), end: this.of(end), group, pole };
  }

  /** A part on a bone. `draw` works round the bone's pivot, in the axes of the model. Grain runs along its longest side. */
  part(bone: string, stuff: Stuff, draw: (m: Mesher) => void, look: PartLook = {}): void {
    const m = new Mesher();
    draw(m);
    const { vertices, indices } = m.build(look.crease ?? 32);
    const b = this.of(bone);
    const low: V3 = [0, 1, 2].map((a) => least(vertices, a)) as unknown as V3;
    const high: V3 = [0, 1, 2].map((a) => -least(vertices, a, -1)) as unknown as V3;
    const size = high.map((h, a) => h - low[a]!);
    const long = size.indexOf(Math.max(...size));
    const name: SkinName = stuff === "bronze" ? "metal" : stuff === "glow" ? "glow" : "dull";
    let skin = this.skins.get(name);
    if (!skin) this.skins.set(name, (skin = { v: [], i: [], j: [], w: [] }));
    const first = skin.v.length / 8;
    for (const i of indices) skin.i.push(first + i);

    // Which way each vertex faces: all corners of a triangle share it, as in `Mesher.build`.
    const main = new Uint8Array(vertices.length / 8);
    for (let t = 0; t < indices.length; t += 3) {
      const [p, q, r] = [indices[t]! * 8, indices[t + 1]! * 8, indices[t + 2]! * 8];
      const e = [0, 1, 2].map((a) => vertices[q + a]! - vertices[p + a]!);
      const f = [0, 1, 2].map((a) => vertices[r + a]! - vertices[p + a]!);
      const n = [0, 1, 2].map((a) =>
        Math.abs(e[(a + 1) % 3]! * f[(a + 2) % 3]! - e[(a + 2) % 3]! * f[(a + 1) % 3]!),
      );
      const [x, y, z] = n as [number, number, number];
      main[p / 8] = main[q / 8] = main[r / 8] = y >= x && y >= z ? 1 : x >= z ? 0 : 2;
    }
    const seed = ++this.pieces;
    const [slide, shift] = [chance(seed), chance(seed + 0.5)];
    const turn = look.turn ? rotation(look.turn) : undefined;
    const move = look.at ?? ZERO;
    const to = look.to;
    const pivot = this.rest[b]!;
    for (let o = 0; o < vertices.length; o += 8) {
      const p: V3 = [vertices[o]!, vertices[o + 1]!, vertices[o + 2]!];
      const n: V3 = [vertices[o + 3]!, vertices[o + 4]!, vertices[o + 5]!];
      const out = main[o / 8]!;
      const along = out === long ? (long + 1) % 3 : long;
      const side = 3 - out - along;
      let u = p[side]! - low[side]!;
      if (name === "dull") {
        const [left, wide] = STRIPS[stuff as keyof typeof STRIPS];
        const have = size[side]!;
        u = have > wide ? (u / have) * wide : u + slide * (wide - have);
        // A strap shows its whole width.
        if (stuff === "leather" && have < wide) u = ((p[side]! - low[side]!) / have) * wide;
        u += left;
      } else u += slide;
      const [q, k] = [turn ? apply(turn, p) : p, turn ? apply(turn, n) : n];
      const at = [
        q[0] + move[0] + pivot[0],
        q[1] + move[1] + pivot[1],
        q[2] + move[2] + pivot[2],
      ] as const;
      skin.v.push(...at, ...k, u, p[along]! + shift);
      const t = to === undefined ? 0 : Math.round((255 * (p[long]! - low[long]!)) / size[long]!);
      // The end nearer to this bone's pivot is the one that hangs on it.
      const far = Math.abs(low[long]!) > Math.abs(high[long]!) ? 255 - t : t;
      skin.j.push(b, to ?? 0, 0, 0);
      skin.w.push(to === undefined ? 255 : 255 - far, to === undefined ? 0 : far, 0, 0);
      for (let a = 0; a < 3; a++) {
        const [l, h] = [this.low[b]!, this.high[b]!];
        l[a] = Math.min(l[a]!, at[a]!);
        h[a] = Math.max(h[a]!, at[a]!);
      }
    }
  }

  get triangles(): number {
    return [...this.skins.values()].reduce((n, s) => n + s.i.length / 3, 0);
  }
  /** The meshes, at most one per name of `SKINS`. */
  finish(): Partial<Record<SkinName, SkinDesc>> {
    const out: Partial<Record<SkinName, SkinDesc>> = {};
    for (const [name, { v, i, j, w }] of this.skins)
      out[name] = {
        mesh: { vertices: new Float32Array(v), indices: new Uint32Array(i) },
        joints: new Uint8Array(j),
        weights: new Uint8Array(w),
        bones: this.names.length,
      };
    return out;
  }
}

/** One kind of warden. */
export interface Machine {
  build(kit: Kit): void;
  /** Writes the pose for a moment; everything not set goes back to the pose it was built in. No allocation. */
  pose(p: Pose, s: State): void;
  /** What shines (parts of `glow`): 0 dark, 1 full. Dark, they are not drawn. */
  shine?(s: State): number;
  /** Lights at points of the model, on a bone; as bright as `shine` says. */
  lights?: readonly { bone: string; at: V3; color: V3; range: number }[];
}

const ZERO: V3 = [0, 0, 0];
const least = (v: Float32Array, a: number, sign = 1): number => {
  let l = 1e9;
  for (let o = a; o < v.length; o += 8) l = Math.min(l, sign * v[o]!);
  return l;
};
/** Yaw after pitch after roll, by rows. */
export function rotation(
  [x, y, z]: V3,
  out: number[] | Float32Array = [],
  o = 0,
): number[] | Float32Array {
  const [a, b] = [Math.cos(x), Math.sin(x)];
  const [c, s] = [Math.cos(y), Math.sin(y)];
  const [e, f] = [Math.cos(z), Math.sin(z)];
  out[o] = c * e + s * b * f;
  out[o + 1] = s * b * e - c * f;
  out[o + 2] = s * a;
  out[o + 3] = a * f;
  out[o + 4] = a * e;
  out[o + 5] = -b;
  out[o + 6] = c * b * f - s * e;
  out[o + 7] = s * f + c * b * e;
  out[o + 8] = c * a;
  return out;
}
const apply = (r: ArrayLike<number>, p: V3): V3 => [
  r[0]! * p[0] + r[1]! * p[1] + r[2]! * p[2],
  r[3]! * p[0] + r[4]! * p[1] + r[5]! * p[2],
  r[6]! * p[0] + r[7]! * p[1] + r[8]! * p[2],
];
