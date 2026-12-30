/** Terraces, ways, rings and gates: the diagram in stone and brass. */
import { Mesher, type V3 } from "@vektor/shell";
import { type Kit, Model } from "../look/kit";
import type { Flow } from "../rules/bpmn";
import { round } from "./plates";
import { gapTo, HALF_WAY, type Place, type Plan, type Spot, spotOn, WATER, type Way } from "./plan";
import { GATE } from "./walk";

const outlineOf = (p: Place, more: number): [number, number][] => {
  if (p.form === "slab") return round(p.hw + more, p.hd + more, 0.75 + more);
  if (p.form === "diamond") {
    const r = p.hw + more * Math.SQRT2;
    return [
      [r, 0],
      [0, -r],
      [-r, 0],
      [0, r],
    ];
  }
  return Array.from({ length: 48 }, (_, i) => {
    const a = (-i / 48) * Math.PI * 2;
    return [Math.cos(a) * (p.hw + more), Math.sin(a) * (p.hw + more)];
  });
};

/** A wall that follows an outline, from one height to another and from one width to another. */
function skirt(m: Mesher, p: Place, rows: readonly (readonly [more: number, y: number])[]): void {
  const lines = rows.map(([more, y]) =>
    outlineOf(p, more).map(([x, z]): V3 => [p.x + x, y, p.z + z]),
  );
  for (let r = 1; r < lines.length; r++) {
    const [a, b] = [lines[r - 1]!, lines[r]!];
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      const out: V3 = [
        a[i]![0] + a[j]![0] - 2 * p.x,
        r === lines.length - 1 && rows[r]![1] === rows[r - 1]![1] ? 9 : 0,
        a[i]![2] + a[j]![2] - 2 * p.z,
      ];
      m.face([a[i]!, a[j]!, b[j]!, b[i]!], out);
    }
  }
}

/** The paving of a place with its steps and its wall down into the ground. */
export function terrace(model: Model, kit: Kit, p: Place): void {
  const { of } = kit.stuff;
  const slab = of("slab", 0xf2e8d6);
  const wall = of("ashlar", 0xefe4d0);
  // A border around the inlay, a lip, and the wall under it.
  skirt(model.flat(slab), p, [
    [0.02, p.y - 0.002],
    [0.34, p.y - 0.002],
  ]);
  skirt(model.flat(slab), p, [
    [0.34, p.y - 0.002],
    [0.34, p.y - 0.13],
    [0.26, p.y - 0.17],
  ]);
  skirt(model.flat(wall), p, [
    [0.26, p.y - 0.15],
    [0.34, WATER - 2.6],
  ]);
}

/** Way of a flow as a causeway on arches, with the line of the diagram in brass on it. */
export function causeway(model: Model, kit: Kit, way: Way): void {
  const { of, brass } = kit.stuff;
  const top = model.flat(of("slab", 0xe9dcc4));
  const side = model.flat(of("ashlar", 0xf0e5d2));
  const line = model.flat(brass);
  const step = 0.45;
  const n = Math.max(2, Math.round(way.length / step));
  const bays = Math.max(1, Math.round(way.length / 4.4));
  const spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  interface Rib {
    x: number;
    y: number;
    z: number;
    /** To the right. */
    rx: number;
    rz: number;
    under: number;
  }
  const ribs: Rib[] = [];
  for (let i = 0; i <= n; i++) {
    const d = (i / n) * way.length;
    // The direction over a short stretch: round corners stay round.
    const a = { ...spotOn(way, d - 0.35, spot) };
    const b = { ...spotOn(way, d + 0.35, spot) };
    const { x, y, z } = spotOn(way, d, spot);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const u = ((((i / n) * bays) % 1) - 0.5) * 2;
    const open = Math.max(0, 1 - (u / 0.86) ** 2);
    const spring = WATER - 0.35;
    const crown = y - 0.42;
    const under =
      Math.abs(u) > 0.86
        ? WATER - 2.6
        : Math.max(spring, spring + (crown - spring) * Math.sqrt(open));
    ribs.push({ x, y, z, rx: -Math.cos(yaw), rz: Math.sin(yaw), under });
  }
  const at = (r: Rib, across: number, y: number): V3 => [
    r.x + r.rx * across,
    y,
    r.z + r.rz * across,
  ];
  const w = HALF_WAY;
  for (let i = 0; i < n; i++) {
    const [a, b] = [ribs[i]!, ribs[i + 1]!];
    const up: V3 = [0, 1, 0];
    top.face([at(a, -w, a.y), at(a, w, a.y), at(b, w, b.y), at(b, -w, b.y)], up);
    for (const s of [-1, 1]) {
      const out: V3 = [a.rx * s, 0, a.rz * s];
      const [inner, outer] = [w * s * 0.84, w * s * 1.06];
      const h = 0.13;
      // A kerb, and the face of the arch under it.
      top.face(
        [
          at(a, inner, a.y + h),
          at(a, outer, a.y + h),
          at(b, outer, b.y + h),
          at(b, inner, b.y + h),
        ],
        up,
      );
      top.face(
        [at(a, inner, a.y), at(a, inner, a.y + h), at(b, inner, b.y + h), at(b, inner, b.y)],
        [-out[0], 0, -out[2]],
      );
      top.face(
        [
          at(a, outer, a.y - 0.2),
          at(a, outer, a.y + h),
          at(b, outer, b.y + h),
          at(b, outer, b.y - 0.2),
        ],
        out,
      );
      top.face(
        [
          at(a, outer, a.y - 0.2),
          at(b, outer, b.y - 0.2),
          at(b, w * s, b.y - 0.2),
          at(a, w * s, a.y - 0.2),
        ],
        [0, -1, 0],
      );
      side.face(
        [
          at(a, w * s, a.under),
          at(a, w * s, a.y - 0.1),
          at(b, w * s, b.y - 0.1),
          at(b, w * s, b.under),
        ],
        out,
      );
    }
    side.face(
      [at(a, -w, a.under), at(a, w, a.under), at(b, w, b.under), at(b, -w, b.under)],
      [0, -1, 0],
    );
    if (Math.abs(a.under - b.under) > 1) {
      // The face of a pier.
      const [low, high] = [Math.min(a.under, b.under), Math.max(a.under, b.under)];
      const r = a.under < b.under ? b : a;
      const s = a.under < b.under ? 1 : -1;
      side.face(
        [at(r, -w, low), at(r, w, low), at(r, w, high), at(r, -w, high)],
        [r.rz * s, 0, -r.rx * s],
      );
    }
    if ((i / n) * way.length < way.length - 1.7)
      line.face(
        [
          at(a, -0.07, a.y + 0.012),
          at(a, 0.07, a.y + 0.012),
          at(b, 0.07, b.y + 0.012),
          at(b, -0.07, b.y + 0.012),
        ],
        up,
      );
  }
  // The arrow at the end of the line.
  const tip = { ...spotOn(way, way.length - 0.1, spot) };
  const base = { ...spotOn(way, way.length - 1.75, spot) };
  const [dx, dz] = [tip.x - base.x, tip.z - base.z];
  const l = Math.hypot(dx, dz) || 1;
  const [ox, oz] = [(-dz / l) * 0.6, (dx / l) * 0.6];
  line.face(
    [
      [tip.x, tip.y + 0.02, tip.z],
      [base.x + ox, base.y + 0.02, base.z + oz],
      [base.x - ox, base.y + 0.02, base.z - oz],
    ],
    [0, 1, 0],
  );
}

/** Stones to step on, between the border of a subprocess and its first or last event. They are not in the diagram. */
export function steps(model: Model, kit: Kit, way: Way): void {
  const stone = model.flat(kit.stuff.of("slab", 0xd6c8ae));
  const spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  for (let d = 0.6; d < way.length; d += 1.15) {
    const { x, y, z } = spotOn(way, d, spot);
    const n = 9;
    const rim = Array.from({ length: n }, (_, i): V3 => {
      const a = (-i / n) * Math.PI * 2 + d;
      const r = 0.62 + 0.09 * Math.sin(i * 2.7 + d * 3);
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
    stone.face(rim, [0, 1, 0]);
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % n]!;
      stone.face(
        [p, q, [q[0], WATER - 2.4, q[2]], [p[0], WATER - 2.4, p[2]]],
        [p[0] - x, 0, p[2] - z],
      );
    });
  }
}

/** The circle of an event, upright, to walk through. */
export function ring(model: Model, kit: Kit, p: Place, yaw: number): void {
  const { kind, event } = p.node;
  const { of, brass } = kit.stuff;
  const enamel =
    kind === "start"
      ? 0x3f9a63
      : kind === "end"
        ? 0xb23a2a
        : kind === "boundary"
          ? 0xd98b2b
          : 0x2f8f94;
  const paint = of("lacquer", enamel, { clearcoat: 0.5 });
  const [cx, cy, cz] = [p.x, p.y + 1.78, p.z];
  const [ux, uz] = [Math.cos(yaw), -Math.sin(yaw)];
  const torus = (radius: number, thick: number, m: Mesher, flat = 1): void => {
    const rows: V3[][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const row: V3[] = [];
      for (let k = 0; k < 14; k++) {
        const b = (k / 14) * Math.PI * 2;
        const r = radius + Math.cos(b) * thick;
        const d = Math.sin(b) * thick * flat;
        const s = Math.sin(a) * r;
        row.push([cx + ux * s + -uz * d, cy + Math.cos(a) * r, cz + uz * s + ux * d]);
      }
      rows.push(row);
    }
    m.grid(rows, true);
  };
  if (kind === "end") {
    torus(2, 0.2, model.round(paint), 1.2);
    torus(2, 0.225, model.round(brass), 0.25);
  } else if (kind === "start") {
    torus(2, 0.1, model.round(paint), 1.4);
    torus(2, 0.115, model.round(brass), 0.4);
  } else {
    torus(2.02, 0.075, model.round(paint), 1.4);
    torus(1.76, 0.055, model.round(paint), 1.4);
    // Small bolts hold the two together.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      model.flat(brass).pipe(
        [
          [cx + ux * s * 1.76, cy + c * 1.76, cz + uz * s * 1.76],
          [cx + ux * s * 2.02, cy + c * 2.02, cz + uz * s * 2.02],
        ],
        0.035,
        6,
      );
    }
  }
  // Two shoes that hold it upright.
  const shoe = model.flat(of("ashlar", 0xe4d6bd));
  for (const s of [-1, 1])
    shoe.box([cx + ux * s * 1.02, p.y + 0.12, cz + uz * s * 1.02], [0.34, 0.16, 0.36], 0.05, yaw);
  if (event) {
    const [bx, by, bz] = [cx, cy + 2.02, cz];
    model.round(brass).append(disc(0.62, 0.1), { at: [bx, by + 0.3, bz], yaw });
  }
}

/** A round plate that faces +z. */
export function disc(r: number, thick: number): Mesher {
  const m = new Mesher();
  const outline = Array.from({ length: 36 }, (_, i): [number, number] => {
    const a = (i / 36) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  m.prism(outline, [0, 0, 0], [1, 0, 0], [0, 1, 0], thick / 2);
  return m;
}

/** Posts of a gate, standing over a way near its beginning. Returns where its leaves hang. */
export function gatePosts(model: Model, kit: Kit, way: Way): Spot {
  const { of, brass } = kit.stuff;
  const spot: Spot = { x: 0, y: 0, z: 0, yaw: 0 };
  const s = { ...spotOn(way, Math.min(GATE + 0.35, way.length * 0.4), spot) };
  const [rx, rz] = [Math.cos(s.yaw), -Math.sin(s.yaw)];
  const stone = model.flat(of("ashlar", 0xf4e9d6));
  for (const k of [-1, 1]) {
    const [x, z] = [s.x + rx * k * 1.32, s.z + rz * k * 1.32];
    stone.box([x, s.y + 0.9, z], [0.23, 1.55, 0.23], 0.03, s.yaw);
    stone.box([x, s.y - 0.1, z], [0.32, 0.55, 0.32], 0.04, s.yaw);
    stone.box([x, s.y + 2.47, z], [0.3, 0.08, 0.3], 0.03, s.yaw);
    model.round(brass).lathe(
      [
        [0, 0.16],
        [0.06, 0.17],
        [0.12, 0.08],
        [0.2, 0.06],
        [0.22, 0],
      ],
      18,
      [x, s.y + 2.55, z],
      "y",
    );
  }
  // An iron bow over the way that carries the sign.
  const bow: V3[] = Array.from({ length: 17 }, (_, i): V3 => {
    const a = (i / 16) * Math.PI;
    const c = -Math.cos(a) * 1.32;
    return [s.x + rx * c, s.y + 2.5 + Math.sin(a) * 0.62, s.z + rz * c];
  });
  model.round(of("metal", 0x41504c, { metallic: 0.8 })).pipe(bow, 0.045, 8);
  return s;
}

/** Spots at the edge of a place that are furthest from every way in and out, best first. */
export function freeSpots(
  plan: Plan,
  p: Place,
  spots: readonly [number, number][],
  ways: readonly Way[],
): [number, number][] {
  const room = ([x, z]: readonly [number, number]): number => {
    let least = 9;
    for (const w of ways)
      for (let i = 0; i < w.xs.length; i++)
        least = Math.min(least, Math.hypot(w.xs[i]! - p.x - x, w.zs[i]! - p.z - z));
    for (const q of plan.places.values())
      if (q !== p && !plan.courts.has(q.id))
        least = Math.min(least, gapTo(q, p.x + x, p.z + z) + 1.5);
    return least;
  };
  return spots
    .map((s) => [s, room(s)] as const)
    .toSorted((a, b) => b[1] - a[1])
    .map(([s]) => s as [number, number]);
}

export const flowsAt = (plan: Plan, id: string): Flow[] =>
  [...plan.c.flows.values()].filter((f) => f.from === id || f.to === id);
