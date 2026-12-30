/** The whole game without a picture: what fingers draw, trains, passengers. 60 steps a second. */
import type { Blocks } from "./blocks";
import type { Laid } from "./line";
import { type Edge, Network, type Node, type Place, place, type Spot } from "./network";
import {
  ARRIVE,
  HOP,
  JOY,
  type Passenger,
  passengers,
  PICK_UP,
  set,
  standAt,
  TOUR,
  type Wish,
  type Who,
  wishes,
} from "./passengers";
import { groundAt, pick, PLACES, type PlaceId, pushOut, RUG } from "./room";
import { Train } from "./train";

export type Event =
  | { kind: "laid"; edges: readonly Edge[]; at: ArrayLike<number> }
  | { kind: "taken"; edges: readonly Edge[]; at: ArrayLike<number> }
  | { kind: "whistle" | "end" | "go" | "lift"; train: number; at: ArrayLike<number> }
  | { kind: "wish" | "hop" | "aboard" | "arrive" | "giggle"; who: Who; at: ArrayLike<number> }
  | { kind: "switch" | "pick"; at: ArrayLike<number> }
  /** Wood has met something, `strength` units a second fast. */
  | { kind: "knock"; strength: number; block: number; at: ArrayLike<number> }
  | { kind: "night"; on: boolean; at: ArrayLike<number> }
  | { kind: "tap" | "short"; at: ArrayLike<number> };

export interface Stroke {
  raw: number[];
  from: Spot | null;
  to: Spot | null;
  closed: boolean;
  laid: Laid | null;
  /** `raw` or the end has changed since `laid` was worked out. */
  stale: boolean;
}
export interface Saved {
  track: number[][];
  trains: { edge: number; s: number; back: boolean }[];
  riders: { who: string; at: number[]; yaw: number; wish: string; trips: number }[];
  night: boolean;
  /** Missing in saves from before there were any. */
  blocks?: number[][];
}

/** Longest line of one finger, and all track there is: a box full. */
const LONGEST = 90;
export const BOXFUL = 640;
const SEATS = [1, 2] as const;
const DT = 1 / 60;

export class World {
  readonly net: Network;
  readonly trains: Train[] = [];
  riders: Passenger[] = passengers();
  readonly strokes = new Map<number, Stroke>();
  /** Since the last look; whoever shows them empties it. */
  readonly events: Event[] = [];
  night = false;
  /** Everything has gone to bed. */
  asleep = false;
  /** Tidying up: fingers take track away. */
  tidy = false;
  /** Null: the physics could not be loaded, and the railway goes on without. */
  blocks: Blocks | null = null;
  private readonly probe: Place = place();

  constructor() {
    this.net = new Network((old, first, second) => {
      for (const train of this.trains) train.onSplit(old, first, second);
    });
    this.begin();
  }

  /** A short piece of track with a train on it: an end that wants to go on. */
  private begin(): void {
    const y = RUG.max[1];
    const n = 30;
    const points = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      points.set([-5.2 + i * 0.25, y, -0.4 + Math.sin(i / 14) * 0.25], i * 3);
    const { added } = this.net.add({ points, closed: false }, false, false);
    const train = new Train(this.net);
    train.put(added[0]!, 6.2);
    this.trains.splice(0, this.trains.length, train);
    this.events.push({ kind: "laid", edges: added, at: [0, y, 0] });
  }
  /** Everything back into the box. */
  clear(): void {
    this.empty();
    this.riders = passengers();
    this.strokes.clear();
    this.begin();
    this.blocks?.home();
  }

  private empty(): void {
    while (this.net.edges.length > 0) this.net.remove(this.net.edges[0]!);
  }

  get length(): number {
    return this.net.edges.reduce((l, e) => l + e.length, 0);
  }

  // Fingers. `id`: which one; the rest is the ray from the camera through it.

  down(id: number, o: ArrayLike<number>, d: ArrayLike<number>): void {
    if (this.asleep) return;
    const { blocks } = this;
    // Beside a block it means the block, unless there is track to go on with.
    if (blocks?.take(id, o, d, !this.net.nearRay(o, d, 1.3))) {
      blocks.lead(id, o, d);
      this.events.push({ kind: "pick", at: blocks.place(id)! });
      return;
    }
    if (this.tidy) {
      this.take(o, d);
      this.strokes.set(id, {
        raw: [],
        from: null,
        to: null,
        closed: false,
        laid: null,
        stale: false,
      });
      return;
    }
    const from = this.net.nearRay(o, d, 1.3);
    const at = from ? null : pick(o, d);
    const raw: number[] = [];
    if (from) {
      const k = from.index * 3;
      raw.push(...from.edge.points.subarray(k, k + 3));
      // What is up on a bridge leads down to the ground.
      raw[1] = groundAt(raw[0]!, raw[2]!, raw[1]!, 0);
    } else if (at) raw.push(...at);
    this.strokes.set(id, { raw, from, to: null, closed: false, laid: null, stale: false });
  }

  move(id: number, o: ArrayLike<number>, d: ArrayLike<number>): void {
    if (this.blocks?.holds(id)) return this.blocks.lead(id, o, d);
    const stroke = this.strokes.get(id);
    if (!stroke) return;
    if (this.tidy) return this.take(o, d);
    const { raw } = stroke;
    const at = pick(o, d);
    if (!at) return;
    const n = raw.length;
    if (n >= 3) {
      const far = Math.hypot(at[0] - raw[n - 3]!, at[2] - raw[n - 1]!);
      if (far < 0.22) return;
      let length = far;
      for (let i = 3; i < n; i += 3)
        length += Math.hypot(raw[i]! - raw[i - 3]!, raw[i + 2]! - raw[i - 1]!);
      if (length > LONGEST || length + this.length > BOXFUL) return;
    }
    raw.push(...at);
    stroke.stale = true;
    stroke.to = null;
    stroke.closed = false;
    if (raw.length < 24) return;
    const spot = this.net.nearRay(o, d, 1.1);
    // Not back to where it has just begun.
    const [bx, bz] = [at[0] - raw[0]!, at[2] - raw[2]!];
    const away = this.reach(raw) > 5;
    if (spot && (away || Math.hypot(bx, bz) > 3)) stroke.to = spot;
    else if (!stroke.from && away && Math.hypot(bx, bz) < 1.6) stroke.closed = true;
  }
  /** Length of a stroke so far. */
  private reach(raw: readonly number[]): number {
    let l = 0;
    for (let i = 3; i < raw.length; i += 3)
      l += Math.hypot(raw[i]! - raw[i - 3]!, raw[i + 2]! - raw[i - 1]!);
    return l;
  }

  /** The track of a stroke that is still being drawn. */
  preview(stroke: Stroke): Laid | null {
    if (stroke.stale) {
      stroke.stale = false;
      stroke.laid = this.net.plan(stroke.raw, stroke.from, stroke.to, stroke.closed);
    }
    return stroke.laid;
  }

  up(id: number, o: ArrayLike<number>, d: ArrayLike<number>): void {
    if (this.blocks?.holds(id)) {
      this.blocks.lead(id, o, d);
      return this.blocks.leave(id);
    }
    const stroke = this.strokes.get(id);
    this.strokes.delete(id);
    if (!stroke || this.tidy || this.asleep) return;
    if (this.reach(stroke.raw) < 1.2) return this.tap(o, d);
    const own = stroke.to || stroke.closed ? 0 : this.ownWay(stroke.raw);
    if (own > 0) {
      // It ends on itself, like a 6: the long part first, then the last bit meets it.
      const cut = Math.floor((own + stroke.raw.length / 3) / 2) * 3;
      if (this.commit(stroke.raw.slice(0, cut + 3), stroke.from, null, false)) {
        const p = stroke.raw;
        const from = this.net.near(p[cut]!, p[cut + 1]!, p[cut + 2]!, 1.5, 3);
        const to = this.net.near(p.at(-3)!, p.at(-2)!, p.at(-1)!, 1.5, 3);
        this.commit(p.slice(cut), from, to, false);
        return;
      }
    }
    if (!this.commit(stroke.raw, stroke.from, stroke.to, stroke.closed))
      this.events.push({ kind: "short", at: stroke.raw.slice(-3) });
  }
  cancel(id: number): void {
    this.blocks?.leave(id);
    this.strokes.delete(id);
  }

  /** Index of an earlier point of the line where it ends again, or 0. */
  private ownWay(raw: readonly number[]): number {
    const n = raw.length / 3;
    let left = 0;
    for (let i = n - 2; i > 0; i--) {
      left += Math.hypot(raw[i * 3]! - raw[i * 3 + 3]!, raw[i * 3 + 2]! - raw[i * 3 + 5]!);
      if (left > 7 && Math.hypot(raw[i * 3]! - raw.at(-3)!, raw[i * 3 + 2]! - raw.at(-1)!) < 1.1)
        return i;
    }
    return 0;
  }

  private commit(
    raw: readonly number[],
    from: Spot | null,
    to: Spot | null,
    closed: boolean,
  ): boolean {
    const laid = this.net.plan(raw, from, to, closed);
    if (!laid) return false;
    const { points } = laid;
    // It may have stopped short of where it was to meet other track.
    const goal = to && this.net.joint(to, [1, 0]).at;
    const met = goal && Math.hypot(points.at(-3)! - goal[0], points.at(-1)! - goal[2]) < 0.3;
    const { added, removed } = this.net.add(laid, from !== null, Boolean(met));
    if (removed.length > 0) this.events.push({ kind: "taken", edges: removed, at: [] });
    this.events.push({ kind: "laid", edges: added, at: points.slice(-3) });
    this.stepAside(added);
    // Who waited at an end sees that it goes on.
    for (const train of this.trains) if (train.halt === "end") train.waited = 0;
    return true;
  }

  /** Nobody is built over. */
  private stepAside(edges: readonly Edge[]): void {
    const at = new Float64Array(2);
    for (const p of this.riders) {
      if (p.mood === "riding" || p.mood === "boarding") continue;
      for (const { points } of edges) {
        for (let k = 0; k < points.length; k += 3) {
          const [dx, dz] = [p.to[0]! - points[k]!, p.to[2]! - points[k + 2]!];
          const d = Math.hypot(dx, dz);
          if (d > 0.95 || Math.abs(points[k + 1]! - p.to[1]!) > 1.6) continue;
          // Sideways off the track, on the side where it stands.
          const next = Math.min(points.length - 3, k + 3);
          const last = Math.max(0, k - 3);
          let [x, z] = [points[next + 2]! - points[last + 2]!, points[last]! - points[next]!];
          const l = (Math.hypot(x, z) || 1) * (x * dx + z * dz < 0 ? -1 : 1);
          [x, z] = [x / l, z / l];
          at[0] = points[k]! + x * 1.35;
          at[1] = points[k + 2]! + z * 1.35;
          pushOut(at, 0, p.to[1]!);
          p.from.set(p.pos);
          p.to[0] = at[0]!;
          p.to[2] = at[1]!;
          p.to[1] = groundAt(at[0]!, at[1]!, p.to[1]!, 0);
          set(p, "leaving");
          this.events.push({ kind: "hop", who: p.who, at: p.pos });
        }
      }
    }
  }

  /** Something answers every tap. */
  tap(o: ArrayLike<number>, d: ArrayLike<number>): void {
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    const away = (x: number, y: number, z: number): number => {
      const [a, b, c] = [x - o[0]!, y - o[1]!, z - o[2]!];
      const t = (a * d[0]! + b * d[1]! + c * d[2]!) / l;
      return t < 0 ? Infinity : Math.sqrt(Math.max(0, a * a + b * b + c * c - t * t));
    };
    for (const p of this.riders)
      if (away(p.pos[0]!, p.pos[1]! + 0.5, p.pos[2]!) < 0.95) {
        this.events.push({ kind: "giggle", who: p.who, at: p.pos });
        if (p.mood === "idle") set(p, "happy");
        return;
      }
    for (const [i, train] of this.trains.entries())
      if (train.bodies.some((b) => away(b.pos[0]!, b.pos[1]! + 0.6, b.pos[2]!) < 1.1)) {
        this.events.push({ kind: "whistle", train: i, at: train.bodies[0]!.pos });
        // Standing at an end, that is the sign to go back.
        if (train.halt === "end") train.turnBack();
        return;
      }
    const spot = this.net.nearRay(o, d, 1.1);
    if (!spot) {
      const at = pick(o, d);
      if (at) this.events.push({ kind: "tap", at });
      return;
    }
    const k = spot.index * 3;
    const [x, y, z] = spot.edge.points.subarray(k, k + 3) as unknown as [number, number, number];
    const node = this.net.nodes.find(
      (n: Node) => Math.hypot(n.at[0] - x, n.at[2] - z) < 2 && this.net.isSwitch(n),
    );
    if (node) {
      node.turn++;
      this.events.push({ kind: "switch", at: node.at });
      return;
    }
    // Track without a train on it: one that has nothing to do is lifted over.
    const i = this.trains.findIndex((t) => t.halt === "end");
    if (i >= 0 && !this.trains.some((t) => t.on(spot.edge)) && spot.edge.length > 3) {
      this.events.push({ kind: "lift", train: i, at: [x, y, z] });
      this.trains[i]!.put(spot.edge, spot.edge.along[spot.index]!);
    } else this.events.push({ kind: "tap", at: [x, y, z] });
  }

  private take(o: ArrayLike<number>, d: ArrayLike<number>): void {
    const spot = this.net.nearRay(o, d, 0.9);
    if (!spot || this.trains.some((t) => t.on(spot.edge))) return;
    const at = spot.edge.points.slice(spot.index * 3, spot.index * 3 + 3);
    this.net.remove(spot.edge);
    this.events.push({ kind: "taken", edges: [spot.edge], at });
  }

  /** Puts the second train on the track, or back into the box. False: there is no room for it. */
  second(): boolean {
    if (this.trains.length > 1) {
      const gone = this.trains.pop()!;
      for (const p of this.riders)
        if (p.train === 1) {
          p.pos.set(gone.bodies.at(-1)!.pos);
          this.out(p, null);
          // It has not been where it wanted to.
          p.train = -1;
        }
      return true;
    }
    const train = new Train(this.net, 2);
    const free = this.net.edges
      .filter((e) => e.length > 3.5 && !this.trains[0]!.on(e))
      .toSorted((a, b) => b.length - a.length)[0];
    if (!free) return false;
    train.put(free, free.length * 0.6);
    this.trains.push(train);
    this.events.push({ kind: "lift", train: 1, at: train.bodies[0]!.pos });
    return true;
  }

  setNight(on: boolean): void {
    if (on === this.night) return;
    this.night = on;
    this.events.push({ kind: "night", on, at: [0, 0, 0] });
    const owl = this.riders.find((p) => p.who === "owl")!;
    if (on && owl.mood === "wishing") {
      owl.trips++;
      owl.wants = false;
      set(owl, "happy");
      this.events.push({ kind: "arrive", who: "owl", at: owl.pos });
    }
  }

  step(): void {
    for (const [i, train] of this.trains.entries()) this.drive(i, train);
    this.blocks?.step(DT, this.trains, this.riders, this.knock);
    if (this.asleep) return;
    for (const p of this.riders) this.live(p);
    const next = wishes(this.riders, this.night);
    if (next) this.events.push({ kind: "wish", who: next.who, at: next.pos });
  }

  private readonly knock = (
    strength: number,
    x: number,
    y: number,
    z: number,
    block: number,
  ): void => {
    this.events.push({ kind: "knock", strength, block, at: [x, y, z] });
  };

  private drive(i: number, train: Train): void {
    const nose = train.bodies[0]!;
    const { halt } = train;
    if (this.asleep) train.rest("sleep");
    else if (halt === "sleep") train.rest("none");
    else if (halt === "board") {
      if (
        !this.riders.some(
          (p) => p.train === i && (p.mood === "boarding" || p.mood === "leaving"),
        ) &&
        train.waited > 0.5
      ) {
        train.rest("none");
        this.events.push({ kind: "go", train: i, at: nose.pos });
      }
    } else if (halt === "meet") {
      // The small one makes way, the other goes on. When that did not help it is the other way round.
      if (train.waited < 1.4 + (1 - i)) {
        // Still greeting.
      } else if (train.blocked % 3 === 2 - i) train.turnBack();
      else train.rest("none");
    } else if (halt === "end") {
      // It has whistled, looked around, and goes back the way it came.
      if (train.waited > 7 && train.length + 0.5 < this.span(train)) train.turnBack();
    } else this.meet(i, train);
    train.slow = this.riders.some((p) => p.train === i && p.who === "snail" && p.mood === "riding");
    const was = train.halt;
    train.step(DT);
    if (train.halt === "end" && was !== "end")
      this.events.push({ kind: "end", train: i, at: nose.pos });
  }
  /** Track that a train standing at an end could use. */
  private span(train: Train): number {
    const { edge } = train.where();
    const links = edge.a.links.length + edge.b.links.length;
    return links > 2 ? Infinity : edge.length;
  }

  private meet(i: number, train: Train): void {
    if (train.speed < 0.2) return;
    for (const d of [0.8, 2]) {
      train.ahead(d, this.probe);
      for (const [k, other] of this.trains.entries())
        if (k !== i)
          for (const { pos } of other.bodies)
            if (
              Math.hypot(pos[0]! - this.probe.pos[0]!, pos[2]! - this.probe.pos[2]!) < 1 &&
              Math.abs(pos[1]! - this.probe.pos[1]!) < 1
            ) {
              train.rest("meet");
              train.blocked++;
              this.events.push({ kind: "whistle", train: i, at: train.bodies[0]!.pos });
              return;
            }
    }
  }

  private seat(i: number): number {
    const train = this.trains[i]!;
    for (const seat of SEATS)
      if (seat < train.count && !this.riders.some((p) => p.train === i && p.seat === seat))
        return seat;
    return 0;
  }

  private live(p: Passenger): void {
    p.time += DT;
    switch (p.mood) {
      case "wishing": {
        if (p.wish === "night") return;
        for (const [i, train] of this.trains.entries()) {
          if (train.halt === "board" || train.halt === "meet" || !train.placed) continue;
          const seat = this.seat(i);
          if (!seat) continue;
          const { pos } = train.bodies[seat]!;
          if (
            Math.hypot(pos[0]! - p.pos[0]!, pos[2]! - p.pos[2]!) > PICK_UP ||
            Math.abs(pos[1]! - p.pos[1]!) > 2.4
          )
            continue;
          p.train = i;
          p.seat = seat;
          p.from.set(p.pos);
          set(p, "boarding");
          train.rest("board");
          this.events.push({ kind: "hop", who: p.who, at: p.pos });
          return;
        }
        return;
      }
      case "boarding": {
        const train = this.trains[p.train]!;
        p.to.set(train.bodies[p.seat]!.pos);
        p.to[1]! += 0.62;
        // First the train has to stand.
        if (train.speed > 0.05) p.time = 0;
        if (this.hop(p)) {
          p.since = Math.abs(train.gone);
          set(p, "riding");
          this.events.push({ kind: "aboard", who: p.who, at: p.pos });
        }
        return;
      }
      case "riding": {
        const train = this.trains[p.train]!;
        const { pos, way } = train.bodies[p.seat]!;
        for (let k = 0; k < 3; k++) p.pos[k] = pos[k]!;
        p.pos[1]! += 0.62;
        p.yaw = Math.atan2(way[0]!, way[2]!);
        if (train.halt !== "none" && train.halt !== "end") return;
        if (p.wish === "ride") {
          if (Math.abs(Math.abs(train.gone) - p.since) > TOUR) this.out(p, null);
          return;
        }
        const goal = PLACES[p.wish as PlaceId].at;
        if (
          Math.hypot(pos[0]! - goal[0], pos[2]! - goal[2]) < ARRIVE &&
          Math.abs(pos[1]! - goal[1]) < 2
        )
          this.out(p, p.wish as PlaceId);
        return;
      }
      case "leaving":
        if (this.trains[p.train] && this.trains[p.train]!.speed > 0.05) p.time = 0;
        if (this.hop(p)) {
          const arrived = p.train >= 0;
          p.train = -1;
          set(p, arrived ? "happy" : p.wants ? "wishing" : "idle");
          if (arrived) {
            p.wants = false;
            p.trips++;
            this.events.push({ kind: "arrive", who: p.who, at: p.pos });
          }
        }
        return;
      case "happy":
        if (p.time > JOY) set(p, "idle");
    }
  }
  /** Gets off: at its goal, or null for right here. */
  private out(p: Passenger, goal: PlaceId | null): void {
    const train = this.trains[p.train];
    train?.rest("board");
    p.from.set(p.pos);
    if (goal) p.to.set(standAt(goal, p.who));
    else {
      const way = train?.bodies[p.seat]!.way ?? [1, 0, 0];
      const at = new Float64Array([p.pos[0]! + way[2]! * 1.4, p.pos[2]! - way[0]! * 1.4]);
      const y = groundAt(p.pos[0]!, p.pos[2]!, p.pos[1]! - 0.6, 0);
      pushOut(at, 0, y);
      p.to[0] = at[0]!;
      p.to[1] = groundAt(at[0]!, at[1]!, y, 0);
      p.to[2] = at[1]!;
    }
    set(p, "leaving");
    this.events.push({ kind: "hop", who: p.who, at: p.pos });
  }
  /** Along an arc from `from` to `to`; true when it is there. */
  private hop(p: Passenger): boolean {
    const far = Math.hypot(p.to[0]! - p.from[0]!, p.to[1]! - p.from[1]!, p.to[2]! - p.from[2]!);
    const t = Math.min(1, p.time / (HOP + far * 0.09));
    for (let k = 0; k < 3; k++) p.pos[k] = p.from[k]! + (p.to[k]! - p.from[k]!) * t;
    p.pos[1]! += Math.sin(t * Math.PI) * (0.8 + far * 0.18);
    if (far > 0.1) p.yaw = Math.atan2(p.to[0]! - p.from[0]!, p.to[2]! - p.from[2]!);
    return t >= 1;
  }

  save(): Saved {
    return {
      track: this.net.save(),
      trains: this.trains.map((t) => {
        const { edge, s, back } = t.where();
        return { edge: this.net.edges.indexOf(edge), s, back };
      }),
      riders: this.riders.map((p) => ({
        who: p.who,
        at: Array.from(p.mood === "riding" || p.mood === "boarding" ? p.from : p.to),
        yaw: p.yaw,
        wish: p.wish,
        trips: p.trips,
      })),
      night: this.night,
      ...(this.blocks && { blocks: this.blocks.save() }),
    };
  }
  /** What does not make sense is left out: a railway from an older version must not stop the game. */
  load(saved: Saved): void {
    this.empty();
    this.events.length = 0;
    this.net.load(saved.track);
    this.trains.length = 0;
    for (const [i, t] of saved.trains.slice(0, 2).entries()) {
      const edge = this.net.edges[t.edge];
      if (!edge) continue;
      const train = new Train(this.net, i === 0 ? 3 : 2);
      train.put(edge, t.s, t.back);
      this.trains.push(train);
    }
    if (this.trains.length === 0) {
      this.empty();
      this.begin();
    } else this.events.push({ kind: "laid", edges: [...this.net.edges], at: [] });
    for (const s of saved.riders) {
      const p = this.riders.find((r) => r.who === s.who);
      if (!p || s.at.length !== 3 || !s.at.every(Number.isFinite)) continue;
      p.pos.set(s.at);
      p.from.set(s.at);
      p.to.set(s.at);
      p.yaw = s.yaw;
      p.trips = s.trips;
      if (s.wish in PLACES || s.wish === "night" || s.wish === "ride") p.wish = s.wish as Wish;
    }
    this.night = saved.night;
    this.blocks?.load(saved.blocks);
  }
}
