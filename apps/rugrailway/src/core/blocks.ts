/**
 * Wooden blocks: a finger lifts and stacks them, the train ploughs through. The only part of the railway with real physics;
 * without it, when it could not be loaded, everything else goes on.
 */
import type { Body, Physics, Shape, World as Space } from "@vektor/physics";
import type { Edge, Network } from "./network";
import type { Passenger } from "./passengers";
import { BLOCKS, ceilingAt, HALF, type P3, ROOM, SLABS } from "./room";
import type { Train } from "./train";

export type Form = "cube" | "beam" | "pillar" | "roof" | "arch" | "ball";
/** From the middle to the ground when it stands as it should, and the shape. */
export const FORMS: Readonly<Record<Form, { foot: number; shape: Shape | readonly Shape[] }>> = {
  cube: { foot: 0.45, shape: { box: [0.45, 0.45, 0.45] } },
  beam: { foot: 0.225, shape: { box: [0.9, 0.225, 0.45] } },
  pillar: { foot: 0.45, shape: { cylinder: { half: 0.45, radius: 0.4 } } },
  roof: {
    foot: 0.3,
    shape: {
      hull: [-1, 1].flatMap((s) => [-0.9, -0.3, s * 0.45, 0.9, -0.3, s * 0.45, 0, 0.3, s * 0.45]),
    },
  },
  arch: {
    foot: 0.45,
    shape: [
      { box: [0.2, 0.45, 0.45], at: [-0.7, 0, 0] },
      { box: [0.2, 0.45, 0.45], at: [0.7, 0, 0] },
      { box: [0.5, 0.2, 0.45], at: [0, 0.25, 0] },
    ],
  },
  ball: { foot: 0.42, shape: { ball: 0.42 } },
};

export interface Block {
  readonly form: Form;
  /** Counts the colours. */
  readonly colour: number;
  /** Where it is in the beginning: the middle of its foot. */
  readonly home: P3;
}
/** Behind the rug, where it hides nothing that one wants to draw on. */
const [CX, CZ] = [3.4, -9.8];
const castle = (form: Form, colour: number, x: number, y: number): Block => ({
  form,
  colour,
  home: [CX + x, y, CZ],
});
const loose = (form: Form, colour: number, x: number, z: number): Block => ({
  form,
  colour,
  home: [x, 0, z],
});
/** So many are the castle; the others lie about. */
export const CASTLE = 12;
/** A gate with towers, and what is left over beside it: the buttons are on the right, and phones show little of the front. */
export const ALL: readonly Block[] = [
  castle("cube", 0, -1.4, 0),
  castle("arch", 0, 0, 0),
  castle("cube", 1, 1.4, 0),
  castle("pillar", 0, -1.4, 0.9),
  castle("cube", 2, 0, 0.9),
  castle("pillar", 1, 1.4, 0.9),
  castle("beam", 0, -0.92, 1.8),
  castle("beam", 1, 0.92, 1.8),
  castle("cube", 3, 0, 2.25),
  castle("roof", 0, -1.4, 2.25),
  castle("roof", 1, 1.4, 2.25),
  castle("roof", 2, 0, 3.15),
  loose("cube", 0, -5.4, -9.4),
  loose("cube", 1, -4, -10.6),
  loose("cube", 2, -2.6, -9.3),
  loose("cube", 3, 7.4, -9.2),
  loose("beam", 0, -5.9, -11.3),
  loose("beam", 1, 8.6, -10.9),
  loose("pillar", 0, -1.5, -10.7),
  loose("pillar", 1, 6.9, -10.8),
  loose("arch", 1, -3.9, -8.4),
  loose("ball", 0, 8.9, -9.1),
];

/** Units are ten centimetres, so toys fall faster than people do. A little less than in truth: one shall see it. */
const GRAVITY = 60;
const CAPACITY = 1024;
/** How far above its place a held one hovers, and how fast it follows. */
const HOVER = 0.32;
const FOLLOW = 26;
/** So near to the middle of the one below it comes to lie exactly on it. */
const MAGNET = 0.28;
/** A finger beside a block still means it. */
const NEAR = 0.62;
/** Radians that a finger trembles. */
const STILL = 0.012;
/** Seconds after which a hand lets go, wherever it is. */
const PATIENCE = 1.2;
/** Softer ones are not heard. */
export const QUIET = 1.6;
const DOWN = [0, -1, 0];
const AWAY = [0, -60, 0];

interface Hand {
  block: number;
  yaw: number;
  /** Where the finger wants it: the middle of its foot, once it lies. */
  readonly to: Float64Array;
  /** Seconds since the finger has gone, or -1. */
  gone: number;
  /** It has been up: even a tap lifts it, or a child would see nothing. */
  lifted: boolean;
  /** The way of the finger when it came down, a unit long; null as soon as it has moved. */
  down: readonly number[] | null;
}
/** One that is sent, and where it was last. */
interface Sent {
  readonly body: Body;
  readonly at: Float64Array;
}

/** The plough of an engine, or of the last wagon when it backs up: what is in the way goes to the side. */
const plough = (end: 1 | -1): Shape => ({
  hull: [0.25, 1.05].flatMap((y) =>
    [
      [-0.38, y, end * 0.55],
      [0.38, y, end * 0.55],
      [-0.1, y, end],
      [0.1, y, end],
    ].flat(),
  ),
});

export class Blocks {
  readonly all = ALL;
  readonly bodies: readonly Body[];
  private readonly hands = new Map<number, Hand>();
  private readonly edges = new Map<Edge, Body>();
  private readonly trains: Sent[][];
  private readonly riders: Sent[];
  private readonly now = new Float32Array(13);
  private readonly spot = new Float64Array(3);
  private readonly turn = new Float64Array(4);
  private readonly upright = new Float64Array(4);
  /** Which block a body is, or -1. */
  private readonly which = new Int16Array(CAPACITY).fill(-1);

  static async create(physics: Physics, net: Network): Promise<Blocks> {
    const space = await physics.world({ gravity: [0, -GRAVITY, 0], capacity: CAPACITY });
    return new Blocks(space, net);
  }

  private constructor(
    readonly space: Space,
    private readonly net: Network,
  ) {
    space.add({ shape: room(), kind: "fixed", friction: 0.8 });
    const sent = (shape: readonly Shape[]): Sent => ({
      body: space.add({ shape, kind: "moved", at: AWAY, friction: 0.45 }),
      at: Float64Array.from(AWAY),
    });
    const engine: Shape[] = [{ box: [0.38, 0.62, 0.8], at: [0, 0.86, 0] }, plough(1)];
    const wagon: Shape = { box: [0.38, 0.32, 0.8], at: [0, 0.53, 0] };
    this.trains = [3, 2].map((count) =>
      Array.from({ length: count }, (_, k) =>
        sent(k === 0 ? engine : k === count - 1 ? [wagon, plough(-1)] : [wagon]),
      ),
    );
    this.riders = Array.from({ length: 6 }, () =>
      sent([{ capsule: { half: 0.2, radius: 0.4 }, at: [0, 0.6, 0] }]),
    );
    this.bodies = ALL.map(({ form }, i) => {
      const { shape } = FORMS[form];
      const body = space.add({ shape, density: 0.6, friction: 0.62, spinDrag: 0.4 });
      this.which[body] = i;
      return body;
    });
    this.home();
    // A ray sees only what was there in the last step, and a finger may be quicker than the first picture.
    space.tick();
  }

  /** All as in the beginning. Where track lies already, the castle waits in rows beside the toy box. */
  home(): void {
    this.hands.clear();
    this.track();
    const free = !this.net.edges.some(({ points }) => {
      for (let k = 0; k < points.length; k += 3)
        if (Math.abs(points[k]! - CX) < 3 && Math.abs(points[k + 2]! - CZ) < 1.2) return true;
      return false;
    });
    for (const [i, { form, home }] of ALL.entries()) {
      const [x, y, z] = free || i >= CASTLE ? home : [15.4 + (i % 2) * 2, 0, 0.6 + (i >> 1) * 1.2];
      this.space.release(this.bodies[i]!);
      this.space.place(this.bodies[i]!, [x, y + FORMS[form].foot + 0.005, z]);
    }
  }

  // Hands. `id`: which finger, then its ray from the camera.

  /** True: there was a block under the finger, and now it has it. `also`: a near miss counts, too. */
  take(id: number, o: ArrayLike<number>, d: ArrayLike<number>, also: boolean): boolean {
    const seen = this.space.ray(o, d, 90);
    let block = seen ? this.which[seen.body]! : -1;
    if (block < 0 && also) block = this.beside(o, d, seen?.distance ?? 90);
    if (block < 0 || this.held(block)) return false;
    this.read(block);
    const [x, y, z, a, b, c, w] = this.now as unknown as number[];
    // Its own x axis, seen from above, turned to the nearest eighth: so it fits to the others.
    const along = Math.atan2(-2 * (a! * c! - b! * w!), 1 - 2 * (b! * b! + c! * c!));
    const yaw = Math.round(along / (Math.PI / 4)) * (Math.PI / 4);
    const foot = FORMS[ALL[block]!.form].foot;
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    const down = [d[0]! / l, d[1]! / l, d[2]! / l];
    this.hands.set(id, {
      block,
      yaw,
      to: Float64Array.of(x!, y! - foot, z!),
      gone: -1,
      lifted: false,
      down,
    });
    return true;
  }
  private held(block: number): boolean {
    for (const hand of this.hands.values()) if (hand.block === block) return hand.gone < 0;
    return false;
  }
  private beside(o: ArrayLike<number>, d: ArrayLike<number>, far: number): number {
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    let [best, near] = [-1, NEAR];
    for (let i = 0; i < ALL.length; i++) {
      this.read(i);
      let [t, all] = [0, 0];
      for (let k = 0; k < 3; k++) {
        const v = this.now[k]! - o[k]!;
        t += (v * d[k]!) / l;
        all += v * v;
      }
      const off = Math.sqrt(Math.max(0, all - t * t));
      if (t > 0 && t < far + 0.6 && off < near) [best, near] = [i, off];
    }
    return best;
  }
  holds(id: number): boolean {
    return (this.hands.get(id)?.gone ?? 0) < 0;
  }
  /** Where a held one is wanted, xyz. */
  place(id: number): ArrayLike<number> | null {
    return this.hands.get(id)?.to ?? null;
  }
  /** Lets a finger's block follow it: to stand on whatever is under the finger. */
  lead(id: number, o: ArrayLike<number>, d: ArrayLike<number>): void {
    const hand = this.hands.get(id);
    if (!hand || hand.gone >= 0) return;
    const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    // A tap: behind the block the finger points at something else.
    if (hand.down && Math.hypot(...hand.down.map((v, k) => v - d[k]! / l)) < STILL) return;
    hand.down = null;
    const { space, spot } = this;
    const body = this.bodies[hand.block]!;
    const seen = space.ray(o, d, 90, body);
    if (!seen) return;
    // At a wall or the side of a tower it stands in front of it.
    for (let k = 0; k < 3; k++)
      spot[k] = o[k]! + (d[k]! / l) * seen.distance + (k === 1 ? 0 : seen.normal[k]! * 0.5);
    for (const k of [0, 2])
      spot[k] = Math.min(ROOM.max[k]! - 1, Math.max(ROOM.min[k]! + 1, spot[k]!));
    const { foot } = FORMS[ALL[hand.block]!.form];
    const top = Math.min(spot[1]! + 2.6, ceilingAt(spot[0]!, spot[2]!, spot[1]!) - 0.7);
    const from = Math.max(top, spot[1]! + foot + 0.05);
    [hand.to[0], hand.to[2]] = [spot[0]!, spot[2]!];
    spot[1] = from;
    const below = space.sweep(body, spot, this.level(hand.yaw), DOWN, 30);
    if (!below) return;
    hand.to[1] = from - below.distance - foot;
    // The one below draws it to its middle.
    const under = this.which[below.body]!;
    if (under < 0) return;
    this.read(under);
    const [x, z] = [this.now[0]!, this.now[2]!];
    if (Math.hypot(x - hand.to[0]!, z - hand.to[2]!) < MAGNET) [hand.to[0], hand.to[2]] = [x, z];
  }
  /** The finger has gone. The hand sets the block down and lets go. */
  leave(id: number): void {
    const hand = this.hands.get(id);
    if (!hand || hand.gone >= 0) return;
    hand.gone = 0;
    // The next finger may have the same number.
    this.hands.delete(id);
    this.hands.set(-1 - hand.block, hand);
  }

  /** 60 times a second, after trains and passengers. `knock`: wood has met something. */
  step(
    dt: number,
    trains: readonly Train[],
    riders: readonly Passenger[],
    knock: (strength: number, x: number, y: number, z: number, block: number) => void,
  ): void {
    this.track();
    for (const [i, bodies] of this.trains.entries())
      for (const [k, one] of bodies.entries()) {
        const place = trains[i]?.bodies[k];
        if (!place) this.send(one, AWAY, this.level(0));
        else {
          const { pos, way } = place;
          this.send(one, pos, this.level(Math.atan2(way[0]!, way[2]!), -Math.asin(way[1]!)));
        }
      }
    for (const [i, one] of this.riders.entries()) {
      const p = riders[i];
      this.send(one, p ? p.pos : AWAY, this.level(p?.yaw ?? 0));
    }
    for (const [id, hand] of this.hands) this.carry(id, hand, dt);
    this.space.tick();
    this.space.hits((a, b, speed, x, y, z) => {
      const block = Math.max(this.which[a]!, this.which[b]!);
      if (block >= 0 && speed > QUIET) knock(speed, x, y, z, block);
    });
    for (let i = 0; i < ALL.length; i++) {
      this.read(i);
      const [x, y, z] = [this.now[0]!, this.now[1]!, this.now[2]!];
      // Nothing gets lost: what has slipped out of the room comes back.
      if (inRoom(x, y, z)) continue;
      const { form, home } = ALL[i]!;
      this.space.place(this.bodies[i]!, [home[0], home[1] + FORMS[form].foot + 1, home[2]]);
    }
  }
  private carry(id: number, hand: Hand, dt: number): void {
    const { space, spot } = this;
    const body = this.bodies[hand.block]!;
    const { foot } = FORMS[ALL[hand.block]!.form];
    this.read(hand.block);
    const [x, y, z] = [this.now[0]!, this.now[1]!, this.now[2]!];
    const off = Math.hypot(hand.to[0]! - x, hand.to[2]! - z);
    let up = hand.to[1]! + foot + HOVER;
    [spot[0], spot[2]] = [hand.to[0]!, hand.to[2]!];
    // First up, then across, then down: not through the tower that it is to stand on.
    if (y < up - 0.2) {
      if (off > 0.3) [spot[0], spot[2]] = [x, z];
    } else if (off > 0.3) up = Math.max(up, y);
    hand.lifted ||= y > up - 0.1;
    if (hand.gone >= 0) {
      hand.gone += dt;
      if (off < 0.06 && hand.lifted) up = hand.to[1]! + foot + 0.01;
      if ((off < 0.06 && hand.lifted && y < up + 0.03) || hand.gone > PATIENCE) {
        space.release(body);
        space.setVelocity(body, [0, 0, 0]);
        this.hands.delete(id);
        return;
      }
    }
    spot[1] = up;
    space.hold(
      body,
      spot,
      this.level(hand.yaw),
      hand.gone >= 0 && hand.lifted && off < 0.06 ? 5 : FOLLOW,
    );
  }

  private send(one: Sent, at: ArrayLike<number>, turn: ArrayLike<number>): void {
    const { at: was, body } = one;
    // What is lifted over does not sweep the room.
    const far = Math.hypot(at[0]! - was[0]!, at[1]! - was[1]!, at[2]! - was[2]!);
    if (far > 1) this.space.place(body, at, turn);
    else this.space.go(body, at, turn);
    for (let k = 0; k < 3; k++) was[k] = at[k]!;
  }
  private read(i: number): void {
    this.space.read(this.bodies[i]!, this.now);
  }
  /** Turned about the upright, then tipped. One array for `yaw` alone, written anew each time. */
  private level(yaw: number, pitch = 0): Float64Array {
    const out = pitch === 0 ? this.upright : this.turn;
    const [s, c] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
    const [ps, pc] = [Math.sin(pitch / 2), Math.cos(pitch / 2)];
    out[0] = c * ps;
    out[1] = s * pc;
    out[2] = -s * ps;
    out[3] = c * pc;
    return out;
  }

  /** Track is wood, too: blocks lie on it. */
  private track(): void {
    const { edges, space } = this;
    const { edges: all } = this.net;
    for (const edge of all) {
      if (edges.has(edge) || edges.size > CAPACITY - 64) continue;
      edges.set(edge, space.add({ shape: planks(edge), kind: "fixed" }));
    }
    if (edges.size === all.length) return;
    for (const [edge, body] of edges)
      if (!all.includes(edge)) {
        space.remove(body);
        edges.delete(edge);
      }
  }

  save(): number[][] {
    return ALL.map((_, i) => {
      this.read(i);
      return Array.from(this.now.subarray(0, 7), (v) => Math.round(v * 1e4) / 1e4);
    });
  }
  /** From a save without blocks, or a broken one: as in the beginning. */
  load(saved: unknown): void {
    if (!Array.isArray(saved) || saved.length !== ALL.length || !saved.every(isPose)) {
      this.home();
      return;
    }
    this.hands.clear();
    this.track();
    for (const [i, p] of saved.entries()) {
      this.space.release(this.bodies[i]!);
      this.space.place(this.bodies[i]!, p.slice(0, 3), p.slice(3));
    }
  }
}

const isPose = (p: unknown): p is number[] =>
  Array.isArray(p) &&
  p.length === 7 &&
  p.every(Number.isFinite) &&
  inRoom(p[0] as number, p[1] as number, p[2] as number);
const inRoom = (x: number, y: number, z: number): boolean =>
  y > -1 &&
  y < ROOM.max[1] &&
  x > ROOM.min[0] - 0.5 &&
  x < ROOM.max[0] + 0.5 &&
  z > ROOM.min[2] - 0.5 &&
  z < ROOM.max[2] + 0.5;

function between(min: ArrayLike<number>, max: ArrayLike<number>): Shape {
  const three = [0, 1, 2];
  return {
    box: three.map((k) => (max[k]! - min[k]!) / 2),
    at: three.map((k) => (max[k]! + min[k]!) / 2),
  };
}
function room(): Shape[] {
  const [x0, , z0] = ROOM.min;
  const [x1, y1, z1] = ROOM.max;
  const [a, b] = [-3, y1 + 3];
  return [
    between([x0 - 3, -3, z0 - 3], [x1 + 3, 0, z1 + 3]),
    between([x0 - 3, a, z0 - 3], [x0, b, z1 + 3]),
    between([x1, a, z0 - 3], [x1 + 3, b, z1 + 3]),
    between([x0 - 3, a, z0 - 3], [x1 + 3, b, z0]),
    between([x0 - 3, a, z1], [x1 + 3, b, z1 + 3]),
    ...SLABS.map(({ min, max }) => between(min, max)),
    // What track goes around is taken as higher than it is: here nothing is to lie on air.
    ...BLOCKS.map(({ min, max, from, to }) =>
      between([min[0], from, min[1]], [max[0], Math.min(to, from + 4), max[1]]),
    ),
  ];
}
/** Straight pieces of about a unit along an edge. */
function planks({ points }: Edge): Shape[] {
  const out: Shape[] = [];
  const last = points.length / 3 - 1;
  for (let i = 0; i < last;) {
    let k = i;
    let long = 0;
    while (k < last && long < 0.9) {
      k++;
      long = Math.hypot(
        points[k * 3]! - points[i * 3]!,
        points[k * 3 + 1]! - points[i * 3 + 1]!,
        points[k * 3 + 2]! - points[i * 3 + 2]!,
      );
    }
    const mid = [0, 1, 2].map((j) => (points[i * 3 + j]! + points[k * 3 + j]!) / 2);
    const way = [0, 1, 2].map((j) => (points[k * 3 + j]! - points[i * 3 + j]!) / (long || 1));
    const [yaw, pitch] = [Math.atan2(way[0]!, way[2]!) / 2, -Math.asin(way[1]!) / 2];
    const [s, c, ps, pc] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    out.push({
      box: [HALF, 0.08, long / 2 + 0.03],
      at: [mid[0]!, mid[1]! + 0.085, mid[2]!],
      turn: [c * ps, s * pc, -s * ps, c * pc],
    });
    i = k;
  }
  return out;
}
