/** Marrow herself: legs that stand where they are put, a neck that bends, a face. */
import type { Character, MaterialId, MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import { growSkirt, growTop } from "./carapace";
import { compose, type Kit, type Mat, Model, multiply, unitMat } from "./kit";
import { hills, smooth } from "./noise";

/** From the ground to the shell's own zero, metres. */
export const STAND = 12.4;
/** Metres from one print of a foot to its next. */
export const STRIDE = 13;
/** Share of a stride in which a foot is on the ground. */
const DUTY = 0.74;

/** One that is written again and again. */
type Own = [number, number, number];

/** One ellipse of a tube: its place, the way the tube goes, half its width, how far up and down. */
export interface Ring {
  at: V3;
  way: V3;
  wide: number;
  up: number;
  down?: number;
  /** 2 is an ellipse, more is boxier. */
  square?: number;
}
export function loft(out: Mesher, rings: readonly Ring[], sides = 24, rough = 0): void {
  const rows = rings.map(({ at, way, wide, up, down = up, square = 2 }) => {
    const l = Math.hypot(...way);
    const [fx, fy, fz] = [way[0] / l, way[1] / l, way[2] / l];
    // Sideways stays level, whichever way it goes; straight down it is x.
    let [sx, sz] = [fz, -fx];
    const flat = Math.hypot(sx, sz);
    [sx, sz] = flat > 0.05 ? [sx / flat, sz / flat] : [1, 0];
    const [ux, uy, uz] = [fy * sz, fz * sx - fx * sz, -fy * sx];
    return Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const k = 2 / square;
      let p = Math.sign(c) * Math.abs(c) ** k * wide;
      let q = Math.sign(s) * Math.abs(s) ** k * (s > 0 ? up : down);
      if (rough) {
        const h = 1 + rough * hills(at[0] + p * 0.9 + at[1] * 1.7, at[2] * 1.9 + q * 0.9, 21);
        p *= h;
        q *= h;
      }
      return [at[0] + sx * p + ux * q, at[1] + uy * q, at[2] + sz * p + uz * q];
    });
  });
  out.grid(rows, true);
}
/** Rings between given ones, so that skin can bend. */
export function finer(rings: readonly Ring[], per: number): Ring[] {
  const out: Ring[] = [];
  const get = (i: number): Ring => rings[Math.min(rings.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < rings.length - 1; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const mix = (w: number, x: number, y: number, z: number): number =>
        0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t * t + (3 * x - w - 3 * y + z) * t ** 3); // prettier-ignore
      const v = (of: (r: Ring) => V3): V3 => [0, 1, 2].map((n) => mix(of(a)[n]!, of(b)[n]!, of(c)[n]!, of(d)[n]!)) as Own; // prettier-ignore
      const n = (of: (r: Ring) => number): number => mix(of(a), of(b), of(c), of(d));
      out.push({ at: v((r) => r.at), way: v((r) => r.way), wide: n((r) => r.wide), up: n((r) => r.up), down: n((r) => r.down ?? r.up), square: n((r) => r.square ?? 2) }); // prettier-ignore
    }
  }
  out.push(rings.at(-1)!);
  return out;
}

type Weigh = (x: number, y: number, z: number, out: number[]) => void;
function skin(
  mesh: MeshData,
  bones: number,
  weigh: Weigh,
): {
  mesh: MeshData;
  joints: Uint8Array<ArrayBuffer>;
  weights: Uint8Array<ArrayBuffer>;
  bones: number;
} {
  // prettier-ignore
  const count = mesh.vertices.length / 8;
  const [joints, weights] = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
  const w: number[] = [];
  for (let i = 0; i < count; i++) {
    w.length = 0;
    for (let b = 0; b < bones; b++) w.push(0);
    weigh(mesh.vertices[i * 8]!, mesh.vertices[i * 8 + 1]!, mesh.vertices[i * 8 + 2]!, w);
    const best = w.map((v, b) => [v, b] as const).toSorted((a, b) => b[0] - a[0]).slice(0, 4); // prettier-ignore
    let left = 255;
    best.forEach(([v, b], k) => {
      const part = k === best.length - 1 ? left : Math.min(left, Math.round(v * 255));
      joints[i * 4 + k] = b;
      weights[i * 4 + k] = part;
      left -= part;
    });
  }
  return { mesh, joints, weights, bones };
}

interface LegPlan {
  /** 1 her left, -1 her right. */
  side: number;
  front: boolean;
  /** Where the sole rests, on the shell's own axes. */
  x: number;
  z: number;
  /** When in the stride it is lifted. */
  phase: number;
}
/** Hind left, fore left, hind right, fore right: how tortoises go. */
const LEGS: readonly LegPlan[] = [
  { side: 1, front: false, x: 20.4, z: -21, phase: 0 },
  { side: 1, front: true, x: 20.8, z: 21.5, phase: 0.25 },
  { side: -1, front: false, x: -20.4, z: -21, phase: 0.5 },
  { side: -1, front: true, x: -20.8, z: 21.5, phase: 0.75 },
];
function growLeg({ side, front, x, z }: LegPlan): MeshData {
  const f = front ? 1 : -1;
  const out = new Mesher();
  const rings: Ring[] = [
    { at: [side * 6, -3.2, z - f * 2], way: [side, 0, 0], wide: 5.4, up: 2.6, down: 3 },
    { at: [side * 13, -3.1, z - f], way: [side, -0.15, 0], wide: 5.6, up: 2.4, down: 3.4 },
    { at: [x - side * 1.4, -4.6, z], way: [side, -1, 0], wide: 4.7, up: 3.4, down: 3.4 },
    { at: [x, -7.4, z + f * 0.3], way: [side * 0.12, -1, 0], wide: 3.5, up: 3.2 },
    { at: [x, -9.8, z + f * 0.2], way: [side * 0.12, -1, 0], wide: 3.25, up: 3.05 },
    { at: [x, -11.6, z], way: [side * 0.12, -1, 0], wide: 3.7, up: 3.5, square: 2.2 },
    { at: [x, -12.4, z], way: [side * 0.12, -1, 0], wide: 3.9, up: 3.7, square: 2.2 },
    { at: [x, -12.42, z], way: [side * 0.12, -1, 0], wide: 0.02, up: 0.02, square: 2.2 },
  ];
  loft(out, [...finer(rings.slice(0, -1), 5), rings.at(-1)!], 26, 0.045);
  return outsideOut(out.build(70), [x, -8, z]);
}
/** Turns a mesh's faces so that they look away from what is inside. */
function outsideOut(mesh: MeshData, inside: V3): MeshData {
  const { vertices: v, indices } = mesh;
  let sum = 0;
  const near = (i: number): V3 => [0, 1, 2].map((k) => v[i * 8 + k]! - inside[k]!) as Own;
  for (let i = 0; i < indices.length; i += 3) {
    const [p, q, r] = [near(indices[i]!), near(indices[i + 1]!), near(indices[i + 2]!)];
    sum += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]); // prettier-ignore
  }
  if (sum > 0) return mesh;
  for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1]!, indices[i]!]; // prettier-ignore
  for (let i = 0; i < v.length; i += 8) for (let k = 3; k < 6; k++) v[i + k] = -v[i + k]!;
  return mesh;
}

/** The neck at rest: from under the shell to the back of her head. */
const NECK = { base: [0, -4.6, 25] as V3, head: [0, 0.6, 45.5] as V3 };
const BONES = 6;
const bezier = (out: Own, base: V3, head: V3, way: V3, t: number): void => {
  const u = 1 - t;
  for (let k = 0; k < 3; k++) {
    const a = base[k]! + (k === 2 ? 9 : 0);
    const b = head[k]! - way[k]! * 7;
    out[k] = u ** 3 * base[k]! + 3 * u * u * t * a + 3 * u * t * t * b + t ** 3 * head[k]!;
  }
};
const zero = (): Own => [0, 0, 0];
function growNeck(): MeshData {
  const out = new Mesher();
  const rings: Ring[] = [];
  const n = 40;
  const [p, q] = [zero(), zero()];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    bezier(p, NECK.base, NECK.head, [0, 0, 1], t);
    bezier(q, NECK.base, NECK.head, [0, 0, 1], t + 0.01);
    // Folds, deep where it comes out from under the shell.
    const fold = 1 + 0.055 * (1 - t * 0.6) * Math.sin(i * 1.9) + 0.03 * Math.sin(i * 0.8);
    const r =
      (4.9 - 2.3 * smooth(0, 0.8, t) + 0.3 * smooth(0.8, 0.92, t) - 1.5 * smooth(0.92, 1, t)) *
      fold;
    rings.push({ at: [...p] as V3, way: [q[0] - p[0], q[1] - p[1], q[2] - p[2]], wide: r * 1.04, up: r * 0.92, down: r * 1.08 }); // prettier-ignore
  }
  loft(out, rings, 26, 0.03);
  return outsideOut(out.build(80), [0, -3, 34]);
}

export function ball(m: Mesher, at: V3, r: number, squash: V3 = [1, 1, 1], sides = 18): void {
  const steps = Math.max(5, Math.round(sides * 0.6));
  m.grid(
    Array.from({ length: steps + 1 }, (_, i) => {
      const b = -Math.PI / 2 + (i / steps) * Math.PI;
      const c = Math.max(0.01, Math.cos(b));
      return Array.from({ length: sides }, (__, k): V3 => {
        const a = (k / sides) * Math.PI * 2;
        return [at[0] + Math.sin(a) * c * r * squash[0], at[1] + Math.sin(b) * r * squash[1], at[2] + Math.cos(a) * c * r * squash[2]]; // prettier-ignore
      });
    }),
    true,
  );
}

const ring = (z: number, y: number, wide: number, up: number, down: number, square = 2.3): Ring => ({ at: [0, y, z], way: [0, 0, 1], wide, up, down, square }); // prettier-ignore
/** z from the joint of the neck to the tip of the beak. */
function headModel(kit: Kit, hide: MaterialId): { head: Model; jaw: Model; lid: Model } {
  const horn = kit.of("wood", 0x8a7a52, { tiling: 0.3 });
  const dark = kit.plain(0x1a0f0c, 0.8);
  const head = new Model();
  loft(
    head.round(hide),
    finer(
      [
        ring(-2.6, 0, 1.6, 1.6, 1.4),
        ring(-1.8, 0.1, 2.7, 2.5, 2.3),
        ring(0.6, 0.3, 3.1, 2.7, 2.3),
        ring(3.2, 0.4, 3.35, 2.85, 1.6),
        ring(5.6, 0.35, 3.05, 2.6, 1.25),
        ring(7.8, 0.1, 2.35, 1.95, 0.95),
        ring(9.2, -0.1, 1.6, 1.25, 0.9),
        ring(9.9, -0.3, 0.8, 0.55, 0.75),
        ring(10.1, -0.4, 0.05, 0.05, 0.05),
      ],
      4,
    ),
    30,
    0.03,
  );
  // The beak: a blunt horn lip with a small hook in the middle.
  loft(
    head.round(horn),
    finer(
      [
        ring(7.2, -0.35, 2.44, 0.55, 0.62, 2.6),
        ring(8.6, -0.45, 1.98, 0.8, 0.75, 2.5),
        ring(9.6, -0.5, 1.25, 0.72, 0.95, 2.4),
        ring(10.25, -0.65, 0.5, 0.36, 0.85),
        ring(10.4, -0.8, 0.02, 0.02, 0.02),
      ],
      3,
    ),
    26,
  );
  const jaw = new Model();
  loft(
    jaw.round(hide),
    finer(
      [
        ring(-3, 0.9, 0.9, 0.3, 0.4),
        ring(-1.8, 0.5, 1.7, 0.4, 0.9),
        ring(-0.4, 0.15, 2.2, 0.5, 1.25),
        ring(1.6, 0, 2.7, 0.5, 1.3),
        ring(4.4, 0, 2.62, 0.35, 1.15),
        ring(7, 0.05, 1.95, 0.3, 0.95),
        ring(8.7, 0.1, 1.05, 0.3, 0.7),
        ring(9.3, 0.15, 0.05, 0.05, 0.05),
      ],
      4,
    ),
    26,
    0.03,
  );
  loft(jaw.round(dark), [ring(1.6, 0.42, 2.3, 0.14, 0.1), ring(6.5, 0.3, 1.8, 0.14, 0.1), ring(8.4, 0.3, 0.6, 0.1, 0.1)], 14); // prettier-ignore
  const white = kit.plain(0x2b2116, 0.18);
  const iris = kit.plain(0x8a5a20, 0.2);
  const pupil = kit.plain(0x060404, 0.06);
  for (const s of [-1, 1]) {
    // Deep sockets, a brow above.
    const eye: V3 = [s * 2.5, 1.35, 4.55];
    ball(head.round(white), eye, 0.98);
    // Smaller balls, pushed out to where she looks: rings of colour on the first.
    const look: V3 = [s * 0.8, 0.12, 0.58];
    const out = (d: number): V3 => [
      eye[0] + look[0] * d,
      eye[1] + look[1] * d,
      eye[2] + look[2] * d,
    ];
    ball(head.round(iris), out(0.3), 0.8);
    ball(head.round(pupil), out(0.5), 0.655);
    // Two small lights, so that she looks at somebody.
    ball(
      head.round(kit.glow(0xffffff, 0.6)),
      [eye[0] + s * 0.92, eye[1] + 0.52, eye[2] + 0.92],
      0.1,
      [1, 1, 1],
      7,
    );
    ball(
      head.round(kit.glow(0xffffff, 0.4)),
      [eye[0] + s * 1.06, eye[1] - 0.1, eye[2] + 0.42],
      0.07,
      [1, 1, 1],
      6,
    );
    ball(head.round(pupil), [s * 0.52, 0.42, 9.72], 0.2, [1, 0.7, 0.7], 8);
    const brow: V3[] = [
      [s * 2.1, 1.7, 2.5],
      [s * 2.85, 2.2, 3.5],
      [s * 3.02, 2.42, 4.7],
      [s * 2.5, 2.2, 5.9],
      [s * 1.85, 1.6, 6.8],
    ];
    head.round(hide).pipe(brow, 0.42, 9);
    const bag: V3[] = [
      [s * 2.75, 0.9, 3.4],
      [s * 3.18, 0.42, 4.4],
      [s * 2.8, 0.55, 5.6],
    ];
    head.round(hide).pipe(bag, 0.32, 8);
  }
  // Moss, where nobody can scratch.
  const moss = head.round(kit.of("moss", 0xffffff));
  ball(moss, [0.4, 2.7, 0.9], 1.5, [1.15, 0.38, 1.4]);
  ball(moss, [-0.9, 2.55, -0.6], 1.2, [1, 0.45, 1]);
  const lid = new Model();
  const rows = Array.from({ length: 8 }, (_, i) => {
    const b = 0.02 + (i / 7) * (Math.PI - 0.04);
    return Array.from({ length: 13 }, (__, k): V3 => {
      // Half a ball around x: from ahead over the top to behind.
      const a = (k / 12) * Math.PI;
      return [Math.cos(b) * 1.12, Math.sin(b) * Math.sin(a) * 1.12, Math.sin(b) * Math.cos(a) * 1.12]; // prettier-ignore
    });
  });
  lid.round(hide).grid(rows);
  lid.round(hide).grid(rows.map((r) => r.map(([x, y, z]): V3 => [x * 0.97, y * 0.97, z * 0.97])).toReversed()); // prettier-ignore
  return { head, jaw, lid };
}

export type Mood = "walk" | "rest" | "graze" | "drink" | "sleep" | "look";
export interface Gait {
  /** Where the middle of her is after so many metres of way, and which way she looks. */
  at(metres: number, out: { x: number; z: number; yaw: number }): void;
  ground(x: number, z: number): number;
}
export interface Tortoise {
  /** World places of the soles, and 1 in the step in which one is put down. */
  readonly feet: Float32Array;
  readonly landed: Uint8Array;
  /** From the head's own metres to the world. */
  readonly head: Mat;
  /** Her middle, at ground level. */
  readonly middle: { x: number; y: number; z: number; yaw: number };
  /** `cut`: she is somewhere else at once. */
  update(dt: number, time: number, gait: Gait, metres: number, lean: number, mood: Mood, cut: boolean): void; // prettier-ignore
}

export async function createTortoise(kit: Kit): Promise<Tortoise> {
  const { engine } = kit;
  const hide = kit.of("hide", 0xffffff, { baseColor: [0.86, 0.83, 0.66] });
  const horn = kit.drawn("scute", 0xffffff);
  const shell = new Model();
  shell.add(horn, await growTop(kit.lean ? 96 : 160));
  shell.add(horn, growSkirt());
  kit.place(shell);

  const nail = new Model();
  const claw = nail.round(kit.of("wood", 0x9a8a63, { tiling: 0.4 }));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const claws = (r: number, y: number, dip: number, wide: number, up: number): Ring => ({ at: [s * r, y, c * r * 0.97], way: [s, dip, c], wide, up }); // prettier-ignore
    loft(claw, [claws(3.1, 1.15, -0.4, 0.62, 0.62), claws(3.9, 0.75, -0.55, 0.6, 0.55), claws(4.5, 0.12, -0.8, 0.3, 0.2), claws(4.55, 0.02, -0.8, 0.02, 0.02)], 10); // prettier-ignore
  }
  const nails = kit.mover(nail, 4, true, "land");
  const legs = LEGS.map((plan): Character =>
    engine.addCharacter(
      engine.addSkin(
        skin(growLeg(plan), 3, (_x, y, _z, w) => {
          const t = smooth(-3.2, -10.6, y);
          // Thigh, shin, foot.
          w[0] = Math.max(0, 1 - t * 2);
          w[2] = Math.max(0, t * 2 - 1);
          w[1] = 1 - w[0] - w[2];
        }),
      ),
      hide,
    ),
  );
  const neck = engine.addCharacter(
    engine.addSkin(
      skin(growNeck(), BONES, (_x, _y, z, w) => {
        const t = Math.min(BONES - 1.001, Math.max(0, ((z - NECK.base[2]) / (NECK.head[2] - NECK.base[2])) * (BONES - 1))); // prettier-ignore
        const i = Math.floor(t);
        w[i] = 1 - (t - i);
        w[i + 1] = t - i;
      }),
    ),
    hide,
  );
  const { head: headShape, jaw: jawShape, lid: lidShape } = headModel(kit, hide);
  const headSlot = kit.mover(headShape, 1, true, "land");
  const jawSlot = kit.mover(jawShape, 1, true, "land");
  const lids = kit.mover(lidShape, 2, true, "land");
  const tail = new Model();
  loft(
    tail.round(hide),
    finer(
      [
        { at: [0, 0, 2], way: [0, 0, -1], wide: 1.9, up: 1.6 },
        { at: [0, -0.4, -2], way: [0, -0.3, -1], wide: 1.4, up: 1.2 },
        { at: [0, -2, -5.5], way: [0, -0.7, -1], wide: 0.75, up: 0.7 },
        { at: [0, -3.6, -7.2], way: [0, -0.9, -1], wide: 0.05, up: 0.05 },
      ],
      4,
    ),
    14,
    0.05,
  );
  const tailSlot = kit.mover(tail);

  // Rest frames of the neck, turned round, for its bones.
  const rest = Array.from({ length: BONES }, () => unitMat());
  const back = Array.from({ length: BONES }, () => unitMat());
  const [p, q] = [zero(), zero()];
  const frames = (into: readonly Mat[], base: V3, head: V3, way: V3): void => {
    for (let i = 0; i < BONES; i++) {
      const t = i / (BONES - 1);
      bezier(p, base, head, way, t);
      bezier(q, base, head, way, t + 0.02);
      const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      compose(into[i]!, 0, p[0], p[1], p[2], Math.atan2(x, z), -Math.atan2(y, Math.hypot(x, z)));
    }
  };
  frames(rest, NECK.base, NECK.head, [0, 0, 1]);
  for (let i = 0; i < BONES; i++) {
    const [m, b] = [rest[i]!, back[i]!];
    // Turned only: the transpose, and the place taken back.
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) b[c * 4 + r] = m[r * 4 + c]!;
    for (let r = 0; r < 3; r++) b[12 + r] = -(b[r]! * m[12]! + b[4 + r]! * m[13]! + b[8 + r]! * m[14]!); // prettier-ignore
  }
  const live = Array.from({ length: BONES }, () => unitMat());
  const [bone, part] = [unitMat(), unitMat()];
  const spot = { x: 0, z: 0, yaw: 0 };
  const other = { x: 0, z: 0, yaw: 0 };
  const feet = new Float32Array(12);
  const landed = new Uint8Array(4);
  const step = new Int32Array(4).fill(-1e9);
  const headAt = unitMat();
  const middle = { x: 0, y: 0, z: 0, yaw: 0 };
  // What her head is about, followed slowly.
  const face = { x: 0, y: 2.5, z: 47, pitch: 0, yaw: 0, jaw: 0, lid: 0.2 };
  const want = { ...face };
  const aim = (
    x: number,
    y: number,
    z: number,
    pitch: number,
    yaw: number,
    jaw: number,
    lid: number,
  ): void => {
    // prettier-ignore
    want.x = x;
    want.y = y;
    want.z = z;
    want.pitch = pitch;
    want.yaw = yaw;
    want.jaw = jaw;
    want.lid = lid;
  };
  const [way, joint] = [zero(), zero()];
  let [blink, blinks, high, tilt, sink] = [3, 0, 0, 0, 0];

  return {
    feet,
    landed,
    head: headAt,
    middle,
    update(dt, time, gait, metres, lean, mood, cut) {
      gait.at(metres, spot);
      // Feet first: they are where they were put.
      let sum = 0;
      for (let i = 0; i < 4; i++) {
        const leg = LEGS[i]!;
        const u = metres / STRIDE + leg.phase;
        const n = Math.floor(u);
        const f = u - n;
        landed[i] = 0;
        if (step[i] !== n && f < DUTY) {
          landed[i] = cut ? 0 : 1;
          step[i] = n;
        }
        const swing = Math.max(0, (f - DUTY) / (1 - DUTY));
        const go = swing * swing * (3 - 2 * swing);
        for (let k = 0; k < 2; k++) {
          // The middle of a stand is where it hangs straight down.
          gait.at((n + k - leg.phase + DUTY / 2) * STRIDE, other);
          const [s, c] = [Math.sin(other.yaw), Math.cos(other.yaw)];
          const to = k ? q : p;
          to[0] = other.x + c * leg.x + s * leg.z;
          to[2] = other.z - s * leg.x + c * leg.z;
          to[1] = gait.ground(to[0], to[2]);
        }
        const y = p[1] + (q[1] - p[1]) * go;
        feet[i * 3] = p[0] + (q[0] - p[0]) * go;
        feet[i * 3 + 1] = y + 2.3 * Math.sin(Math.PI * swing);
        feet[i * 3 + 2] = p[2] + (q[2] - p[2]) * go;
        sum += y;
      }
      const ground = sum / 4;
      const low = mood === "sleep" ? -2.6 : 0;
      if (cut) [high, tilt, sink] = [ground, lean, low];
      high += (ground - high) * Math.min(1, dt * 1.6);
      tilt += (lean - tilt) * Math.min(1, dt * 0.5);
      sink += (low - sink) * Math.min(1, dt * 0.5);
      // Over whichever foot is in the air she sinks a little and leans away from it.
      const w = (metres / STRIDE) * Math.PI * 2;
      const breath = Math.sin(time * 0.62);
      const y = high + STAND + 0.16 * Math.sin(w * 2 + 0.6) + 0.07 * breath + sink;
      const roll = 0.017 * Math.sin(w + 0.9) - tilt * 0.022;
      const pitch = 0.009 * Math.sin(w * 2 + 2.1);
      middle.x = spot.x;
      middle.y = high;
      middle.z = spot.z;
      middle.yaw = spot.yaw;
      compose(kit.shell, 0, spot.x, y, spot.z, spot.yaw + 0.008 * Math.sin(w + 2), pitch, roll);

      for (let i = 0; i < 4; i++) {
        const leg = LEGS[i]!;
        const m = legs[i]!.matrices;
        m.set(kit.shell, 0);
        const u = metres / STRIDE + leg.phase;
        const swing = Math.max(0, (u - Math.floor(u) - DUTY) / (1 - DUTY));
        const bend = Math.sin(Math.PI * swing) * (leg.front ? 0.34 : 0.26);
        const [x, h, z] = [feet[i * 3]!, feet[i * 3 + 1]!, feet[i * 3 + 2]!];
        compose(bone, 0, x, h, z, spot.yaw + leg.side * (leg.front ? 0.12 : 0.3), bend, 0, leg.front ? 1 : 0.94); // prettier-ignore
        kit.set(nails + i, bone);
        compose(bone, 0, x, h, z, spot.yaw, bend);
        // From where the sole rests in her own metres.
        for (let r = 0; r < 3; r++)
          bone[12 + r] = bone[12 + r]! - (bone[r]! * leg.x - bone[4 + r]! * STAND + bone[8 + r]! * leg.z); // prettier-ignore
        m.set(bone, 32);
        // The shin is between the two, and gives way outwards when the leg is short.
        for (let k = 0; k < 16; k++) m[16 + k] = 0.5 * (kit.shell[k]! + bone[k]!);
        const short = Math.max(0, h + STAND - y + 0.4) * 0.35;
        m[28] = m[28]! + Math.cos(spot.yaw) * leg.side * short;
        m[30] = m[30]! - Math.sin(spot.yaw) * leg.side * short;
      }

      const slow = Math.sin(time * 0.11) + 0.6 * Math.sin(time * 0.27 + 2);
      if (mood === "graze") aim(5 * Math.sin(time * 0.13), -9.4, 45, 0.75, 0.2 * slow, 0.13 + 0.13 * Math.sin(time * 3.1), 0.4); // prettier-ignore
      else if (mood === "drink") aim(0, 3.4, 41, 0.35, 0, 0.12 + 0.1 * Math.sin(time * 4), 0.35);
      else if (mood === "sleep") aim(0, -8.2 - low, 43.5, 0.12, 0, 0, 1);
      else if (mood === "look") aim(4.5, 5.6, 43, 0.12, 2.2, 0, 0.12);
      else if (mood === "rest") aim(1.6 * slow, 1.6, 46, 0.06, 0.3 * slow, 0, 0.45);
      else aim(1.1 * slow, 2.7 + 0.45 * Math.sin(w * 2), 47 + 0.7 * Math.sin(w * 2 + 1), 0.05 + 0.04 * Math.sin(w * 2), 0.2 * slow, 0, 0.22); // prettier-ignore
      const k = cut ? 1 : Math.min(1, dt * 0.9);
      face.x += (want.x - face.x) * k;
      face.y += (want.y - face.y) * k;
      face.z += (want.z - face.z) * k;
      face.pitch += (want.pitch - face.pitch) * k;
      face.yaw += (want.yaw - face.yaw) * k;
      const quick = cut ? 1 : Math.min(1, dt * 9);
      face.jaw += (want.jaw - face.jaw) * quick;
      blink -= dt;
      if (blink < 0) {
        blinks = 1;
        blink = 3 + 5 * Math.abs(Math.sin(time * 7.7));
      }
      blinks = Math.max(0, blinks - dt * 1.7);
      face.lid += (Math.max(want.lid, Math.sin(Math.PI * blinks)) - face.lid) * quick;

      way[0] = Math.sin(face.yaw) * Math.cos(face.pitch);
      way[1] = -Math.sin(face.pitch);
      way[2] = Math.cos(face.yaw) * Math.cos(face.pitch);
      joint[0] = face.x;
      joint[1] = face.y;
      joint[2] = face.z;
      frames(live, NECK.base, joint, way);
      for (let i = 0; i < BONES; i++) {
        multiply(bone, 0, live[i]!, back[i]!, 0);
        multiply(neck.matrices, i * 16, kit.shell, bone, 0);
      }
      compose(bone, 0, face.x, face.y, face.z, face.yaw, face.pitch);
      multiply(headAt, 0, kit.shell, bone, 0);
      kit.set(headSlot, headAt);
      compose(bone, 0, 0, -1.15, 0.4, 0, face.jaw);
      multiply(part, 0, headAt, bone, 0);
      kit.set(jawSlot, part);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        // Open it lies behind the brow, shut it is turned to the front.
        compose(bone, 0, s * 2.5, 1.35, 4.55, s * 0.95, -1.15 + 1.75 * face.lid);
        multiply(part, 0, headAt, bone, 0);
        kit.set(lids + i, part);
      }
      kit.put(tailSlot, 0, -2.6, -35.2, 0.12 * Math.sin(w + 1) + 0.05 * Math.sin(time * 0.5));
    },
  };
}
