/** Helpers of the model makers: placing, rounded shapes, coloured and written parts. */
import type { MeshData } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Finish } from "../finish";
import { Build, patch } from "../shapes";
import type { Ctx, Drawing, Face, MakeOptions, Model, Random, Sheet } from "../types";
import type { Maker } from "./types";

export const TAU = Math.PI * 2;

export interface Pose {
  at?: V3;
  /** Radians, applied x, then z, then y (yaw last). */
  rx?: number;
  ry?: number;
  rz?: number;
}

export function mover({ at = [0, 0, 0], rx = 0, ry = 0, rz = 0 }: Pose, shift = true) {
  const [cx, sx, cy, sy, cz, sz] = [rx, rx, ry, ry, rz, rz].map((a, i) =>
    i % 2 ? Math.sin(a) : Math.cos(a),
  ) as [number, number, number, number, number, number];
  return ([x, y, z]: V3): V3 => {
    const [y1, z1] = [cx * y - sx * z, sx * y + cx * z];
    const [x2, y2] = [cz * x - sz * y1, sz * x + cz * y1];
    const [x3, z3] = [cy * x2 + sy * z1, cy * z1 - sy * x2];
    return shift ? [x3 + at[0], y2 + at[1], z3 + at[2]] : [x3, y2, z3];
  };
}

const point = (v: Float32Array, i: number): V3 => [v[i * 8]!, v[i * 8 + 1]!, v[i * 8 + 2]!];

/** Makes shapes in their own space and puts them into `into` turned and moved. */
export function posed(into: Mesher, pose: Pose, make: (m: Mesher) => void): void {
  const own = new Mesher();
  make(own);
  const { vertices, indices } = own.build(0);
  const move = mover(pose);
  for (let i = 0; i < indices.length; i += 3)
    into.tri(
      move(point(vertices, indices[i]!)),
      move(point(vertices, indices[i + 1]!)),
      move(point(vertices, indices[i + 2]!)),
    );
}

export function posedMesh({ vertices, indices }: MeshData, pose: Pose): MeshData {
  const v = vertices.slice();
  const [move, turn] = [mover(pose), mover(pose, false)];
  for (let i = 0; i < v.length; i += 8) {
    v.set(move([v[i]!, v[i + 1]!, v[i + 2]!]), i);
    v.set(turn([v[i + 3]!, v[i + 4]!, v[i + 5]!]), i + 3);
  }
  return { vertices: v, indices };
}

/** Upright turned solid from [height, radius] pairs, bottom middle at `at`. */
export const turned = (
  m: Mesher,
  at: V3,
  profile: readonly (readonly [number, number])[],
  segments = 24,
): void => m.lathe(profile, segments, at, "y");

/** A closed cylinder (or cone to `top`) with chamfered rims, standing on `at`. */
export function cyl(
  m: Mesher,
  at: V3,
  radius: number,
  height: number,
  segments = 20,
  bevel = Math.min(radius, height) * 0.12,
  top = radius,
): void {
  const b = bevel;
  turned(
    m,
    at,
    [
      [0, 0],
      [0, radius - b],
      [b, radius],
      [height - b, top],
      [height, top - b],
      [height, 0],
    ],
    segments,
  );
}

export function ball(m: Mesher, at: V3, rx: number, ry = rx, rz = rx, segments = 14): void {
  const rows = Math.max(5, Math.round(segments * 0.6));
  m.grid(
    Array.from({ length: rows + 1 }, (_, j) => {
      const b = (j / rows - 0.5) * Math.PI;
      return Array.from({ length: segments }, (_k, k): V3 => {
        const a = (k / segments) * TAU;
        return [
          at[0] + Math.sin(a) * Math.cos(b) * rx,
          at[1] + Math.sin(b) * ry,
          at[2] + Math.cos(a) * Math.cos(b) * rz,
        ];
      });
    }),
    true,
  );
}

/** A rounded rectangle in plan, counted so that a grid of them faces outwards going up. */
export function ring(
  y: number,
  halfX: number,
  halfZ: number,
  radius: number,
  x = 0,
  z = 0,
  steps = 4,
): V3[] {
  const r = Math.min(radius, halfX, halfZ);
  const out: V3[] = [];
  const corners = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ] as const;
  corners.forEach(([sx, sz], c) => {
    for (let i = 0; i <= steps; i++) {
      const a = ((c + i / steps) * Math.PI) / 2;
      out.push([x + sx * (halfX - r) + Math.sin(a) * r, y, z + sz * (halfZ - r) + Math.cos(a) * r]);
    }
  });
  return out;
}

/** [height, half width, half depth, corner radius, x, z] from the bottom up. */
export type Section = readonly [number, number, number, number, number?, number?];

/** A closed body through rounded rectangles: cases, cushions, loaves. */
export function loft(m: Mesher, at: V3, sections: readonly Section[], steps = 4): void {
  const rows = sections.map(([y, hx, hz, r, x = 0, z = 0]) =>
    ring(at[1] + y, hx, hz, r, at[0] + x, at[2] + z, steps),
  );
  m.grid(rows, true);
  m.face(rows[0]!, [0, -1, 0]);
  m.face(rows.at(-1)!, [0, 1, 0]);
}

/** A rounded box on `at` (its bottom middle) with a soft edge of `e`. */
export function soft(
  m: Mesher,
  at: V3,
  width: number,
  height: number,
  depth: number,
  radius: number,
  e = 0.004,
): void {
  const [x, z] = [width / 2, depth / 2];
  loft(m, at, [
    [0, x - e, z - e, radius],
    [e * 0.3, x - e * 0.3, z - e * 0.3, radius],
    [e, x, z, radius],
    [height - e, x, z, radius],
    [height - e * 0.3, x - e * 0.3, z - e * 0.3, radius],
    [height, x - e, z - e, radius],
  ]);
}

/** Smooth path through points (Catmull and Rom), for cables, handles and stems. */
export function curve(points: readonly V3[], steps = 6): V3[] {
  const out: V3[] = [];
  const at = (i: number): V3 => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i < points.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(
        [0, 1, 2].map(
          (j) =>
            0.5 *
            (2 * b[j]! +
              (c[j]! - a[j]!) * t +
              (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t +
              (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t * t * t),
        ) as unknown as V3,
      );
    }
  out.push(points.at(-1)!);
  return out;
}

/** A part in any colour: there are few finishes, so a plain drawing gives the colour. */
export function tint(
  b: Build,
  color: string,
  make: (m: Mesher) => void,
  finish: Finish = "whitePlastic",
): void {
  const m = new Mesher();
  make(m);
  const mesh = m.build(40);
  for (let i = 0; i < mesh.vertices.length; i += 8) mesh.vertices.set([0.5, 0.5], i + 6);
  b.sheets.push({
    mesh,
    finish,
    drawing: {
      width: 8,
      height: 8,
      density: 1,
      paint: (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 8, 8);
      },
    },
  });
}

export type Paint = (c: Ctx, random: Random, w: number, h: number) => void;

export interface LabelOptions extends Pose {
  /** A disc, for drawings that are round: what a drawing leaves empty shows the finish. */
  round?: boolean;
  finish?: Finish;
  glow?: number;
  density?: number;
}

/** A drawing in millimetres of the given size in metres, facing +Z before the pose. */
export const drawing = (
  width: number,
  height: number,
  paint: Paint,
  density?: number,
): Drawing => ({
  width: width * 1000,
  height: height * 1000,
  ...(density && { density }),
  paint: (c, random) => paint(c, random, width * 1000, height * 1000),
});

export function label(
  b: Build,
  width: number,
  height: number,
  paint: Paint,
  { finish = "paper", glow, density, round, ...pose }: LabelOptions = {},
): void {
  const flat = round
    ? disc(width / 2, height / 2)
    : patch(1, 1, (s, t) => [(s - 0.5) * width, (0.5 - t) * height, 0]);
  b.sheets.push({
    mesh: posedMesh(flat, pose),
    drawing: drawing(width, height, paint, density),
    finish,
    ...(glow && { glow }),
  });
}

function disc(rx: number, ry: number, n = 32): MeshData {
  const vertices = [0, 0, 0, 0, 0, 1, 0.5, 0.5];
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const [c, s] = [Math.cos((i / n) * TAU), Math.sin((i / n) * TAU)];
    vertices.push(c * rx, s * ry, 0, 0, 0, 1, 0.5 + c / 2, 0.5 - s / 2);
    indices.push(0, i + 1, ((i + 1) % n) + 1);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** A band around an upright cylinder, its middle at the front. */
export const band = (
  radius: number,
  bottom: number,
  height: number,
  span = TAU,
  x = 0,
  columns = 40,
): MeshData =>
  patch(columns, 1, (s, t) => {
    const a = (s - 0.5) * span;
    return [x + Math.sin(a) * radius, bottom + (1 - t) * height, Math.cos(a) * radius];
  });

/** A sheet over a face of a model. */
export function faceSheet(
  face: Face,
  print: Drawing,
  finish: Finish,
  glow?: number,
  lift = 0.0008,
): Sheet {
  const { at, u, v, width, height } = face;
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const mesh = patch(
    1,
    1,
    (s, t) =>
      [0, 1, 2].map(
        (i) => at[i]! + u[i]! * (s - 0.5) * width + v[i]! * (0.5 - t) * height + n[i]! * lift,
      ) as unknown as V3,
  );
  return { mesh, drawing: print, finish, ...(glow && { glow }) };
}

export function write(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color = "#222",
  align: CanvasTextAlign = "center",
  font = "bold sans-serif",
  most = Infinity,
): void {
  const [weight, family] = font.includes(" ") ? font.split(" ") : ["", font];
  c.font = `${weight} ${size}px ${family}`;
  const wide = c.measureText(text).width;
  if (wide > most) c.font = `${weight} ${(size * most) / wide}px ${family}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(text, x, y);
}

export const fill = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

export function dot(
  c: Ctx,
  color: string,
  x: number,
  y: number,
  r: number,
  ry = r,
  turn = 0,
): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, turn, 0, TAU);
  c.fill();
}

/** Small speckles for wear, fur and crumbs. */
export function speckle(
  c: Ctx,
  random: Random,
  w: number,
  h: number,
  count: number,
  color: string,
  size: number,
): void {
  for (let i = 0; i < count; i++)
    dot(c, color, random() * w, random() * h, size * (0.3 + random() * 0.7));
}

/**
 * Finishes a model: moves it onto y 0 and centres it (hanging things get their back at z 0) and
 * measures it, so size and faces always fit the triangles.
 */
export function done(b: Build, hangs = false): Model {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const measure = (points: ArrayLike<number>, stride: number): void => {
    for (let i = 0; i < points.length; i += stride)
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k]!, points[i + k]!);
        max[k] = Math.max(max[k]!, points[i + k]!);
      }
  };
  for (const m of b.parts.values()) measure(m.corners, 3);
  for (const { mesh } of b.sheets) measure(mesh.vertices, 8);
  const off: V3 = [-(min[0]! + max[0]!) / 2, -min[1]!, hangs ? -min[2]! : -(min[2]! + max[2]!) / 2];
  const parts = new Map<Finish, Mesher>();
  for (const [finish, mesher] of b.parts) {
    const moved = new Mesher();
    moved.append(mesher, { at: off });
    parts.set(finish, moved);
  }
  return {
    parts,
    sheets: b.sheets.map((s) => ({ ...s, mesh: posedMesh(s.mesh, { at: off }) })),
    size: [max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!],
    faces: b.faces.map((f) => ({
      ...f,
      at: [f.at[0] + off[0], f.at[1] + off[1], f.at[2] + off[2]] as V3,
    })),
  };
}

/** A maker from its words and a function that builds into an empty model. */
export const thing = (
  words: readonly string[],
  build: (b: Build, options: MakeOptions) => void,
  { sample, hangs }: Pick<Maker, "sample" | "hangs"> = {},
): Maker => ({
  words,
  ...(sample && { sample }),
  ...(hangs && { hangs }),
  make: (options) => {
    const b = new Build();
    build(b, options);
    return done(b, hangs);
  },
});

/** An upright face of the given size looking to +Z. */
export const front = (name: string, at: V3, width: number, height: number): Face => ({
  name,
  at,
  u: [1, 0, 0],
  v: [0, 1, 0],
  width,
  height,
});
/** A face to put things down on. */
export const top = (name: string, at: V3, width: number, depth: number): Face => ({
  name,
  at,
  u: [1, 0, 0],
  v: [0, 0, -1],
  width,
  height: depth,
});
