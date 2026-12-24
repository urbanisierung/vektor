/**
 * How the Kite's parts are put together: everything is modelled in the aircraft's axes, sorted by joint, paint and
 * group, and each such heap becomes one mesh. Only while loading.
 */
import { cross, dot, type Mesher, scale, sub, unit, add, type V3 } from "@vektor/shell";
import type { Joint, Rig } from "../rig";
import { type Cut, type PatchOptions, Skin, steps, type Surface } from "../shape";
import type { PaintName } from "./materials";

export type Group = "always" | "outside";

export interface Heap {
  joint: Joint;
  paint: PaintName;
  group: Group;
  skin: Skin;
}

export function createKit(rig: Rig) {
  const pivots = new Map<Joint, V3>([[rig.root, [0, 0, 0]]]);
  const heaps = new Map<string, Heap>();
  return {
    root: rig.root,
    /** A joint at `pivot`, both in the aircraft's axes at rest. */
    joint(pivot: V3, axis: V3 = [1, 0, 0], parent: Joint = rig.root, slide: V3 = [0, 1, 0]): Joint {
      const from = pivots.get(parent)!;
      const made = rig.joint(sub(pivot, from), unit(axis), parent, slide);
      pivots.set(made, pivot);
      return made;
    },
    pivot: (joint: Joint): V3 => pivots.get(joint)!,
    /** The mesh that collects this paint on this joint. */
    skin(paint: PaintName, joint: Joint = rig.root, group: Group = "always"): Skin {
      const key = `${joint.index} ${paint} ${group}`;
      let heap = heaps.get(key);
      if (!heap) {
        heap = { joint, paint, group, skin: new Skin() };
        heaps.set(key, heap);
      }
      return heap.skin;
    },
    /** Every heap moved to its joint's pivot. */
    heaps(): (Heap & { local: Skin })[] {
      return [...heaps.values()].map((heap) => {
        const at = pivots.get(heap.joint)!;
        return { ...heap, local: new Skin().append(heap.skin, (p) => sub(p, at)) };
      });
    },
  };
}
export type Kit = ReturnType<typeof createKit>;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
export const mirrorX = ([x, y, z]: V3): V3 => [-x, y, z];

/** Asks `cut` once for each point: a patch hands the same ones to many triangles. */
export function cached(cut: Cut): Cut {
  const known = new WeakMap<V3, number>();
  return (p) => {
    let v = known.get(p);
    if (v === undefined) {
      v = cut(p);
      known.set(p, v);
    }
    return v;
  };
}

/** Works each point of a surface out once: several patches of one net share them. */
export function held(surface: Surface): Surface {
  const rows = new Map<number, Map<number, V3>>();
  return (s, t) => {
    let row = rows.get(s);
    if (!row) rows.set(s, (row = new Map()));
    let p = row.get(t);
    if (!p) row.set(t, (p = surface(s, t)));
    return p;
  };
}

/**
 * `skin.patch` with cuts, but only where something of the net is left: clipping is what costs, and most of a shell's
 * triangles are cut away whole. The same triangles come out.
 */
export function patchKept(
  skin: Skin,
  surface: Surface,
  ss: readonly number[],
  ts: readonly number[],
  keep: readonly Cut[],
  options: PatchOptions & { uv: NonNullable<PatchOptions["uv"]> },
): Skin {
  /** Metres: further out than a cell is wide. */
  const margin = 0.12;
  const near = (s: number, t: number): boolean => {
    const p = surface(s, t);
    return keep.every((cut) => cut(p) > -margin);
  };
  for (let from = 0; from < ss.length - 1; from += 6) {
    const rows = ss.slice(from, from + 7);
    let start = -1;
    for (let k = 0; k <= ts.length - 1; k++) {
      const some = k < ts.length - 1 && rows.some((s) => near(s, ts[k]!) || near(s, ts[k + 1]!));
      if (some && start < 0) start = k;
      if (some || start < 0) continue;
      skin.patch(surface, rows, ts.slice(start, k + 1), { ...options, keep });
      start = -1;
    }
  }
  return skin;
}

/** Numbers from `a` to `b`, closer together towards both ends. */
export const eased = (a: number, b: number, count: number): number[] =>
  steps(0, 1, count).map((u) => lerp(a, b, (1 - Math.cos(u * Math.PI)) / 2));

export function normalOf(surface: Surface, s: number, t: number, ds: number, dt: number): V3 {
  const es = sub(surface(s + ds, t), surface(s - ds, t));
  const et = sub(surface(s, t + dt), surface(s, t - dt));
  return unit(cross(es, et));
}

/** A patch of a closed or one-sided shape that faces away from `inside`, whichever way its parameters run. */
export function outward(
  skin: Skin,
  surface: Surface,
  ss: readonly number[],
  ts: readonly number[],
  inside: V3,
  keep: readonly Cut[] = [],
): Skin {
  let vote = 0;
  for (let i = 1; i < 6; i++)
    for (let k = 1; k < 8; k++) {
      const s = lerp(ss[0]!, ss.at(-1)!, i / 6);
      const t = lerp(ts[0]!, ts.at(-1)!, k / 8);
      const ds = (ss.at(-1)! - ss[0]!) * 1e-3;
      const dt = (ts.at(-1)! - ts[0]!) * 1e-3;
      const away = unit(sub(surface(s, t), inside));
      vote += dot(normalOf(surface, s, t, ds, dt), away) * Math.sign(ds * dt);
    }
  return skin.patch(surface, ss, ts, { inward: vote < 0, keep });
}

/** A frame with `w` along `axis`. */
export function frame(axis: V3, towards: V3 = [0, 1, 0]): [V3, V3, V3] {
  const w = unit(axis);
  const seed: V3 = Math.abs(dot(w, towards)) > 0.95 ? [1, 0, 0] : towards;
  const v = unit(sub(seed, scale(w, dot(seed, w))));
  return [cross(v, w), v, w];
}

/** Turns `profile` (along the axis, radius) around `axis` through `at`. Faces away from the axis. */
export function revolve(
  skin: Skin,
  profile: readonly (readonly [number, number])[],
  at: V3,
  axis: V3,
  segments = 24,
  inward = false,
): Skin {
  const [u, v, w] = frame(axis);
  const surface: Surface = (s, a) => {
    const i = Math.min(Math.floor(s), profile.length - 2);
    const [p, q] = [profile[i]!, profile[i + 1]!];
    const along = lerp(p[0], q[0], s - i);
    const r = lerp(p[1], q[1], s - i);
    const [c, n] = [Math.cos(a) * r, Math.sin(a) * r];
    return [
      at[0] + w[0] * along + u[0] * c + v[0] * n,
      at[1] + w[1] * along + u[1] * c + v[1] * n,
      at[2] + w[2] * along + u[2] * c + v[2] * n,
    ];
  };
  // Band by band, so that the profile's corners stay sharp. Outside is left of the profile's direction.
  for (let i = 0; i < profile.length - 1; i++)
    skin.patch(surface, [i, i + 1], steps(0, Math.PI * 2, segments), { inward: !inward });
  return skin;
}

/** A body of elliptical cross sections along a path: [centre, half width, half height]. Faces outward. */
export function loft(
  skin: Skin,
  sections: (s: number) => { at: V3; u: V3; v: V3; a: number; b: number; square?: number },
  ss: readonly number[],
  around = 16,
  keep: readonly Cut[] = [],
  inward = false,
): Skin {
  const surface: Surface = (s, t) => {
    const { at, u, v, a, b, square = 2 } = sections(s);
    const power = (x: number): number => Math.sign(x) * Math.abs(x) ** (2 / square);
    const c = power(Math.cos(t)) * a;
    const n = power(Math.sin(t)) * b;
    return add(at, add(scale(u, c), scale(v, n)));
  };
  const ts = steps(0, Math.PI * 2, around);
  const mid = (ss[0]! + ss.at(-1)!) / 2;
  const s = sections(mid);
  const t = 0.3;
  const out = add(scale(s.u, Math.cos(t) * s.a), scale(s.v, Math.sin(t) * s.b));
  const n = normalOf(surface, mid, t, (ss.at(-1)! - ss[0]!) * 1e-3, 1e-3);
  const flip = dot(n, out) * Math.sign(ss.at(-1)! - ss[0]!) < 0;
  return skin.patch(surface, ss, ts, { inward: flip !== inward, keep });
}

/** A rod of streamlined or round section from `a` to `b`, `chord` wide towards `towards`. */
export function rod(
  skin: Skin,
  a: V3,
  b: V3,
  chord: number | ((s: number) => number),
  thick: number | ((s: number) => number),
  towards: V3 = [0, 0, 1],
  around = 12,
  rows = 1,
): Skin {
  const [, v, w] = frame(sub(b, a), towards);
  const u = cross(v, w);
  return loft(
    skin,
    (s) => ({
      at: add(a, scale(sub(b, a), s)),
      u: v,
      v: u,
      a: typeof chord === "number" ? chord : chord(s),
      b: typeof thick === "number" ? thick : thick(s),
    }),
    steps(0, 1, rows),
    around,
  );
}

/**
 * The lines where `cut` is zero on a surface, as paths of parameters. Looked for on a net of `ss` by `ts`.
 */
export function contour(
  net: { ss: readonly number[]; ts: readonly number[]; points: readonly (readonly V3[])[] },
  cut: Cut,
): [number, number][][] {
  const { ss, ts, points } = net;
  const d = points.map((row) => row.map((p) => cut(p) || 1e-9));
  const nodes = new Map<string, { at: [number, number]; to: string[] }>();
  const crossing = (i: number, k: number, j: number, l: number): string => {
    const key = `${i},${k},${j},${l}`;
    if (!nodes.has(key)) {
      const f = d[i]![k]! / (d[i]![k]! - d[j]![l]!);
      nodes.set(key, { at: [lerp(ss[i]!, ss[j]!, f), lerp(ts[k]!, ts[l]!, f)], to: [] });
    }
    return key;
  };
  for (let i = 1; i < ss.length; i++)
    for (let k = 1; k < ts.length; k++) {
      const found: string[] = [];
      const edge = (a: number, b: number, c: number, e: number): void => {
        if (d[a]![b]! > 0 !== d[c]![e]! > 0) found.push(crossing(a, b, c, e));
      };
      edge(i - 1, k - 1, i, k - 1);
      edge(i, k - 1, i, k);
      edge(i - 1, k, i, k);
      edge(i - 1, k - 1, i - 1, k);
      for (let n = 0; n + 1 < found.length; n += 2) {
        nodes.get(found[n]!)!.to.push(found[n + 1]!);
        nodes.get(found[n + 1]!)!.to.push(found[n]!);
      }
    }
  const seen = new Set<string>();
  const paths: [number, number][][] = [];
  const walk = (start: string): void => {
    if (seen.has(start)) return;
    const path: [number, number][] = [];
    let at: string | undefined = start;
    let last = start;
    while (at !== undefined) {
      seen.add(at);
      last = at;
      path.push(nodes.get(at)!.at);
      at = nodes.get(at)!.to.find((n) => !seen.has(n));
    }
    // Closed.
    if (path.length > 2 && nodes.get(last)!.to.includes(start)) path.push(nodes.get(start)!.at);
    if (path.length > 1) paths.push(path);
  };
  for (const [key, node] of nodes) if (node.to.length === 1) walk(key);
  for (const key of nodes.keys()) walk(key);
  return paths;
}

/**
 * A strip of `width` along a path on a surface, `lift` above it: seals, gaps, seam lines, pinstripes. Steps of about
 * `step` metres.
 */
export function ribbon(
  mesher: Mesher,
  surface: Surface,
  path: readonly (readonly [number, number])[],
  width: number,
  lift: number,
  h: readonly [number, number] = [1e-3, 1e-4],
  step = 0.035,
): void {
  const at = (i: number): V3 => surface(path[i]![0], path[i]![1]);
  const kept: number[] = [0];
  for (let i = 1; i < path.length - 1; i++)
    if (Math.hypot(...sub(at(i), at(kept.at(-1)!))) >= step) kept.push(i);
  kept.push(path.length - 1);
  if (kept.length < 2) return;
  const points = kept.map(at);
  const closed = Math.hypot(...sub(points[0]!, points.at(-1)!)) < 1e-4;
  const left: V3[] = [];
  const right: V3[] = [];
  kept.forEach((index, i) => {
    const n = normalOf(surface, path[index]![0], path[index]![1], h[0], h[1]);
    const n1 = points.length - 1;
    const before = points[i > 0 ? i - 1 : closed ? n1 - 1 : 0]!;
    const after = points[i < n1 ? i + 1 : closed ? 1 : n1]!;
    const side = scale(unit(cross(n, sub(after, before))), width / 2);
    const p = add(points[i]!, scale(n, lift));
    left.push(sub(p, side));
    right.push(add(p, side));
  });
  // Faces along the surface's normal: cross(tangent, side).
  for (let i = 1; i < left.length; i++) {
    const out = normalOf(surface, path[kept[i]!]![0], path[kept[i]!]![1], h[0], h[1]);
    mesher.face([left[i - 1]!, left[i]!, right[i]!, right[i - 1]!], out);
  }
}

/** A flat convex polygon laid on something: cut into triangles no larger than `size`, every point through `place`. */
export function drape(
  mesher: Mesher,
  polygon: readonly (readonly [number, number])[],
  place: (u: number, v: number) => V3,
  out: (u: number, v: number) => V3,
  size = 0.05,
): void {
  type P = readonly [number, number];
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const split = (a: P, b: P, c: P, depth: number): void => {
    const long = Math.max(
      Math.hypot(a[0] - b[0], a[1] - b[1]),
      Math.hypot(b[0] - c[0], b[1] - c[1]),
      Math.hypot(c[0] - a[0], c[1] - a[1]),
    );
    if (long > size && depth < 4) {
      const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
      split(a, ab, ca, depth + 1);
      split(ab, b, bc, depth + 1);
      split(ca, bc, c, depth + 1);
      split(ab, bc, ca, depth + 1);
      return;
    }
    mesher.face(
      [place(a[0], a[1]), place(b[0], b[1]), place(c[0], c[1])],
      out((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3),
    );
  };
  for (let i = 2; i < polygon.length; i++) split(polygon[0]!, polygon[i - 1]!, polygon[i]!, 0);
}
