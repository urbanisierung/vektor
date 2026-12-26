/** How the meshes of what spectators bring are put together: flat colours per vertex, x forward, y up, z right. */
import type { CrowdShape } from "@vektor/engine";

export type P = readonly [number, number, number];
export type Mesh = Pick<CrowdShape, "vertices" | "indices">;

export interface Skin {
  colour: number;
  look: number;
}
/** sRGB, and roughness, metallic (0, or 4 up: below that it means skin or hair) and share of the tint. */
export const skin = (
  r: number,
  g: number,
  b: number,
  rough: number,
  metal = 0,
  tinted = false,
): Skin => ({
  colour: (r | (g << 8) | (b << 16) | ((tinted ? 255 : 0) << 24)) >>> 0,
  look: (rough | (metal << 8)) >>> 0,
});
export const CLOTH = skin(255, 255, 255, 220, 0, true);
export const PAINT = skin(255, 255, 255, 70, 60, true);
export const WHITE = skin(232, 232, 228, 120);
export const DARK = skin(34, 36, 40, 160);
export const TYRE = skin(18, 18, 20, 230);
export const RIM = skin(178, 182, 186, 70, 190);
export const GLASS = skin(30, 40, 52, 20, 90);
export const STEEL = skin(150, 154, 160, 90, 180);
export const HEAD = skin(235, 232, 215, 30, 90);
export const TAIL = skin(160, 16, 14, 60);

export const sub = (a: P, b: P): [number, number, number] => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const cross = (a: P, b: P): [number, number, number] => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: P, b: P): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function builder() {
  const values: number[] = [];
  const words: Skin[] = [];
  const indices: number[] = [];
  /** A flat convex face that looks towards `out`, whatever the order of its corners. */
  const face = (corners: readonly P[], out: P, what: Skin): void => {
    let n = cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!));
    const turned = dot(n, out) < 0;
    const ring = turned ? corners.toReversed() : corners;
    if (turned) n = [-n[0], -n[1], -n[2]];
    const long = Math.hypot(...n) || 1;
    const first = words.length;
    for (const p of ring) {
      values.push(p[0], p[1], p[2], n[0] / long, n[1] / long, n[2] / long, 0, 0);
      words.push(what);
    }
    for (let i = 2; i < ring.length; i++) indices.push(first, first + i - 1, first + i);
  };
  /** Cloth is seen from both sides. */
  const sheet = (corners: readonly P[], out: P, what: Skin): void => {
    face(corners, out, what);
    face(corners, [-out[0], -out[1], -out[2]], what);
  };
  /** A box between two corners; `open` leaves out bottom. */
  const box = ([x0, y0, z0]: P, [x1, y1, z1]: P, what: Skin, open = true): void => {
    face(
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 1, 0],
      what,
    );
    if (!open)
      face(
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ],
        [0, -1, 0],
        what,
      );
    face(
      [
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
      ],
      [1, 0, 0],
      what,
    );
    face(
      [
        [x0, y0, z0],
        [x0, y1, z0],
        [x0, y1, z1],
        [x0, y0, z1],
      ],
      [-1, 0, 0],
      what,
    );
    face(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [0, 0, 1],
      what,
    );
    face(
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      [0, 0, -1],
      what,
    );
  };
  /** A three sided stick. */
  const stick = (a: P, b: P, r: number, what: Skin): void => {
    const t = sub(b, a);
    const long = Math.hypot(...t);
    const s = cross(Math.abs(t[1]) > 0.99 * long ? [0, 0, 1] : [0, 1, 0], t);
    const sl = Math.hypot(...s);
    const u = cross(t, s);
    const ul = Math.hypot(...u);
    const at = (p: P, i: number): P => {
      const w = (i / 3) * Math.PI * 2;
      const [c, d] = [(Math.cos(w) * r) / sl, (Math.sin(w) * r) / ul];
      return [p[0] + s[0] * c + u[0] * d, p[1] + s[1] * c + u[1] * d, p[2] + s[2] * c + u[2] * d];
    };
    for (let i = 0; i < 3; i++) {
      const mid = sub(at(a, i + 0.5), a);
      face([at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], mid, what);
    }
  };
  /** A side profile [x, y] pulled across to half width `half`, without the edges in `skip`. */
  const extrude = (
    profile: readonly (readonly [number, number])[],
    half: number,
    what: Skin,
    /** Convex parts of the two ends, as corners of the profile; a fan over all would cross a notch. */
    ends: readonly (readonly number[])[] = [profile.map((_, i) => i)],
  ): void => {
    let turn = 0;
    profile.forEach(([x, y], i) => {
      const [u, v] = profile[(i + 1) % profile.length]!;
      turn += x * v - u * y;
    });
    profile.forEach(([x, y], i) => {
      const [u, v] = profile[(i + 1) % profile.length]!;
      const out: P = turn > 0 ? [v - y, x - u, 0] : [y - v, u - x, 0];
      face(
        [
          [x, y, -half],
          [u, v, -half],
          [u, v, half],
          [x, y, half],
        ],
        out,
        what,
      );
    });
    for (const s of [-1, 1])
      for (const part of ends)
        face(
          part.map((i): P => [profile[i]![0], profile[i]![1], s * half]),
          [0, 0, s],
          what,
        );
  };
  const done = (): Mesh => {
    const vertices = new Float32Array(values);
    const bits = new Uint32Array(vertices.buffer);
    words.forEach(({ colour, look }, i) => bits.set([colour, look], i * 8 + 6));
    return { vertices, indices: new Uint32Array(indices) };
  };
  return { face, sheet, box, stick, extrude, done };
}
export type Builder = ReturnType<typeof builder>;
export const make = (draw: (b: Builder) => void): Mesh => {
  const b = builder();
  draw(b);
  return b.done();
};

/** A wheel on the side `s`, its outer face at z. */
export function wheel(b: Builder, x: number, z: number, s: number, r: number, n = 8): void {
  const at = (i: number, radius: number, depth: number): P => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    return [x + Math.cos(a) * radius, r + Math.sin(a) * radius, z - s * depth];
  };
  const ring = (radius: number, depth: number): P[] =>
    Array.from({ length: n }, (_, i) => at(i, radius, depth));
  b.face(ring(r, 0), [0, 0, s], TYRE);
  b.face(ring(r * 0.6, -0.008), [0, 0, s], RIM);
  for (let i = 0; i < n; i++) {
    const out = sub(at(i + 0.5, r, 0), [x, r, z]);
    b.face([at(i, r, 0), at(i + 1, r, 0), at(i + 1, r, 0.2), at(i, r, 0.2)], out, TYRE);
  }
}
