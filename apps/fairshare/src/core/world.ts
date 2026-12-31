/**
 * The rules of a room, without a picture: 60 steps a second. Everything is an upright box and nothing tips over, so that what works once
 * works always. The sum of all sizes never changes: `transfer` is the only place where one does.
 */
import { cosine, sine } from "./chance";
import {
  type BalanceData,
  DECK,
  type DoorData,
  EXIT,
  type FlowerData,
  type LiftData,
  PLATE,
  type PlateData,
  type RoomData,
  type ThingData,
  type TrolleyData,
} from "./room";
import {
  AGAIN,
  DECKS,
  DT,
  EYES,
  FALL,
  FASTEST,
  GIRTH,
  GRAVITY,
  grip,
  GROWS,
  leap,
  LEAST,
  LENGTH,
  LOST,
  MOST,
  OWES,
  pace,
  reach,
  ROUND,
  SHINE,
  step as stride,
  throws,
  TROLLEY,
  USUAL,
} from "./tuning";

export const Button = {
  jump: 1,
  take: 2,
  give: 4,
  use: 8,
  takeSelf: 16,
  giveSelf: 32,
  undo: 64,
  reset: 128,
} as const;
/** Who stands for oneself where a thing is asked for, and nobody. */
export const SELF = -2;
export const NONE = -1;

export const Stuff = { stone: 0, glass: 1, bars: 2, thing: 3, self: 4, deck: 5, plate: 6, door: 7, flower: 8 } as const; // prettier-ignore
type StuffOf = (typeof Stuff)[keyof typeof Stuff];
export interface Solid {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  stuff: StuffOf;
  /** Which one of its kind. */
  of: number;
  on: boolean;
  mark: number;
}
export interface Thing {
  readonly data: ThingData;
  readonly min: number;
  readonly max: number;
  s: number;
  /** Middle, and its lower side. */
  x: number;
  y: number;
  z: number;
  vy: number;
  /** The solid it rests on, or is pushed against when it owes. */
  on: number;
  readonly solid: number;
  /** Everything that changes with it, itself too. */
  readonly twins: readonly number[];
}
export interface Door {
  readonly data: DoorData;
  readonly solid: number;
  /** 0 shut, 1 open. */
  open: number;
}
export interface Plate {
  readonly data: PlateData;
  readonly solid: number;
  load: number;
}
export interface Flower {
  readonly data: FlowerData;
  readonly solid: number;
  lit: boolean;
}
export interface Deck {
  readonly kind: "balance" | "lift" | "trolley";
  readonly data: BalanceData | LiftData | TrolleyData;
  /** Both pans of a balance. */
  readonly solids: readonly number[];
  readonly loads: [number, number];
  /** Trolleys: which way, and steps of rest left. */
  way: 1 | -1;
  rest: number;
  moving: boolean;
}
/** A piece of a ray of light. */
export interface Ray {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  of: number;
}
export type Refusal = "same" | "hidden" | "least" | "most" | "room" | "hands" | "far" | "nothing" | "big" | "none"; // prettier-ignore
export type What =
  | "hook"
  | "give"
  | "refuse"
  | "pick"
  | "put"
  | "jump"
  | "land"
  | "thud"
  | "throw"
  | "fell"
  | "lost"
  | "on"
  | "off"
  | "open"
  | "shut"
  | "undo"
  | "reset"
  | "tick"
  | "out"
  | "step";
export interface Happening {
  what: What;
  /** Thing, or SELF. `other`: where it went. */
  of: number;
  other: number;
  x: number;
  y: number;
  z: number;
  n: number;
  why: Refusal | null;
}
export interface Shot {
  readonly things: readonly number[];
  readonly self: readonly number[];
  readonly decks: readonly number[];
  readonly doors: readonly number[];
  readonly clocks: readonly number[];
  readonly count: number;
  readonly hook: number;
  readonly held: number;
}
const EPS = 0.002;
/** Width of the frame of a hole. */
const RIM = 0.45;
/** Two that touch. */
const TOUCH = 0.03;
const NUDGES: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) out.push([x / 4, z / 4]);
  return out.toSorted((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
})();

/** What is left of a rectangle after holes were cut into it. */
export function cut(
  rect: readonly [number, number, number, number],
  holes: readonly (readonly [number, number, number, number])[],
): [number, number, number, number][] {
  const [a0, b0, a1, b1] = rect;
  const as = [...new Set([a0, a1, ...holes.flatMap((h) => [h[0], h[2]])])].filter((v) => v >= a0 && v <= a1).toSorted((x, y) => x - y); // prettier-ignore
  const out: [number, number, number, number][] = [];
  for (let i = 0; i + 1 < as.length; i++) {
    const [p, q] = [as[i]!, as[i + 1]!];
    const mid = (p + q) / 2;
    const over = holes.filter((h) => h[0] < mid && h[2] > mid).toSorted((x, y) => x[1] - y[1]);
    let from = b0;
    for (const h of over) {
      if (h[1] > from) out.push([p, from, q, Math.min(h[1], b1)]);
      from = Math.max(from, h[3]);
    }
    if (from < b1) out.push([p, from, q, b1]);
  }
  // Strips that go on beside each other become one.
  for (let i = 0; i < out.length; i++)
    for (let k = i + 1; k < out.length; k++) {
      const [p, q] = [out[i]!, out[k]!];
      if (p[2] === q[0] && p[1] === q[1] && p[3] === q[3]) {
        p[2] = q[2];
        out.splice(k--, 1);
      }
    }
  return out;
}
/** The pieces of a wall around its openings. `along`: the axis on which it is thin. */
interface Wall {
  readonly box: readonly [number, number, number, number, number, number];
  readonly along: "x" | "z";
  readonly holes: readonly number[];
  readonly fixed: readonly (readonly [number, number, number, number])[];
  readonly pieces: readonly number[];
}

export class World {
  readonly solids: Solid[] = [];
  readonly things: Thing[] = [];
  readonly doors: Door[] = [];
  readonly plates: Plate[] = [];
  readonly flowers: Flower[] = [];
  readonly decks: Deck[] = [];
  readonly rays: Ray[] = [];
  rayCount = 0;
  /** By thing: how far a clock is in its round, 0..1. */
  readonly clocks: Float64Array;
  readonly signals = new Map<string, boolean>();
  readonly me = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, s: USUAL, on: NONE, ground: false }; // prettier-ignore
  readonly input = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  readonly events: Happening[] = Array.from({ length: 48 }, () => ({ what: "tick", of: 0, other: 0, x: 0, y: 0, z: 0, n: 0, why: null })); // prettier-ignore
  eventCount = 0;
  tick = 0;
  /** What the first finger holds on to. */
  hook = NONE;
  held = NONE;
  /** What one looks at, if anything has a size there. */
  aim = NONE;
  /** Transfers so far. */
  count = 0;
  done = false;
  undos = 0;
  /** Where a carried thing would go, if it can. */
  readonly spot = { ok: false, x: 0, y: 0, z: 0 };
  private readonly selfSolid: number;
  private readonly walls: Wall[] = [];
  private readonly past: Shot[] = [];
  private readonly first: Shot;
  private stamp = 1;
  private was = 0;
  private again = 0;
  private coyote = 0;
  private early = 0;
  private walked = 0;
  private readonly safe = { x: 0, y: 0, z: 0 };
  private readonly hit = { t: 0, solid: NONE, axis: 0, side: 0 };
  private readonly group: number[] = [];

  constructor(readonly room: RoomData) {
    this.build(room);
    const { me } = this;
    me.s = room.start.s ?? USUAL;
    [me.x, me.y, me.z] = [room.start.x, room.start.y ?? 0, room.start.z];
    me.yaw = this.input.yaw = room.start.yaw ?? 0;
    Object.assign(this.safe, { x: me.x, y: me.y, z: me.z });
    this.selfSolid = this.solid([0, 0, 0, 0, 0, 0], Stuff.self, 0);
    this.clocks = new Float64Array(this.things.length);
    this.shape();
    // Everything finds its place, with oneself standing where one stands.
    for (let i = 0; i < 90; i++) {
      this.walk(false);
      this.world();
    }
    this.eventCount = 0;
    this.first = this.shot();
  }

  // ---- building

  private solid(
    b: readonly [number, number, number, number, number, number],
    stuff: StuffOf,
    of = NONE,
  ): number {
    const [x0, y0, z0, x1, y1, z1] = b;
    this.solids.push({ x0, y0, z0, x1, y1, z1, stuff, of, on: true, mark: 0 });
    return this.solids.length - 1;
  }
  private build(room: RoomData): void {
    const [w, h, d] = room.size;
    const stone = Stuff.stone;
    const pits = (room.pits ?? []).map(([x, z, a, b]) => [x, z, x + a, z + b] as const);
    for (const [x0, z0, x1, z1] of cut([0, 0, w, d], pits))
      this.solid([x0, -20, z0, x1, 0, z1], stone);
    this.solid([-2, h, -2, w + 2, h + 2, d + 2], stone);

    room.things.forEach((data, i) => {
      const twins = data.twin
        ? room.things.flatMap((t, k) => (t.twin === data.twin ? [k] : []))
        : [i];
      const [x, y, z] = data.at;
      const min = data.min ?? (data.owes ? OWES : data.kind === "hole" ? 0 : 1);
      this.things.push({ data, min, max: data.max ?? GROWS, s: data.s, x, y, z, vy: 0, on: NONE, twins, solid: this.solid([0, 0, 0, 0, 0, 0], Stuff.thing, i) }); // prettier-ignore
    });
    // The outer walls, one of them with the way out.
    const { side, at, y = 0, h: high = EXIT.h } = room.exit;
    const out = [at - EXIT.w / 2, y, at + EXIT.w / 2, y + high] as const;
    this.wall([-2, -20, -2, w + 2, h, 0], "z", side === "n" ? [out] : []);
    this.wall([-2, -20, d, w + 2, h, d + 2], "z", side === "s" ? [out] : []);
    this.wall([-2, -20, -2, 0, h, d + 2], "x", side === "w" ? [out] : []);
    this.wall([w, -20, -2, w + 2, h, d + 2], "x", side === "e" ? [out] : []);
    // The corridor behind it.
    const [a, b] = [out[0], out[2]];
    const far = EXIT.deep;
    const way = (p0: number, y0: number, q0: number, p1: number, y1: number, q1: number): void => {
      const [n0, n1] = side === "n" || side === "w" ? [-q1, -q0] : side === "s" ? [d + q0, d + q1] : [w + q0, w + q1]; // prettier-ignore
      if (side === "n" || side === "s") this.solid([p0, y0, n0, p1, y1, n1], stone);
      else this.solid([n0, y0, p0, n1, y1, p1], stone);
    };
    way(a - 1, y - 1, 2, b + 1, y, far + 2);
    way(a - 1, y + high, 2, b + 1, y + high + 1, far + 2);
    way(a - 1, y, 2, a, y + high, far + 2);
    way(b, y, 2, b + 1, y + high, far + 2);
    way(a - 1, y, far + 1, b + 1, y + high, far + 2);

    for (const { kind, at: p, by } of room.solids ?? []) {
      const box = [p[0], p[1], p[2], p[0] + by[0], p[1] + by[1], p[2] + by[2]] as const;
      if (kind === "wall") this.wall(box, by[0] < by[2] ? "x" : "z", []);
      else this.solid(box, kind === "glass" ? Stuff.glass : kind === "bars" ? Stuff.bars : stone);
    }
    const doors: DoorData[] = [...(room.doors ?? [])];
    const inside = 1;
    doors.push({
      id: "exit",
      along: side === "n" || side === "s" ? "z" : "x",
      at: side === "n" ? [at, y, -inside] : side === "s" ? [at, y, d + inside] : side === "w" ? [-inside, y, at] : [w + inside, y, at], // prettier-ignore
      w: EXIT.w,
      h: high,
      needs: room.exit.needs ?? [],
    });
    for (const data of doors) {
      const [x, yy, z] = data.at;
      const [half, tall] = [(data.w ?? EXIT.w) / 2, data.h ?? EXIT.h];
      const box = data.along === "z" ? ([x - half, yy, z - 0.25, x + half, yy + tall, z + 0.25] as const) : ([x - 0.25, yy, z - half, x + 0.25, yy + tall, z + half] as const); // prettier-ignore
      this.doors.push({ data, solid: this.solid(box, Stuff.door, this.doors.length), open: 0 });
    }
    for (const data of room.plates ?? []) {
      const [x, yy, z] = data.at;
      const r = (data.w ?? 3) / 2;
      const box = [x - r, data.above ? yy - PLATE : yy, z - r, x + r, data.above ? yy : yy + PLATE, z + r] as const; // prettier-ignore
      this.plates.push({ data, solid: this.solid(box, Stuff.plate, this.plates.length), load: 0 });
      this.signals.set(data.id, false);
    }
    for (const data of room.flowers ?? []) {
      const [x, yy, z] = data.at;
      this.flowers.push({ data, solid: this.solid([x - 0.6, yy, z - 0.6, x + 0.6, yy + 2.2, z + 0.6], Stuff.flower, this.flowers.length), lit: false }); // prettier-ignore
      this.signals.set(data.id, false);
    }
    const deck = (x: number, z: number, top: number, r: number): number =>
      this.solid([x - r, top - DECK, z - r, x + r, top, z + r], Stuff.deck, this.decks.length);
    for (const data of room.balances ?? []) {
      const r = (data.w ?? 4) / 2;
      const mid = (data.lo + data.hi) / 2;
      const solids = [deck(data.a[0], data.a[1], mid, r), deck(data.b[0], data.b[1], mid, r)];
      this.decks.push({ kind: "balance", data, solids, loads: [0, 0], way: 1, rest: 0, moving: false }); // prettier-ignore
    }
    for (const data of room.lifts ?? []) {
      const solids = [deck(data.at[0], data.at[1], data.lo, (data.w ?? 4) / 2)];
      this.decks.push({ kind: "lift", data, solids, loads: [0, 0], way: 1, rest: 0, moving: false }); // prettier-ignore
    }
    for (const data of room.trolleys ?? []) {
      const solids = [deck(data.from[0], data.from[1], data.y, (data.w ?? 4) / 2)];
      this.decks.push({ kind: "trolley", data, solids, loads: [0, 0], way: 1, rest: TROLLEY.rest / DT, moving: false }); // prettier-ignore
    }
  }
  private wall(
    box: readonly [number, number, number, number, number, number],
    along: "x" | "z",
    fixed: readonly (readonly [number, number, number, number])[],
  ): void {
    const holes: number[] = [];
    this.things.forEach(({ data, x, y, z }, i) => {
      if (data.kind !== "hole" || (data.way === "n" || data.way === "s" ? "z" : "x") !== along)
        return;
      if (x > box[0] - EPS && x < box[3] + EPS && y >= box[1] && y < box[4] && z > box[2] - EPS && z < box[5] + EPS) holes.push(i); // prettier-ignore
    });
    const pieces = Array.from({ length: 1 + 3 * (holes.length + fixed.length) }, () => this.solid([0, 0, 0, 0, 0, 0], Stuff.stone)); // prettier-ignore
    this.walls.push({ box, along, holes, fixed, pieces });
  }
  /** Writes down where everything is, for whoever runs into it. */
  private shape(): void {
    for (const wall of this.walls) this.carve(wall);
    for (let i = 0; i < this.things.length; i++) this.fit(i);
    this.fitSelf();
  }
  private carve({ box, along, holes, fixed, pieces }: Wall): void {
    const [x0, y0, z0, x1, y1, z1] = box;
    const open = [...fixed];
    for (const i of holes) {
      const { s, x, y, z } = this.things[i]!;
      const u = along === "z" ? x : z;
      if (s > 0) open.push([u - s / 2, y, u + s / 2, y + s]);
    }
    const parts = cut(along === "z" ? [x0, y0, x1, y1] : [z0, y0, z1, y1], open);
    pieces.forEach((n, i) => {
      const s = this.solids[n]!;
      const part = parts[i];
      s.on = part !== undefined;
      if (!part) return;
      const [a, b, c, d] = part;
      if (along === "z") Object.assign(s, { x0: a, y0: b, z0, x1: c, y1: d, z1 });
      else Object.assign(s, { x0, y0: b, z0: a, x1, y1: d, z1: c });
    });
  }
  private fit(i: number): void {
    const t = this.things[i]!;
    const s = this.solids[t.solid]!;
    this.frame(i, t.s, t.x, t.y, t.z, s);
    const { kind } = t.data;
    s.on = this.held !== i && t.s !== 0 && kind !== "hole" && kind !== "balloon" && kind !== "clock"; // prettier-ignore
  }
  private fitSelf(): void {
    const s = this.solids[this.selfSolid]!;
    const { x, y, z, s: size } = this.me;
    const r = size * GIRTH;
    s.x0 = x - r;
    s.x1 = x + r;
    s.y0 = y;
    s.y1 = y + size;
    s.z0 = z - r;
    s.z1 = z + r;
  }
  /** The box that thing `i` fills at a size and place. */
  frame(i: number, size: number, x: number, y: number, z: number, out: Solid | Box): void {
    const { data } = this.things[i]!;
    const s = Math.abs(size);
    let [r, high] = [s / 2, s];
    let q = r;
    switch (data.kind) {
      case "column":
        r = q = (data.w ?? 3) / 2;
        break;
      case "ruler": {
        const long = s * LENGTH;
        const way = data.way ?? "n";
        out.y0 = y - 0.4;
        out.y1 = y;
        out.x0 = way === "w" ? x - long : way === "e" ? x : x - 1.1;
        out.x1 = way === "e" ? x + long : way === "w" ? x : x + 1.1;
        out.z0 = way === "n" ? z - long : way === "s" ? z : z - 1.1;
        out.z1 = way === "s" ? z + long : way === "n" ? z : z + 1.1;
        return;
      }
      case "spring":
        r = q = 0.5 + s * 0.22;
        high = 0.4 + 0.2 * s;
        break;
      case "lamp":
        r = q = 0.4 + 0.1 * s;
        high = 2 * r;
        y -= r;
        break;
      case "clock":
        if (data.way === "e" || data.way === "w") r = 0.3;
        else q = 0.3;
        break;
      case "hole":
        if (data.way === "e" || data.way === "w") r = 0.5;
        else q = 0.5;
    }
    out.x0 = x - r;
    out.x1 = x + r;
    out.y0 = y;
    out.y1 = y + high;
    out.z0 = z - q;
    out.z1 = z + q;
  }

  // ---- what is in the way

  /** Forgets who was left out, and leaves out `solid` from now on. */
  private skip(solid: number): void {
    this.stamp++;
    this.also(solid);
  }
  private also(solid: number): void {
    if (solid >= 0) this.solids[solid]!.mark = this.stamp;
  }
  /** Nothing is in this box but those left out. `small`: it goes between bars. */
  private free(b: Box, small = false): boolean {
    for (const s of this.solids) {
      if (!s.on || s.mark === this.stamp || (small && s.stuff === Stuff.bars)) continue;
      if (s.x0 < b.x1 - EPS && s.x1 > b.x0 + EPS && s.y0 < b.y1 - EPS && s.y1 > b.y0 + EPS && s.z0 < b.z1 - EPS && s.z1 > b.z0 + EPS) return false; // prettier-ignore
    }
    return true;
  }
  private met = NONE;
  /** How far a box gets along an axis, at most `way`. What stopped it is in `met`. */
  private slide(b: Box, axis: 0 | 1 | 2, way: number, small: boolean): number {
    this.met = NONE;
    let go = way;
    const { solids, stamp } = this;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i]!;
      if (!s.on || s.mark === stamp || (small && s.stuff === Stuff.bars)) continue;
      if (axis !== 0 && (s.x0 >= b.x1 - EPS || s.x1 <= b.x0 + EPS)) continue;
      if (axis !== 1 && (s.y0 >= b.y1 - EPS || s.y1 <= b.y0 + EPS)) continue;
      if (axis !== 2 && (s.z0 >= b.z1 - EPS || s.z1 <= b.z0 + EPS)) continue;
      const [lo, hi] = axis === 0 ? [s.x0, s.x1] : axis === 1 ? [s.y0, s.y1] : [s.z0, s.z1];
      const [a, c] = axis === 0 ? [b.x0, b.x1] : axis === 1 ? [b.y0, b.y1] : [b.z0, b.z1];
      if (way > 0 && lo >= c - TOUCH && lo - c < go) {
        go = Math.max(0, lo - c);
        this.met = i;
      } else if (way < 0 && hi <= a + TOUCH && hi - a > go) {
        go = Math.min(0, hi - a);
        this.met = i;
      }
    }
    return go;
  }
  /** The first solid on a ray. */
  private cast(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    far: number,
    through: (s: Solid) => boolean,
  ): boolean {
    const { hit, solids, stamp } = this;
    hit.t = far;
    hit.solid = NONE;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i]!;
      if (!s.on || s.mark === stamp || through(s)) continue;
      const t = enter(s, x, y, z, dx, dy, dz);
      if (t < hit.t) {
        hit.t = t;
        hit.solid = i;
        hit.axis = entered;
        hit.side = -Math.sign(entered === 0 ? dx : entered === 1 ? dy : dz);
      }
    }
    return hit.solid !== NONE;
  }

  // ---- sizes

  size(of: number): number {
    return of === SELF ? this.me.s : (this.things[of]?.s ?? 0);
  }
  /** Never changes. */
  get sum(): number {
    let n = this.room.self ? this.me.s : 0;
    for (const t of this.things) n += t.s;
    return n;
  }
  private family(of: number): readonly number[] {
    return of === SELF ? [SELF] : this.things[of]!.twins;
  }
  /** How many measures one press moves out of each of `from` and into each of `to`. */
  private shares(from: number, to: number): [number, number] {
    const [a, b] = [this.family(from).length, this.family(to).length];
    const all = a === b ? a : a * b;
    return [all / a, all / b];
  }
  /** What stands against it, or null. Changes nothing. */
  refusal(from: number, to: number): Refusal | null {
    if (from === NONE || to === NONE) return "nothing";
    if (from === to || (from !== SELF && this.family(from).includes(to))) return "same";
    if (!this.sees(from) || !this.sees(to)) return "hidden";
    const [out, into] = this.shares(from, to);
    for (const f of this.family(from))
      if (this.size(f) - out < (f === SELF ? LEAST : this.things[f]!.min)) return "least";
    for (const t of this.family(to))
      if (this.size(t) + into > (t === SELF ? MOST : this.things[t]!.max)) return "most";
    const { held } = this;
    if (held !== NONE) {
      const change = (of: number): number =>
        this.family(from).includes(of) ? -out : this.family(to).includes(of) ? into : 0;
      if (Math.abs(this.things[held]!.s + change(held)) > grip(this.me.s + change(SELF)))
        return "hands";
    }
    return null;
  }
  /** One press of the second finger: a measure flows, or nothing at all happens. */
  transfer(from: number, to: number): Refusal | null {
    const why = this.refusal(from, to);
    if (why) return why;
    const before = this.shot();
    const [out, into] = this.shares(from, to);
    let ok = true;
    for (const f of this.family(from)) ok &&= this.resize(f, -out);
    for (const t of this.family(to)) ok &&= this.resize(t, into);
    if (!ok) {
      this.restore(before);
      return "room";
    }
    this.remember(before);
    this.count++;
    return null;
  }
  private readonly room0: Box = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
  private readonly room1: Box = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
  private resize(of: number, by: number): boolean {
    if (of === SELF) return this.resizeSelf(this.me.s + by);
    const t = this.things[of]!;
    const old = t.s;
    const size = old + by;
    const box = this.room0;
    if (this.held === of) {
      t.s = size;
      return true;
    }
    const { kind } = t.data;
    if (kind === "balloon" || kind === "clock") {
      t.s = size;
      return true;
    }
    if (kind === "hole") {
      t.s = size;
      const wall = this.walls.find((w) => w.holes.includes(of));
      if (!wall) return false;
      const [x0, y0, z0, x1, y1, z1] = wall.box;
      const r = size / 2;
      const [u, lo, hi] = wall.along === "z" ? [t.x, x0, x1] : [t.z, z0, z1];
      if (u - r < lo - EPS || u + r > hi + EPS || t.y < y0 || t.y + size > y1 + EPS) return false;
      this.carve(wall);
      this.skip(NONE);
      // Nobody is walled in.
      for (const n of wall.pieces) {
        const p = this.solids[n]!;
        if (!p.on) continue;
        p.mark = this.stamp;
      }
      for (const n of wall.pieces) {
        const p = this.solids[n]!;
        if (p.on && !this.free(p)) if (this.crushes(p)) return false;
      }
      return true;
    }
    const grown = Math.abs(size) > Math.abs(old);
    t.s = size;
    if (!grown) {
      // What owes hangs from its upper side.
      if (old < 0) t.y += Math.abs(old) - Math.abs(size);
      this.fit(of);
      return true;
    }
    const y = old < 0 ? t.y - (Math.abs(size) - Math.abs(old)) : t.y;
    this.skip(t.solid);
    const riders = this.riders(t.solid);
    this.frame(of, size, t.x, y, t.z, box);
    const rise = box.y1 - this.solids[t.solid]!.y1;
    const loose = kind === "parcel" || kind === "mirror" || kind === "spring";
    if (rise > 0 && !this.raise(riders, rise)) return false;
    // From nothing it may have to find out where there is room: above or below.
    const ys = old === 0 ? [y, y - Math.abs(size)] : old < 0 ? [y, t.y] : [y];
    const small = loose && Math.abs(size) <= 1;
    for (const yy of ys)
      for (const [nx, nz] of loose ? NUDGES : NUDGES.slice(0, 1)) {
        this.frame(of, size, t.x + nx, yy, t.z + nz, box);
        if (!this.free(box, small)) continue;
        t.x += nx;
        t.y = yy;
        t.z += nz;
        this.fit(of);
        return true;
      }
    // Perhaps it is only we who are in the way.
    const mine = this.solids[this.selfSolid]!;
    for (const yy of ys) {
      this.frame(of, size, t.x, yy, t.z, box);
      mine.mark = this.stamp;
      if (!this.free(box, small)) {
        mine.mark = 0;
        continue;
      }
      mine.mark = 0;
      if (!this.shove(box)) continue;
      t.y = yy;
      this.fit(of);
      return true;
    }
    return false;
  }
  /** Somebody or something loose is in this box. */
  private crushes(b: Box): boolean {
    for (const s of this.solids)
      if (s.on && s.mark !== this.stamp && (s.stuff === Stuff.self || s.stuff === Stuff.thing) && s.x0 < b.x1 - EPS && s.x1 > b.x0 + EPS && s.y0 < b.y1 - EPS && s.y1 > b.y0 + EPS && s.z0 < b.z1 - EPS && s.z1 > b.z0 + EPS) return true; // prettier-ignore
    return false;
  }
  /** Out of a box that wants to be here, the shortest way that leads to a free place, never through a wall. */
  private shove(b: Box): boolean {
    const { me } = this;
    const r = me.s * GIRTH;
    const ways = [
      [b.x1 + r - me.x, 0],
      [b.x0 - r - me.x, 0],
      [0, b.z1 + r - me.z],
      [0, b.z0 - r - me.z],
    ].toSorted((p, q) => Math.abs(p[0]! + p[1]!) - Math.abs(q[0]! + q[1]!));
    this.fitSelf();
    this.also(this.selfSolid);
    const mine = this.solids[this.selfSolid]!;
    for (const [dx, dz] of ways as [number, number][]) {
      const axis = dx ? 0 : 2;
      const by = (dx || dz) + Math.sign(dx || dz) * 0.01;
      if (Math.abs(by) > 3 || this.slide(mine, axis, by, me.s <= 1) !== by) continue;
      me.x += dx ? by : 0;
      me.z += dz ? by : 0;
      this.fitSelf();
      return true;
    }
    return false;
  }
  private resizeSelf(size: number): boolean {
    const { me, room0: box } = this;
    if (size < me.s) {
      me.s = size;
      this.fitSelf();
      return true;
    }
    this.skip(this.selfSolid);
    const r = size * GIRTH;
    for (const [nx, nz] of NUDGES) {
      [box.x0, box.x1] = [me.x + nx - r, me.x + nx + r];
      [box.y0, box.y1] = [me.y, me.y + size];
      [box.z0, box.z1] = [me.z + nz - r, me.z + nz + r];
      if (!this.free(box, size <= 1)) continue;
      // Not to the other side of something thin.
      const mine = this.solids[this.selfSolid]!;
      if (nx && this.slide(mine, 0, nx, me.s <= 1) !== nx) continue;
      if (nz && this.slide(mine, 2, nz, me.s <= 1) !== nz) continue;
      me.x += nx;
      me.z += nz;
      me.s = size;
      this.fitSelf();
      return true;
    }
    return false;
  }
  /** Everything that stands on a solid, and what stands on that. They are marked as left out. */
  private riders(solid: number): readonly number[] {
    const { group, solids } = this;
    group.length = 0;
    group.push(solid);
    for (let k = 0; k < group.length; k++) {
      const under = solids[group[k]!]!;
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i]!;
        if (!s.on || s.mark === this.stamp || Math.abs(s.y0 - under.y1) > TOUCH) continue;
        if (s.stuff === Stuff.thing) {
          const { kind } = this.things[s.of]!.data;
          if (this.things[s.of]!.s < 0 || kind === "column" || kind === "ruler" || kind === "lamp") continue; // prettier-ignore
        } else if (s.stuff !== Stuff.self) continue;
        if (s.x0 >= under.x1 - EPS || s.x1 <= under.x0 + EPS || s.z0 >= under.z1 - EPS || s.z1 <= under.z0 + EPS) continue; // prettier-ignore
        s.mark = this.stamp;
        group.push(i);
      }
    }
    return group;
  }
  /** Moves all riders but the first by a height, if there is room for every one of them. */
  private raise(group: readonly number[], by: number): boolean {
    for (let k = 1; k < group.length; k++) {
      const s = this.solids[group[k]!]!;
      if (this.slide(s, 1, by, false) < by - EPS) return false;
    }
    for (let k = 1; k < group.length; k++) this.shift(group[k]!, 0, by, 0);
    return true;
  }
  private shift(solid: number, dx: number, dy: number, dz: number): void {
    const s = this.solids[solid]!;
    if (s.stuff === Stuff.self) {
      this.me.x += dx;
      this.me.y += dy;
      this.me.z += dz;
      this.fitSelf();
    } else if (s.stuff === Stuff.thing) {
      const t = this.things[s.of]!;
      t.x += dx;
      t.y += dy;
      t.z += dz;
      this.fit(s.of);
    } else {
      s.x0 += dx;
      s.x1 += dx;
      s.y0 += dy;
      s.y1 += dy;
      s.z0 += dz;
      s.z1 += dz;
    }
  }

  // ---- going back

  shot(): Shot {
    const { me } = this;
    return {
      things: this.things.flatMap((t) => [t.s, t.x, t.y, t.z, t.vy, t.on]),
      self: [me.x, me.y, me.z, me.vx, me.vy, me.vz, me.yaw, me.pitch, me.s, me.on, me.ground ? 1 : 0, this.safe.x, this.safe.y, this.safe.z], // prettier-ignore
      decks: this.decks.flatMap((d) => [d.way, d.rest, ...d.solids.flatMap((n) => [this.solids[n]!.x0, this.solids[n]!.y0, this.solids[n]!.z0])]), // prettier-ignore
      doors: this.doors.map((d) => d.open),
      clocks: [...(this.clocks ?? [])],
      count: this.count,
      hook: this.hook,
      held: this.held,
    };
  }
  restore(shot: Shot): void {
    const { me, safe } = this;
    this.held = shot.held;
    this.hook = shot.hook;
    this.count = shot.count;
    this.things.forEach((t, i) => {
      [t.s, t.x, t.y, t.z, t.vy, t.on] = shot.things.slice(i * 6, i * 6 + 6) as [number, number, number, number, number, number]; // prettier-ignore
    });
    const p = shot.self;
    [me.x, me.y, me.z, me.vx, me.vy, me.vz, me.yaw, me.pitch, me.s, me.on] = p as unknown as [number, number, number, number, number, number, number, number, number, number]; // prettier-ignore
    me.ground = p[10] === 1;
    [safe.x, safe.y, safe.z] = [p[11]!, p[12]!, p[13]!];
    let k = 0;
    for (const d of this.decks) {
      d.way = shot.decks[k++] as 1 | -1;
      d.rest = shot.decks[k++]!;
      for (const n of d.solids) {
        const s = this.solids[n]!;
        this.shift(n, shot.decks[k++]! - s.x0, shot.decks[k++]! - s.y0, shot.decks[k++]! - s.z0);
      }
    }
    this.doors.forEach((d, i) => {
      d.open = shot.doors[i]!;
      this.hang(d);
    });
    shot.clocks.forEach((c, i) => (this.clocks[i] = c));
    this.shape();
  }
  private remember(shot: Shot): void {
    this.past.push(shot);
    if (this.past.length > 200) this.past.shift();
  }
  get undoable(): boolean {
    return this.past.length > 0;
  }
  /** As it was before the last transfer, or before something was last picked up or put down. */
  undo(): boolean {
    const shot = this.past.pop();
    if (!shot) return false;
    const { yaw, pitch } = this.me;
    this.restore(shot);
    Object.assign(this.me, { yaw, pitch });
    this.undos++;
    this.say("undo", NONE);
    return true;
  }
  reset(): void {
    this.remember(this.shot());
    const { yaw, pitch } = this.me;
    this.restore(this.first);
    // The way back from a reset keeps what was done until then.
    Object.assign(this.me, { yaw, pitch });
    this.hook = NONE;
    this.done = false;
    this.say("reset", NONE);
  }

  say(what: What, of: number, other = NONE, n = 0, why: Refusal | null = null): void {
    if (this.eventCount >= this.events.length) return;
    const e = this.events[this.eventCount++]!;
    const t = of >= 0 ? this.things[of] : undefined;
    e.what = what;
    e.of = of;
    e.other = other;
    e.n = n;
    e.why = why;
    e.x = t?.x ?? this.me.x;
    e.y = t ? t.y + Math.abs(t.s) / 2 : this.me.y;
    e.z = t?.z ?? this.me.z;
  }

  // ---- looking

  eyeY(): number {
    return this.me.y + this.me.s * EYES;
  }
  private readonly dir = { x: 0, y: 0, z: -1 };
  private readonly target: Box = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
  /** The box one can point at. Larger than the thing where that is small. */
  mark(i: number, out: Box): void {
    const t = this.things[i]!;
    const { kind } = t.data;
    let y = t.y;
    if (kind === "balloon") y = this.balloonY(i);
    this.frame(i, t.s || 0.5, t.x, y, t.z, out);
  }
  /** Balloons are where their basket is. */
  balloonY(i: number): number {
    const t = this.things[i]!;
    const deck = this.decks.find((d) => d.kind === "lift" && (d.data as LiftData).balloon === t.data.id); // prettier-ignore
    return deck ? this.solids[deck.solids[0]!]!.y1 + 4.7 : t.y;
  }
  /** Whether a thread could run from the eye to it. */
  sees(of: number): boolean {
    if (of === SELF || of === this.held) return true;
    const box = this.target;
    this.mark(of, box);
    const { me } = this;
    const eye = this.eyeY();
    this.skip(this.selfSolid);
    this.also(this.things[of]!.solid);
    const { kind, way } = this.things[of]!.data;
    if (kind === "hole") {
      // On the side of the wall where one stands: a hole of nothing has no inside.
      if (way === "e" || way === "w") box.x0 = box.x1 = me.x < box.x0 ? box.x0 : box.x1;
      else box.z0 = box.z1 = me.z < box.z0 ? box.z0 : box.z1;
    }
    const [cx, cy, cz] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (box.z0 + box.z1) / 2];
    for (let k = 0; k < 9; k++) {
      const f = k === 0 ? 0 : 0.42;
      const x = cx + (box.x1 - box.x0) * f * (k & 1 ? 1 : -1);
      const y = cy + (box.y1 - box.y0) * f * (k & 2 ? 1 : -1);
      const z = cz + (box.z1 - box.z0) * f * (k & 4 ? 1 : -1);
      const [dx, dy, dz] = [x - me.x, y - eye, z - me.z];
      const far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (!this.cast(me.x, eye, me.z, dx / far, dy / far, dz / far, far - 0.05, clear)) return true;
    }
    return false;
  }
  private seek(): void {
    const { me, dir, things } = this;
    const c = cosine(me.pitch);
    dir.x = -sine(me.yaw) * c;
    dir.y = sine(me.pitch);
    dir.z = -cosine(me.yaw) * c;
    const eye = this.eyeY();
    const box = this.target;
    this.skip(this.selfSolid);
    this.cast(me.x, eye, me.z, dir.x, dir.y, dir.z, 200, clear);
    const { t: wall, solid } = this.hit;
    this.aim = NONE;
    if (solid !== NONE && this.solids[solid]!.stuff === Stuff.thing) {
      this.aim = this.solids[solid]!.of;
      return;
    }
    let best = wall + 0.4;
    for (let i = 0; i < things.length; i++) {
      if (i === this.held || this.solids[things[i]!.solid]!.on) continue;
      this.mark(i, box);
      // Through an opening one means what is behind it; its frame is what one takes it by.
      if (things[i]!.data.kind === "hole") {
        const across = things[i]!.data.way === "e" || things[i]!.data.way === "w";
        if (across) {
          box.z0 -= RIM;
          box.z1 += RIM;
        } else {
          box.x0 -= RIM;
          box.x1 += RIM;
        }
        box.y1 += RIM;
      }
      const t = enter(box, me.x, eye, me.z, dir.x, dir.y, dir.z);
      if (t < best) {
        best = t;
        this.aim = i;
      }
    }
    if (this.aim !== NONE) return;
    // Nearly is good enough: small things far away are hard to hit.
    let near = 0.075;
    for (let i = 0; i < things.length; i++) {
      if (i === this.held) continue;
      this.mark(i, box);
      const [dx, dy, dz] = [(box.x0 + box.x1) / 2 - me.x, (box.y0 + box.y1) / 2 - eye, (box.z0 + box.z1) / 2 - me.z]; // prettier-ignore
      const far = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const along = dx * dir.x + dy * dir.y + dz * dir.z;
      if (along <= 0) continue;
      const beside = Math.sqrt(Math.max(0, far * far - along * along));
      const off = (beside - Math.min(box.x1 - box.x0, box.y1 - box.y0, 6) * 0.5) / along;
      if (off < near && this.sees(i)) {
        near = off;
        this.aim = i;
      }
    }
  }

  // ---- hands

  /** What one would pick up now. */
  graspable(): number {
    const { aim, me } = this;
    if (aim === NONE || this.held !== NONE) return NONE;
    const t = this.things[aim]!;
    const loose = !t.data.bolted && (t.data.kind === "parcel" || t.data.kind === "mirror" || t.data.kind === "spring"); // prettier-ignore
    return loose && this.away(aim) <= reach(me.s) ? aim : NONE;
  }
  private away(i: number): number {
    const box = this.target;
    this.mark(i, box);
    const { me } = this;
    const eye = this.eyeY();
    const dx = Math.max(box.x0 - me.x, 0, me.x - box.x1);
    const dy = Math.max(box.y0 - eye, 0, eye - box.y1);
    const dz = Math.max(box.z0 - me.z, 0, me.z - box.z1);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  private use(): void {
    if (this.held !== NONE) return this.put();
    const i = this.graspable();
    if (i === NONE) {
      this.say("refuse", this.aim, NONE, 0, this.aim === NONE ? "nothing" : "far");
      return;
    }
    if (Math.abs(this.things[i]!.s) > grip(this.me.s)) {
      this.say("refuse", i, NONE, 0, "big");
      return;
    }
    this.remember(this.shot());
    this.held = i;
    this.things[i]!.on = NONE;
    this.fit(i);
    this.say("pick", i);
  }
  /** Looks for the place where the carried thing would go. */
  private find(): void {
    const { spot, me, dir, held, room0: box } = this;
    spot.ok = false;
    if (held === NONE) return;
    const { s } = this.things[held]!;
    const size = Math.max(0.3, Math.abs(s));
    const small = size <= 1;
    const eye = this.eyeY();
    const far = reach(me.s);
    this.skip(this.selfSolid);
    this.cast(me.x, eye, me.z, dir.x, dir.y, dir.z, far, small ? thin : solidly);
    const { t, solid, axis, side } = this.hit;
    this.frame(held, s || 0.3, 0, 0, 0, box);
    const [r, high] = [box.x1, box.y1 - box.y0];
    let x = me.x + dir.x * t;
    let y = eye + dir.y * t - high / 2;
    let z = me.z + dir.z * t;
    if (solid !== NONE) {
      if (axis === 1) y = eye + dir.y * t + (side > 0 ? 0 : -high);
      else if (axis === 0) x += side * (r + 0.02);
      else z += side * (r + 0.02);
    }
    // Neatly, by quarters: this is an office.
    const flat = Math.sqrt(dir.x * dir.x + dir.z * dir.z) || 1;
    this.stamp++;
    for (let back = 0; back <= far + size; back += 0.25) {
      const px = Math.round((x - (dir.x / flat) * back) * 4) / 4;
      const pz = Math.round((z - (dir.z / flat) * back) * 4) / 4;
      for (const up of [0, 0.3, 1]) {
        this.frame(held, s || 0.3, px, y + up, pz, box);
        if (!this.free(box, small)) continue;
        // Not beyond a thin wall: straight from the hand.
        const [dx, dy, dz] = [px - me.x, y + up + high / 2 - eye, pz - me.z];
        const long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        this.skip(this.selfSolid);
        const hidden = this.cast(me.x, eye, me.z, dx / long, dy / long, dz / long, long, small ? thin : solidly); // prettier-ignore
        this.stamp++;
        if (hidden) continue;
        Object.assign(spot, { ok: true, x: px, y: y + up, z: pz });
        return;
      }
      if ((x - (dir.x / flat) * back - me.x) * dir.x + (z - (dir.z / flat) * back - me.z) * dir.z < 0) return; // prettier-ignore
    }
  }
  private put(): void {
    const { spot, held } = this;
    this.find();
    if (!spot.ok) {
      this.say("refuse", held, NONE, 0, "room");
      return;
    }
    this.remember(this.shot());
    const t = this.things[held]!;
    [t.x, t.y, t.z, t.vy] = [spot.x, spot.y, spot.z, 0];
    this.held = NONE;
    this.fit(held);
    this.say("put", held);
  }

  // ---- one step

  step(): void {
    if (this.done) return;
    const { input, me } = this;
    me.yaw = input.yaw;
    me.pitch = input.pitch;
    const down = input.buttons & ~this.was;
    this.was = input.buttons;
    if (down & Button.undo) this.undo();
    else if (down & Button.reset) this.reset();
    this.seek();
    // What one carries is meant when one looks at nothing else.
    const meant = this.aim === NONE ? this.held : this.aim;
    if (down & Button.take && meant !== NONE) this.catch(meant);
    if (down & Button.takeSelf && this.room.self) this.catch(SELF);
    this.again = Math.max(0, this.again - DT);
    const giving = input.buttons & (Button.give | (this.room.self ? Button.giveSelf : 0));
    if (giving && (down & giving || this.again === 0)) {
      const to = input.buttons & Button.give ? meant : SELF;
      const why = this.transfer(this.hook, to);
      this.again = AGAIN * (why ? 3 : 1);
      if (!why) this.say("give", this.hook, to, this.size(to));
      else if (down & giving) this.say("refuse", to, this.hook, 0, this.hook === NONE && to !== NONE ? "none" : why); // prettier-ignore
    }
    if (down & Button.use) this.use();
    this.walk((down & Button.jump) !== 0);
    this.world();
    this.find();
    this.tick++;
    this.leave();
  }
  private catch(of: number): void {
    this.hook = of;
    this.say("hook", of);
  }
  private leave(): void {
    const { side, y = 0 } = this.room.exit;
    const [w, , d] = this.room.size;
    const { me } = this;
    const out = side === "n" ? -me.z : side === "s" ? me.z - d : side === "w" ? -me.x : me.x - w;
    if (out < 3.2 || me.y < y - 1) return;
    this.done = true;
    this.say("out", SELF);
  }
  private walk(jump: boolean): void {
    const { me, input } = this;
    const long = Math.sqrt(input.x * input.x + input.y * input.y);
    const by = (long > 1 ? 1 / long : 1) * pace(me.s);
    const [c, s] = [cosine(me.yaw), sine(me.yaw)];
    const wx = (input.x * c - input.y * s) * by;
    const wz = (-input.x * s - input.y * c) * by;
    const ease = me.ground ? 0.24 : 0.12;
    me.vx += (wx - me.vx) * ease;
    me.vz += (wz - me.vz) * ease;
    this.early = jump ? 0.12 : Math.max(0, this.early - DT);
    this.coyote = me.ground ? 0.09 : Math.max(0, this.coyote - DT);
    if (this.early > 0 && this.coyote > 0) {
      me.vy = Math.sqrt(2 * GRAVITY * leap(me.s));
      this.early = this.coyote = 0;
      me.ground = false;
      this.say("jump", SELF, NONE, me.s);
    }
    me.vy = Math.max(-FASTEST, me.vy - GRAVITY * DT);
    const small = me.s <= 1;
    this.fitSelf();
    const mine = this.solids[this.selfSolid]!;
    this.skip(this.selfSolid);
    const stood = me.ground;
    // Along the ground, over a small step where there is one.
    for (const axis of [0, 2] as const) {
      const want = (axis === 0 ? me.vx : me.vz) * DT;
      if (Math.abs(want) < 1e-6) continue;
      let go = this.slide(mine, axis, want, small);
      if (go !== want && (stood || me.vy <= 0)) {
        const up = this.slide(mine, 1, stride(me.s), small);
        mine.y0 += up;
        mine.y1 += up;
        const more = this.slide(mine, axis, want, small);
        if (Math.abs(more) > Math.abs(go) + 1e-5) {
          this.move(mine, axis, more);
          const down = this.slide(mine, 1, -up, small);
          // Only onto something, not up a wall in mid air.
          if (stood || this.met !== NONE) {
            mine.y0 += down;
            mine.y1 += down;
            go = more;
            if (go !== want) this.stop(axis);
            continue;
          }
          this.move(mine, axis, -more);
        }
        mine.y0 -= up;
        mine.y1 -= up;
      }
      if (go !== want) this.stop(axis);
      this.move(mine, axis, go);
    }
    const fall = me.vy * DT;
    // Down small steps without flying.
    const want = stood && me.vy <= 0 ? Math.min(fall, -stride(me.s) - 0.02) : fall;
    let go = this.slide(mine, 1, want, small);
    me.on = NONE;
    const speed = me.vy;
    if (this.met !== NONE) {
      if (want < 0) {
        me.on = this.met;
        me.ground = true;
        const under = this.solids[this.met]!;
        if (!stood && speed < -6) this.say("land", SELF, NONE, -speed);
        me.vy = 0;
        if (under.stuff === Stuff.thing && this.things[under.of]!.data.kind === "spring") {
          me.vy = Math.sqrt(2 * GRAVITY * throws(this.things[under.of]!.s, me.s));
          me.ground = false;
          me.on = NONE;
          this.say("throw", under.of, SELF, this.things[under.of]!.s);
        }
      } else me.vy = 0;
    } else {
      me.ground = false;
      go = fall;
    }
    mine.y0 += go;
    mine.y1 += go;
    me.x = (mine.x0 + mine.x1) / 2;
    me.z = (mine.z0 + mine.z1) / 2;
    me.y = mine.y0;
    if (me.ground) {
      this.walked += Math.sqrt(me.vx * me.vx + me.vz * me.vz) * DT;
      if (this.walked > 1.2 + 0.75 * me.s) {
        this.walked = 0;
        this.say("step", SELF, NONE, me.s);
      }
      const under = this.solids[me.on]!;
      if (
        this.tick % 8 === 0 &&
        under.stuff === Stuff.stone &&
        me.x > under.x0 + 0.3 &&
        me.x < under.x1 - 0.3 &&
        me.z > under.z0 + 0.3 &&
        me.z < under.z1 - 0.3
      )
        // prettier-ignore
        Object.assign(this.safe, { x: me.x, y: me.y, z: me.z });
    }
    if (me.y < LOST) {
      Object.assign(me, { x: this.safe.x, y: this.safe.y + 0.05, z: this.safe.z, vx: 0, vy: 0, vz: 0 }); // prettier-ignore
      this.fitSelf();
      this.skip(this.selfSolid);
      // Something may stand there by now.
      if (!this.free(mine)) this.restore({ ...this.shot(), self: [...this.first.self.slice(0, 8), me.s, ...this.first.self.slice(9)] }); // prettier-ignore
      this.say("fell", SELF);
    }
  }
  private stop(axis: 0 | 2): void {
    if (axis === 0) this.me.vx = 0;
    else this.me.vz = 0;
  }
  private move(b: Box, axis: 0 | 2, by: number): void {
    if (axis === 0) {
      b.x0 += by;
      b.x1 += by;
    } else {
      b.z0 += by;
      b.z1 += by;
    }
  }

  /** Everything but oneself. */
  world(): void {
    const { things, clocks } = this;
    for (let i = 0; i < things.length; i++) {
      const { data, s } = things[i]!;
      if (data.kind === "clock") {
        const before = clocks[i]!;
        const now = before + DT / (ROUND * Math.max(1, s));
        clocks[i] = now % 1;
        if (now >= 1 || (before < 0.5 && now >= 0.5)) this.say("tick", i, NONE, s);
      } else if (data.kind === "parcel" || data.kind === "mirror" || data.kind === "spring") this.drop(i); // prettier-ignore
    }
    this.weigh();
    for (const deck of this.decks) this.drive(deck);
    this.shine();
    for (const p of this.plates) {
      const { needs, exact, id } = p.data;
      this.signal(id, exact ? p.load === needs : needs < 0 ? p.load <= needs : p.load >= needs);
    }
    for (const f of this.flowers) this.signal(f.data.id, f.lit !== (f.data.shy === true));
    for (const d of this.doors) this.swing(d);
  }
  private signal(id: string, on: boolean): void {
    if (this.signals.get(id) === on) return;
    this.signals.set(id, on);
    if (this.tick === 0) return;
    const plate = this.plates.findIndex((p) => p.data.id === id);
    this.say(on ? "on" : "off", NONE, plate, 1);
    const at = plate >= 0 ? this.plates[plate]!.data.at : this.flowers.find((f) => f.data.id === id)!.data.at; // prettier-ignore
    const e = this.events[this.eventCount - 1]!;
    [e.x, e.y, e.z] = at;
  }
  private drop(i: number): void {
    const t = this.things[i]!;
    if (this.held === i || t.s === 0) {
      t.vy = 0;
      t.on = NONE;
      return;
    }
    const s = this.solids[t.solid]!;
    const way = t.s > 0 ? -1 : 1;
    t.vy = Math.max(-FASTEST, Math.min(FASTEST, t.vy + way * FALL * DT));
    this.skip(t.solid);
    const want = t.vy * DT;
    const go = this.slide(s, 1, want, Math.abs(t.s) <= 1);
    t.y += go;
    if (this.met === NONE) t.on = NONE;
    else {
      if (Math.abs(t.vy) > 3) this.say("thud", i, NONE, Math.abs(t.vy) * Math.abs(t.s));
      t.on = this.met;
      t.vy = 0;
    }
    this.fit(i);
    if (t.y > LOST && t.y < 60) return;
    // Lost and found: it comes back where it was at first, as large as it is now.
    const [x, y, z] = t.data.at;
    const box = this.room1;
    for (const [nx, nz] of NUDGES)
      for (const up of [0, 2, 5]) {
        this.skip(t.solid);
        this.frame(i, t.s, x + nx, y + up, z + nz, box);
        if (!this.free(box)) continue;
        Object.assign(t, { x: x + nx, y: y + up, z: z + nz, vy: 0 });
        this.fit(i);
        this.say("lost", i);
        return;
      }
    t.y = LOST + 1;
    t.vy = 0;
  }
  /** Follows everything down, or up, to what carries it in the end. */
  private weigh(): void {
    for (const p of this.plates) p.load = 0;
    for (const d of this.decks) d.loads[0] = d.loads[1] = 0;
    for (let i = 0; i < this.things.length; i++) {
      const t = this.things[i]!;
      if (t.on !== NONE) this.press(t.on, t.s);
    }
    const { me, held } = this;
    if (me.on !== NONE) this.press(me.on, me.s + (held === NONE ? 0 : this.things[held]!.s));
  }
  private press(solid: number, weight: number): void {
    let at = solid;
    for (let k = 0; k < 12 && at !== NONE; k++) {
      const s = this.solids[at]!;
      if (s.stuff === Stuff.thing) {
        const t = this.things[s.of]!;
        if (t.data.kind === "column" || t.data.kind === "ruler" || t.data.kind === "lamp") return;
        at = t.on;
        continue;
      }
      if (s.stuff === Stuff.plate) this.plates[s.of]!.load += weight;
      else if (s.stuff === Stuff.deck) {
        const deck = this.decks[s.of]!;
        deck.loads[deck.solids.indexOf(at) as 0 | 1] += weight;
      } else if (s.stuff === Stuff.self && this.me.on !== at) at = this.me.on;
      else return;
      if (s.stuff !== Stuff.self) return;
    }
  }
  private drive(deck: Deck): void {
    const { solids } = this;
    const top = (k: number): number => solids[deck.solids[k]!]!.y1;
    deck.moving = false;
    if (deck.kind === "trolley") return this.roll(deck);
    if (deck.kind === "lift") {
      const { lo, hi, balloon } = deck.data as LiftData;
      const pull = this.things.find((t) => t.data.id === balloon)?.s ?? 0;
      const want = Math.max(lo, Math.min(hi, lo + pull - deck.loads[0]));
      this.hoist(deck, 0, want - top(0));
      return;
    }
    const { lo, hi, per = 1 } = deck.data as BalanceData;
    const mid = (lo + hi) / 2;
    const want = Math.max(lo, Math.min(hi, mid + (per * (deck.loads[1] - deck.loads[0])) / 2));
    const by = want - top(0);
    if (Math.abs(by) < 1e-4) return;
    // Both or none.
    const [up, down] = by > 0 ? ([0, 1] as const) : ([1, 0] as const);
    const go = Math.min(Math.abs(by), DECKS.up * DT);
    if (this.hoist(deck, up, go, false) && this.hoist(deck, down, -go, false)) {
      this.hoist(deck, up, go);
      this.hoist(deck, down, -go);
    }
  }
  /** Moves a deck and all on it. `real` false: only asks. */
  private hoist(deck: Deck, k: 0 | 1, by: number, real = true): boolean {
    if (Math.abs(by) < 1e-4) return false;
    const go = Math.max(-DECKS.down * DT, Math.min(DECKS.up * DT, by));
    const n = deck.solids[k]!;
    this.skip(n);
    const group = this.riders(n);
    if (Math.abs(this.slide(this.solids[n]!, 1, go, false)) < Math.abs(go) - 1e-6) return false;
    if (go > 0)
      for (let i = 1; i < group.length; i++)
        if (this.slide(this.solids[group[i]!]!, 1, go, false) < go - 1e-6) return false;
    if (!real) return true;
    for (const s of group) this.shift(s, 0, go, 0);
    deck.moving = true;
    return true;
  }
  private roll(deck: Deck): void {
    const { from, to, clock } = deck.data as TrolleyData;
    if (deck.rest > 0) {
      deck.rest--;
      return;
    }
    const n = deck.solids[0]!;
    const s = this.solids[n]!;
    const end = deck.way > 0 ? to : from;
    const [x, z] = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
    const [dx, dz] = [end[0] - x, end[1] - z];
    const far = Math.sqrt(dx * dx + dz * dz);
    if (far < 0.01) {
      deck.way = deck.way > 0 ? -1 : 1;
      deck.rest = clock ? 6 : TROLLEY.rest / DT;
      return;
    }
    let speed: number = TROLLEY.speed;
    if (clock) {
      const all = Math.sqrt((to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2);
      speed = (2 * all) / (ROUND * Math.max(1, this.things.find((t) => t.data.id === clock)?.s ?? 1)); // prettier-ignore
    }
    const go = Math.min(far, speed * DT);
    const [gx, gz] = [(dx / far) * go, (dz / far) * go];
    this.skip(n);
    const group = this.riders(n);
    for (const i of group)
      for (const axis of [0, 2] as const) {
        const by = axis === 0 ? gx : gz;
        if (
          Math.abs(by) > 1e-6 &&
          Math.abs(this.slide(this.solids[i]!, axis, by, false) - by) > 1e-6
        )
          return;
      }
    for (const i of group) this.shift(i, gx, 0, gz);
    deck.moving = true;
  }
  private shine(): void {
    this.rayCount = 0;
    for (const f of this.flowers) f.lit = false;
    for (let i = 0; i < this.things.length; i++) {
      const t = this.things[i]!;
      if (t.data.kind !== "lamp" || t.s <= 0) continue;
      let [dx, dz]: [number, number] = [...WAYS[t.data.way ?? "n"]];
      let left = t.s * SHINE;
      let [x, z] = [t.x, t.z];
      const { y } = t;
      this.skip(t.solid);
      for (let k = 0; k < 8 && left > 0; k++) {
        this.cast(x, y, z, dx, 0, dz, left, shiny);
        const { t: far, solid } = this.hit;
        const s = solid === NONE ? null : this.solids[solid]!;
        const mirror = s?.stuff === Stuff.thing && this.things[s.of]!.data.kind === "mirror" ? this.things[s.of]! : null; // prettier-ignore
        let [tx, tz] = [x + dx * far, z + dz * far];
        if (mirror) [tx, tz] = [mirror.x, mirror.z];
        const ray = (this.rays[this.rayCount++] ??= { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, of: 0 }); // prettier-ignore
        ray.x = x;
        ray.y = ray.ty = y;
        ray.z = z;
        ray.tx = tx;
        ray.tz = tz;
        ray.of = i;
        if (s?.stuff === Stuff.flower) this.flowers[s.of]!.lit = true;
        if (!mirror) break;
        left -= far;
        [x, z] = [tx, tz];
        // "n" is /, seen from above with the far wall at the top.
        [dx, dz] = mirror.data.way === "e" ? [dz, dx] : [-dz, -dx];
        this.skip(mirror.solid);
      }
    }
  }
  private swing(d: Door): void {
    const { needs, clock } = d.data;
    let open = true;
    for (const n of needs) {
      const not = n.startsWith("!");
      if ((this.signals.get(not ? n.slice(1) : n) ?? false) === not) open = false;
    }
    if (clock) {
      const i = this.things.findIndex((t) => t.data.id === clock);
      if (i >= 0 && this.clocks[i]! >= 0.5) open = false;
    }
    const was = d.open;
    if (open) d.open = Math.min(1, d.open + DT / 0.45);
    else if (d.open > 0) {
      d.open = Math.max(0, d.open - DT / 0.45);
      this.hang(d);
      const s = this.solids[d.solid]!;
      this.skip(d.solid);
      if (this.crushes(s)) d.open = was;
    }
    if (d.open === was) return;
    if (this.tick > 0 && (was === 0 || (was === 1 && !open))) {
      this.say(open ? "open" : "shut", NONE, this.doors.indexOf(d));
      const e = this.events[this.eventCount - 1]!;
      [e.x, e.y, e.z] = d.data.at;
    }
    this.hang(d);
  }
  private hang(d: Door): void {
    const s = this.solids[d.solid]!;
    const high = d.data.h ?? EXIT.h;
    s.y0 = d.data.at[1] + d.open * (high - 0.1);
    s.y1 = d.data.at[1] + high;
    s.on = d.open < 0.98;
  }
}

export interface Box {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}
const WAYS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const;
/** What the eye and the thread go through. */
const clear = (s: Solid): boolean => s.stuff === Stuff.glass || s.stuff === Stuff.bars;
/** What light goes through. */
const shiny = clear;
const solidly = (): boolean => false;
const thin = (s: Solid): boolean => s.stuff === Stuff.bars;
/** The axis on which `enter` last went in. */
let entered = 0;
/** How far along a ray a box begins, Infinity if it is not met or one is inside. */
function enter(
  b: Box,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
): number {
  let near = -Infinity;
  let far = Infinity;
  for (let k = 0; k < 3; k++) {
    const [o, d, lo, hi] = k === 0 ? [x, dx, b.x0, b.x1] : k === 1 ? [y, dy, b.y0, b.y1] : [z, dz, b.z0, b.z1]; // prettier-ignore
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return Infinity;
      continue;
    }
    const [p, q] = d > 0 ? [(lo - o) / d, (hi - o) / d] : [(hi - o) / d, (lo - o) / d];
    if (p > near) {
      near = p;
      entered = k;
    }
    far = Math.min(far, q);
  }
  return near <= far && near >= 0 ? near : Infinity;
}
