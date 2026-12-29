/** The bodies of the supporters: four people, each once for close by and once for the middle distance. */
import { FAN_TYPES, FAN_VERTEX_BYTES, type FanMesh, FanPart } from "@vektor/engine";
import { clamp, mix, noise, ramp } from "../mould";
import { PARTS, SKULL } from "./parts";

/** In the order of `bone` in fans_body.wgsl; left is -x, everybody looks along -z. */
const B = {
  hips: 0,
  chest: 1,
  head: 2,
  armL: 3,
  foreL: 4,
  armR: 5,
  foreR: 6,
  thighL: 7,
  shinL: 8,
  thighR: 9,
  shinR: 10,
} as const;

/** One ring of a tube: middle, half breadth, half depth, the bones that pull, how open it lies to the light. */
interface Ring {
  y: number;
  x?: number;
  z?: number;
  w: number;
  d: number;
  bones: readonly [from: number, to?: number, share?: number];
  open?: number;
}

/** Rings between the rings, on a smooth line. */
function denser(rings: readonly Ring[], times: number): Ring[] {
  const out: Ring[] = [];
  const last = rings.length - 1;
  for (let k = 0; k < last * times + 1; k++) {
    const j = Math.min(Math.floor(k / times), last - 1);
    const t = k / times - j;
    const four = [j - 1, j, j + 1, j + 2].map((i) => rings[clamp(i, 0, last)]!);
    const line = (of: (r: Ring) => number): number => {
      const [a, b, c, d] = four.map(of) as [number, number, number, number];
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
    const [b, c] = [four[1]!, four[2]!];
    /** Share of the second bone, with both rings told by the same two. */
    const pair = [...new Set([...b.bones.slice(0, 2), ...c.bones.slice(0, 2)])] as number[];
    const has = (r: Ring, bone: number): number => {
      const share = r.bones[2] ?? 0;
      return (r.bones[0] === bone ? 1 - share : 0) + (r.bones[1] === bone ? share : 0);
    };
    const [one = 0, two = one] = pair
      .map((bone) => [bone, mix(has(b, bone), has(c, bone), t)] as const)
      .toSorted((m, n) => n[1] - m[1])
      .map(([bone]) => bone);
    const [m, n] = [one, two].map((bone) => mix(has(b, bone), has(c, bone), t)) as [number, number];
    out.push({
      y: line((r) => r.y),
      x: line((r) => r.x ?? 0),
      z: line((r) => r.z ?? 0),
      w: line((r) => r.w),
      d: line((r) => r.d),
      bones: one === two ? [one] : [one, two, n / (m + n)],
      open: mix(b.open ?? 1, c.open ?? 1, t),
    });
  }
  return out;
}

const bytesOf = (text: string): ArrayBuffer =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
const TENTH = 1e-4;

/** Collects one body. */
class Tailor {
  readonly vertices: number[][] = [];
  readonly indices: number[] = [];

  vertex(
    p: readonly number[],
    n: readonly number[],
    bones: Ring["bones"],
    part: number,
    open: number,
  ): number {
    const l = Math.hypot(...n) || 1;
    this.vertices.push([
      ...p,
      ...n.map((v) => v / l),
      bones[0],
      bones[1] ?? bones[0],
      bones[2] ?? 0,
      part,
      open,
    ]);
    return this.vertices.length - 1;
  }

  /** Rings from below to above, round about; the ends run together to a point where they are asked to. */
  tube(
    rings: readonly Ring[],
    sides: number,
    part: number,
    ends: "none" | "top" | "both",
    /** Metres that the cloth lies in folds, of which `runs`: around and up. */
    creased = 0,
    runs: readonly [number, number] = [1.2, 22],
  ): void {
    const first = this.vertices.length;
    const seed = Math.round((rings[0]!.x ?? 0) * 100) + part * 7;
    rings.forEach((r, j) => {
      const [a, b] = [rings[Math.max(0, j - 1)]!, rings[Math.min(rings.length - 1, j + 1)]!];
      const rise = b.y - a.y || 1e-3;
      const slope = -((b.w + b.d - a.w - a.d) / 2) / rise;
      for (let i = 0; i < sides; i++) {
        const t = ((i + 0.5) / sides) * Math.PI * 2;
        const fold = creased
          ? 1 +
            (creased * noise((t / Math.PI) * 3 * runs[0], r.y * runs[1], seed, 6 * runs[0])) / r.w
          : 1;
        const [s, c] = [Math.sin(t) * fold, -Math.cos(t) * fold];
        this.vertex(
          [(r.x ?? 0) + s * r.w, r.y, (r.z ?? 0) + c * r.d],
          [s * r.d, slope * Math.min(r.w, r.d), c * r.w],
          r.bones,
          part,
          r.open ?? 1,
        );
      }
    });
    for (let j = 0; j + 1 < rings.length; j++)
      for (let i = 0; i < sides; i++) {
        const [a, b] = [first + j * sides + i, first + j * sides + ((i + 1) % sides)];
        this.indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    if (creased) this.smooth(first, this.indices.length - (rings.length - 1) * sides * 6);
    const cap = (j: number, up: number): void => {
      const r = rings[j]!;
      const mid = this.vertex(
        [r.x ?? 0, r.y + up * Math.min(r.w, r.d) * 0.35, r.z ?? 0],
        [0, up, 0],
        r.bones,
        part,
        r.open ?? 1,
      );
      for (let i = 0; i < sides; i++) {
        const [a, b] = [first + j * sides + i, first + j * sides + ((i + 1) % sides)];
        this.indices.push(mid, up > 0 ? b : a, up > 0 ? a : b);
      }
    };
    if (ends !== "none") cap(rings.length - 1, 1);
    if (ends === "both") cap(0, -1);
  }

  /** Normals of all points from `first` on, from the triangles that begin at `from`. */
  smooth(first: number, from: number): void {
    const sums = new Map<number, [number, number, number]>();
    for (let k = from; k < this.indices.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => this.vertices[this.indices[k + i]!]!) as number[][];
      const e = [0, 1, 2].map((i) => b![i]! - a![i]!) as [number, number, number];
      const f = [0, 1, 2].map((i) => c![i]! - a![i]!) as [number, number, number];
      for (let i = 0; i < 3; i++) {
        const v = this.indices[k + i]!;
        const n = sums.get(v) ?? [0, 0, 0];
        n[0] += e[1] * f[2] - e[2] * f[1];
        n[1] += e[2] * f[0] - e[0] * f[2];
        n[2] += e[0] * f[1] - e[1] * f[0];
        sums.set(v, n);
      }
    }
    for (const [v, n] of sums) {
      if (v < first) continue;
      const l = Math.hypot(...n) || 1;
      for (let i = 0; i < 3; i++) this.vertices[v]![3 + i] = n[i]! / l;
    }
  }

  /** A part of parts.ts; `side` -1 mirrors it. */
  baked(
    { at, normals }: { at: string; normals: string },
    indices: string,
    part: number,
    bones: (y: number, z: number) => Ring["bones"],
    open: (y: number, z: number) => number,
    side = 1,
    move = 0,
  ): void {
    const first = this.vertices.length;
    const points = new Int16Array(bytesOf(at));
    const n = new Int8Array(bytesOf(normals));
    for (let i = 0; i < points.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map((c) => points[i + c]! * TENTH) as [number, number, number];
      this.vertex(
        [x * side + move, y, z],
        [n[i]! * side, n[i + 1]!, n[i + 2]!],
        bones(y, z),
        part,
        open(y, z),
      );
    }
    const list = new Uint16Array(bytesOf(indices));
    for (let k = 0; k < list.length; k += 3) {
      const [a, b, c] = [list[k]!, list[k + 1]!, list[k + 2]!].map((i) => i + first);
      if (side > 0) this.indices.push(a!, b!, c!);
      else this.indices.push(a!, c!, b!);
    }
  }

  /** The front of both eyeballs, painted by the shader. */
  eyes(middles: readonly (readonly number[])[], around: number): void {
    for (const eye of middles) {
      const [x, y, z] = eye.map((v) => v * TENTH) as [number, number, number];
      const mid = this.vertex([x, y, z - EYEBALL], [0, 0, -1], [B.head], FanPart.skin, 0.75);
      for (let i = 0; i < around; i++) {
        const t = (i / around) * Math.PI * 2;
        const n = [Math.cos(t) * 0.8, Math.sin(t) * 0.8, -0.6];
        this.vertex(
          [x + n[0]! * EYEBALL, y + n[1]! * EYEBALL, z + n[2]! * EYEBALL],
          n,
          [B.head],
          FanPart.skin,
          0.6,
        );
        this.indices.push(mid, mid + 1 + i, mid + 1 + ((i + 1) % around));
      }
    }
  }

  /**
   * What lies over a skull: from its lower edge `line(a)` at angle a from the front (radians of height) to the crown, `off(a, v)`
   * metres above the skin. Below `hangs` it falls straight down to that height behind the ears.
   */
  cover(
    skull: readonly number[],
    part: number,
    [around, rows]: readonly [number, number],
    line: (a: number) => number,
    off: (a: number, v: number) => number,
    hangs?: number,
  ): void {
    const first = this.vertices.length;
    const [wide, high] = SKULL;
    const reach = (az: number, el: number): number => {
      const i = (az / (Math.PI * 2)) * wide;
      const j = clamp(((el + 0.6) / (0.6 + Math.PI / 2)) * high, 0, high - 1e-4);
      const [a, b, u, v] = [Math.floor(i), Math.floor(j), i % 1, j % 1];
      const at = (m: number, n: number): number => skull[n * wide + (m % wide)]! * TENTH;
      return mix(mix(at(a, b), at(a + 1, b), u), mix(at(a, b + 1), at(a + 1, b + 1), u), v);
    };
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < around; i++) {
        const az = (i / around) * Math.PI * 2;
        const a = Math.min(az, Math.PI * 2 - az);
        const back = hangs === undefined ? 0 : ramp(1.15, 1.45, a);
        const v = j / rows;
        // Hanging hair needs the lower half of its rows for the fall.
        const up = back > 0 ? clamp((v - 0.4 * back) / (1 - 0.4 * back)) : v;
        const low = mix(line(a), Math.max(line(a), 0.05), back);
        const el = low + (Math.PI / 2 - low) * up;
        const r = reach(az, el) + off(a, up);
        const c = Math.cos(el);
        const p = [
          Math.sin(az) * c * r,
          CROWN[1] + Math.sin(el) * r,
          CROWN[2] - Math.cos(az) * c * r,
        ];
        const fall = back * clamp(1 - v / Math.max(0.4 * back, 1e-3));
        if (fall > 0) {
          p[0]! *= 1 + 0.12 * fall;
          p[1] = mix(p[1]!, hangs! + 0.012 * noise(i * 0.9, 3, 5), fall);
          p[2] = mix(p[2]!, Math.max(p[2]! * 0.8, 0.015), fall);
        }
        this.vertex(
          p,
          [p[0]!, p[1]! - CROWN[1], p[2]! - CROWN[2]],
          fall > 0.3 ? [B.head, B.chest, 0.5 * fall] : [B.head],
          part,
          mix(1, 0.7, fall),
        );
      }
    const from = this.indices.length;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < around; i++) {
        const [a, b] = [first + j * around + i, first + j * around + ((i + 1) % around)];
        this.indices.push(a, a + around, b);
        if (j + 1 < rows) this.indices.push(b, a + around, b + around);
      }
    this.smooth(first, from);
  }

  /** A band whose places the shader finds: x along it 0..1, y up 0..1. Both sides. */
  held(steps: number): void {
    for (const side of [-1, 1]) {
      const first = this.vertices.length;
      for (let i = 0; i <= steps; i++)
        for (const y of [0, 1])
          this.vertex([i / steps, y, 0], [0, 0, side], [B.foreL, B.foreR], FanPart.held, 1);
      for (let i = 0; i < steps; i++) {
        const a = first + i * 2;
        if (side > 0) this.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else this.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }

  build(): FanMesh {
    const bytes = new ArrayBuffer(this.vertices.length * FAN_VERTEX_BYTES);
    const floats = new Float32Array(bytes);
    const octets = new Uint8Array(bytes);
    this.vertices.forEach((v, i) => {
      floats.set(v.slice(0, 3), (i * FAN_VERTEX_BYTES) / 4);
      const at = i * FAN_VERTEX_BYTES + 12;
      for (let c = 0; c < 3; c++) octets[at + c] = Math.round(v[3 + c]! * 127) & 255;
      octets.set([v[6]!, v[7]!, Math.round(v[8]! * 255), v[9]!], at + 4);
      octets[at + 3] = Math.round(v[10]! * 127);
    });
    return { vertices: octets, indices: new Uint32Array(this.indices) };
  }
}

const EYEBALL = 0.0136;
/** The middle of the skull that hair and hats are laid around. */
const CROWN = [0, 1.63, -0.0097] as const;

interface Person {
  /** Factors of breadth. */
  shoulders: number;
  waist: number;
  hips: number;
  bust: number;
  hair: "short" | "long" | "cap" | "beanie";
  /** A coat ends lower and is thicker. */
  coat: boolean;
}
/** In the order of `kind` in fans_act.wgsl: 0 and 2 have bare forearms when it is warm. */
export const PEOPLE: readonly Person[] = [
  { shoulders: 1, waist: 1, hips: 1, bust: 0, hair: "short", coat: false },
  { shoulders: 0.88, waist: 0.86, hips: 1.04, bust: 1, hair: "long", coat: false },
  { shoulders: 1.08, waist: 1.3, hips: 1.12, bust: 0, hair: "cap", coat: false },
  { shoulders: 1.06, waist: 1.12, hips: 1.08, bust: 0, hair: "beanie", coat: true },
];

/** Where hair begins: at the forehead, the temples, over the ears, in the nape. */
const hairline = (a: number): number =>
  a < 0.7
    ? mix(0.66, 0.74, a / 0.7)
    : a < 1.3
      ? mix(0.74, -0.05, (a - 0.7) / 0.6)
      : a < 1.9
        ? mix(-0.05, 0.12, clamp((a - 1.35) / 0.2))
        : mix(0.12, -0.45, clamp((a - 1.9) / 0.5));
const clumps = (a: number, v: number): number => 0.004 * noise(a * 5, v * 6, 3);

function person(p: Person, near: boolean): FanMesh {
  const t = new Tailor();
  const { shoulders: s, waist, hips, bust } = p;
  const thick = p.coat ? 1.12 : 1;
  const hem = p.coat ? 0.74 : 0.83;
  const waistBones = [B.hips, B.chest, 0.5] as const;
  const torso: Ring[] = near
    ? [
        { y: hem, w: 0.172 * hips * thick, d: 0.122 * hips * thick, bones: [B.hips], open: 0.45 },
        {
          y: 0.95,
          w: 0.17 * hips * thick,
          d: 0.12 * waist * thick,
          z: -0.004,
          bones: [B.hips],
          open: 0.6,
        },
        {
          y: 1.07,
          w: 0.152 * waist * thick,
          d: 0.112 * waist * thick,
          z: -0.012 * waist,
          bones: waistBones,
          open: 0.7,
        },
        {
          y: 1.2,
          w: 0.158 * s * thick,
          d: 0.116 * thick + 0.022 * bust,
          z: -0.008 - 0.014 * bust,
          bones: [B.chest],
          open: 0.82,
        },
        {
          y: 1.33,
          w: 0.172 * s * thick,
          d: 0.112 * thick + 0.012 * bust,
          z: -0.004,
          bones: [B.chest],
          open: 0.95,
        },
        { y: 1.415, w: 0.142 * s * thick, d: 0.086 * thick, bones: [B.chest] },
        { y: 1.462, w: 0.082, d: 0.072, z: 0.008, bones: [B.chest] },
      ]
    : [
        { y: hem, w: 0.18 * hips * thick, d: 0.13 * hips * thick, bones: [B.hips], open: 0.45 },
        {
          y: 1.12,
          w: 0.165 * waist * thick,
          d: 0.125 * waist * thick,
          bones: [B.chest],
          open: 0.75,
        },
        { y: 1.36, w: 0.18 * s * thick, d: 0.115 * thick, bones: [B.chest] },
        { y: 1.47, w: 0.075, d: 0.07, bones: [B.chest] },
      ];
  if (near) t.tube(denser(torso, 2), 12, FanPart.top, "none", 0.011, [1, 15]);
  else t.tube(torso, 7, FanPart.top, "none");
  // The head: neck and face, then what covers it.
  const bones: Ring["bones"] = [B.head];
  const face = PARTS.heads[PEOPLE.indexOf(p)]!;
  t.baked(
    near ? face.near : face.far,
    near ? PARTS.near : PARTS.far,
    FanPart.skin,
    (y) => (y > 1.54 ? bones : [B.head, B.chest, ramp(1.54, 1.45, y)]),
    // In the shade of the jaw.
    (y, z) => mix(0.45, 1, Math.max(ramp(1.5, 1.56, y), ramp(-0.05, -0.09, z))),
  );
  t.eyes([face.eyes[0]!, face.eyes[1]!], near ? 8 : 4);
  const size = near ? ([16, 6] as const) : ([9, 4] as const);
  if (p.hair === "short")
    t.cover(face.skull, FanPart.hair, size, hairline, (a, v) =>
      v === 0 ? -0.003 : mix(0.009, 0.021, ramp(0.1, 0.8, v)) + clumps(a, v),
    );
  else if (p.hair === "long")
    t.cover(
      face.skull,
      FanPart.hair,
      near ? [18, 8] : [10, 5],
      hairline,
      (a, v) => (v === 0 && a < 1.1 ? -0.003 : 0.018 + clumps(a, v)),
      1.42,
    );
  else {
    const cap = p.hair === "cap";
    // What shows below the hat.
    t.cover(
      face.skull,
      FanPart.hair,
      [size[0], near ? 3 : 2],
      (a) => (a < 0.9 ? 0.5 : hairline(a)),
      (_, v) => (v === 0 ? -0.003 : 0.005),
    );
    t.cover(
      face.skull,
      FanPart.hat,
      size,
      cap ? (a) => mix(0.44, 0.22, ramp(0.4, 1.6, a)) : (a) => mix(0.44, 0.02, ramp(0.3, 1.7, a)),
      cap
        ? (_, v) => mix(0.013, 0.024, ramp(0, 0.3, v)) - 0.005 * v
        : (a, v) => 0.017 + 0.012 * ramp(0.35, 1, v) + 0.002 * noise(a * 4, v * 5, 8),
    );
    if (cap && near)
      t.tube(
        [
          { y: 1.672, w: 0.066, d: 0.06, z: -0.118, bones, open: 0.6 },
          { y: 1.681, w: 0.066, d: 0.06, z: -0.114, bones },
        ],
        9,
        FanPart.hat,
        "both",
      );
  }
  if (near) {
    // The edge of the shirt, a collar that stands up, or a hood that lies on the shoulders.
    const collar: Ring[] = p.coat
      ? [
          { y: 1.44, w: 0.094, d: 0.088, z: 0.006, bones: [B.chest], open: 0.9 },
          { y: 1.5, w: 0.082, d: 0.084, z: 0.004, bones: [B.chest] },
          { y: 1.53, w: 0.079, d: 0.084, z: 0, bones: [B.chest] },
          { y: 1.525, w: 0.071, d: 0.075, z: 0, bones: [B.chest], open: 0.4 },
          { y: 1.47, w: 0.07, d: 0.072, z: 0, bones: [B.chest], open: 0.2 },
        ]
      : [
          { y: 1.448, w: 0.092, d: 0.082, z: 0.004, bones: [B.chest], open: 0.9 },
          { y: 1.472, w: 0.083, d: 0.076, z: 0.004, bones: [B.chest] },
          { y: 1.466, w: 0.073, d: 0.066, z: 0.004, bones: [B.chest], open: 0.35 },
        ];
    t.tube(collar, 12, FanPart.top, "none", 0.0015);
    if (p.hair === "beanie" || p.hair === "cap")
      t.tube(
        [
          { y: 1.375, w: 0.06, d: 0.02, z: 0.092, bones: [B.chest], open: 0.8 },
          { y: 1.42, w: 0.095, d: 0.036, z: 0.088, bones: [B.chest] },
          { y: 1.47, w: 0.088, d: 0.034, z: 0.076, bones: [B.chest] },
        ],
        9,
        FanPart.top,
        "both",
        0.004,
      );
  }
  // A scarf around the neck; the shader takes it away from those who have none.
  const knit: Ring[] = [
    { y: 1.425, w: 0.105, d: 0.1, z: -0.006, bones: [B.chest], open: 0.8 },
    { y: 1.465, w: 0.1, d: 0.098, z: -0.006, bones: [B.chest] },
    { y: 1.505, w: 0.066, d: 0.07, z: 0, bones: [B.chest] },
  ];
  t.tube(near ? knit : knit.slice(1), near ? 7 : 5, FanPart.scarf, "none");
  if (near)
    t.tube(
      [
        { y: 1.12, x: 0.05, w: 0.036, d: 0.012, z: -0.137 - 0.03 * bust, bones: [B.chest] },
        { y: 1.44, x: 0.045, w: 0.034, d: 0.014, z: -0.098, bones: [B.chest] },
      ],
      4,
      FanPart.scarf,
      "both",
    );
  for (const side of [-1, 1]) {
    const [arm, fore] = side < 0 ? [B.armL, B.foreL] : [B.armR, B.foreR];
    const [thigh, shin] = side < 0 ? [B.thighL, B.shinL] : [B.thighR, B.shinR];
    const x = (v: number): number => side * v;
    const inset = side * 0.19 * (s - 1);
    const g = thick * (0.92 + 0.08 * waist);
    if (near) {
      t.tube(
        denser(
          [
            {
              y: 1.1,
              x: x(0.215) + inset,
              w: 0.04 * g,
              d: 0.042 * g,
              bones: [arm, fore, 0.5],
              open: 0.75,
            },
            { y: 1.24, x: x(0.205) + inset, w: 0.047 * g, d: 0.05 * g, bones: [arm], open: 0.8 },
            { y: 1.36, x: x(0.176) + inset, w: 0.054 * g, d: 0.062 * g, bones: [arm], open: 0.95 },
            { y: 1.425, x: x(0.138) + inset, w: 0.05 * g, d: 0.05 * g, bones: [B.chest, arm, 0.4] },
          ],
          2,
        ),
        8,
        FanPart.top,
        "top",
        0.006,
        [1, 26],
      );
      t.tube(
        denser(
          [
            { y: 0.88, x: x(0.224) + inset, w: 0.029 * g, d: 0.031 * g, bones: [fore], open: 0.75 },
            { y: 1.03, x: x(0.218) + inset, w: 0.037 * g, d: 0.039 * g, bones: [fore], open: 0.75 },
            {
              y: 1.11,
              x: x(0.215) + inset,
              w: 0.039 * g,
              d: 0.041 * g,
              bones: [arm, fore, 0.5],
              open: 0.75,
            },
          ],
          2,
        ),
        8,
        FanPart.fore,
        "none",
        0.004,
        [1, 30],
      );
      t.baked(
        PARTS.hand,
        PARTS.hand.indices,
        FanPart.skin,
        () => [fore],
        () => 0.9,
        side,
        inset,
      );
      t.tube(
        denser(
          [
            { y: 0.1, x: x(0.095), w: 0.05, d: 0.058, z: 0.012, bones: [shin], open: 0.3 },
            { y: 0.32, x: x(0.093), w: 0.056, d: 0.062, z: 0.01, bones: [shin], open: 0.35 },
            { y: 0.48, x: x(0.092), w: 0.06, d: 0.064, bones: [thigh, shin, 0.5], open: 0.5 },
            { y: 0.68, x: x(0.092), w: 0.076 * hips, d: 0.083 * hips, bones: [thigh], open: 0.5 },
            {
              y: 0.9,
              x: x(0.085),
              w: 0.086 * hips,
              d: 0.1 * hips,
              bones: [thigh, B.hips, 0.45],
              open: 0.45,
            },
          ],
          2,
        ),
        8,
        FanPart.legs,
        "none",
        0.007,
        [1, 14],
      );
      t.tube(
        [
          { y: 0.005, x: x(0.1), w: 0.046, d: 0.135, z: -0.05, bones: [shin], open: 0.25 },
          { y: 0.06, x: x(0.1), w: 0.044, d: 0.115, z: -0.038, bones: [shin], open: 0.35 },
          { y: 0.12, x: x(0.097), w: 0.045, d: 0.052, z: 0.012, bones: [shin], open: 0.35 },
        ],
        6,
        FanPart.shoes,
        "none",
      );
    } else {
      t.tube(
        [
          {
            y: 1.1,
            x: x(0.215) + inset,
            w: 0.043 * g,
            d: 0.045 * g,
            bones: [arm, fore, 0.5],
            open: 0.75,
          },
          { y: 1.4, x: x(0.175) + inset, w: 0.06 * g, d: 0.066 * g, bones: [arm] },
        ],
        4,
        FanPart.top,
        "none",
      );
      t.tube(
        [
          { y: 0.76, x: x(0.225) + inset, w: 0.03, d: 0.036, bones: [fore] },
          {
            y: 1.1,
            x: x(0.215) + inset,
            w: 0.043 * g,
            d: 0.045 * g,
            bones: [arm, fore, 0.5],
            open: 0.75,
          },
        ],
        4,
        FanPart.fore,
        "none",
      );
      t.tube(
        [
          { y: 0.02, x: x(0.097), w: 0.052, d: 0.085, z: -0.02, bones: [shin], open: 0.25 },
          { y: 0.48, x: x(0.092), w: 0.064, d: 0.068, bones: [thigh, shin, 0.5], open: 0.5 },
          {
            y: 0.88,
            x: x(0.088),
            w: 0.09 * hips,
            d: 0.1 * hips,
            bones: [thigh, B.hips, 0.4],
            open: 0.45,
          },
        ],
        4,
        FanPart.legs,
        "none",
      );
    }
  }
  t.held(near ? 4 : 2);
  // In the right hand, away from the palm; the shader takes them away where nobody holds them.
  const hand = { x: 0.2, bones: [B.foreR] as const };
  t.tube(
    [
      { ...hand, y: 0.715, w: 0.038, d: 0.006, z: -0.045 },
      { ...hand, y: 0.87, w: 0.038, d: 0.006, z: -0.045 },
    ],
    4,
    FanPart.phone,
    "both",
  );
  if (near)
    t.tube(
      [
        { y: 1.56, w: 0.07, d: 0.035, z: -0.16, bones },
        { y: 1.66, w: 0.07, d: 0.035, z: -0.16, bones },
      ],
      6,
      FanPart.camera,
      "both",
    );
  t.tube(
    [
      { y: 1.57, w: 0.045, d: 0.21, z: -0.36, bones },
      { y: 1.65, w: 0.045, d: 0.21, z: -0.36, bones },
    ],
    near ? 8 : 4,
    FanPart.camera,
    "both",
  );
  return t.build();
}

/** `FAN_TYPES` near ones, then as many for the middle distance. */
export const sewBodies = (): FanMesh[] =>
  [true, false].flatMap((near) => PEOPLE.slice(0, FAN_TYPES).map((p) => person(p, near)));
