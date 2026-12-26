/**
 * The three on the podium: their overalls and helmets as skinned meshes, and what they do as a function of the
 * seconds into the ceremony. A driver's own space: feet at the origin, looking along -Z, +X to the right.
 */
import type { MeshData } from "@vektor/engine";
import {
  apply,
  ARM,
  AVERAGE,
  bone,
  BONES,
  bump,
  chain,
  clamp,
  createRig,
  curve,
  FINGERS,
  folds,
  FOOT,
  frame,
  Hand,
  HAND,
  mix,
  Mould,
  multiply,
  noise,
  P,
  type P3,
  type Pose,
  type Pull,
  ramp,
  restPose,
  type Sheet,
  type Skinned,
  solve,
  standing,
  toMatrices,
  turnTo,
} from "@vektor/people";
import { inside, ISLAND } from "../cars/atlas";
import { helmet } from "../cars/driver";

const HEIGHT = 1.75;
const K = HEIGHT / 1.7;
const BUILD = { ...AVERAGE, height: HEIGHT, shoulders: 1.05, weight: 1.02 };
export const REST = restPose(BUILD);

/** What a driver is made of, one mesh and material each. */
export const ROLES = ["main", "side", "trim", "dark", "glove", "shoe", "sole", "visor"] as const;
export type Role = (typeof ROLES)[number];

export interface Moulded {
  skins: Record<Role, Skinned>;
  /** What carries the picture: the helmet's paint, which follows the head, and the badges, on the chest. */
  helmet: MeshData;
  badges: MeshData;
}
export const CARRIES = { helmet: bone("head"), badges: bone("chest") } as const;

/** A driver's picture: the helmet's paint and the badges of the overalls. Left, top, width, height in texels. */
export const PICTURE = [512, 256] as const;
export const AREAS = {
  helmet: [0, 0, 304, 232],
  chest: [308, 4, 200, 60],
  back: [308, 72, 200, 150],
} as const;
const uvIn = (area: readonly number[], a: number, b: number): [number, number] => [
  (area[0]! + a * area[2]!) / PICTURE[0],
  (area[1]! + b * area[3]!) / PICTURE[1],
];

/** Where the helmet's own origin, its neck, lies. */
const NECK_AT = REST[bone("head") * 3 + 1]! - 0.028;
const HEAD_Z = REST[bone("head") * 3 + 2]! - 0.002;

/** Trunk: height, half breadth, depth in front, depth behind. Heights of a body of 1.70 m. */
const TRUNK = curve([
  [0.82, 0.155, 0.098, 0.11],
  [0.9, 0.17, 0.104, 0.122],
  [0.98, 0.155, 0.098, 0.106],
  [1.06, 0.135, 0.09, 0.086],
  [1.16, 0.142, 0.1, 0.092],
  [1.26, 0.162, 0.118, 0.106],
  [1.34, 0.174, 0.108, 0.112],
  [1.39, 0.172, 0.084, 0.098],
  [1.425, 0.13, 0.066, 0.078],
  [1.455, 0.062, 0.056, 0.056],
  [1.5, 0.055, 0.054, 0.054],
]);
const spine = (y: number): number =>
  0.012 * ramp(0.95, 1.3, y) + 0.012 * ramp(1.3, 1.45, y) - 0.008 * bump(y - 1.05, 0.1);
/** A point of the trunk at an angle from the front to the right, `off` metres outside it. */
function trunk(y: number, a: number, off: number, out: P3): void {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const x = TRUNK(y, 1) * mix(1, BUILD.shoulders, ramp(0.95, 1.25, y)) + off;
  const z = (c > 0 ? TRUNK(y, 2) : TRUNK(y, 3)) + off;
  const n = 2.35;
  const r = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
  out[0] = s * r * x * K;
  out[1] = y * K;
  out[2] = (-c * r * z + spine(y)) * K;
}

const id = (name: string): number => bone(name);
const [HIPS, SPINE, CHEST, NECK, HEAD] = ["hips", "spine", "chest", "neck", "head"].map(id) as [
  number,
  number,
  number,
  number,
  number,
];
function trunkPull(y: number, x: number): Pull {
  const w = chain(y, [HIPS, SPINE, CHEST, NECK], [0, 1.02, 1.15, 1.45], [0, 0.07, 0.07, 0.03]);
  const side = Math.abs(x) / K;
  const cap = ramp(0.07, 0.17, side) * ramp(1.24, 1.39, y);
  const s = x < 0 ? "L" : "R";
  for (const p of w) p[1] *= 1 - cap * 0.75;
  w.push([id(`clav${s}`), cap * 0.5], [id(`arm${s}`), cap * 0.25 * ramp(0.13, 0.19, side)]);
  return w;
}

/** Along the arm from the shoulder: half breadth and half depth of the sleeve. */
const LIMB = curve([
  [-0.05, 0.04, 0.046],
  [0.0, 0.054, 0.06],
  [0.07, 0.053, 0.058],
  [0.17, 0.047, 0.051],
  [0.27, 0.042, 0.045],
  [0.33, 0.043, 0.045],
  [0.43, 0.035, 0.037],
  [0.52, 0.028, 0.032],
  [0.56, 0.028, 0.032],
]);
/** Around the arm `s` metres from the shoulder; `a` from the outside to the front. */
function arm(side: number, s: number, a: number, off: number, out: P3): void {
  const across = (LIMB(s, 1) + off) * Math.cos(a);
  const along = (LIMB(s, 2) + off) * Math.sin(a);
  let x = 0.158 * BUILD.shoulders;
  let y = 1.372;
  let dx: number = ARM[0];
  let dy: number = ARM[1];
  if (s >= 0.04) {
    x += dx * s;
    y += dy * s;
  } else {
    // Over the shoulder the way turns in towards the neck.
    x += dx * 0.04;
    y += dy * 0.04;
    for (let i = 0; i < 6; i++) {
      const at = 0.04 + ((s - 0.04) * (i + 1)) / 6;
      const down = mix(0.12, Math.asin(-ARM[1]), ramp(-0.05, 0.04, at));
      dx = Math.cos(down);
      dy = -Math.sin(down);
      x += (dx * (s - 0.04)) / 6;
      y += (dy * (s - 0.04)) / 6;
    }
  }
  out[0] = side * (x - dy * across) * K;
  out[1] = (y + dx * across) * K;
  out[2] = (0.01 - along) * K;
}
function armPull(e: string, s: number): Pull {
  const bones = ["clav", "arm", "fore", "twist"].map((n) => id(n + e));
  return chain(s, bones, [0, 0.015, 0.28, 0.4], [0, 0.055, 0.045, 0.06]);
}

/** Down the leg: height, half breadth, front, back of the leg of the overalls. */
const LEG = curve([
  [0.02, 0.043, 0.044, 0.048],
  [0.1, 0.044, 0.046, 0.05],
  [0.2, 0.051, 0.05, 0.062],
  [0.34, 0.061, 0.056, 0.074],
  [0.45, 0.06, 0.063, 0.06],
  [0.5, 0.063, 0.066, 0.062],
  [0.62, 0.072, 0.075, 0.073],
  [0.78, 0.084, 0.086, 0.09],
  [0.86, 0.087, 0.09, 0.102],
  [0.95, 0.086, 0.088, 0.1],
]);
function leg(side: number, y: number, a: number, off: number, out: P3): void {
  const x = 0.088 * (1 + 0.05 * ramp(0.88, 0.1, y));
  const mid = 0.005 - 0.013 * bump(y - 0.485, 0.2) + 0.007 * ramp(0.4, 0.1, y);
  const s = Math.sin(a);
  out[0] = side * Math.max(0.003, x + Math.cos(a) * (LEG(y, 1) + off)) * K;
  out[1] = y * K;
  out[2] = (mid - s * ((s > 0 ? LEG(y, 2) : LEG(y, 3)) + off)) * K;
}

/** Along the shoe from the heel (0) to the toes (1): half breadth, height of the upper. */
const SHOE = curve([
  [0, 0.014, 0.06],
  [0.06, 0.031, 0.085],
  [0.16, 0.038, 0.115],
  [0.3, 0.038, 0.12],
  [0.45, 0.038, 0.092],
  [0.6, 0.043, 0.068],
  [0.74, 0.047, 0.055],
  [0.87, 0.042, 0.045],
  [0.96, 0.028, 0.035],
  [1, 0.008, 0.022],
]);
const HEEL = 0.07;
const LENGTH = 0.27;

/** A sheet shared out among materials by the middle of each cell; normals run on across their borders. */
function zones(
  into: Record<Role, Mould>,
  roles: readonly Role[],
  sheet: Sheet,
  zone: (u: number, v: number) => Role,
): void {
  for (const role of roles) into[role].sheet({ ...sheet, hole: (u, v) => zone(u, v) !== role });
}

/** Height of the trunk's rows, from the collar down to the seat. */
const bodyY = (v: number): number => mix(1.46, 0.8, v);

/** The trunk of the overalls: the body's, with folds and seams. */
const torso = (y: number, a: number, more: number, out: P3): void => {
  let off = 0.017 + more;
  off -= 0.006 * bump(y - 1.02, 0.05);
  const side = Math.sin(a);
  // Folds: above the belt, from the armpits and across the small of the back.
  off += 0.013 * bump(y - 1.1, 0.06) * (folds(noise(a * 1.4, y * 34, 5)) - 0.4);
  off += 0.008 * ramp(1.34, 1.2, y) * noise(side * 5 + (y - 1.1) * 8 * Math.sign(side), y * 5, 7);
  off += 0.006 * bump(y - 0.95, 0.05) * noise(a * 5, y * 30, 9);
  // Seams, pressed in.
  off -= 0.0032 * bump(Math.abs(Math.abs(side) - 0.86), 0.025) * ramp(1.36, 1.3, y);
  off -= 0.0028 * bump(y - 1.362, 0.006);
  trunk(Math.max(y, 0.86), a, off, out);
  out[1] = y * K;
  // Closes between the legs.
  const low = ramp(0.89, 0.8, y);
  out[0] *= 1 - 0.55 * low;
  out[2] *= 1 - 0.3 * low;
};

/** A band around the neck. */
const ring =
  (top: number, low: number, r0: number, r1: number, open = 0) =>
  (u: number, v: number, out: P3): void => {
    const a = mix(open, Math.PI * 2 - open, u);
    const r = mix(r0, r1, v);
    out[0] = Math.sin(a) * r * 1.05 * K;
    out[1] = (mix(top, low, v) - 0.012 * Math.max(0, Math.cos(a))) * K;
    out[2] = (0.014 - Math.cos(a) * r) * K;
  };

/** Down the sleeve from the shoulder, and down the leg, by a sheet's v. */
const along = (v: number): number => mix(-0.06, 0.505, v);
const high = (v: number): number => mix(0.95, 0.075, v);

function moved(mesh: MeshData, uv: (u: number, v: number) => [number, number]): MeshData {
  const vertices = mesh.vertices.slice();
  for (let i = 0; i < vertices.length; i += 8) {
    vertices[i + 1]! += NECK_AT;
    vertices[i + 2]! += HEAD_Z;
    vertices.set(uv(vertices[i + 6]!, vertices[i + 7]!), i + 6);
  }
  return { vertices, indices: mesh.indices };
}

/** Only the vertices that a triangle uses: sheets of three materials each bring all of theirs. */
export function used({ mesh, joints, weights }: Skinned): Skinned {
  const floats = 8;
  const count = mesh.vertices.length / floats;
  const at = new Int32Array(count).fill(-1);
  let n = 0;
  const indices = mesh.indices.map((i) => (at[i]! < 0 ? (at[i] = n++) : at[i]!));
  const out = {
    mesh: { ...mesh, vertices: new Float32Array(n * floats), indices },
    joints: new Uint8Array(n * 4),
    weights: new Uint8Array(n * 4),
  };
  for (let i = 0; i < count; i++) {
    const to = at[i]!;
    if (to < 0) continue;
    out.mesh.vertices.set(mesh.vertices.subarray(i * floats, (i + 1) * floats), to * floats);
    out.joints.set(joints.subarray(i * 4, i * 4 + 4), to * 4);
    out.weights.set(weights.subarray(i * 4, i * 4 + 4), to * 4);
  }
  return out;
}

/** All meshes of a driver. `fine`: 1 for the close view. */
export function mouldDriver(fine = 1): Moulded {
  const cells = (n: number): number => Math.max(6, Math.round(n * fine));
  const cloth = new Set<Role>(["main", "side", "trim", "dark", "glove", "shoe", "sole"]);
  const m = Object.fromEntries(ROLES.map((r) => [r, new Mould(cloth.has(r) ? 0.06 : 1)])) as Record<
    Role,
    Mould
  >;
  const badges = new Mould(1);

  // Trunk, from the neck to the seat.
  zones(
    m,
    ["main", "side", "trim"],
    {
      nu: cells(112),
      nv: cells(96),
      closed: true,
      at: (u, v, out) => torso(bodyY(v), u * Math.PI * 2, 0, out),
      pull: (_u, v, p) => (bodyY(v) < 0.98 ? [[HIPS, 1]] : trunkPull(bodyY(v), p[0])),
    },
    (u, v) => {
      const y = bodyY(v);
      const side = Math.abs(Math.sin(u * Math.PI * 2));
      if (y > 1.362) return "side";
      if (y > 1.348) return "trim";
      if (y < 0.95) return "main";
      return side > 0.89 ? "side" : side > 0.84 ? "trim" : "main";
    },
  );
  /** A patch a little outside the trunk. */
  const patch = (
    into: Mould,
    y0: number,
    y1: number,
    a0: number,
    a1: number,
    off: number,
    uv?: (u: number, v: number) => [number, number],
  ): void =>
    into.sheet({
      nu: cells(16),
      nv: cells(10),
      at: (u, v, out) => torso(mix(y1, y0, v), mix(a0, a1, u), off, out),
      pull: (_u, v, p) => trunkPull(mix(y1, y0, v), p[0]),
      ...(uv && { uv }),
    });
  // The zip and its flap.
  patch(m.dark, 1.04, 1.445, -0.02, 0.02, 0.004);
  patch(m.trim, 1.425, 1.445, -0.035, 0.035, 0.007);
  // Badges: angles run to the right, seen from the front to the left.
  patch(badges, 1.235, 1.3, -0.62, 0.62, 0.006, (u, v) => uvIn(AREAS.chest, 1 - u, v));
  patch(badges, 1.2, 1.33, Math.PI - 0.62, Math.PI + 0.62, 0.006, (u, v) =>
    uvIn(AREAS.back, 1 - u, v),
  );
  // Belt and buckle.
  m.dark.sheet({
    nu: cells(72),
    nv: 4,
    closed: true,
    at: (u, v, out) =>
      torso(1.045 - v * 0.052, u * Math.PI * 2, 0.008 + 0.004 * Math.sin(v * Math.PI), out),
    pull: (_u, _v, p) => trunkPull(p[1] / K, 0),
  });
  patch(m.trim, 1.0, 1.038, -0.2, 0.2, 0.016);
  // Collar, standing, and the neck under the helmet.
  m.side.sheet({
    nu: cells(48),
    nv: 6,
    at: ring(1.512, 1.44, 0.06, 0.082, 0.05),
    pull: (_u, v) => [
      [NECK, 1 - v],
      [CHEST, v],
    ],
    thick: 0.006,
    rim: ["u0", "u1", "v0"],
  });
  m.dark.sheet({
    nu: cells(28),
    nv: 8,
    closed: true,
    at: ring(1.57, 1.42, 0.052, 0.056),
    pull: (_u, v) => chain(1.57 - 0.15 * v, [NECK, HEAD], [0, 1.53], [0, 0.04]),
  });

  for (const side of [-1, 1]) {
    const e = side < 0 ? "L" : "R";
    // Sleeves, with a stripe down the outside.
    zones(
      m,
      ["main", "side", "trim"],
      {
        nu: cells(40),
        nv: cells(84),
        closed: true,
        flip: side > 0,
        at(u, v, out) {
          const s = along(v);
          const a = u * Math.PI * 2;
          const elbow = bump(s - 0.28, 0.07);
          const wrist = ramp(0.38, 0.49, s);
          const ringed = folds(noise(a * 0.6 + s * 6, s * 36 + 1.6 * Math.cos(a), 11 + side));
          const spiral = noise(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3 + s * 13, 13 + side);
          let d = 0.019 * (ringed - 0.35) * (0.2 + elbow * (0.6 - 0.4 * Math.sin(a)) + wrist * 0.7);
          d += 0.008 * spiral * ramp(0.03, 0.13, s);
          const cap = ramp(0.03, -0.06, s);
          let off = 0.012 * (1 - 0.5 * cap) + d * (1 - cap) - 0.022 * cap * cap;
          if (s > 0.465) off += 0.004;
          arm(side, s, a, off, out);
        },
        pull: (_u, v) => armPull(e, along(v)),
        thick: 0.004,
        rim: ["v1"],
      },
      (u, v) => {
        if (along(v) > 0.465) return "side";
        const out = Math.cos(u * Math.PI * 2);
        return out > 0.78 ? "side" : out > 0.66 ? "trim" : "main";
      },
    );
    // Legs, with the same stripe.
    zones(
      m,
      ["main", "side", "trim"],
      {
        nu: cells(44),
        nv: cells(88),
        closed: true,
        flip: side > 0,
        at(u, v, out) {
          const y = high(v);
          const a = u * Math.PI * 2;
          const back = 0.5 - 0.5 * Math.sin(a);
          const ringed = folds(noise(a * 0.6, y * 28 + 1.8 * Math.cos(a), 17 + side)) - 0.35;
          const pulled = noise(Math.cos(a) * 1.4, y * 6 + Math.sin(a) * 1.4, 19 + side);
          const d =
            // Loose over the leg, gathered at the ankle.
            0.008 * ramp(0.09, 0.2, y) +
            0.016 * ringed * (0.12 + bump(y - 0.47, 0.07) * back + ramp(0.24, 0.1, y)) +
            0.009 * pulled * ramp(0.9, 0.7, y);
          leg(side, y, a, d - 0.008 * ramp(0.12, 0.08, y), out);
        },
        pull: (_u, v) =>
          chain(
            -high(v),
            [HIPS, id(`thigh${e}`), id(`shin${e}`), id(`foot${e}`)],
            [0, -0.875, -0.485, -0.09],
            [0, 0.07, 0.05, 0.025],
          ),
        thick: 0.003,
        rim: ["v1"],
      },
      (u, v) => {
        if (high(v) < 0.115) return "side";
        const out = Math.cos(u * Math.PI * 2);
        return out > 0.86 ? "side" : out > 0.76 ? "trim" : "main";
      },
    );
    mouldGlove(m.glove, side, cells);
    mouldShoe(m.shoe, m.sole, side, cells);
  }

  const { paint, visor } = helmet("helmetA", 0);
  const [u0, v0, w, h] = ISLAND.helmetA;
  const [a, b] = inside(ISLAND.helmetA, 0, 0);
  if (a !== u0 || b !== v0) throw new Error("the helmet's island has moved");
  const painted = moved(paint.build(), (u, v) => uvIn(AREAS.helmet, (u - u0) / w, (v - v0) / h));
  m.visor.add(
    moved(visor.build(), (u, v) => [u, v]),
    HEAD,
  );
  // The helmet's opening and its seal.
  m.dark.sheet({
    nu: cells(28),
    nv: 3,
    closed: true,
    flip: true,
    at(u, v, out) {
      const at = u * Math.PI * 2;
      out[0] = Math.sin(at) * 0.069 * v;
      out[1] = NECK_AT + 0.004 - 0.008 * Math.sin(v * Math.PI);
      out[2] = HEAD_Z - Math.cos(at) * 0.094 * v;
    },
    pull: () => [[HEAD, 1]],
  });
  return {
    skins: Object.fromEntries(ROLES.map((r) => [r, used(m[r].build())])) as Record<Role, Skinned>,
    helmet: painted,
    badges: badges.build().mesh,
  };
}

/** A gloved hand with five fingers, around the rest pose's bones. */
function mouldGlove(m: Mould, side: number, cells: (n: number) => number): void {
  const e = side < 0 ? "L" : "R";
  const hand = id(`hand${e}`);
  m.sheet({
    nu: cells(28),
    nv: cells(24),
    closed: true,
    flip: side > 0,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const s = mix(-0.06, 0.102, v);
      const t = s / 0.095;
      const wide = mix(0.03, 0.043, ramp(-0.05, 0.75, t));
      const deep = mix(0.024, 0.0145, ramp(0.1, 1, t));
      const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.22) ** 2));
      const c = Math.cos(a);
      const q = Math.sin(a);
      const ball = 0.009 * bump(t - 0.32, 0.28) * Math.max(0, q) * (c < 0 ? 1 : 0.3);
      const knuckle = c > 0 ? 0.0028 * bump(t - 0.94, 0.08) * (0.5 + 0.5 * Math.cos(q * 11)) : 0;
      const cuff = 0.005 * ramp(-0.1, -0.4, t) + 0.0015 * Math.sin(t * 42) * ramp(0.1, -0.1, t);
      const depth = c * (deep * (0.35 + 0.65 * end) + ball + cuff) + knuckle;
      const reach = 0.525 + s;
      out[0] = side * (0.158 * BUILD.shoulders + ARM[0] * reach - ARM[1] * depth) * K;
      out[1] = (1.372 + ARM[1] * reach + ARM[0] * depth) * K;
      out[2] = (0.01 - q * (wide * end + cuff) - 0.004 * t) * K;
    },
    pull(_u, v) {
      const w = ramp(-0.025, 0.02, mix(-0.06, 0.102, v));
      return [
        [id(`twist${e}`), 1 - w],
        [hand, w],
      ];
    },
    thick: 0.002,
    rim: ["v0"],
  });
  for (const f of FINGERS) {
    const [b1, b2] = [id(`${f}1${e}`), id(`${f}2${e}`)];
    const base = REST.subarray(b1 * 3, b1 * 3 + 3);
    const mid = REST.subarray(b2 * 3, b2 * 3 + 3);
    const d = [mid[0]! - base[0]!, mid[1]! - base[1]!, mid[2]! - base[2]!];
    const half = Math.hypot(...d);
    const [dx, dy, dz] = d.map((x) => x / half) as P3;
    const fat = (f === "thumb" ? 0.0122 : f === "little" ? 0.0092 : 0.0105) * K;
    // Out of the back of the hand, and across.
    const nx = -ARM[1] * side;
    const ny = ARM[0];
    const [cx, cy, cz] = [ny * dz, -nx * dz, nx * dy - ny * dx];
    m.sheet({
      nu: cells(12),
      nv: cells(16),
      closed: true,
      flip: true,
      at(u, v, out) {
        const a = u * Math.PI * 2;
        const t = mix(-0.18, 1, v);
        const s = t * half * 2;
        const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
        const joint = 1 + 0.08 * bump(t - 0.5, 0.07);
        const r = fat * mix(1.06, 0.82, clamp(t)) * joint * Math.max(tip, 0.02);
        const [c, q] = [Math.cos(a), Math.sin(a)];
        out[0] = base[0]! + dx * s + (nx * c + cx * q) * r;
        out[1] = base[1]! + dy * s + (ny * c + cy * q) * r;
        out[2] = base[2]! + dz * s + cz * q * r;
      },
      pull(_u, v) {
        const t = mix(-0.18, 1, v);
        const [h, w] = [ramp(-0.12, 0.1, t), ramp(0.4, 0.6, t)];
        return [
          [hand, 1 - h],
          [b1, h * (1 - w)],
          [b2, h * w],
        ];
      },
    });
  }
}

function mouldShoe(m: Mould, soles: Mould, side: number, cells: (n: number) => number): void {
  const e = side < 0 ? "L" : "R";
  const x0 = 0.094;
  const pull = (t: number): Pull => {
    const w = ramp(0.62, 0.8, t);
    return [
      [id(`foot${e}`), 1 - w],
      [id(`toe${e}`), w],
    ];
  };
  m.sheet({
    nu: cells(28),
    nv: cells(36),
    closed: true,
    flip: side > 0,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      const up = sa > 0 ? sa ** 0.85 : 0;
      const crease = 0.003 * bump(v - 0.64, 0.02) + 0.002 * bump(v - 0.7, 0.016);
      const seam = 0.0016 * ramp(0.79, 0.81, v) + 0.0014 * ramp(0.24, 0.22, v);
      const wide = SHOE(v, 1) * (sa > 0 ? 1 - 0.28 * sa ** 3 : 1) + seam;
      out[0] = side * (x0 + ca * wide) * K;
      out[1] = (0.014 + up * (SHOE(v, 2) - 0.012 - crease) + seam * up) * K;
      out[2] = (HEEL - v * LENGTH) * K;
    },
    pull: (_u, v) => pull(v),
  });
  soles.sheet({
    nu: cells(40),
    nv: 5,
    closed: true,
    flip: side > 0,
    at(u, v, out) {
      const a = u * Math.PI * 2;
      const t = 0.5 - 0.5 * Math.cos(a);
      const s = Math.sin(a) >= 0 ? 1 : -1;
      const half = (SHOE(clamp(t, 0.012, 0.988), 1) + 0.005) * Math.min(1, Math.abs(s) * 9);
      const middle = v < 0.1 || v > 0.9;
      const under = v > 0.5;
      const w = middle ? 0 : half * (under && v > 0.7 ? 0.93 : 1) * Math.abs(Math.sin(a)) ** 0.15;
      out[0] = side * (x0 + s * w) * K;
      out[1] = (under ? 0 : 0.02) * K;
      out[2] = (HEEL + 0.004 - t * (LENGTH + 0.008)) * K;
    },
    pull: (u) => pull(0.5 - 0.5 * Math.cos(u * Math.PI * 2)),
  });
}

/** 0 before `a`, 1 between, 0 after `b`, with soft ends of `soft` seconds. */
const during = (t: number, a: number, b: number, soft = 0.5): number =>
  ramp(a, a + soft, t) * ramp(b, b - soft, t);

/** The trophy's grips from its foot: to both sides, and up. */
export const GRIP = { across: 0.14, up: 0.15 } as const;
/** How far the trophy is lifted, 0 at the feet, 1 over the head. */
const lifted = (t: number): number => ramp(3.5, 4.7, t) - ramp(9, 10.1, t);
/** The trophy's foot in the winner's space, `t` seconds into the ceremony. */
export function trophyAt(t: number, out: Float32Array): void {
  const u = lifted(t);
  const up = ramp(0.9, 1, u);
  // Up in front of the body, past the helmet and over it.
  const v = 1 - u;
  out[0] = 0.015 * Math.sin(t * 2.3) * up;
  out[1] = 2 * v * u * 1.25 + u * u * 1.8 + 0.022 * Math.sin(t * 4.6) * up;
  out[2] = v * v * -0.42 + 2 * v * u * -0.6 + u * u * -0.17;
}

interface Manner {
  /** Which arm waves: 0 left, 1 right. */
  arm: 0 | 1;
  phase: number;
  /** When the first wave is, when the applause, and from when they wave again. */
  wave: readonly [number, number];
  clap: readonly [number, number] | null;
  again: number;
  /** Beats a second of the wave. */
  beat: number;
}
const MANNERS: readonly Manner[] = [
  { arm: 1, phase: 0, wave: [0.5, 2.7], clap: null, again: 11.2, beat: 1.5 },
  { arm: 0, phase: 2.1, wave: [0.8, 3.3], clap: [3.9, 9.3], again: 9.7, beat: 1.8 },
  { arm: 1, phase: 4.4, wave: [0.2, 2.4], clap: [4.2, 9.8], again: 10.3, beat: 1.25 },
];

const FORE = [id("foreL"), id("foreR")];
const TWIST = [id("twistL"), id("twistR")];
const HANDS = [id("handL"), id("handR")];
const FINGERS_OF = ["L", "R"].map((e) => [id(`thumb1${e}`), id(`little2${e}`) + 1] as const);

/** Where the middle of a closed hand lies from the wrist in the rest pose: along the arm and into the palm. */
const PALM = { along: 0.072 * K, deep: 0.026 * K };
const q1 = new Float32Array(4);
const q2 = new Float32Array(4);
const want = new Float32Array(4);
const half = new Float32Array(4);
const lift = new Float32Array(3);

function nlerp(out: Float32Array, a: Float32Array, i: number, b: Float32Array, t: number): void {
  const d = a[i]! * b[0]! + a[i + 1]! * b[1]! + a[i + 2]! * b[2]! + a[i + 3]! * b[3]!;
  const s = d < 0 ? -1 : 1;
  let sum = 0;
  for (let c = 0; c < 4; c++) {
    out[c] = a[i + c]! * (1 - t) + b[c]! * s * t;
    sum += out[c]! * out[c]!;
  }
  const l = Math.sqrt(sum) || 1;
  for (let c = 0; c < 4; c++) out[c]! /= l;
}

export interface Driver {
  /** The bones in the driver's space, as `toMatrices` writes them. */
  readonly matrices: Float32Array;
  /** Where the bones are, in the driver's space. */
  readonly at: Float32Array;
  /** Where the middle of each hand is, the left one first. */
  readonly palms: Float32Array;
  update(t: number): void;
}

/** 0 the winner, 1 second, 2 third. */
export function createDriver(place: 0 | 1 | 2): Driver {
  const rig = createRig(REST.slice());
  const calm = standing(rig);
  const pose: Pose = calm.slice();
  const manner = MANNERS[place]!;
  const matrices = new Float32Array(BONES * 16);
  const palms = new Float32Array(6);
  const origin = [0, 0, 0];
  /** Per hand: fingers' direction, palm's direction, how much they count. */
  const aim = [new Float32Array(7), new Float32Array(7)];

  /** Moves a hand towards a place, `w` of the way. `elbow` points to the side of the arm itself. */
  const to = (
    s: number,
    w: number,
    x: number,
    y: number,
    z: number,
    ex: number,
    ey: number,
    ez: number,
    dx: number,
    dy: number,
    dz: number,
    px: number,
    py: number,
    pz: number,
    curl: number,
  ): void => {
    if (w <= 0) return;
    const h = P.hand + s * HAND;
    const side = s ? 1 : -1;
    const arc = Math.sin(Math.PI * w);
    pose[h] = mix(pose[h]!, x, w) + side * 0.09 * arc;
    pose[h + 1] = mix(pose[h + 1]!, y, w);
    pose[h + 2] = mix(pose[h + 2]!, z, w) - 0.14 * arc;
    pose[h + Hand.elbow] = mix(pose[h + Hand.elbow]!, ex, w);
    pose[h + Hand.elbow + 1] = mix(pose[h + Hand.elbow + 1]!, ey, w);
    pose[h + Hand.elbow + 2] = mix(pose[h + Hand.elbow + 2]!, ez, w);
    pose[h + Hand.curl] = mix(pose[h + Hand.curl]!, curl, w);
    pose[h + Hand.thumb] = mix(pose[h + Hand.thumb]!, curl * 0.55, w);
    const a = aim[s]!;
    a[0] = dx;
    a[1] = dy;
    a[2] = dz;
    a[3] = px;
    a[4] = py;
    a[5] = pz;
    a[6] = w;
  };

  const wave = (t: number, w: number): void => {
    const s = manner.arm;
    const side = s ? 1 : -1;
    const swing = Math.sin(t * manner.beat * Math.PI * 2 + manner.phase);
    to(
      s,
      w,
      side * (0.43 + 0.11 * swing),
      1.76 - 0.03 * Math.abs(swing) - place * 0.04,
      -0.16,
      side,
      -0.5,
      0.1,
      side * (0.12 + 0.35 * swing),
      1,
      -0.05,
      0,
      0,
      -1,
      0.12,
    );
  };

  return {
    matrices,
    at: rig.at,
    palms,
    update(t) {
      pose.set(calm);
      aim[0]!.fill(0);
      aim[1]!.fill(0);
      const { phase } = manner;
      const breath = Math.sin(t * 1.9 + phase);
      const sway = Math.sin(t * 0.75 + phase) + 0.3 * Math.sin(t * 1.7 + phase * 2);
      // Bent down for the trophy, and again to set it down.
      const squat =
        place === 0
          ? ramp(2.6, 3.4, t) * ramp(4.5, 3.55, t) + ramp(9.3, 10.1, t) * ramp(11.2, 10.3, t)
          : 0;
      pose[P.hips]! += 0.022 * sway * (1 - squat);
      pose[P.hips + 1]! -= 0.008 + 0.006 * Math.abs(sway) + 0.47 * squat;
      pose[P.hips + 2]! += 0.14 * squat;
      pose[P.tilt] = -0.7 * squat;
      pose[P.tilt + 2] = 0.028 * sway;
      pose[P.spine] = 0.02 + 0.015 * breath - 0.7 * squat;
      pose[P.spine + 1] = 0.05 * Math.sin(t * 0.6 + phase * 1.3);
      pose[P.spine + 2] = -0.04 * sway;
      pose[P.head] = 0.02 - 0.3 * squat;
      pose[P.head + 1] = 0.22 * Math.sin(t * 0.55 + phase * 2) * (1 - squat);
      for (let s = 0; s < 2; s++) {
        const h = P.hand + s * HAND;
        pose[h + 1]! += 0.006 * breath - 0.3 * squat;
        pose[P.foot + s * FOOT + 4]! *= 1 + (s ? 0.3 : -0.2) * place * 0.5;
      }

      if (t > manner.wave[0]) wave(t, during(t, manner.wave[0], manner.wave[1], 0.6));
      if (manner.clap) {
        const w = during(t, manner.clap[0], manner.clap[1], 0.6);
        const beat = Math.abs(Math.sin(t * (place === 1 ? 8.6 : 7.4) + phase));
        for (let s = 0; s < 2; s++) {
          const side = s ? 1 : -1;
          const x = side * (0.028 + 0.075 * beat);
          to(
            s,
            w,
            x,
            1.22 + side * 0.012,
            -0.27,
            side,
            -0.7,
            0.3,
            0,
            0.75,
            -0.66,
            -side,
            0,
            0,
            0.1,
          );
        }
      }
      if (t > manner.again) {
        const c = (t - manner.again) % 6;
        wave(t, during(c, 0, 4.4, 0.8));
      }
      if (place === 0) {
        const hold = ramp(2.7, 3.35, t) * ramp(11, 10.25, t);
        const u = lifted(t);
        trophyAt(t, lift);
        for (let s = 0; s < 2; s++) {
          const side = s ? 1 : -1;
          // Fingers forward around the grip, more upright over the head.
          const dy = mix(-0.55, 0.62, u);
          const dz = -Math.sqrt(1 - dy * dy);
          to(
            s,
            hold,
            lift[0]! + side * (GRIP.across + PALM.deep * 0.7),
            lift[1]! + GRIP.up - PALM.along * dy,
            lift[2]! - PALM.along * dz,
            side,
            mix(0, -0.35, u),
            mix(0.45, -0.15, u),
            0,
            dy,
            dz,
            -side,
            0,
            0,
            1.15,
          );
          // Straight to the grips, with no swing out on the way.
          if (hold > 0 && hold < 1) {
            const h = P.hand + s * HAND;
            pose[h]! -= side * 0.09 * Math.sin(Math.PI * hold);
            pose[h + 2]! += 0.14 * Math.sin(Math.PI * hold);
          }
        }
      }

      apply(rig, pose, origin, 0);
      for (let s = 0; s < 2; s++) {
        const a = aim[s]!;
        const hand = HANDS[s]!;
        const side = s ? 1 : -1;
        if (a[6]! > 0) {
          // The hand's rotation from where its fingers and palm are to point.
          frame(q1, 0, side * ARM[0], ARM[1], 0, side * ARM[1], -ARM[0], 0);
          q1[0]! *= -1;
          q1[1]! *= -1;
          q1[2]! *= -1;
          frame(q2, 0, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!);
          multiply(want, 0, q2, 0, q1, 0);
          nlerp(half, rig.world, hand * 4, want, a[6]!);
          turnTo(rig, hand, FORE[s]!, half);
          solve(rig, hand, hand + 1);
          // The wrist turns half as much.
          nlerp(want, rig.world, FORE[s]! * 4, half, 0.5);
          turnTo(rig, TWIST[s]!, FORE[s]!, want);
          solve(rig, TWIST[s]!, TWIST[s]! + 1);
          solve(rig, FINGERS_OF[s]![0], FINGERS_OF[s]![1]);
        }
        // The palm, turned with the hand.
        const i = hand * 4;
        const x = rig.world[i]!;
        const y = rig.world[i + 1]!;
        const z = rig.world[i + 2]!;
        const w = rig.world[i + 3]!;
        const vx = side * (ARM[0] * PALM.along + ARM[1] * PALM.deep);
        const vy = ARM[1] * PALM.along - ARM[0] * PALM.deep;
        const tx = 2 * (-z * vy);
        const ty = 2 * (z * vx);
        const tz = 2 * (x * vy - y * vx);
        palms[s * 3] = rig.at[hand * 3]! + vx + w * tx + y * tz - z * ty;
        palms[s * 3 + 1] = rig.at[hand * 3 + 1]! + vy + w * ty + z * tx - x * tz;
        palms[s * 3 + 2] = rig.at[hand * 3 + 2]! + w * tz + x * ty - y * tx;
      }
      toMatrices(rig, matrices);
    },
  };
}
