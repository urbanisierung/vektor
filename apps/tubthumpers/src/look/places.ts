/**
 * Where the tubs stand. One metre is some three centimetres of the real room: a tap is a crane, a candle a tower. The water lies at 0,
 * the floor of the room far below. Nothing here touches the rules.
 */
import {
  addLight,
  type Engine,
  type Environment,
  LightKind,
  type MaterialId,
} from "@vektor/engine";
import { breathe, type Mesher, type V3 } from "@vektor/shell";
import type { TubName, TUBS } from "../core/tuning";
import type { TubShape } from "../core/tub";
import { type Kit, Model, rgb } from "./kit";
import type { WaterLook } from "./water";

const TAU = Math.PI * 2;
const squarish = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.82;
type P2 = readonly [number, number];
export interface Lamp {
  at: V3;
  colour: number;
  power: number;
  range: number;
  /** How much it flickers, 0..1. */
  flicker?: number;
  /** Points there and throws shadows. */
  to?: V3;
}
export interface Place {
  build(kit: Kit, shape: TubShape): Promise<void>;
  /** Sky, sun, air. */
  air(env: Environment): void;
  lamps: readonly Lamp[];
  water: WaterLook;
  /** The box of the room, for reflections and for light that is thrown back. */
  min: V3;
  max: V3;
  /** Added to the shade and to what is lit. */
  shade: V3;
  lit: V3;
}
const FLOOR = -17;

// ---------------------------------------------------------------- things

const ball = (mesh: Mesher, at: V3, r: V3 | number, segments = 20): void => {
  const [rx, ry, rz] = typeof r === "number" ? [r, r, r] : r;
  const rows: V3[][] = [];
  for (let k = 0; k <= segments / 2; k++) {
    const h = 0.0005 + (k / (segments / 2)) * (Math.PI - 0.001);
    rows.push(Array.from({ length: segments + 1 }, (_, s) => [at[0] + Math.cos((s / segments) * TAU) * Math.sin(h) * rx, at[1] + Math.cos(h) * ry, at[2] + Math.sin((s / segments) * TAU) * Math.sin(h) * rz] as V3)); // prettier-ignore
  }
  mesh.grid(rows);
};
const turned = (mesh: Mesher, at: V3, profile: readonly P2[], sides = 28): void => mesh.lathe(profile, sides, at, "y"); // prettier-ignore
/** A smooth way through points. */
const curve = (points: readonly V3[], parts = 6): V3[] => {
  const out: V3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p, a, b, q] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!]; // prettier-ignore
    for (let s = 0; s < parts; s++) {
      const t = s / parts;
      out.push([0, 1, 2].map((k) => a[k]! + 0.5 * t * (b[k]! - p[k]! + t * (2 * p[k]! - 5 * a[k]! + 4 * b[k]! - q[k]! + t * (3 * (a[k]! - b[k]!) + q[k]! - p[k]!)))) as unknown as V3); // prettier-ignore
    }
  }
  out.push(points.at(-1)!);
  return out;
};
/** A tap that reaches over the rim. `side`: on which long side it stands. */
function tap(
  kit: Kit,
  m: Model,
  shape: TubShape,
  side: number,
  metal: MaterialId,
  knob: number,
): void {
  const mesh = m.round(metal);
  const z = side * (shape.wide + 3.4);
  const base = shape.rim - 1;
  turned(mesh, [0, 0, z], [[base - 14, 1.3], [base, 1.3], [base + 0.3, 2.3], [base + 1, 2.3], [base + 1.5, 1.5], [base + 5, 1.3], [base + 5.5, 1.8], [base + 6.3, 1.8], [base + 6.8, 1.2], [base + 7, 0.01]]); // prettier-ignore
  const over = side * (shape.wide - 5.4);
  mesh.pipe(curve([[0, base + 5.8, z], [0, base + 9, z - side * 0.8], [0, base + 11.2, z - side * 4], [0, base + 10.4, over + side * 0.8], [0, base + 7.4, over]]), 1.05, 18); // prettier-ignore
  turned(mesh, [0, 0, over], [[base + 6.6, 0.9], [base + 6.3, 0.95], [base + 6.3, 1.4], [base + 7.4, 1.4], [base + 7.7, 1.05]]); // prettier-ignore
  // The handle: four arms and a knob of china.
  const [hx, hy] = [4.2, base + 4];
  mesh.pipe([[0, hy, z], [hx, hy, z]], 0.8, 14); // prettier-ignore
  mesh.pipe([[hx, hy - 0.6, z], [hx, hy + 2, z]], 0.65, 12); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.5;
    const end: V3 = [hx + Math.cos(a) * 2.1, hy + 2, z + Math.sin(a) * 2.1];
    mesh.pipe([[hx, hy + 2, z], end], 0.36, 10);
    ball(mesh, end, 0.52, 12);
  }
  ball(m.round(kit.of("toy", knob, { clearcoat: 1 })), [hx, hy + 2.5, z], [0.95, 0.6, 0.95], 16);
}
/** A duck of rubber that watches. */
function duck(kit: Kit, m: Model, at: V3, size: number, yaw: number, coat = 0xf7c325): void {
  const part = new Model();
  const [body, bill, eye] = [0, 1, 2].map((i) => part.round(i as never));
  ball(body!, [0, 0.8, 0], [1.25, 0.82, 0.95], 26);
  body!.lathe([[-1.75, 0.02], [-1.55, 0.12], [-1.1, 0.42], [-0.7, 0.62]], 16, [0, 1.15, 0], "x"); // prettier-ignore
  ball(body!, [0.55, 1.95, 0], 0.72, 24);
  ball(bill!, [1.28, 1.86, 0], [0.42, 0.11, 0.38], 16);
  ball(bill!, [1.22, 1.7, 0], [0.34, 0.08, 0.3], 16);
  for (const z of [-1, 1]) {
    ball(body!, [-0.25, 0.95, z * 0.82], [0.72, 0.42, 0.24], 16);
    ball(eye!, [1.02, 2.15, z * 0.42], [0.12, 0.17, 0.12], 12);
  }
  const mats = [kit.of("toy", coat, { clearcoat: 0.5, tiling: 0.1 }), kit.of("toy", 0xe8641b, { clearcoat: 0.5 }), kit.of("toy", 0x15171c, { roughness: 0.4 })]; // prettier-ignore
  [body, bill, eye].forEach((mesh, i) => {
    const grown = new Model();
    grown.round(0 as never).append(mesh!);
    const target = m.round(mats[i]!);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const corners = grown.round(0 as never).corners ?? [];
    for (let k = 0; k < corners.length; k += 9) {
      const p = [0, 3, 6].map((o) => {
        const [x, y, z] = [corners[k + o]! * size, corners[k + o + 1]! * size, corners[k + o + 2]! * size];
        return [at[0] + x * c + z * s, at[1] + y, at[2] + z * c - x * s] as V3;
      }) as [V3, V3, V3]; // prettier-ignore
      target.tri(...p);
    }
  });
}
/** A bottle: what is in it, its label and its cap. */
function bottle(
  kit: Kit,
  m: Model,
  at: V3,
  r: number,
  high: number,
  colour: number,
  cap: number,
  label = 0xf6efdd,
): void {
  // prettier-ignore
  turned(m.round(kit.of("toy", colour, { clearcoat: 1, roughness: 0.8 })), at, [[0, 0.01], [0, r * 0.92], [0.05 * high, r], [0.62 * high, r], [0.76 * high, r * 0.62], [0.82 * high, r * 0.36], [0.86 * high, r * 0.36]]); // prettier-ignore
  turned(m.round(kit.of("metal", cap, { metallic: 1 })), at, [[0.84 * high, r * 0.36], [0.84 * high, r * 0.46], [0.97 * high, r * 0.44], [high, r * 0.36], [high, 0.01]]); // prettier-ignore
  turned(m.round(kit.of("plaster", label)), at, [[0.16 * high, r], [0.165 * high, r * 1.012], [0.52 * high, r * 1.012], [0.525 * high, r]]); // prettier-ignore
  turned(m.round(kit.of("toy", cap)), at, [[0.3 * high, r * 1.012], [0.3 * high, r * 1.02], [0.38 * high, r * 1.02], [0.38 * high, r * 1.012]]); // prettier-ignore
}
function candle(kit: Kit, m: Model, at: V3, r: number, high: number, holder = true): void {
  const wax = m.round(kit.of("toy", 0xf3e2bd, { roughness: 2.2, emissive: rgb(0xff9a40, 0.12) }));
  const run = (k: number): number => r * (1 + 0.05 * Math.sin(k * 3));
  turned(wax, at, [[0, run(0)], [high * 0.5, run(1)], [high * 0.92, r * 1.02], [high, r * 0.9], [high - 0.25, r * 0.6], [high - 0.35, 0.01]]); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35 + at[0];
    const low = high * (0.35 + 0.12 * (i % 3));
    wax.pipe([[at[0] + Math.cos(a) * r, at[1] + high - 0.2, at[2] + Math.sin(a) * r], [at[0] + Math.cos(a) * r * 1.03, at[1] + low, at[2] + Math.sin(a) * r * 1.03]], r * 0.13, 7); // prettier-ignore
  }
  m.round(kit.of("toy", 0x221a14)).pipe([[at[0], at[1] + high - 0.4, at[2]], [at[0] + 0.04, at[1] + high + 0.35, at[2]]], 0.07, 5); // prettier-ignore
  turned(m.round(kit.glow(0xffb04a, 26)), [at[0], at[1] + high + 0.25, at[2]], [[0, 0.02], [0.25, 0.26 * r + 0.1], [0.6, 0.3 * r + 0.1], [1.2, 0.14 * r + 0.04], [1.9, 0.01]], 12); // prettier-ignore
  if (holder)
    turned(m.round(kit.of("metal", 0xb9843a, { metallic: 1 })), at, [[-0.5, 0.01], [-0.5, r * 2.1], [-0.2, r * 2.4], [0.25, r * 2.5], [0.1, r * 2.2], [-0.1, r * 1.3], [0.9, r * 1.2], [0.9, r]]); // prettier-ignore
}
/** Cloth that hangs over a rail along x. */
function towel(
  kit: Kit,
  m: Model,
  at: V3,
  wide: number,
  long: number,
  colour: number,
  stripe: number,
  turnZ = false,
): void {
  // prettier-ignore
  const n = 36;
  const place = (u: number, s: number, out: number): V3 => {
    const x = (u - 0.5) * wide;
    const y = -s * long + 0.6;
    const z =
      out * (0.75 + 0.5 * s) + 0.35 * Math.sin(u * 17) * s + 0.22 * Math.sin(u * 41 + 1) * s;
    return turnZ ? [at[0] + z, at[1] + y, at[2] + x] : [at[0] + x, at[1] + y, at[2] + z];
  };
  const parts: readonly (readonly [number, number, number])[] = [[0, 0.68, colour], [0.68, 0.74, stripe], [0.74, 0.78, colour], [0.78, 0.9, stripe], [0.9, 1, colour]]; // prettier-ignore
  for (const side of [1, -1])
    for (const [a, b, c] of parts) {
      const rows = Array.from({ length: 7 }, (_, k) => Array.from({ length: n + 1 }, (_o, i) => place(i / n, a + ((b - a) * k) / 6, side))); // prettier-ignore
      const mesh = m.round(kit.of("cloth", c));
      const flip = side > 0 === turnZ;
      mesh.grid(flip ? rows : rows.map((r) => r.toReversed()));
      mesh.grid(flip ? rows.map((r) => r.toReversed()) : rows);
    }
  m.round(kit.of("cloth", colour)).pipe(
    turnZ ? [[at[0], at[1] + 0.35, at[2] - wide / 2], [at[0], at[1] + 0.35, at[2] + wide / 2]] : [[at[0] - wide / 2, at[1] + 0.35, at[2]], [at[0] + wide / 2, at[1] + 0.35, at[2]]], // prettier-ignore
    0.85,
    12,
  );
}
/** A pot with big leaves. */
function plant(
  kit: Kit,
  m: Model,
  at: V3,
  size: number,
  pot: number,
  leaf: number,
  count = 13,
): void {
  turned(m.round(kit.of("toy", pot, { roughness: 1.6 })), at, [[0, 0.01], [0, 1.5], [3, 2.1], [3.1, 2.4], [3.9, 2.5], [3.9, 2.1], [3.3, 2], [3.3, 0.01]].map(([y, r]) => [y! * size, r! * size] as unknown as P2)); // prettier-ignore
  const green = m.round(kit.of("leaf", leaf));
  for (let i = 0; i < count; i++) {
    const a = i * 2.4;
    const up = 5 + ((i * 1.7) % 5);
    const out = 2.4 + ((i * 1.3) % 3.4);
    blade(green, [at[0], at[1] + 3.2 * size, at[2]], a, up * size, out * size, (0.75 + (i % 3) * 0.25) * size); // prettier-ignore
  }
}
/** A long leaf that rises and bends over; both sides. */
function blade(
  mesh: Mesher,
  at: V3,
  a: number,
  up: number,
  out: number,
  wide: number,
  tip = 0.35,
): void {
  // prettier-ignore
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const rows: V3[][] = [];
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const d = out * t * (0.4 + 0.6 * t);
    const y = up * (t * (1 + tip) - tip * t * t * t * 1.6);
    const w = wide * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.8;
    rows.push([-1, 0, 1].map((e) => [at[0] + c * d - s * w * e, at[1] + y - (e === 0 ? w * 0.28 : 0), at[2] + s * d + c * w * e] as V3)); // prettier-ignore
  }
  mesh.grid(rows);
  mesh.grid(rows.map((r) => r.map(([x, y, z]) => [x, y - 0.03, z] as V3).toReversed()));
}
/** The four walls and the ceiling, seen from inside; `open`: a window in the wall at -z: x0, x1, y0, y1. */
function room(
  kit: Kit,
  m: Model,
  min: V3,
  max: V3,
  wall: (m: Model, points: V3[], out: V3) => void,
  open: readonly [number, number, number, number] | null,
  ceiling: MaterialId,
): void {
  // prettier-ignore
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  wall(
    m,
    [
      [x0, y0, z0],
      [x0, y1, z0],
      [x0, y1, z1],
      [x0, y0, z1],
    ],
    [1, 0, 0],
  );
  wall(
    m,
    [
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
    [-1, 0, 0],
  );
  wall(
    m,
    [
      [x0, y0, z1],
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
    [0, 0, -1],
  );
  if (open) {
    const [a, b, c, d] = open;
    for (const [p, q, r, s] of [
      [x0, a, y0, y1],
      [b, x1, y0, y1],
      [a, b, y0, c],
      [a, b, d, y1],
    ] as const)
      // prettier-ignore
      wall(m, [[p, r, z0], [p, s, z0], [q, s, z0], [q, r, z0]], [0, 0, 1]);
  } else
    wall(
      m,
      [
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y0, z0],
      ],
      [0, 0, 1],
    );
  m.flat(ceiling).face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, -1, 0]); // prettier-ignore
}
/** Tiles to a height, a rail, and plaster above. */
const wainscot =
  (kit: Kit, to: number, tile: number, rail: number, plaster: number) =>
  (m: Model, points: V3[], out: V3): void => {
    // prettier-ignore
    const low = Math.min(...points.map((p) => p[1]));
    const high = Math.max(...points.map((p) => p[1]));
    const cut = (from: number, till: number): V3[] => points.map((p) => [p[0], p[1] === low ? from : till, p[2]]); // prettier-ignore
    if (low < to) m.flat(kit.of("tile", tile)).face(cut(low, Math.min(to, high)), out);
    if (high > to) m.flat(kit.of("plaster", plaster)).face(cut(Math.max(low, to), high), out);
    if (low >= to || high <= to) return;
    const xs = points.map((p) => p[0]);
    const zs = points.map((p) => p[2]);
    const [cx, cz] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; // prettier-ignore
    const half: V3 = [Math.abs(out[0]) || (Math.max(...xs) - Math.min(...xs)) / 2, 1.1, Math.abs(out[2]) || (Math.max(...zs) - Math.min(...zs)) / 2]; // prettier-ignore
    m.flat(kit.of("tile", rail, { tiling: 0.03 })).box([cx, to, cz], half, 0.3);
  };
/** Frame and bars in a window at -z. */
function sash(
  m: Model,
  wood: MaterialId,
  z: number,
  [a, b, c, d]: readonly [number, number, number, number],
  across: number,
  up: number,
  deep = 1.6,
): void {
  // prettier-ignore
  const mesh = m.flat(wood);
  const [w, h] = [(b - a) / 2, (d - c) / 2];
  const [x, y] = [(a + b) / 2, (c + d) / 2];
  for (const s of [-1, 1]) {
    mesh.box([x + s * (w + 0.4), y, z], [1.5, h + 1.8, deep], 0.25);
    mesh.box([x, y + s * (h + 0.4), z], [w + 1.8, 1.5, deep], 0.25);
  }
  for (let i = 1; i < across; i++) mesh.box([a + ((b - a) * i) / across, y, z], [i * 2 === across ? 1.1 : 0.55, h, deep * 0.7], 0.15); // prettier-ignore
  for (let i = 1; i < up; i++)
    mesh.box([x, c + ((d - c) * i) / up, z], [w, 0.55, deep * 0.7], 0.15);
  mesh.box([x, c - 1.6, z + 2.2], [w + 3.2, 0.7, 4], 0.25);
}
/** A strip of cloth beside a window. */
function curtain(
  kit: Kit,
  m: Model,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  colour: number,
): void {
  // prettier-ignore
  const n = 60;
  const mesh = m.round(kit.of("cloth", colour));
  const row = (y: number, open: number): V3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      return [x0 + (x1 - x0) * u * open, y, z + 1.3 * Math.sin(u * 34) * (0.7 + 0.3 * open)];
    });
  const rows = Array.from({ length: 9 }, (_, k) => {
    const t = k / 8;
    // Gathered by a ribbon at a third of its height.
    const pinch = 1 - 0.42 * Math.exp(-(((t - 0.36) / 0.16) ** 2));
    return row(y0 + (y1 - y0) * t, pinch);
  });
  mesh.grid(rows);
  mesh.grid(rows.map((r) => r.toReversed()));
}
const floorOf = (m: Model, material: MaterialId, min: V3, max: V3): void =>
  m.flat(material).face([[min[0], FLOOR, min[2]], [max[0], FLOOR, min[2]], [max[0], FLOOR, max[2]], [min[0], FLOOR, max[2]]], [0, 1, 0]); // prettier-ignore

/** Slabs at both ends of the tub, as deep as `wide` to each side, from the tub's edge (`gap`) to `far`; open where the pipe goes through. */
function ends(
  m: Model,
  material: MaterialId,
  t: TubShape,
  gap: number,
  far: number,
  y0: number,
  y1: number,
  wide: number,
  bevel: number,
): void {
  // prettier-ignore
  const mesh = m.flat(material);
  const HOLE = 4.7;
  for (const s of [-1, 1]) {
    const block = (xa: number, xb: number, ya: number, yb: number, za: number, zb: number): void =>
      mesh.box([s * (t.long + (xa + xb) / 2), (ya + yb) / 2, (za + zb) / 2], [(xb - xa) / 2, (yb - ya) / 2, (zb - za) / 2], bevel); // prettier-ignore
    block(7, far, y0, y1, -wide, wide);
    block(gap, 7, y0, y1, HOLE, wide);
    block(gap, 7, y0, y1, -wide, -HOLE);
    if (y1 > 4.9) block(gap, 7, 4.8, y1, -HOLE, HOLE);
  }
}
/** The tub from outside: what one sees over the rim and what throws its shade. Open where the pipes go through. */
function outside(
  kit: Kit,
  m: Model,
  material: MaterialId,
  t: TubShape,
  out: number,
  low: number,
): void {
  const mesh = m.round(material);
  const ring = (grow: number, y: number): V3[] => {
    const points: V3[] = [];
    const [hx, hz] = [t.long - t.corner, t.wide - t.corner];
    const r = t.corner + grow;
    for (let q = 0; q < 4; q++)
      for (let i = 0; i <= 10; i++) {
        const a = ((q + i / 10) * Math.PI) / 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        points.push([(q === 0 || q === 3 ? hx : -hx) + c * r, y, (q < 2 ? hz : -hz) + s * r]);
      }
    points.push(points[0]!);
    return points;
  };
  // Where the pipes lead is dark.
  const dark = m.flat(kit.of("plaster", 0x07090d));
  for (const s of [-1, 1]) dark.box([s * (t.long + 6.4), 1, 0], [0.3, 4.4, 4.4], 0);
  mesh.grid([ring(1.5, t.rim - 0.3), ring(out, t.rim - 1.6), ring(out * 0.9, 1), ring(-1, low)]);
}

// ---------------------------------------------------------------- places

export const PLACES: Readonly<Record<TubName, Place>> = {
  rolltop: {
    min: [-78, FLOOR, -58],
    max: [78, 62, 66],
    shade: [-0.02, 0, 0.035],
    lit: [0.012, 0.004, -0.012],
    water: { place: 0, nets: 1, swallows: [0.42, 0.06, 0.05], murk: 0.03, colour: [0.06, 0.40, 0.44], rain: 0 }, // prettier-ignore
    air(env) {
      env.sun = { direction: [0.42, 0.62, -0.66], color: [4.2, 3.85, 3.2] };
      env.sky = 2.6;
      env.clouds = 0.2;
      env.night = 0;
      env.lamps = 0;
      env.fogDensity = 0.0009;
      env.exposure = 1;
      env.rain = env.wetness = 0;
    },
    lamps: [],
    async build(kit, t) {
      const { min, max } = this;
      const far = new Model();
      const window = [-34, 40, 9, 52] as const;
      room(kit, far, min, max, wainscot(kit, 17, 0xeef2ea, 0x3f8f96, 0xcfe4da), window, kit.of("plaster", 0xf6efe2)); // prettier-ignore
      // A floor of black and white.
      const [pale, dark] = [kit.of("tile", 0xf1ece0, { tiling: 0.06 }), kit.of("tile", 0x2d4a52, { tiling: 0.06 })]; // prettier-ignore
      for (let i = 0; i < 13; i++)
        for (let k = 0; k < 11; k++) {
          const [x, z] = [min[0] + i * 12, min[2] + k * 12];
          far.flat((i + k) % 2 ? pale : dark).face([[x, FLOOR, z], [x + 12, FLOOR, z], [x + 12, FLOOR, z + 12], [x, FLOOR, z + 12]], [0, 1, 0]); // prettier-ignore
        }
      kit.place(far, false);
      await breathe();
      const m = new Model();
      const white = kit.of("wood", 0xfbf7ee, { roughness: 0.9 });
      sash(m, white, min[2] + 1, window, 4, 3);
      // Beyond the window: a hill and a tree in the morning.
      const out = new Model();
      ball(
        out.round(kit.of("leaf", 0x8fbf6a, { tiling: 0.02 })),
        [-30, -60, -190],
        [150, 78, 60],
        24,
      );
      for (const [x, y, z, r] of [[52, 30, -120, 20], [70, 22, -126, 17], [40, 18, -116, 14], [58, 44, -124, 13]] as const) ball(out.round(kit.of("leaf", 0x4f8a45, { tiling: 0.04 })), [x, y, z], r, 14); // prettier-ignore
      kit.place(out, false);
      const cloth = new Model();
      curtain(kit, cloth, -52, -30, 4, 57, min[2] + 5, 0xe9705a);
      curtain(kit, cloth, 58, 36, 4, 57, min[2] + 5, 0xe9705a);
      cloth.round(kit.of("metal", 0xe2ad4d, { metallic: 1 })).pipe([[-56, 57, min[2] + 5], [62, 57, min[2] + 5]], 0.9, 12); // prettier-ignore
      // Towels, shelf and bottles on the other wall.
      const rail = kit.of("metal", 0xe2ad4d, { metallic: 1 });
      cloth.round(rail).pipe([[-52, 32, max[2] - 4], [-6, 32, max[2] - 4]], 0.8, 12); // prettier-ignore
      towel(kit, cloth, [-38, 31.4, max[2] - 4], 20, 24, 0x5fb3b8, 0xfdf6e6);
      towel(kit, cloth, [-15, 31.4, max[2] - 4], 14, 18, 0xf6c04e, 0xfdf6e6);
      kit.place(cloth, false);
      await breathe();
      const things = new Model();
      things.flat(kit.of("wood", 0xc98f55)).box([34, 23.5, max[2] - 7], [30, 0.9, 6.5], 0.3);
      for (const x of [12, 56]) things.flat(kit.of("wood", 0xc98f55)).box([x, 20, max[2] - 5], [0.8, 3.6, 4], 0.3); // prettier-ignore
      bottle(kit, things, [12, 24.4, max[2] - 8], 3.6, 17, 0x3f9fb0, 0xe2ad4d);
      bottle(kit, things, [21, 24.4, max[2] - 7], 3, 13, 0xe8705c, 0xf5e6c8);
      bottle(kit, things, [29, 24.4, max[2] - 8.5], 2.6, 19, 0x79b04e, 0xe2ad4d);
      duck(kit, things, [41, 24.4, max[2] - 7], 3.4, Math.PI * 0.6);
      plant(kit, things, [55, 24.4, max[2] - 7], 1.5, 0xf0e4d0, 0x5a9a48);
      // On the sill.
      plant(kit, things, [-22, 8.1, min[2] + 4], 1.5, 0xd86f4c, 0x6aa84f);
      bottle(kit, things, [31, 8.1, min[2] + 4.5], 2.6, 12, 0xb06fc0, 0xe2ad4d);
      kit.place(things, false);
      await breathe();
      const brass = kit.of("metal", 0xe9b24f, { metallic: 1 });
      const near = new Model();
      tap(kit, near, t, 1, brass, 0x3f7fd0);
      kit.place(near, true, true);
      tap(kit, m, t, -1, brass, 0xd8422e);
      outside(kit, m, kit.of("toy", 0x2f7f8a, { clearcoat: 1, tiling: 0.1 }), t, 2.2, -11);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          // Lion's feet, more or less.
          m.round(brass).pipe(curve([[x * 15, -8, z * 9], [x * 18, -11, z * 12], [x * 17, -15, z * 11.5], [x * 19, -16.4, z * 13]]), 1.3, 12); // prettier-ignore
          ball(m.round(brass), [x * 19, -15.8, z * 13], 1.7, 14);
        }
      kit.place(m);
    },
  },
  boiler: {
    min: [-70, FLOOR, -52],
    max: [70, 56, 56],
    shade: [0.012, 0, 0.012],
    lit: [0.04, 0.0, -0.05],
    water: { place: 1, nets: 0.4, swallows: [0.75, 0.1, 0.09], murk: 0.17, colour: [0.004, 0.2, 0.25], rain: 0 }, // prettier-ignore
    air(env) {
      env.sun = { direction: [-0.5, 0.6, -0.62], color: [0.16, 0.24, 0.44] };
      env.sky = 0.42;
      env.clouds = 0.1;
      env.night = 1;
      env.lamps = 1;
      env.fogDensity = 0.004;
      env.exposure = 0.95;
      env.rain = env.wetness = 0;
    },
    lamps: [
      { at: [-19, 17.5, -23], colour: 0xffb978, power: 1900, range: 84, flicker: 0.5 },
      { at: [21, 19.5, -22.5], colour: 0xffb978, power: 1900, range: 84, flicker: 0.5 },
      { at: [-22, 18.5, 22], colour: 0xffb26c, power: 1700, range: 84, flicker: 0.5 },
      { at: [17, 16.5, 23.5], colour: 0xffb26c, power: 1700, range: 84, flicker: 0.5 },
      { at: [0, 34, 0], colour: 0xffcf9a, power: 2800, range: 60, flicker: 0.14, to: [0, 0, 0] },
      { at: [-34, 34, -30], colour: 0xffc488, power: 2600, range: 70, flicker: 0.2 },
      { at: [36, 30, -28], colour: 0xffc488, power: 2200, range: 70, flicker: 0.2 },
      { at: [-30, -12, 28], colour: 0xff5a1c, power: 900, range: 44, flicker: 0.8 },
    ],
    async build(kit, t) {
      const { min, max } = this;
      const far = new Model();
      const window = [-20, 18, 16, 42] as const;
      const brick = (m: Model, points: V3[], out: V3): void => m.flat(kit.of("stone", 0x8a5a44, { tiling: 0.06 })).face(points, out); // prettier-ignore
      room(kit, far, min, max, brick, window, kit.of("wood", 0x4a3524, { tiling: 0.04 }));
      floorOf(far, kit.of("stone", 0x6a5a4c, { tiling: 0.04 }), min, max);
      // Beams under the ceiling.
      for (const x of [-52, -26, 0, 26, 52]) far.flat(kit.of("wood", 0x5a3d26)).box([x, max[1] - 3, 2], [2.6, 3.2, 54], 0.4); // prettier-ignore
      kit.place(far, false);
      await breathe();
      const m = new Model();
      sash(m, kit.of("wood", 0x5a3d26), min[2] + 1, window, 3, 2);
      // A masonry block carries the copper; its top is a ledge for candles.
      const stone = kit.of("stone", 0x9a8876, { tiling: 0.08 });
      const y = t.rim - 1.4;
      for (const s of [-1, 1]) {
        m.flat(stone).box(
          [0, (FLOOR + y) / 2, s * (t.wide + 8.2)],
          [40, (y - FLOOR) / 2, 6.6],
          0.6,
        );
      }
      ends(m, stone, t, 2.6, 21, FLOOR, y, t.wide + 14, 0.5);
      const metal = kit.of("metal", 0xd9793f, { metallic: 1 });
      outside(kit, m, metal, t, 1.8, -6);
      candle(kit, m, [-19, y + 0.5, -23], 1.5, 9.5);
      candle(kit, m, [-14.5, y + 0.5, -25.5], 1.2, 5.5);
      candle(kit, m, [21, y + 0.5, -22.5], 1.6, 11.5);
      candle(kit, m, [-22, y + 0.5, 22], 1.6, 10.5);
      candle(kit, m, [17, y + 0.5, 23.5], 1.4, 8.5);
      candle(kit, m, [21.5, y + 0.5, 25], 1.2, 5);
      candle(kit, m, [t.long + 11, y + 0.5, -13], 1.6, 8);
      candle(kit, m, [-t.long - 11, y + 0.5, 12], 1.6, 9);
      kit.place(m);
      await breathe();
      const things = new Model();
      // The washing hangs from wall to wall.
      const rope = kit.of("wood", 0xcbb48a);
      things.round(rope).pipe(curve([[-70, 44, -30], [-20, 38, -32], [30, 38, -32], [70, 45, -30]]), 0.35, 7); // prettier-ignore
      towel(kit, things, [-40, 40, -31], 18, 17, 0xd9cdb4, 0xb0503a);
      towel(kit, things, [38, 39, -31.5], 22, 15, 0x7f93a8, 0xe8dcc4);
      things.round(rope).pipe(curve([[-70, 46, 34], [0, 39, 36], [70, 46, 34]]), 0.35, 7); // prettier-ignore
      towel(kit, things, [-22, 41, 35.4], 16, 18, 0xa8543c, 0xe8dcc4);
      towel(kit, things, [24, 41, 35.4], 20, 14, 0xe2d6bc, 0x5f7f8a);
      // Copper pans, garlic and a washboard on the wall.
      for (const [x, r] of [
        [-52, 7],
        [-36, 5.4],
        [40, 6.4],
        [54, 4.6],
      ] as const) {
        // It hangs flat on the wall, its bottom to the room.
        const pan = new Model();
        pan.round(metal).lathe([[0, r], [2.6, r], [3, r * 0.94], [3, 0.01]], 28, [0, 0, 0], "x"); // prettier-ignore
        pan.round(metal).pipe([[1, r * 0.9, 0], [1, r + 6, 0]], 0.6, 8); // prettier-ignore
        things
          .round(metal)
          .append(pan.round(metal), { at: [x, 24, min[2] + 1], yaw: -Math.PI / 2 });
      }
      things.flat(kit.of("wood", 0x7a5636)).box([0, 12.4, max[2] - 5], [48, 0.9, 5], 0.3);
      for (const [x, r, h, c] of [[-38, 4, 13, 0x8a5f3a], [-26, 3.4, 10, 0x5f7a5a], [-14, 3, 15, 0x3f5a6a], [6, 4.2, 11, 0x9a4a34], [20, 3, 14, 0x6a5a3a], [34, 3.8, 12, 0x4a5f4a]] as const) bottle(kit, things, [x, 13.3, max[2] - 5.4], r, h, c, 0xb9843a, 0xd8c8a4); // prettier-ignore
      kit.place(things, false);
      // The fire's mouth.
      const fire = new Model();
      ball(fire.round(kit.glow(0xff4a14, 9)), [-30, -13, 33], [5, 2.2, 0.8], 14);
      kit.place(fire, false);
      await breathe();
    },
  },
  hotel: {
    min: [-84, FLOOR, -46],
    max: [84, 58, 58],
    shade: [0.012, -0.004, 0.03],
    lit: [0.01, 0, 0.012],
    water: { place: 2, nets: 0.55, swallows: [0.15, 0.04, 0.03], murk: 0.02, colour: [0.02, 0.15, 0.19], rain: 0 }, // prettier-ignore
    air(env) {
      env.sun = { direction: [0.3, 0.72, -0.62], color: [0.28, 0.4, 0.85] };
      env.sky = 0.5;
      env.clouds = 0.9;
      env.night = 1;
      env.lamps = 1;
      env.fogDensity = 0.0035;
      env.exposure = 1;
      env.rain = env.wetness = 0;
    },
    lamps: [
      { at: [-34, 24, -40], colour: 0xff2f8e, power: 6000, range: 84, flicker: 0.05 },
      { at: [30, 26, -40], colour: 0x1fc8ff, power: 6000, range: 84 },
      { at: [0, 13, -34], colour: 0xffb03a, power: 700, range: 50, flicker: 0.1 },
      { at: [0, 48, 6], colour: 0xffe0b8, power: 11000, range: 90, to: [0, 0, 0] },
      { at: [-58, 26, 40], colour: 0xffc890, power: 1100, range: 50 },
      { at: [58, 26, 40], colour: 0xffc890, power: 1100, range: 50 },
      { at: [-20, -0.6, 0], colour: 0x3fe0e0, power: 26, range: 16 },
      { at: [20, -0.6, 0], colour: 0x3fe0e0, power: 26, range: 16 },
    ],
    async build(kit, t) {
      const { min, max } = this;
      const far = new Model();
      const window = [-72, 72, 9.5, 54] as const;
      const tiled = (m: Model, points: V3[], out: V3): void => m.flat(kit.of("tile", 0x1f5560)).face(points, out); // prettier-ignore
      room(kit, far, min, max, tiled, window, kit.of("plaster", 0x26343e));
      floorOf(far, kit.of("tile", 0x223038), min, max);
      kit.place(far, false);
      await breathe();
      // The city behind the glass: dark blocks with lit rooms, and signs.
      const city = new Model();
      const lit = [kit.glow(0xffc878, 1.6), kit.glow(0xbfe0ff, 0.9), kit.glow(0xff9a5a, 1.1)];
      for (let i = 0; i < 17; i++) {
        const x = -190 + i * 24 + ((i * 7) % 9);
        const z = -120 - ((i * 37) % 60);
        const high = 26 + ((i * 53) % 62);
        const w = 9 + ((i * 5) % 6);
        city
          .flat(kit.of("plaster", 0x141a26))
          .box([x, high / 2 - 30, z], [w, high / 2 + 30, 9], 0.3);
        for (let k = 0; k < 34; k++) {
          const n = (i * 131 + k * 71) % 97;
          if (n > 42) continue;
          const [px, py] = [
            x - w + 2.2 + (k % 4) * ((2 * w - 4.4) / 3),
            high - 4 - Math.floor(k / 4) * 6,
          ];
          if (py < -6) continue;
          city.flat(lit[n % 3]!).box([px, py, z + 9.1], [1.3, 1.7, 0.1], 0);
        }
      }
      const pink = kit.glow(0xff2f8e, 12);
      const cyan = kit.glow(0x27cfff, 11);
      const gold = kit.glow(0xffb03a, 10);
      const line = (material: MaterialId, points: readonly P2[], x: number, y: number, s: number, z = -74): void => // prettier-ignore
        city.round(material).pipe(curve(points.map(([a, b]) => [x + a * s, y + b * s, z] as V3), 5), 0.62, 8); // prettier-ignore
      // A duck in one stroke, waves, a moon, and a drop.
      line(pink, [[-1.5, 0.5], [-1.1, -0.2], [0, -0.45], [1, -0.15], [1.2, 0.5], [0.75, 0.75], [1, 1.2], [0.85, 1.75], [0.3, 1.85], [0.05, 1.4], [0.25, 0.9], [-0.4, 0.55], [-1.5, 0.5]], -38, 24, 10); // prettier-ignore
      line(gold, [[1, 1.5], [1.6, 1.35], [1.02, 1.2]], -38, 24, 10); // prettier-ignore
      for (const k of [0, 1, 2]) line(cyan, Array.from({ length: 13 }, (_, i) => [i / 2 - 3, 0.38 * Math.sin((i * Math.PI) / 2) - k * 0.75] as const), 36, 30, 6.4); // prettier-ignore
      line(cyan, [[-1.7, -1.1], [0, -1.3], [1.7, -1.1]], -38, 24, 10); // prettier-ignore
      line(gold, Array.from({ length: 13 }, (_, i) => [Math.cos(0.6 + i * 0.42) * 1, Math.sin(0.6 + i * 0.42) * 1] as const), 36, 43, 5.5); // prettier-ignore
      line(pink, [[0, 1.4], [0.7, 0.3], [0.55, -0.5], [0, -0.75], [-0.55, -0.5], [-0.7, 0.3], [0, 1.4]], 2, 28, 7); // prettier-ignore
      kit.place(city, false);
      await breathe();
      const m = new Model();
      const steel = kit.of("metal", 0xe4e9ee, { metallic: 1 });
      sash(m, kit.of("metal", 0x3a4048, { metallic: 1 }), min[2] + 1, window, 4, 1, 1.2);
      // A deck of dark stone around the tub, flush with its rim.
      const y = t.rim - 0.9;
      const deck = kit.of("tile", 0x2c3b46, { tiling: 0.05 });
      for (const s of [-1, 1]) {
        m.flat(deck).box([0, (FLOOR + y) / 2, s * (t.wide + 9.5)], [60, (y - FLOOR) / 2, 8.4], 0.4);
      }
      ends(m, deck, t, 1.3, 33, FLOOR, y, t.wide + 1.2, 0.35);
      outside(kit, m, steel, t, 1.4, -2);
      // Towels rolled in a heap, a tray with glasses, an orchid, a lamp.
      const roll = (x: number, h: number, z: number, c: number): void => {
        const mesh = m.round(kit.of("cloth", c));
        mesh.lathe([[x - 7, 0.01], [x - 7, 1.7], [x - 6.8, 2], [x + 6.8, 2], [x + 7, 1.7], [x + 7, 0.01]], 22, [0, h, z], "x"); // prettier-ignore
        m.round(kit.of("cloth", 0xffffff)).pipe(Array.from({ length: 26 }, (_, i) => [x + 7.05, h + Math.sin(i * 0.55) * (0.3 + i * 0.05), z + Math.cos(i * 0.55) * (0.3 + i * 0.05)] as V3), 0.12, 5); // prettier-ignore
      };
      roll(-22, y + 2, 21.5, 0xf4f1ea);
      roll(-22, y + 2, 25.6, 0x2fb0b0);
      roll(-22, y + 5.4, 23.5, 0xe88aa8);
      for (const [x, z, c] of [
        [22, 24, 0xff7a5a],
        [28, 21.5, 0xffc24a],
      ] as const) {
        const glass = m.round(kit.of("toy", c, { roughness: 0.4, clearcoat: 1 }));
        turned(glass, [x, y, z], [[0, 0.01], [0, 1.7], [0.2, 1.8], [0.35, 0.35], [3.4, 0.3], [3.8, 0.9], [6.4, 2.2], [6.4, 0.01]]); // prettier-ignore
        m.round(kit.of("toy", 0x2f9a5a)).pipe(
          [
            [x, y + 5, z],
            [x + 1.8, y + 10, z - 0.6],
          ],
          0.2,
          6,
        );
      }
      m.flat(kit.of("metal", 0xd8a040, { metallic: 1 })).box([25, y + 0.05, 23], [8, 0.25, 5], 0.2);
      plant(kit, m, [-46, y, -22], 1.9, 0x1f2a33, 0x2f7a52, 16);
      plant(kit, m, [47, y, -22], 1.9, 0x1f2a33, 0x2f7a52, 16);
      candle(kit, m, [0, y + 0.4, -21.5], 1.2, 3.6);
      candle(kit, m, [4.2, y + 0.4, -23], 1, 5);
      kit.place(m);
      await breathe();
      const things = new Model();
      for (const x of [-58, 58]) {
        turned(things.round(kit.of("toy", 0xf0dcb8, { emissive: rgb(0xffc890, 2.4) })), [x, 23, 46], [[0, 3.4], [9, 4.8]]); // prettier-ignore
        turned(things.round(steel), [x, FLOOR, 46], [[0, 6], [1, 6], [1.4, 0.7], [40, 0.6]]); // prettier-ignore
      }
      things.flat(kit.of("wood", 0x3a2c26)).box([0, 20, max[2] - 5], [36, 0.8, 5], 0.3);
      for (const [x, r, h, c] of [[-28, 3.2, 14, 0xd05a80], [-19, 2.6, 10, 0x2f9fb0], [-11, 3.4, 16, 0x3a4a78], [14, 3, 12, 0xe0b04a], [24, 3.6, 15, 0x3f8f70]] as const) bottle(kit, things, [x, 20.8, max[2] - 5], r, h, c, 0xe4e9ee); // prettier-ignore
      duck(kit, things, [2, 20.8, max[2] - 5], 2.8, Math.PI * 0.5, 0xffffff);
      kit.place(things, false);
    },
  },
  sink: {
    min: [-86, FLOOR, -44],
    max: [86, 60, 70],
    shade: [0.0, 0.004, 0.02],
    lit: [0.035, 0.012, -0.03],
    water: { place: 3, nets: 0.8, swallows: [0.22, 0.05, 0.045], murk: 0.045, colour: [0.14, 0.40, 0.46], rain: 0 }, // prettier-ignore
    air(env) {
      env.sun = { direction: [-0.62, 0.5, -0.6], color: [4.2, 2.9, 1.65] };
      env.sky = 1.9;
      env.clouds = 0.3;
      env.night = 0;
      env.lamps = 0.6;
      env.fogDensity = 0.0009;
      env.exposure = 1;
      env.rain = env.wetness = 0;
    },
    lamps: [{ at: [40, 40, 40], colour: 0xffc27a, power: 2400, range: 90 }],
    async build(kit, t) {
      const { min, max } = this;
      const far = new Model();
      const window = [-46, 38, 20, 56] as const;
      room(kit, far, min, max, wainscot(kit, 17, 0xf4e6c8, 0xd9683c, 0xf2e3cc), window, kit.of("plaster", 0xf4ecdd)); // prettier-ignore
      floorOf(far, kit.of("wood", 0x9a6a42), min, max);
      kit.place(far, false);
      await breathe();
      const m = new Model();
      sash(m, kit.of("wood", 0x6f9a86, { roughness: 0.9 }), min[2] + 1, window, 3, 1);
      const out = new Model();
      ball(
        out.round(kit.of("leaf", 0xa9b85a, { tiling: 0.02 })),
        [30, -70, -210],
        [170, 92, 60],
        24,
      );
      for (const [x, y, z, r] of [[-60, 40, -110, 18], [-74, 28, -112, 16], [-46, 26, -108, 13]] as const) ball(out.round(kit.of("leaf", 0xd98a3a, { tiling: 0.04 })), [x, y, z], r, 14); // prettier-ignore
      kit.place(out, false);
      // The worktop.
      const y = t.rim - 0.85;
      const top = kit.of("wood", 0xc98d58, { tiling: 0.06 });
      m.flat(top).box([0, y - 2, -(t.wide + 14)], [86, 2, 12.8], 0.5);
      m.flat(top).box([0, y - 2, t.wide + 9.5], [86, 2, 8.3], 0.5);
      ends(m, top, t, 1.4, 64, y - 4, y, t.wide + 1.3, 0.35);
      m.flat(kit.of("wood", 0x4f7f78, { roughness: 1 })).box(
        [0, -7, t.wide + 16],
        [86, 10, 0.6],
        0.2,
      );
      const steel = kit.of("metal", 0xdfe3e6, { metallic: 1 });
      outside(kit, m, steel, t, 1.5, -5);
      kit.place(m);
      await breathe();
      const dishes = new Model();
      // The tap: one high bow, right over the middle.
      turned(dishes.round(steel), [0, 0, -(t.wide + 5)], [[y, 3.2], [y + 0.8, 3.2], [y + 1.4, 1.8], [y + 8, 1.6]]); // prettier-ignore
      dishes.round(steel).pipe(curve([[0, y + 6, -(t.wide + 5)], [0, y + 18, -(t.wide + 4.5)], [0, y + 24.5, -10], [0, y + 21, -1.6], [0, y + 16.5, -0.6]]), 1.35, 18); // prettier-ignore
      dishes.round(steel).pipe([[1.4, y + 5, -(t.wide + 5)], [8, y + 8.4, -(t.wide + 5)]], 0.75, 12); // prettier-ignore
      ball(
        dishes.round(kit.of("toy", 0xd9683c, { clearcoat: 1 })),
        [8.4, y + 8.6, -(t.wide + 5)],
        1.4,
        14,
      );
      // Plates against the wall, a stack beside, mugs, a pan.
      const plate = (x: number, h: number, z: number, r: number, c: number, rim: number): void => {
        turned(dishes.round(kit.of("toy", c, { clearcoat: 1, tiling: 0.05 })), [x, h, z], [[0, 0.01], [0, r * 0.55], [0.5, r * 0.62], [1.15, r], [1.35, r], [0.8, r * 0.62], [0.55, r * 0.5], [0.5, 0.01]], 40); // prettier-ignore
        turned(dishes.round(kit.of("toy", rim, { clearcoat: 1 })), [x, h, z], [[1.1, r * 1.01], [1.42, r * 1.004], [1.4, r * 0.93]], 40); // prettier-ignore
      };
      for (let i = 0; i < 7; i++) plate(-34 + ((i * 3) % 4) * 0.4, y + i * 1.15, -(t.wide + 12), 9.6 - (i % 3) * 0.3, i % 2 ? 0xfaf6ea : 0xf2e6cc, i % 3 ? 0x3f7fa8 : 0xd9683c); // prettier-ignore
      plate(-34, y + 8.1, -(t.wide + 12), 6, 0x8fc0b8, 0xfaf6ea);
      const mug = (x: number, z: number, c: number, r = 3.6, high = 8, turn = 0.6): void => {
        turned(dishes.round(kit.of("toy", c, { clearcoat: 1 })), [x, y, z], [[0, 0.01], [0, r * 0.9], [0.5, r], [high, r], [high + 0.2, r * 0.95], [high, r * 0.9], [1, r * 0.88], [0.9, 0.01]], 32); // prettier-ignore
        const [c1, s1] = [Math.cos(turn), Math.sin(turn)];
        dishes.round(kit.of("toy", c, { clearcoat: 1 })).pipe(curve([[0.95, 0.8], [1.7, 0.78], [1.85, 0.45], [1.5, 0.22], [0.95, 0.2]].map(([a, b]) => [x + c1 * a! * r, y + b! * high, z + s1 * a! * r] as V3)), 0.55, 10); // prettier-ignore
      };
      mug(26, -(t.wide + 8), 0xd9683c);
      mug(36, -(t.wide + 12), 0x3f7fa8, 4, 9, 2.4);
      mug(-t.long - 12, 13, 0xf4c04a, 3.8, 8.4, -0.8);
      mug(-t.long - 20, 5, 0x6aa87a, 3.4, 7.4, 3.6);
      // Washing-up liquid, a brush, a dishcloth over the edge, a plant.
      bottle(kit, dishes, [15, y, -(t.wide + 9)], 3.6, 17, 0x5fbf5a, 0xf2f2ee, 0xfdf4d8);
      const handle = kit.of("wood", 0xe2b57d);
      dishes.round(handle).pipe(curve([[t.long + 8, y + 1.6, 12], [t.long + 18, y + 2.6, 9], [t.long + 30, y + 1.3, 7]]), 1, 12); // prettier-ignore
      ball(
        dishes.round(kit.of("cloth", 0xf3ead2)),
        [t.long + 7, y + 1.4, 12.2],
        [3.6, 1.6, 3.2],
        16,
      );
      towel(kit, dishes, [30, y + 2.4, t.wide + 17.6], 22, 10, 0xf2ead8, 0xd9683c);
      plant(kit, dishes, [-58, y, -(t.wide + 13)], 1.7, 0xe2754a, 0x6f9f45, 16);
      duck(kit, dishes, [-20, y, t.wide + 9], 2.2, 1.9, 0xf7c325);
      kit.place(dishes);
      await breathe();
      const shelf = new Model();
      for (const h of [20, 40]) {
        shelf.flat(kit.of("wood", 0xb87a48)).box([0, h, max[2] - 5], [64, 0.9, 5], 0.3);
        for (let i = 0; i < 11; i++) {
          const x = -56 + i * 11.2;
          const c = [0xd9683c, 0x3f7fa8, 0xf4c04a, 0x6aa87a, 0xf2e6cc][(i + h) % 5]!;
          if (i % 3 === 1)
            turned(shelf.round(kit.of("toy", c, { clearcoat: 1 })), [x, h + 0.9, max[2] - 5], [[0, 0.01], [0, 2.6], [1, 3.4], [4.5, 4.2], [4.5, 0.01]]); // prettier-ignore
          else
            bottle(
              kit,
              shelf,
              [x, h + 0.9, max[2] - 5],
              2.6 + (i % 2),
              9 + ((i * 5) % 7),
              c,
              0xc9a25a,
            );
        }
      }
      kit.place(shelf, false);
    },
  },
  pond: {
    min: [-90, -10, -80],
    max: [90, 60, 80],
    shade: [-0.012, 0.004, 0.016],
    lit: [0.0, 0.008, -0.008],
    water: { place: 4, nets: 0.18, swallows: [0.34, 0.12, 0.16], murk: 0.13, colour: [0.03, 0.15, 0.12], rain: 1 }, // prettier-ignore
    air(env) {
      env.sun = { direction: [0.35, 0.72, -0.6], color: [1.35, 1.32, 1.2] };
      env.sky = 2.1;
      env.clouds = 0.82;
      env.night = 0;
      env.lamps = 1;
      env.fogDensity = 0.0022;
      env.fogColor = [0.35, 0.42, 0.42];
      env.exposure = 1;
      env.rain = 0.55;
      env.wetness = 0.9;
    },
    lamps: [
      { at: [-24, 16, -27], colour: 0xffb45a, power: 900, range: 40, flicker: 0.2 },
      { at: [27, 16, 27], colour: 0xffb45a, power: 900, range: 40, flicker: 0.2 },
    ],
    async build(kit, t) {
      const far = new Model();
      const y = t.rim - 1;
      const grass = kit.of("leaf", 0x4f7a34, { tiling: 0.03, roughness: 1.8, porosity: 0.3 });
      // The lawn, open where the pond is.
      const ring = (r: number, h: number, deep: number): V3[] =>
        Array.from({ length: 49 }, (_, i) => {
          const a = (i / 48) * TAU;
          return [Math.cos(a) * (t.long + r), h, Math.sin(a) * (t.wide + r * deep)];
        });
      far.round(grass).grid([ring(5, y - 1.4, 1), ring(12, y - 0.6, 1), ring(40, y + 1, 1), ring(110, y + 8, 1.2), ring(260, y + 30, 1.3)]); // prettier-ignore
      await breathe();
      // Hedges and trees all around, pale with rain.
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU + (i % 3) * 0.05;
        const r = 92 + ((i * 29) % 46);
        const s = 15 + ((i * 17) % 13);
        const c = [0x4a6f3a, 0x3a5f3a, 0x64803c, 0x55683a][i % 4]!;
        const [x, z] = [Math.cos(a) * r * 1.15, Math.sin(a) * r];
        const mesh = far.round(kit.of("leaf", c, { tiling: 0.035, roughness: 2 }));
        ball(mesh, [x, y + s * 0.75, z], [s, s * 1.05, s], 12);
        ball(mesh, [x + s * 0.6, y + s * 1.35, z + s * 0.2], s * 0.65, 10);
      }
      kit.place(far, false);
      await breathe();
      const m = new Model();
      // Boulders and slabs around the edge.
      const rock = kit.of("stone", 0x8d8b80, { porosity: 0.5 });
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU;
        const s = 2.6 + ((i * 1.37) % 1.9);
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const [x, z] = [squarish(c) * (t.long + 5.4), squarish(d) * (t.wide + 5.4)];
        if (Math.abs(z) < 5.4 && Math.abs(x) > t.long) continue;
        ball(m.round(rock), [x, y - 0.4 + (i % 3) * 0.3, z], [s * 1.25, s * 0.72, s], 11);
      }
      outside(kit, m, rock, t, 3.2, -6);
      await breathe();
      // Reeds, irises, big leaves.
      const reed = m.round(kit.of("leaf", 0x7fa04a, { porosity: 0.2 }));
      const dark = m.round(kit.of("leaf", 0x3f7a44, { porosity: 0.2 }));
      for (let i = 0; i < 74; i++) {
        const g = i % 6;
        const a = [0.9, 2.25, 3.75, 5.4, 1.9, 5.9][g]! + ((i * 0.37) % 0.42);
        const r = 8 + ((i * 2.3) % 6);
        const at: V3 = [Math.cos(a) * (t.long + r), y - 0.8, Math.sin(a) * (t.wide + r)];
        blade(i % 3 ? reed : dark, at, i * 2.1, 13 + ((i * 3.1) % 13), 2 + ((i * 1.1) % 5), 0.55 + (i % 4) * 0.1, 0.15); // prettier-ignore
      }
      for (const [x, z] of [[-33, 22], [12, -28], [-8, 29], [35, -20]] as const)
        for (let i = 0; i < 7; i++) blade(dark, [x, y - 0.6, z], i * 0.9 + x, 8 + (i % 3) * 2, 8 + (i % 2) * 2, 3.4, 0.5); // prettier-ignore
      // Irises.
      for (let i = 0; i < 13; i++) {
        const a = [0.95, 2.4, 3.9, 5.5][i % 4]! + ((i * 0.29) % 0.35);
        const [x, z] = [Math.cos(a) * (t.long + 10), Math.sin(a) * (t.wide + 10)];
        const h = y + 11 + ((i * 2.7) % 6);
        reed.pipe([[x, y - 1, z], [x + 0.6, h, z]], 0.24, 6); // prettier-ignore
        const petal = m.round(kit.of("leaf", i % 3 ? 0x8a6fd8 : 0xf2d04a, { roughness: 1.6 }));
        for (let k = 0; k < 6; k++) blade(petal, [x + 0.6, h - 0.2, z], k * 1.047, k % 2 ? 2.4 : 0.8, k % 2 ? 1 : 2.4, 0.75, k % 2 ? 0.2 : 1.2); // prettier-ignore
      }
      kit.place(m);
      await breathe();
      // Two lanterns of stone, a gnome's fishing rod, a snail.
      const things = new Model();
      for (const [x, z] of [
        [-24, -27],
        [27, 27],
      ] as const) {
        const grey = things.flat(kit.of("stone", 0xa09c8e, { porosity: 0.4 }));
        grey.box([x, y + 2.6, z], [1.7, 4, 1.7], 0.3);
        grey.box([x, y + 7, z], [3.6, 0.6, 3.6], 0.25);
        for (const a of [-1, 1]) for (const b of [-1, 1]) grey.box([x + a * 2.5, y + 10, z + b * 2.5], [0.5, 2.8, 0.5], 0.1); // prettier-ignore
        grey.box([x, y + 13, z], [4.6, 0.6, 4.6], 0.25);
        grey.box([x, y + 14.2, z], [3, 0.8, 3], 0.3);
        ball(things.round(kit.glow(0xffb45a, 14)), [x, y + 9.4, z], [1, 1.5, 1], 12);
      }
      ball(
        things.round(kit.of("toy", 0xc98a4a, { clearcoat: 0.6 })),
        [-9, y + 3.6, -(t.wide + 5.2)],
        [2.2, 2.2, 1.5],
        18,
      );
      things.round(kit.of("toy", 0xd8c49a, { clearcoat: 0.6 })).pipe(curve([[-12.6, y + 1.2, -(t.wide + 5.2)], [-9, y + 1.4, -(t.wide + 5.2)], [-5.8, y + 1.5, -(t.wide + 5)], [-4.8, y + 3.4, -(t.wide + 4.8)]]), 0.8, 12); // prettier-ignore
      for (const s of [-0.4, 0.4]) things.round(kit.of("toy", 0xd8c49a)).pipe([[-4.8, y + 3.6, -(t.wide + 4.8) + s], [-4, y + 5.6, -(t.wide + 4.6) + s * 2]], 0.2, 6); // prettier-ignore
      kit.place(things);
    },
  },
};

/** Takes the lamps of a place; returns their first floats, for flickering. */
export function light(engine: Engine, place: Place): void {
  const { lights, environment, lens } = engine;
  lights.count = 0;
  place.air(environment);
  lens.shade = place.shade;
  lens.lit = place.lit;
  for (const { at, colour, power, range, to } of place.lamps) {
    const d = to ? [to[0] - at[0], to[1] - at[1], to[2] - at[2]] : [0, -1, 0];
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    addLight(lights, {
      kind: to ? LightKind.spot : LightKind.point,
      position: at,
      direction: [d[0]! / l, d[1]! / l, d[2]! / l],
      color: rgb(colour, power),
      range,
      ...(to && { inner: 0.7, outer: 0.95, castsShadow: true }),
      noAir: !to,
    });
  }
}
export type TubKind = (typeof TUBS)[TubName];
