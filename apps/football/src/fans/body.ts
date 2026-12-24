/** The bodies of the supporters: four people, each once for close by and once for the middle distance. */
import { FAN_TYPES, FAN_VERTEX_BYTES, type FanMesh, FanPart } from "@vektor/engine";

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
  tube(rings: readonly Ring[], sides: number, part: number, ends: "none" | "top" | "both"): void {
    const first = this.vertices.length;
    rings.forEach((r, j) => {
      const [a, b] = [rings[Math.max(0, j - 1)]!, rings[Math.min(rings.length - 1, j + 1)]!];
      const rise = b.y - a.y || 1e-3;
      const slope = -((b.w + b.d - a.w - a.d) / 2) / rise;
      for (let i = 0; i < sides; i++) {
        const t = ((i + 0.5) / sides) * Math.PI * 2;
        const [s, c] = [Math.sin(t), -Math.cos(t)];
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
  t.tube(torso, near ? 9 : 5, FanPart.top, "none");
  // The head: neck and face, then what covers it.
  const bones: Ring["bones"] = [B.head];
  if (near) {
    t.tube(
      [
        { y: 1.43, w: 0.062, d: 0.06, z: 0.012, bones: [B.chest], open: 0.5 },
        { y: 1.525, w: 0.056, d: 0.058, z: 0.01, bones: [B.chest, B.head, 0.6], open: 0.45 },
      ],
      8,
      FanPart.skin,
      "none",
    );
    t.tube(
      [
        { y: 1.515, w: 0.03, d: 0.034, z: -0.045, bones, open: 0.7 },
        { y: 1.545, w: 0.053, d: 0.066, z: -0.024, bones, open: 0.85 },
        { y: 1.59, w: 0.066, d: 0.087, z: -0.008, bones },
        { y: 1.635, w: 0.072, d: 0.092, z: -0.002, bones },
        { y: 1.69, w: 0.069, d: 0.088, z: 0, bones },
        { y: 1.73, w: 0.046, d: 0.06, z: 0.002, bones },
      ],
      9,
      FanPart.skin,
      "both",
    );
  } else
    t.tube(
      [
        { y: 1.44, w: 0.055, d: 0.06, bones: [B.chest], open: 0.5 },
        { y: 1.56, w: 0.066, d: 0.08, z: -0.012, bones, open: 0.85 },
        { y: 1.69, w: 0.068, d: 0.086, bones },
      ],
      5,
      FanPart.skin,
      "none",
    );
  const cover = p.hair === "cap" || p.hair === "beanie" ? FanPart.hat : FanPart.hair;
  const low = p.hair === "long" ? 1.45 : p.hair === "short" ? 1.6 : 1.665;
  // Behind the face hair hangs lower: the rings lie further back the lower they are.
  if (near) {
    if (p.hair === "long")
      t.tube(
        [
          { y: low, w: 0.075, d: 0.032, z: 0.075, bones: [B.chest, B.head, 0.4], open: 0.6 },
          { y: 1.56, w: 0.084, d: 0.05, z: 0.052, bones, open: 0.8 },
          { y: 1.66, w: 0.082, d: 0.07, z: 0.034, bones },
        ],
        8,
        cover,
        "none",
      );
    else
      t.tube(
        [
          { y: low, w: 0.068, d: 0.04, z: 0.056, bones, open: 0.7 },
          { y: 1.66, w: 0.078, d: 0.07, z: 0.03, bones },
        ],
        8,
        FanPart.hair,
        "none",
      );
    const puff = p.hair === "beanie" ? 1.08 : 1;
    t.tube(
      [
        { y: 1.668, w: 0.079 * puff, d: 0.097 * puff, z: 0.004, bones },
        { y: 1.715, w: 0.074 * puff, d: 0.09 * puff, z: 0.004, bones },
        { y: 1.752 + 0.02 * (puff - 1) * 12, w: 0.045, d: 0.055, z: 0.004, bones },
      ],
      10,
      cover,
      "top",
    );
    if (p.hair === "cap")
      t.tube(
        [
          { y: 1.668, w: 0.06, d: 0.055, z: -0.115, bones, open: 0.6 },
          { y: 1.676, w: 0.06, d: 0.055, z: -0.112, bones },
        ],
        6,
        cover,
        "both",
      );
  } else
    t.tube(
      [
        { y: low, w: 0.076, d: 0.05, z: 0.05, bones, open: 0.75 },
        { y: 1.69, w: 0.08, d: 0.094, z: 0.008, bones },
        { y: 1.75, w: 0.045, d: 0.055, z: 0.004, bones },
      ],
      5,
      cover,
      "top",
    );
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
        6,
        FanPart.top,
        "top",
      );
      t.tube(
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
        6,
        FanPart.fore,
        "none",
      );
      t.tube(
        [
          { y: 0.725, x: x(0.222) + inset, w: 0.012, d: 0.026, z: -0.012, bones: [fore] },
          { y: 0.8, x: x(0.225) + inset, w: 0.018, d: 0.04, z: -0.01, bones: [fore] },
          { y: 0.89, x: x(0.224) + inset, w: 0.022, d: 0.027, bones: [fore] },
        ],
        6,
        FanPart.skin,
        "both",
      );
      t.tube(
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
        6,
        FanPart.legs,
        "none",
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
