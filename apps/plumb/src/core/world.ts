/**
 * The rules. The mobile itself is real physics (`@vektor/physics`): hinges, weights, things that are thrown. Pim is not: Pim walks along an
 * island and presses on it with a dormouse's weight, so nobody slips or falls by chance.
 */
import type { Body, Physics, World as Bodies } from "@vektor/physics";
import {
  BEAM,
  GRAVITY,
  GREAT,
  HANG,
  ISLANDS,
  KNOT,
  LAMP,
  RADIUS,
  SMALL,
  THINGS,
  TOP,
  VILLAGE,
  WALK,
  WICK,
} from "./level";

export const Button = { act: 1 } as const;
export const DT = 1 / 60;
export const MOVE = {
  speed: 4.6,
  /** With something on the head. */
  laden: 3.3,
  /** How far up, down and across Pim gets with a hop. */
  up: 1.2,
  down: 2.5,
  across: 3.4,
  /** Steps that a hop takes. */
  hop: 34,
  /** Steps at the edge before Pim dares. */
  dare: 7,
  reach: 1.25,
} as const;
/** From where on a thing is thrown over the edge and not put down. */
const THROW = 1.7;
const LOST = -26;
/** Bodies of the physics, in this order. */
export const ROW = {
  sky: 0,
  great: 1,
  left: 2,
  right: 3,
  island: 4,
  village: 8,
  thing: 9,
} as const;
export const ROWS = 12;

export type Act = "lift" | "drop" | "throw" | "cut" | "light" | null;
export interface Event {
  kind:
    | "hop"
    | "land"
    | "lift"
    | "drop"
    | "throw"
    | "bump"
    | "lost"
    | "cut"
    | "light"
    | "back"
    | "no";
  x: number;
  y: number;
  n: number;
}
/** What stops Pim at an edge. */
export type Stop = "high" | "deep" | "far" | null;

interface Mark {
  poses: Float32Array;
  things: boolean[];
  on: number;
  u: number;
  face: number;
  cut: boolean;
}

const HINGE = { kind: "hinge", axis: [0, 0, 1] } as const;
/** Weight of the invisible walls that keep things from rolling off to the front and the back counts, too: one volume, one density. */
const PLATE = Math.PI * RADIUS ** 2 * 0.5;
const WALL = 2 * RADIUS * 1.6 * 0.1;
const SILL = 0.2 * 0.24 * 3;

export class World {
  readonly bodies: Bodies;
  readonly input = { x: 0, act: false };
  readonly events: Event[] = [];
  tick = 0;
  /** The island Pim is on, or was on before the hop. */
  on = 0;
  /** From its middle. */
  u = -1.6;
  face = 1;
  x = 0;
  y = 0;
  /** The lean of the ground under Pim, radians. */
  lean = 0;
  /** Speed along the ground, for the legs. */
  speed = 0;
  /** Steps left of a hop, and where it goes. */
  hopping = 0;
  goal = 0;
  held = -1;
  stop: Stop = null;
  cut = false;
  /** Steps since the lamp burns. */
  done = 0;
  backs = 0;
  private fromX = 0;
  private fromY = 0;
  private edge = 0;
  private down = false;
  private village = -1;
  private readonly things: Body[] = [];
  private marks: Mark[] = [];
  private readonly seen = new Float32Array(13);

  static async create(physics: Physics): Promise<World> {
    return new World(await physics.world({ gravity: [0, -GRAVITY, 0], capacity: ROWS, unit: 2 }));
  }

  private constructor(bodies: Bodies) {
    this.bodies = bodies;
    const air = { drag: 1.05, spinDrag: 1.05 };
    const sky = bodies.add({ kind: "fixed", shape: { ball: 0.1 }, at: [0, TOP, 0] });
    const beam = (x: number, y: number, { half, drop }: { half: number; drop: number }): Body =>
      bodies.add({
        shape: { box: [half, 0.1, 0.1], at: [0, -drop / 2, 0] },
        at: [x, y, 0],
        density: BEAM / (half * 0.08),
        ...air,
      });
    const great = beam(0, TOP, GREAT);
    const low = TOP - GREAT.drop;
    const small = [-1, 1].map((s) => beam(s * GREAT.half, low, SMALL));
    bodies.tie({ ...HINGE, a: sky, b: great });
    small.forEach((b, i) =>
      bodies.tie({ ...HINGE, a: great, b, onA: [(i ? 1 : -1) * GREAT.half, -GREAT.drop, 0] }),
    );
    const ground = low - SMALL.drop - HANG;
    ISLANDS.forEach(({ weight }, i) => {
      const [k, side] = [i >> 1, i & 1 ? 1 : -1];
      const body = bodies.add({
        shape: [
          { cylinder: { half: 0.25, radius: RADIUS }, at: [0, -0.25, 0] },
          { box: [RADIUS, 0.8, 0.05], at: [0, 0.8, -1.5] },
          { box: [RADIUS, 0.8, 0.05], at: [0, 0.8, 1.5] },
          { box: [0.1, 0.12, 1.5], at: [-3.35, 0.12, 0] },
          { box: [0.1, 0.12, 1.5], at: [3.35, 0.12, 0] },
        ],
        at: [(k ? 1 : -1) * GREAT.half + side * SMALL.half, ground, 0],
        density: weight / (PLATE + 2 * WALL + 2 * SILL),
        friction: 0.9,
        ...air,
      });
      bodies.tie({
        ...HINGE,
        a: small[k]!,
        b: body,
        onA: [side * SMALL.half, -SMALL.drop, 0],
        onB: [0, HANG, 0],
      });
    });
    bodies.add({
      shape: { box: [1.8, 0.4, 1.4] },
      at: [GREAT.half + SMALL.half, ground - VILLAGE.deep, 0],
      density: VILLAGE.weight / (3.6 * 0.8 * 2.8),
      ...air,
    });
    this.tieVillage();
    THINGS.forEach((t, i) => (this.things[i] = this.thing(i, this.spot(t.on, t.u, t.half + 0.02))));
    for (let i = 0; i < 1200; i++) {
      this.press();
      bodies.tick();
    }
    bodies.hits(() => {});
    this.place();
    this.mark();
  }

  /** Where a thing's or an island's matrix is, -1 for a thing that is gone or carried. */
  row(thing: number): number {
    return this.things[thing]!;
  }
  /** A place on an island in the world. */
  spot(island: number, u: number, up = 0): [number, number] {
    if (island === LAMP.island) return [LAMP.x + u, LAMP.y + up];
    this.bodies.read(ROW.island + island, this.seen);
    const [x, y, , , , qz, qw] = this.seen as unknown as number[];
    const [c, s] = [1 - 2 * qz! * qz!, 2 * qz! * qw!];
    return [x! + c * u - s * up, y! + s * u + c * up];
  }
  /** Radians. */
  tilt(island: number): number {
    if (island === LAMP.island) return 0;
    this.bodies.read(ROW.island + island, this.seen);
    return 2 * Math.atan2(this.seen[5]!, this.seen[6]!);
  }
  /** Which island a thing lies on, -1 for none, and how far from its middle. */
  where(thing: number): { on: number; u: number } {
    const body = this.things[thing]!;
    if (body < 0) return { on: -1, u: 0 };
    this.bodies.read(body, this.seen);
    const [x, y] = [this.seen[0]!, this.seen[1]!];
    for (let i = 0; i < ISLANDS.length; i++) {
      const [ix, iy] = this.spot(i, 0);
      if (Math.abs(x - ix) < RADIUS + 0.3 && y > iy - 1.2 && y < iy + 2.6) {
        const a = this.tilt(i);
        return { on: i, u: (x - ix) * Math.cos(a) + (y - iy) * Math.sin(a) };
      }
    }
    return { on: -1, u: 0 };
  }

  /** What the button would do now. */
  get act(): Act {
    if (this.hopping || this.done) return null;
    if (this.held >= 0) return this.u * this.face > THROW ? "throw" : "drop";
    if (this.on === LAMP.island) return Math.abs(this.u - WICK) < 1.1 ? "light" : null;
    if (this.near() >= 0) return "lift";
    if (this.on === 3 && !this.cut && Math.abs(this.u - KNOT) < 1.1) return "cut";
    return null;
  }
  private near(): number {
    let [best, far] = [-1, MOVE.reach as number];
    THINGS.forEach((_, i) => {
      const { on, u } = this.where(i);
      const d = Math.abs(u - this.u);
      if (on === this.on && d < far) [best, far] = [i, d];
    });
    return best;
  }

  step(): void {
    this.tick++;
    const pressed = this.input.act && !this.down;
    this.down = this.input.act;
    if (this.done) this.done++;
    if (pressed) this.use();
    this.walk();
    this.press();
    this.bodies.tick();
    this.bodies.hits((a, b, speed, x, y) => {
      if ((a >= ROW.thing || b >= ROW.thing) && speed > 1.5) this.say("bump", speed, x, y);
    });
    THINGS.forEach((_, i) => {
      const body = this.things[i]!;
      if (body < 0) return;
      this.bodies.read(body, this.seen);
      if (this.seen[1]! > LOST) return;
      this.say("lost", i, this.seen[0]!, this.seen[1]!);
      this.bodies.remove(body);
      this.things[i] = -1;
    });
    this.place();
  }

  /** Back to how everything stood when Pim came to this island. */
  back(): void {
    this.restore(this.marks.at(-1)!);
    this.backs++;
    this.say("back", 0);
  }
  /** Everything from the beginning. */
  restart(): void {
    this.marks.length = 1;
    this.restore(this.marks[0]!);
    this.tick = this.backs = this.done = 0;
    this.events.length = 0;
  }

  private say(kind: Event["kind"], n: number, x = this.x, y = this.y): void {
    this.events.push({ kind, x, y, n });
  }
  private tieVillage(): void {
    this.village = this.bodies.tie({
      ...HINGE,
      a: ROW.island + 3,
      b: ROW.village,
      onA: [0, -0.5, 0],
      onB: [0, VILLAGE.deep - 0.5, 0],
    });
  }
  private thing(i: number, [x, y]: readonly [number, number]): Body {
    const { half, radius, weight } = THINGS[i]!;
    return this.bodies.add({
      shape: { cylinder: { half, radius } },
      at: [x, y, 0],
      density: weight / (Math.PI * radius ** 2 * half * 2),
      friction: 0.9,
      spinDrag: 3,
      fast: true,
    });
  }

  private walk(): void {
    const { input } = this;
    this.speed = 0;
    if (this.hopping) {
      if (--this.hopping === 0) {
        const from = this.on;
        this.on = this.goal;
        this.u = Math.sign(this.goal - from) * -(WALK - 0.25);
        this.say("land", this.on);
        this.mark();
      }
      return;
    }
    this.stop = null;
    if (this.done || Math.abs(input.x) < 0.15) {
      this.edge = 0;
      return;
    }
    const way = Math.sign(input.x);
    this.face = way;
    const fast = this.held >= 0 ? MOVE.laden : MOVE.speed;
    const to = Math.max(-WALK, Math.min(WALK, this.u + input.x * fast * DT));
    this.speed = Math.abs(to - this.u) / DT;
    this.u = to;
    if (this.u * way < WALK) {
      this.edge = 0;
      return;
    }
    const next = this.on + way;
    if (next < 0 || next > LAMP.island) return;
    const [x, y] = this.spot(this.on, this.u);
    const [tx, ty] = this.spot(next, -way * (WALK - 0.25));
    this.stop =
      ty - y > MOVE.up
        ? "high"
        : y - ty > MOVE.down
          ? "deep"
          : Math.abs(tx - x) > MOVE.across
            ? "far"
            : null;
    if (this.stop) {
      if (this.edge === 0) this.say("no", ty - y);
      this.edge = 1;
    } else if (++this.edge > MOVE.dare) {
      this.edge = 0;
      this.goal = next;
      this.hopping = MOVE.hop;
      [this.fromX, this.fromY] = [x, y];
      this.say("hop", next);
    }
  }

  private use(): void {
    const { act } = this;
    if (act === "lift") {
      this.held = this.near();
      this.bodies.remove(this.things[this.held]!);
      this.things[this.held] = -1;
      this.say("lift", this.held);
    } else if (act === "drop") {
      const { half, radius } = THINGS[this.held]!;
      const u = this.u + this.face * (0.55 + radius);
      this.things[this.held] = this.thing(this.held, this.spot(this.on, u, half + 0.05));
      this.say("drop", this.held);
      this.held = -1;
    } else if (act === "throw") {
      const from = this.spot(this.on, this.u, 1.7);
      const body = this.thing(this.held, from);
      const next = this.on + this.face;
      // A bow whose top is a little above the higher of the two ends.
      let [tx, ty] = [from[0] + this.face * 6, from[1] - 8];
      if (next >= 0 && next < LAMP.island) [tx, ty] = this.spot(next, -this.face * 0.9, 0.6);
      const top = Math.max(from[1], ty) + 0.9;
      const up = Math.sqrt(2 * GRAVITY * (top - from[1]));
      const time = up / GRAVITY + Math.sqrt((2 * (top - ty)) / GRAVITY);
      this.bodies.setVelocity(body, [(tx - from[0]) / time, up, 0]);
      this.things[this.held] = body;
      this.say("throw", this.held);
      this.held = -1;
    } else if (act === "cut") {
      this.bodies.untie(this.village);
      this.cut = true;
      this.say("cut", 0);
    } else if (act === "light") {
      this.done = 1;
      this.say("light", 0);
    }
  }

  /** Pim's weight, where Pim stands. In the air there is none. */
  private press(): void {
    if (this.cut) {
      // The village has a sail: it goes down slowly.
      this.bodies.read(ROW.village, this.seen);
      const [x, y] = [this.seen[0]!, Math.max(-60, this.seen[1]! - 4)];
      this.bodies.hold(ROW.village, [x + 0.6, y, 0], undefined, 1);
    }
    if (this.hopping || this.on === LAMP.island) return;
    const weight = 1 + (this.held >= 0 ? THINGS[this.held]!.weight : 0);
    const [x, y] = this.spot(this.on, this.u);
    this.bodies.push(ROW.island + this.on, [0, -weight * GRAVITY * DT, 0], [x, y, 0]);
  }
  /** Where Pim is seen. */
  private place(): void {
    if (!this.hopping) {
      [this.x, this.y] = this.spot(this.on, this.u);
      this.lean = this.tilt(this.on);
      return;
    }
    const t = 1 - this.hopping / MOVE.hop;
    const way = Math.sign(this.goal - this.on);
    const [tx, ty] = this.spot(this.goal, -way * (WALK - 0.25));
    const high = Math.max(0.9, ty - this.fromY + 0.7);
    this.x = this.fromX + (tx - this.fromX) * t;
    // Through both ends, and as high as it takes between them.
    this.y = this.fromY + (ty - this.fromY) * t + 4 * high * t * (1 - t);
    this.lean *= 0.9;
  }

  private mark(): void {
    const poses = new Float32Array(ROWS * 13);
    for (let i = 0; i < ROW.thing; i++) this.bodies.read(i, poses, i * 13);
    this.things.forEach((body, i) => {
      if (body >= 0) this.bodies.read(body, poses, (ROW.thing + i) * 13);
    });
    const { on, u, face, cut } = this;
    this.marks.push({ poses, things: this.things.map((b) => b >= 0), on, u, face, cut });
    if (this.held >= 0) this.marks.at(-1)!.things[this.held] = true;
  }
  private restore(mark: Mark): void {
    const { bodies } = this;
    const pose = (i: number) => mark.poses.subarray(i * 13, i * 13 + 13);
    if (this.cut && !mark.cut) bodies.release(ROW.village);
    for (let i = ROW.great; i < ROW.thing; i++)
      bodies.place(i, pose(i).subarray(0, 3), pose(i).subarray(3, 7));
    if (this.cut && !mark.cut) this.tieVillage();
    this.things.forEach((body, i) => {
      if (body >= 0) bodies.remove(body);
      this.things[i] = -1;
      if (!mark.things[i]) return;
      const p = pose(ROW.thing + i);
      this.things[i] = this.thing(i, [p[0]!, p[1]!]);
      bodies.place(this.things[i]!, p.subarray(0, 3), p.subarray(3, 7));
    });
    this.held = -1;
    this.hopping = this.edge = 0;
    this.stop = null;
    ({ on: this.on, u: this.u, face: this.face, cut: this.cut } = mark);
    this.place();
  }
}
