/**
 * The diagram as a place: every shape of the BPMN file becomes ground to stand on, every flow a way between two of
 * them. Right in the drawing is east, down is south. Knows nothing of the engine, and nothing of the rules.
 */
import { rounded, thread, trackOf } from "../look/geometry";
import type { Box, Case, Flow, Node } from "../rules/bpmn";

/** Metres to a pixel of the drawing. */
export const SCALE = 0.125;
/** Half the width of a way. */
export const HALF_WAY = 1.05;
/** Height of the water. */
export const WATER = 0;
/** The least and the most that a place stands above it. */
const [LOW, HIGH] = [1.1, 3.1];
const STEEP = 0.2;

export interface Place {
  id: string;
  node: Node;
  form: "disc" | "diamond" | "slab";
  x: number;
  z: number;
  y: number;
  /** Half of its size along x and z. */
  hw: number;
  hd: number;
}
/** A line through the world with its length at each corner. */
export interface Way {
  xs: number[];
  ys: number[];
  zs: number[];
  at: number[];
  length: number;
}
export interface Court extends Place {
  form: "slab";
}
export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Which way the line goes on: 0 towards +z. */
  yaw: number;
}

/** Metres from a point to the edge of a place, negative inside. */
export function gapTo(p: Place, x: number, z: number): number {
  const [dx, dz] = [Math.abs(x - p.x), Math.abs(z - p.z)];
  if (p.form === "disc") return Math.hypot(dx, dz) - p.hw;
  if (p.form === "diamond") return (dx + dz - p.hw) * Math.SQRT1_2;
  const [ox, oz] = [dx - p.hw, dz - p.hd];
  return Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) + Math.min(0, Math.max(ox, oz));
}

export function wayOf(points: readonly (readonly [number, number, number])[]): Way {
  const way: Way = { xs: [], ys: [], zs: [], at: [], length: 0 };
  for (const [x, y, z] of points) {
    const n = way.xs.length;
    if (n > 0) way.length += Math.hypot(x - way.xs[n - 1]!, z - way.zs[n - 1]!);
    way.xs.push(x);
    way.ys.push(y);
    way.zs.push(z);
    way.at.push(way.length);
  }
  return way;
}

export function spotOn(way: Way, distance: number, out: Spot): Spot {
  const d = Math.max(0, Math.min(way.length, distance));
  let i = 1;
  while (i < way.xs.length - 1 && way.at[i]! < d) i++;
  const span = way.at[i]! - way.at[i - 1]! || 1;
  const k = (d - way.at[i - 1]!) / span;
  const [ax, bx] = [way.xs[i - 1]!, way.xs[i]!];
  const [az, bz] = [way.zs[i - 1]!, way.zs[i]!];
  out.x = ax + (bx - ax) * k;
  out.z = az + (bz - az) * k;
  out.y = way.ys[i - 1]! + (way.ys[i]! - way.ys[i - 1]!) * k;
  out.yaw = Math.atan2(bx - ax, bz - az);
  return out;
}

/** How far along the way the nearest point of it is, and how far away: written into `out`. */
export function nearestOn(
  way: Way,
  x: number,
  z: number,
  out: { along: number; gap: number },
): typeof out {
  out.gap = Infinity;
  for (let i = 1; i < way.xs.length; i++) {
    const [ax, az] = [way.xs[i - 1]!, way.zs[i - 1]!];
    const [dx, dz] = [way.xs[i]! - ax, way.zs[i]! - az];
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const gap = Math.hypot(ax + dx * k - x, az + dz * k - z);
    if (gap < out.gap) {
      out.gap = gap;
      out.along = way.at[i - 1]! + (way.at[i]! - way.at[i - 1]!) * k;
    }
  }
  return out;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** The same number between 0 and 1 for the same name. */
export function chance(name: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

const group = (n: Node): string => n.scope ?? n.host ?? n.id;

export class Plan {
  readonly places = new Map<string, Place>();
  readonly courts = new Map<string, Court>();
  /** What all of it covers, in metres. */
  readonly min: [number, number];
  readonly max: [number, number];
  private readonly ox: number;
  private readonly oy: number;

  constructor(readonly c: Case) {
    const nodes = [...c.nodes.values()];
    const boxes: Box[] = nodes.map((n) => n.box);
    for (const pool of c.pools) if (pool.box) boxes.push(pool.box);
    const points = [...c.flows.values()].flatMap((f) => f.points);
    const xs = [...boxes.flatMap((b) => [b.x, b.x + b.w]), ...points.map((p) => p.x)];
    const ys = [...boxes.flatMap((b) => [b.y, b.y + b.h]), ...points.map((p) => p.y)];
    const [x0, x1] = [xs.reduce((a, b) => Math.min(a, b)), xs.reduce((a, b) => Math.max(a, b))];
    const [y0, y1] = [ys.reduce((a, b) => Math.min(a, b)), ys.reduce((a, b) => Math.max(a, b))];
    this.ox = (x0 + x1) / 2;
    this.oy = (y0 + y1) / 2;
    this.min = [this.x(x0), this.z(y0)];
    this.max = [this.x(x1), this.z(y1)];
    const heights = this.heights(nodes);
    for (const node of nodes) {
      const { box, kind, id } = node;
      const place: Place = {
        id,
        node,
        form:
          kind === "task" || kind === "sub"
            ? "slab"
            : kind === "xor" || kind === "and"
              ? "diamond"
              : "disc",
        x: this.x(box.x + box.w / 2),
        z: this.z(box.y + box.h / 2),
        y: heights.get(id)!,
        hw: (box.w / 2) * SCALE,
        hd: (box.h / 2) * SCALE,
      };
      this.places.set(id, place);
      if (kind === "sub" && nodes.some((n) => n.scope === id)) this.courts.set(id, place as Court);
    }
  }

  /** From the drawing's pixels to metres. */
  x(px: number): number {
    return (px - this.ox) * SCALE;
  }
  z(py: number): number {
    return (py - this.oy) * SCALE;
  }
  px(x: number): number {
    return x / SCALE + this.ox;
  }
  py(z: number): number {
    return z / SCALE + this.oy;
  }

  /** Everybody a height of their own, but no way steeper than STEEP. A courtyard is level with what hangs on it. */
  private heights(nodes: Node[]): Map<string, number> {
    const { flows } = this.c;
    const high = new Map<string, number>();
    for (const n of nodes) high.set(group(n), LOW + (HIGH - LOW) * chance(group(n), 5));
    for (let round = 0; round < 60; round++) {
      for (const f of flows.values()) {
        const [a, b] = [group(this.c.nodes.get(f.from)!), group(this.c.nodes.get(f.to)!)];
        if (a === b) continue;
        let length = 0;
        for (let i = 1; i < f.points.length; i++)
          length += Math.hypot(
            f.points[i]!.x - f.points[i - 1]!.x,
            f.points[i]!.y - f.points[i - 1]!.y,
          );
        const most = length * SCALE * STEEP;
        const [ya, yb] = [high.get(a)!, high.get(b)!];
        const over = Math.abs(ya - yb) - most;
        if (over <= 0) continue;
        const half = (Math.sign(ya - yb) * over) / 2;
        high.set(a, ya - half);
        high.set(b, yb + half);
      }
    }
    return new Map(nodes.map((n) => [n.id, high.get(group(n))!]));
  }

  /** Where one stands after a flow has led to `id`: inside a subprocess that is its start. */
  entryOf(id: string): Place {
    return this.places.get(id)!;
  }
  startOf(flow: Flow): Place {
    return this.places.get(flow.from)!;
  }

  /** The way of a flow as it is drawn, or as it is drawn anew when it leads somewhere else. */
  way(flow: Flow, to: string): Way {
    const [from, target] = [this.places.get(flow.from)!, this.places.get(to)!];
    const moved = to !== flow.to;
    const track =
      flow.points.length < 2
        ? thread(this.straight(from.node.box, target.node.box, flow), target.node.box)
        : moved
          ? thread(flow, target.node.box)
          : trackOf(rounded(flow.points, flow.loose ? 24 : 14));
    // Bridges that were drawn anew rise over whatever they cross.
    const arch = moved ? Math.min(4.2, 1.6 + track.length * SCALE * 0.06) : 0;
    const points: [number, number, number][] = [];
    // Corners close together enough for a smooth climb.
    for (let i = 0; i < track.points.length; i++) {
      const p = track.points[i]!;
      const next = track.points[i + 1];
      const steps = next ? Math.max(1, Math.ceil((track.at[i + 1]! - track.at[i]!) / 9)) : 1;
      for (let k = 0; k < steps; k++) {
        const d = next ? k / steps : 0;
        const x = p.x + ((next?.x ?? p.x) - p.x) * d;
        const y = p.y + ((next?.y ?? p.y) - p.y) * d;
        const t =
          (track.at[i]! + (next ? (track.at[i + 1]! - track.at[i]!) * d : 0)) / (track.length || 1);
        const high = from.y + (target.y - from.y) * smooth(t) + arch * Math.sin(Math.PI * t);
        points.push([this.x(x), high, this.z(y)]);
      }
    }
    return wayOf(points);
  }

  private straight(a: Box, b: Box, flow: Flow): Flow {
    const [ax, ay, bx, by] = [a.x + a.w / 2, a.y + a.h / 2, b.x + b.w / 2, b.y + b.h / 2];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const r = Math.min(a.w, a.h) / 2;
    const p = { x: ax + ((bx - ax) / l) * r, y: ay + ((by - ay) / l) * r };
    return { ...flow, points: [p, { x: bx, y: by }] };
  }

  /** What one really walks: out of a subprocess from its end event, into one up to its start event. */
  route(flow: Flow, to: string, standing: string): Way {
    const way = this.way(flow, to);
    const points = way.xs.map((x, i) => [x, way.ys[i]!, way.zs[i]!] as [number, number, number]);
    const at = this.places.get(standing)!;
    if (standing !== flow.from) points.unshift([at.x, at.y, at.z]);
    const inner = this.innerStart(to);
    if (inner) points.push([inner.x, inner.y, inner.z]);
    return wayOf(points);
  }

  innerStart(id: string): Place | null {
    if (!this.courts.has(id)) return null;
    for (const p of this.places.values())
      if (p.node.scope === id && p.node.kind === "start") return p;
    return null;
  }
}
