/**
 * Boxes and rectangles anywhere in space: what the placement of the props reckons with. No engine
 * here.
 */
import { add, cross, dot, scale, sub, type V3 } from "@vektor/shell";
import type { Model } from "./types";

/** A place on a surface: `n` out of it, `u` to the right and `v` up for who looks at it. */
export interface Frame {
  p: V3;
  u: V3;
  v: V3;
  n: V3;
}
export interface Obb {
  /** Middle, three unit axes, half extents along them. */
  c: V3;
  a: readonly [V3, V3, V3];
  h: V3;
}

export const frame = (p: V3, u: V3, v: V3): Frame => ({ p, u, v, n: cross(u, v) });
export const shift = ({ p, u, v, n }: Frame, s: number, t: number, out = 0): Frame => ({
  p: add(add(add(p, scale(u, s)), scale(v, t)), scale(n, out)),
  u,
  v,
  n,
});
/** Turned against the clock for who looks at the surface. */
export function rolled({ p, u, v, n }: Frame, angle: number): Frame {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return { p, u: add(scale(u, c), scale(v, s)), v: sub(scale(v, c), scale(u, s)), n };
}

/** About the vertical, as the models of furniture stand: a yaw of 0 has the front at +Z. */
export const upright = (min: V3, max: V3, yaw = 0): Obb => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return {
    c: scale(add(min, max), 0.5),
    a: [
      [c, 0, -s],
      [0, 1, 0],
      [s, 0, c],
    ],
    h: scale(sub(max, min), 0.5),
  };
};

export function bounds({ c, a, h }: Obb): { min: V3; max: V3 } {
  const r = [0, 1, 2].map((k) => a.reduce((sum, axis, i) => sum + Math.abs(axis[k]!) * h[i]!, 0));
  return { min: sub(c, r as unknown as V3), max: add(c, r as unknown as V3) };
}

const radius = ({ a, h }: Obb, axis: V3): number =>
  Math.abs(dot(a[0], axis)) * h[0] +
  Math.abs(dot(a[1], axis)) * h[1] +
  Math.abs(dot(a[2], axis)) * h[2];

/**
 * True when the boxes share more than `slack` metres in every direction; a negative slack asks for
 * a gap.
 */
export function overlap(p: Obb, q: Obb, slack = 0): boolean {
  const d = sub(q.c, p.c);
  const reach = Math.hypot(...p.h) + Math.hypot(...q.h) - slack;
  if (dot(d, d) > reach * reach) return false;
  const apart = (axis: V3): boolean =>
    Math.abs(dot(d, axis)) >= radius(p, axis) + radius(q, axis) - slack;
  for (const axis of p.a) if (apart(axis)) return false;
  for (const axis of q.a) if (apart(axis)) return false;
  for (const s of p.a)
    for (const t of q.a) {
      const axis = cross(s, t);
      const length = Math.hypot(...axis);
      if (length > 1e-3 && apart(scale(axis, 1 / length))) return false;
    }
  return true;
}

/** Whether the way from `a` to `b` leads through the box. */
export function between(a: V3, b: V3, box: Obb): boolean {
  const o = sub(a, box.c);
  const d = sub(b, a);
  let [near, far] = [0, 1];
  for (let i = 0; i < 3; i++) {
    const s = dot(o, box.a[i]!);
    const t = dot(d, box.a[i]!);
    const h = box.h[i]!;
    if (Math.abs(t) < 1e-9) {
      if (Math.abs(s) > h) return false;
      continue;
    }
    const [p, q] = [(-h - s) / t, (h - s) / t];
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
    if (near > far) return false;
  }
  return true;
}

/** Metres along the unit `ray` to where it enters the box, 0 from inside; null when it misses. */
export function crossing(from: V3, ray: V3, { c, a, h }: Obb): number | null {
  const o = sub(from, c);
  let [near, far] = [0, Infinity];
  for (let i = 0; i < 3; i++) {
    const s = dot(o, a[i]!);
    const t = dot(ray, a[i]!);
    if (Math.abs(t) < 1e-9) {
      if (Math.abs(s) > h[i]!) return null;
      continue;
    }
    const [p, q] = [(-h[i]! - s) / t, (h[i]! - s) / t];
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
    if (near > far) return null;
  }
  return near;
}

const made = new WeakMap<Model, Float32Array>();
/** All triangles of a model, nine numbers each. */
function trianglesOf(model: Model): Float32Array {
  const known = made.get(model);
  if (known) return known;
  const out: number[] = [];
  for (const m of model.parts.values()) for (const v of m.corners) out.push(v);
  for (const { vertices, indices } of model.sheets.map((s) => s.mesh))
    for (const i of indices) out.push(vertices[i * 8]!, vertices[i * 8 + 1]!, vertices[i * 8 + 2]!);
  const flat = Float32Array.from(out);
  made.set(model, flat);
  return flat;
}

/** Metres from `from` along the unit `ray` to the surface of a model, in the model's own space. */
export function cast(model: Model, from: V3, ray: V3): number {
  const t = trianglesOf(model);
  let best = Infinity;
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i]! - from[0];
    const ay = t[i + 1]! - from[1];
    const az = t[i + 2]! - from[2];
    const e1x = t[i + 3]! - t[i]!;
    const e1y = t[i + 4]! - t[i + 1]!;
    const e1z = t[i + 5]! - t[i + 2]!;
    const e2x = t[i + 6]! - t[i]!;
    const e2y = t[i + 7]! - t[i + 1]!;
    const e2z = t[i + 8]! - t[i + 2]!;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const down = nx * ray[0] + ny * ray[1] + nz * ray[2];
    if (Math.abs(down) < 1e-12) continue;
    const far = (nx * ax + ny * ay + nz * az) / down;
    if (far < 0 || far >= best) continue;
    const px = ray[0] * far - ax;
    const py = ray[1] * far - ay;
    const pz = ray[2] * far - az;
    const nn = nx * nx + ny * ny + nz * nz;
    const s =
      (nx * (py * e2z - pz * e2y) + ny * (pz * e2x - px * e2z) + nz * (px * e2y - py * e2x)) / nn;
    const r =
      (nx * (e1y * pz - e1z * py) + ny * (e1z * px - e1x * pz) + nz * (e1x * py - e1y * px)) / nn;
    if (s >= -1e-6 && r >= -1e-6 && s + r <= 1 + 1e-6) best = far;
  }
  return best;
}
