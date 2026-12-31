/** Finding a way through the streets, and driving along it. */
import { spec, type Vehicle } from "./car";
import { clamp, turnTo } from "./chance";
import type { City, Edge } from "./city";

/** A way as points in the right lane, each with the speed that its corner allows. x, z, speed. */
export interface Way {
  points: number[];
  /** Per point: the junction that begins there. 1 + node * 2 + phase with lights, -1 - node without, 0 none. */
  gates: number[];
  /** Per point: how fast everybody drives there. */
  pace: number[];
  /** The point that one is driving to. */
  i: number;
  toX: number;
  toZ: number;
  /** What was asked for; one arrives in one's own lane beside it. */
  forX: number;
  forZ: number;
  /** Until this step it squeezes past what is parked in the way. */
  round: number;
}
const cost = new Float64Array(400);
const from = new Int32Array(400);
const done = new Uint8Array(400);
export type Closed = (edge: Edge) => boolean;

/** The middle of the lane, `s` metres from where one enters the street. */
export function lane(
  city: City,
  e: Edge,
  forward: boolean,
  s: number,
  out: { x: number; z: number },
): void {
  // prettier-ignore
  const a = city.nodes[forward ? e.a : e.b]!;
  const w = forward ? 1 : -1;
  const off = e.half * (e.cls === "avenue" ? 0.42 : 0.46);
  out.x = a.x + e.dx * w * s - e.dz * w * off;
  out.z = a.z + e.dz * w * s + e.dx * w * off;
}
const p = { x: 0, z: 0 };

/** Street corners from the one at `start` to the one at `goal`. */
export function corners(city: City, start: number, goal: number, closed?: Closed): number[] {
  const n = city.nodes.length;
  cost.fill(Infinity, 0, n);
  done.fill(0, 0, n);
  cost[start] = 0;
  from[start] = -1;
  for (;;) {
    let at = -1;
    let least = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i]! < least) [at, least] = [i, cost[i]!];
    if (at < 0 || at === goal) break;
    done[at] = 1;
    for (const id of city.nodes[at]!.edges) {
      const e = city.edges[id]!;
      if (closed?.(e)) continue;
      const to = e.a === at ? e.b : e.a;
      const c = least + e.long * (e.cls === "avenue" ? 0.85 : e.cls === "lane" ? 1.35 : 1) + 8;
      if (c < cost[to]!) {
        cost[to] = c;
        from[to] = at;
      }
    }
  }
  const out: number[] = [];
  if (cost[goal] === Infinity) return out;
  for (let i = goal; i >= 0; i = from[i]!) out.unshift(i);
  return out;
}
/** From a place, looking along `yaw`, to another one. */
export function findWay(
  city: City,
  x: number,
  z: number,
  yaw: number,
  toX: number,
  toZ: number,
  closed?: Closed,
  turning = 34,
): Way {
  // prettier-ignore
  const way: Way = { points: [], gates: [], pace: [], i: 0, toX, toZ, forX: toX, forZ: toZ, round: 0 };
  const { points } = way;
  const add = (px: number, pz: number, fast: number, pace: number, gate = 0): void => {
    points.push(px, pz, fast);
    way.gates.push(gate);
    way.pace.push(pace);
  };
  const here = { ...city.streetAt(x, z) };
  const [e0, s0] = [city.edges[here.edge]!, here.s];
  const there = { ...city.streetAt(toX, toZ) };
  const [e1, s1] = [city.edges[there.edge]!, there.s];
  const facing = Math.cos(yaw) * e0.dx + Math.sin(yaw) * e0.dz;
  const end = (forward: boolean): void => {
    if (there.away < e1.half) {
      lane(city, e1, forward, forward ? s1 : e1.long - s1, p);
      way.toX = p.x;
      way.toZ = p.z;
    }
    add(way.toX, way.toZ, 4, 8);
  };
  /** From where one is back onto one's lane. */
  const join = (forward: boolean): void => {
    if (here.away > e0.half + 6) return;
    lane(city, e0, forward, forward ? s0 : e0.long - s0, p);
    add(p.x, p.z, 99, e0.speed);
    way.i = 3;
  };
  if (e0 === e1) {
    const forward = s1 > s0;
    join(forward);
    if (Math.abs(s1 - s0) > 10) {
      lane(city, e0, forward, forward ? s1 - 5 : e0.long - s1 - 5, p);
      add(p.x, p.z, 9, e0.speed);
    }
    end(forward);
    return way;
  }
  // By that end of the street which is better in all, with the turn that it costs.
  let best: number[] = [];
  let least = Infinity;
  let first = e0.b;
  for (const start of [e0.b, e0.a])
    for (const goal of [e1.a, e1.b]) {
      if (closed?.(e0) && (start === e0.b ? s0 < e0.long / 2 : s0 > e0.long / 2)) continue;
      // Not back through the street from which one comes, if there is any other way.
      const back0 = (start === e0.b ? facing : -facing) < -0.2;
      let list = corners(city, start, goal, (e) => e === e0 || closed?.(e) === true);
      let again = 0;
      if (list.length === 0) {
        list = corners(city, start, goal, closed);
        again = turning * 1.8;
      }
      if (list.length === 0) continue;
      const lead = start === e0.b ? e0.long - s0 : s0;
      const tail = goal === e1.a ? s1 : e1.long - s1;
      const back = back0 ? turning : 0;
      const over = list.length > 1 && list.at(-2) === (goal === e1.a ? e1.b : e1.a) ? 60 : 0;
      const c = cost[goal]! + lead + tail + back + again + over;
      if (c < least) [least, best, first] = [c, list, start];
    }
  if (best.length === 0) {
    end(true);
    return way;
  }
  /** The end of a stretch and the bend into the next one. */
  const leave = (e: Edge, forward: boolean): void => {
    const n = city.nodes[forward ? e.b : e.a]!;
    lane(city, e, forward, Math.max(1, e.long - n.size - 1), p);
    const gate = n.lit ? 1 + n.id * 2 + (forward ? e.phaseB : e.phaseA) : n.edges.length > 2 ? -1 - n.id : 0; // prettier-ignore
    add(p.x, p.z, 99, e.speed, gate);
  };
  const enter = (e: Edge, forward: boolean): void => {
    const n = city.nodes[forward ? e.a : e.b]!;
    lane(city, e, forward, Math.min(e.long - 1, n.size + 2), p);
    add(p.x, p.z, 99, e.speed);
  };
  join(first === e0.b);
  leave(e0, first === e0.b);
  for (let k = 1; k < best.length; k++) {
    const [a, b] = [best[k - 1]!, best[k]!];
    const e = city.edges[city.nodes[a]!.edges.find((i) => { const o = city.edges[i]!; return o.a === b || o.b === b; })!]!; // prettier-ignore
    enter(e, e.a === a);
    leave(e, e.a === a);
  }
  const forward = best.at(-1) === e1.a;
  enter(e1, forward);
  const last = forward ? s1 : e1.long - s1;
  if (last > 14) {
    lane(city, e1, forward, last - 6, p);
    add(p.x, p.z, 9, e1.speed);
  }
  end(forward);
  // How fast each bend can be taken.
  for (let i = way.i; i + 3 < points.length; i += 3) {
    const [ax, az, bx, bz, cx, cz] = [i ? points[i - 3]! : x, i ? points[i - 2]! : z, points[i]!, points[i + 1]!, points[i + 3]!, points[i + 4]!]; // prettier-ignore
    const [d1, d2] = [Math.hypot(bx - ax, bz - az), Math.hypot(cx - bx, cz - bz)];
    if (d1 < 0.5 || d2 < 0.5) continue;
    const turn = Math.abs(turnTo(Math.atan2(bz - az, bx - ax), Math.atan2(cz - bz, cx - bx)));
    if (turn < 0.12) continue;
    const r = Math.min(d1, d2, 16) / 2 / Math.tan(Math.min(1.5, turn) / 2);
    points[i + 2] = Math.min(points[i + 2]!, Math.max(4.4, Math.sqrt(5.4 * Math.max(3.4, r))));
  }
  return way;
}
/** Turns the wheel towards a point and keeps a speed. */
export function steer(v: Vehicle, x: number, z: number, want: number): void {
  const k = spec(v);
  const forward = v.vx * Math.cos(v.yaw) + v.vz * Math.sin(v.yaw);
  const [dx, dz] = [x - v.x, z - v.z];
  const far = Math.max(2, Math.hypot(dx, dz));
  const angle = turnTo(v.yaw, Math.atan2(dz, dx));
  // Curvature of the circle through the point, against what the wheel gives at this speed.
  const bend = k.turn / (1 + (Math.abs(forward) / k.calm) ** 1.7);
  v.turn = clamp((2 * Math.sin(clamp(angle, -1.57, 1.57))) / far / bend, -1, 1);
  if (Math.abs(angle) > 1.9 && far < 26) want = Math.min(want, 5);
  if (Math.abs(angle) > 1.57) v.turn = Math.sign(angle);
  const off = want - forward;
  v.gas = off > 0.3 ? clamp(off * 0.6, 0.15, 1) : off < -1.2 ? clamp(off * 0.35, -1, -0.1) : 0;
  if (want <= 0.1) v.gas = forward > 0.6 ? -1 : 0;
  v.hand = want <= 0.1 && Math.abs(forward) < 0.8;
}
/** Along a way at most at `fast`. Returns metres that are left; 0 when there. */
export function along(v: Vehicle, way: Way, fast: number, near = 5, care = 1): number {
  const { points } = way;
  const now = Math.hypot(v.vx, v.vz);
  const look = 2.4 + now * 0.36;
  let { i } = way;
  while (i + 3 < points.length) {
    const d = Math.hypot(points[i]! - v.x, points[i + 1]! - v.z);
    const [nx, nz] = [points[i + 3]! - points[i]!, points[i + 4]! - points[i + 1]!];
    // Reached, or already beyond it.
    const beyond = (v.x - points[i]!) * nx + (v.z - points[i + 1]!) * nz > 0;
    if (d < look || (beyond && d < 22)) i += 3;
    else break;
  }
  way.i = i;
  let left = Math.hypot(points[i]! - v.x, points[i + 1]! - v.z);
  let want = Math.min(
    fast,
    Math.sqrt((points[i + 2]! * care) ** 2 + 2 * 6 * Math.max(0, left - 2)),
  );
  if (i > 0) want = Math.min(want, points[i - 1]! * care + left * 0.2 + 0.4);
  for (let j = i + 3; j < points.length && left < 60; j += 3) {
    left += Math.hypot(points[j]! - points[j - 3]!, points[j + 1]! - points[j - 2]!);
    want = Math.min(want, Math.sqrt((points[j + 2]! * care) ** 2 + 2 * 6 * Math.max(0, left - 2)));
  }
  const last = i + 3 >= points.length;
  const d = Math.hypot(way.toX - v.x, way.toZ - v.z);
  if (last && d < near) {
    steer(v, way.toX, way.toZ, 0);
    v.turn *= 0.3;
    return 0;
  }
  // Points on the last bit before a corner pull the car in early: aim on the line instead.
  let [tx, tz] = [points[i]!, points[i + 1]!];
  const direct = Math.hypot(tx - v.x, tz - v.z);
  if (i > 0 && direct > look) {
    const [ax, az] = [points[i - 3]!, points[i - 2]!];
    const [lx, lz] = [tx - ax, tz - az];
    const l = Math.hypot(lx, lz) || 1;
    const t = clamp(((v.x - ax) * lx + (v.z - az) * lz) / l + look, 0, l);
    tx = ax + (lx / l) * t;
    tz = az + (lz / l) * t;
  }
  steer(v, tx, tz, want);
  return last ? d : Math.max(left, d);
}
