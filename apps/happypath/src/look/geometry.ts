import type { Box, Case, Flow, Point } from "../rules/bpmn";
import type { State } from "../rules/play";

/** A line with its length at every corner, to walk along. */
export interface Track {
  points: Point[];
  at: number[];
  length: number;
}

export function trackOf(points: Point[]): Track {
  const at = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    at.push(at[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { points, at, length: at[at.length - 1]! };
}

export function along(track: Track, distance: number): Point & { angle: number } {
  const { points, at } = track;
  const d = Math.max(0, Math.min(track.length, distance));
  let i = 1;
  while (i < points.length - 1 && at[i]! < d) i++;
  const [a, b] = [points[i - 1]!, points[i]!];
  const k = (d - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

export const centre = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export const inBox = (b: Box, p: Point, more = 0): boolean =>
  p.x >= b.x - more && p.x <= b.x + b.w + more && p.y >= b.y - more && p.y <= b.y + b.h + more;

/** The middle of the side of a box that faces a point, and the way out of it. */
function facing(b: Box, p: Point): Point & { nx: number; ny: number } {
  const c = centre(b);
  const [dx, dy] = [p.x - c.x, p.y - c.y];
  if (Math.abs(dx) * b.h > Math.abs(dy) * b.w)
    return { x: dx > 0 ? b.x + b.w : b.x, y: c.y, nx: Math.sign(dx), ny: 0 };
  return { x: c.x, y: dy > 0 ? b.y + b.h : b.y, nx: 0, ny: Math.sign(dy) || 1 };
}

/** The corners of a line made round. */
function rounded(points: Point[], radius = 14): Point[] {
  const list: Point[] = [points[0]!];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
    const [ab, bc] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)];
    const r = Math.min(radius, ab / 2, bc / 2);
    const from = { x: b.x + ((a.x - b.x) / ab) * r, y: b.y + ((a.y - b.y) / ab) * r };
    const to = { x: b.x + ((c.x - b.x) / bc) * r, y: b.y + ((c.y - b.y) / bc) * r };
    for (let k = 0; k <= 6; k++) list.push(curve(from, b, b, to, k / 6));
  }
  list.push(points[points.length - 1]!);
  return list;
}

function curve(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t;
  const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y };
}

/** A thread from where a flow starts to a box, or to a finger. */
export function thread(flow: Flow, to: Box | Point): Track {
  const [a, next] = [flow.points[0]!, flow.points[1]!];
  const out = Math.hypot(next.x - a.x, next.y - a.y) || 1;
  const end = "w" in to ? facing(to, a) : { ...to, nx: 0, ny: 0 };
  const pull = Math.min(140, 30 + Math.hypot(end.x - a.x, end.y - a.y) * 0.4);
  const b = { x: a.x + ((next.x - a.x) / out) * pull, y: a.y + ((next.y - a.y) / out) * pull };
  const c = { x: end.x + end.nx * pull, y: end.y + end.ny * pull };
  return trackOf(Array.from({ length: 41 }, (_, i) => curve(a, b, c, end, i / 40)));
}

/** Where a flow runs now. */
export function flowTrack(c: Case, s: State, flow: Flow): Track {
  const to = s.targets[flow.id];
  return to ? thread(flow, c.nodes.get(to)!.box) : trackOf(rounded(flow.points));
}

/** Where a token stands at a node: on the lower rim of a task, so that its name can be read. */
export function standing(b: Box, task: boolean): Point {
  return task ? { x: b.x + b.w / 2, y: b.y + b.h } : centre(b);
}

/** The distance from a point to a line. */
export function distanceTo(track: Track, p: Point): number {
  let best = Infinity;
  for (let i = 1; i < track.points.length; i++) {
    const [a, b] = [track.points[i - 1]!, track.points[i]!];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const k = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
    );
    best = Math.min(best, Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y));
  }
  return best;
}

/** Everything a case takes up. */
export function boundsOf(c: Case): Box {
  const boxes = [...c.nodes.values()].flatMap((n) => (n.label ? [n.box, n.label] : [n.box]));
  for (const pool of c.pools) if (pool.box) boxes.push(pool.box);
  const points = [...c.flows.values()].flatMap((f) => f.points);
  const xs = [...boxes.flatMap((b) => [b.x, b.x + b.w]), ...points.map((p) => p.x)];
  const ys = [...boxes.flatMap((b) => [b.y, b.y + b.h]), ...points.map((p) => p.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
