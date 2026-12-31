/** Ten drills, each for one thing that a good crew can do. They run in the real tub under the real rules; medals are for time or for number. */
import { Chance, wave } from "./chance";
import { type BoatName, HZ, type TubName, TUBS } from "./tuning";
import { type Ball, type Boat, FULL, World } from "./world";

/** A hoop to go through or a buoy to come to, for the picture too. */
export interface Mark {
  x: number;
  y: number;
  z: number;
  /** The way through it, seen from above, or 2: lies flat. */
  yaw: number;
  flat: boolean;
  radius: number;
  /** 0 waits, 1 is next, 2 done. */
  state: 0 | 1 | 2;
}
export type Medal = 0 | 1 | 2 | 3;
export const MEDALS = ["", "Bronze", "Silver", "Gold"] as const;
export interface DrillKind {
  id: string;
  name: string;
  /** What to do, and what one learns by it. */
  says: string;
  skill: string;
  tub: TubName;
  boat: BoatName;
  /** Seconds, the fewer the better; or things done in `seconds`, the more the better. */
  timed: boolean;
  seconds: number;
  /** Gold, silver, bronze. */
  medals: readonly [number, number, number];
}
export const DRILLS: readonly DrillKind[] = [
  { id: "buoys", name: "Hoop to Hoop", says: "Through twelve hoops on the water, as fast as you can. Hold skid in the tight ones.", skill: "Steering", tub: "rolltop", boat: "wheel", timed: true, seconds: 90, medals: [15, 20, 30] }, // prettier-ignore
  { id: "shots", name: "Straight Down", says: "A new ball each time you score. Hit it with the bow, on the side that looks away from the pipe.", skill: "Shooting", tub: "sink", boat: "tug", timed: false, seconds: 75, medals: [6, 4, 2] }, // prettier-ignore
  { id: "walls", name: "High and Wet", says: "The hoops hang on the walls. Steer straight at a wall with speed and it carries you up.", skill: "Walls", tub: "boiler", boat: "zip", timed: true, seconds: 90, medals: [22, 30, 45] }, // prettier-ignore
  { id: "waves", name: "Hands Off", says: "Bring the ball home by waves alone. Thump with the ball ahead of the bow; whoever touches it begins again.", skill: "Waves", tub: "hotel", boat: "sub", timed: false, seconds: 90, medals: [10, 5, 2] }, // prettier-ignore
  { id: "foam", name: "Lather", says: "Ten hoops, a long way apart. Pick up foam and burn it.", skill: "Foam", tub: "pond", boat: "dish", timed: true, seconds: 90, medals: [29, 35, 48] }, // prettier-ignore
  { id: "keeper", name: "Last One In", says: "Ten balls fly at your pipe. Keep them out.", skill: "Saves", tub: "hotel", boat: "tug", timed: false, seconds: 0, medals: [9, 7, 4] }, // prettier-ignore
  { id: "crests", name: "Spring Tide", says: "Waves come down the tub. Hop just as one lifts you: only hops from a crest count.", skill: "Wave jumps", tub: "rolltop", boat: "nut", timed: false, seconds: 60, medals: [9, 6, 3] }, // prettier-ignore
  { id: "dives", name: "Belly Flop", says: "Hop, and thump in the air: come down flat on the marks.", skill: "Diving", tub: "sink", boat: "sponge", timed: true, seconds: 90, medals: [18, 26, 42] }, // prettier-ignore
  { id: "whirls", name: "Topspin", says: "In your own half the ball is served high. Hop, and hop again towards it: only a whirl that hits it counts.", skill: "Whirls", tub: "boiler", boat: "duck", timed: false, seconds: 60, medals: [9, 6, 3] }, // prettier-ignore
  { id: "flight", name: "Clothes Line", says: "Hoops in the air and foam without end. Nose up, burn, and steer gently.", skill: "Flying", tub: "pond", boat: "sponge", timed: true, seconds: 120, medals: [18, 30, 60] }, // prettier-ignore
];
export const drillOf = (id: string): DrillKind => DRILLS.find((d) => d.id === id) ?? DRILLS[0]!;
export function medalOf(kind: DrillKind, result: number | null): Medal {
  if (result === null) return 0;
  for (let i = 0; i < 3; i++) {
    const limit = kind.medals[i]!;
    if (kind.timed ? result <= limit : result >= limit) return (3 - i) as Medal;
  }
  return 0;
}

export class Drill {
  readonly world: World;
  readonly marks: Mark[] = [];
  /** Things done, of how many; 0: no end but the clock. */
  done = 0;
  readonly all: number;
  /** Ticks since it began. */
  tick = 0;
  over = false;
  /** Seconds or number, null: not finished in time. */
  result: number | null = null;
  private readonly chance: Chance;
  private wait = 0;
  private sent = 0;
  private from = { x: 0, y: 0, z: 0 };

  constructor(
    readonly kind: DrillKind,
    boat: BoatName | null = null,
  ) {
    const seed = 40 + DRILLS.indexOf(kind);
    this.chance = new Chance(seed);
    // prettier-ignore
    this.world = new World({ tub: kind.tub, seed, twist: kind.id === "flight" ? "suds" : "none", seconds: 0, teams: [[{ name: "You", boat: boat ?? kind.boat }], []] });
    const { world } = this;
    // Nothing disturbs whoever practises.
    world.doing.tick = -1e9;
    const { shape } = TUBS[kind.tub];
    const [ball, me] = [world.balls[0]!, world.boats[0]!];
    const L = shape.long;
    const W = shape.wide;
    const mark = (
      x: number,
      y: number,
      z: number,
      yaw: number,
      radius: number,
      flat = false,
    ): void => {
      // prettier-ignore
      this.marks.push({ x, y, z, yaw, flat, radius, state: 0 });
    };
    /** Hoops along a way; each looks to where the next one is. */
    const row = (at: readonly (readonly [number, number, number])[], radius: number): void => {
      at.forEach(([x, y, z], i) => {
        const [a, b] = [at[Math.max(0, i - 1)]!, at[Math.min(at.length - 1, i + 1)]!];
        mark(x, y, z, Math.atan2(b[2] - a[2], b[0] - a[0]), radius);
      });
    };
    ball.away = true;
    me.stand(-L * 0.7, 0, 1, 0);
    switch (kind.id) {
      case "buoys":
        // prettier-ignore
        row([[-9, 0.8, -4], [-2, 0.8, 4], [5, 0.8, -4], [12, 0.8, 4], [17, 0.8, -1], [12, 0.8, -8], [4, 0.8, -9], [-3, 0.8, -5], [-7, 0.8, 2], [-13, 0.8, 7], [-17, 0.8, 1], [-10, 0.8, -7]], 1.9);
        break;
      case "walls":
        // Round the tub: up one wall, along, down and up the other.
        for (let i = 0; i < 8; i++) {
          const side = i % 4 < 2 ? 1 : -1;
          const x = [-6, 4, 6, -4, -7, 3, 7, -3][i]!;
          mark(x, 3.6 + (i % 3) * 0.7, side * (W - 1.2), i % 4 < 2 ? 0 : Math.PI, 2.2);
        }
        break;
      case "foam":
        for (let i = 0; i < 10; i++) {
          const side = i % 2 ? -1 : 1;
          const [x, z] = [side * (L - 7), [-6, 5, 7, -7, 0, 6, -5, -6, 4, 0][i]!];
          mark(x, 0.8, z, i % 2 ? Math.PI : 0, 2.3);
        }
        break;
      case "crests":
        me.stand(-4, 0, -1, 0);
        break;
      case "dives":
        // prettier-ignore
        for (const [x, z] of [[-8, 5], [0, -5], [8, 4], [13, -4], [4, 0], [-4, -7], [-12, -2], [-3, 6]]) mark(x!, 0.1, z!, 0, 2.3, true);
        break;
      case "flight":
        // prettier-ignore
        row([[-9, 3.2, 0], [-1, 5.6, 1.5], [7, 7.6, 5], [14, 8.2, 0], [9, 7.4, -7], [0, 8.6, -8], [-9, 7, -5], [-14, 6, 2]], 2.4);
        break;
      default:
    }
    this.all = kind.timed ? this.marks.length : kind.id === "keeper" ? 10 : 0;
    if (this.marks[0]) this.marks[0].state = 1;
    world.onGoal = (team, b) => this.goal(team, b);
    if (kind.id === "shots" || kind.id === "waves" || kind.id === "whirls") this.serve();
    this.from = { x: me.x, y: me.y, z: me.z };
  }
  /** Seconds that are left, or since it began when nothing limits it. */
  get clock(): number {
    const now = this.tick / HZ;
    return this.kind.timed || this.kind.seconds === 0 ? now : Math.max(0, this.kind.seconds - now);
  }

  private serve(): void {
    const { world, kind, chance } = this;
    const ball = world.balls[0]!;
    const { long, wide } = world.tub.shape;
    if (kind.id === "shots") {
      const far = Math.min(1, this.done / 8);
      world.put(
        ball,
        chance.between(2, 9) - far * 6,
        1.2,
        chance.between(-0.55, 0.55) * wide * far,
      );
    } else if (kind.id === "waves") world.put(ball, long * 0.38, 1, chance.between(-2.5, 2.5));
    else if (kind.id === "whirls") {
      // High up before the bow; the player is somewhere in the own half.
      const { x, z } = world.boats[0]!;
      world.put(ball, Math.min(8, x + 11), 3, z * 0.5 + chance.between(-2, 2));
      ball.vy = 11;
      this.whirled = false;
    } else {
      // At the player's own pipe, from half way, ever faster.
      const z = chance.between(-0.75, 0.75) * wide;
      world.put(ball, chance.between(0, 8), 1.5, z);
      const aim = chance.between(-1.6, 1.6);
      const [dx, dz] = [-long - ball.x, aim - z];
      const l = Math.sqrt(dx * dx + dz * dz);
      const fast = 13 + this.sent * 0.9;
      ball.vx = (dx / l) * fast;
      ball.vz = (dz / l) * fast;
      ball.vy = chance.between(1, 5.5);
      world.boats[0]!.foam = Math.max(world.boats[0]!.foam, 50);
      this.sent++;
      this.wait = 0;
    }
  }
  private goal(team: 0 | 1, ball: Ball): void {
    const { kind } = this;
    ball.away = true;
    this.wait = 40;
    if (kind.id === "keeper") return;
    if (team === 0 && !this.over && kind.id !== "whirls") this.done++;
  }
  /** This ball has been hit by a whirl. */
  private whirled = false;

  private through(m: Mark, b: Boat): boolean {
    const { from } = this;
    const [ox, oy, oz] = [b.x - m.x, b.y - m.y, b.z - m.z];
    if (m.flat) return false;
    const [ax, az] = [wave(m.yaw / 6.283185307179586 + 0.25), wave(m.yaw / 6.283185307179586)];
    const now = ox * ax + oz * az;
    const was = (from.x - m.x) * ax + (from.z - m.z) * az;
    if (now > 0 === was > 0 && Math.abs(now) > 0.5) return false;
    const side = -ox * az + oz * ax;
    return side * side + oy * oy < (m.radius + 0.5) * (m.radius + 0.5);
  }

  /** After each step of the world. */
  step(): void {
    if (this.over) return;
    this.tick++;
    const { world, kind, marks } = this;
    const me = world.boats[0]!;
    const ball = world.balls[0]!;
    if (kind.id === "flight" || kind.id === "crests") me.foam = kind.id === "flight" ? FULL : 0;
    if (kind.id === "crests" && this.tick % 170 === 60) {
      // A swell from the near end to the far one, as wide as the tub.
      const { shape } = world.tub;
      for (const z of [-8, 0, 8]) world.water.crescent(-shape.long + 6, z, 1, 0, 2.1, 8);
    }
    for (let i = world.recent; i < world.eventCount; i++) {
      const e = world.events[i]!;
      if (e.what === "slam" && e.who === 0) {
        const m = marks.find((o) => o.flat && o.state === 1);
        if (m && (e.x - m.x) ** 2 + (e.z - m.z) ** 2 < (m.radius + 0.6) ** 2) this.pass(m);
      } else if (e.what === "crest" && e.who === 0 && kind.id === "crests") this.done++;
      else if (e.what === "touch") {
        if (kind.id === "whirls" && me.whirl > 0 && !this.whirled) {
          this.whirled = true;
          this.done++;
          this.wait = 0;
          world.tell("scoop", e.x, e.y, e.z, 2, 0);
        }
        if (kind.id === "waves") {
          ball.away = true;
          this.wait = 45;
        }
      }
    }
    for (const m of marks) if (m.state === 1 && this.through(m, me)) this.pass(m);
    this.from.x = me.x;
    this.from.y = me.y;
    this.from.z = me.z;
    if (ball.away && !kind.timed && kind.id !== "keeper" && kind.id !== "crests" && --this.wait <= 0 && (kind.id !== "whirls" || me.x < 1)) this.serve(); // prettier-ignore
    // Once it is hit or has lain on the water for two seconds, another one comes.
    if (
      kind.id === "whirls" &&
      !ball.away &&
      (this.whirled || ball.y < ball.radius + 0.3) &&
      ++this.wait > (this.whirled ? 40 : 120)
    ) {
      // prettier-ignore
      ball.away = true;
      this.wait = 0;
    }
    if (kind.id === "keeper") this.keep(ball);
    const late = kind.seconds > 0 && this.tick >= kind.seconds * HZ;
    if (
      kind.timed ? this.done >= this.all || late : late || (kind.id === "keeper" && this.sent > 10)
    ) {
      // prettier-ignore
      this.over = true;
      this.result = kind.timed ? (this.done >= this.all ? this.tick / HZ : null) : this.done;
    }
  }
  private pass(m: Mark): void {
    m.state = 2;
    this.done++;
    this.world.tell("scoop", m.x, m.y, m.z, 2, 0);
    const next = this.marks[this.marks.indexOf(m) + 1];
    if (next) next.state = 1;
  }
  /** A ball is kept out when it goes away from the pipe, or after some seconds. */
  private keep(ball: Ball): void {
    if (this.sent === 0) {
      if (++this.wait > 90) this.serve();
      return;
    }
    this.wait++;
    if (ball.away) {
      if (this.wait > 100) this.next();
    } else if (
      this.wait > 30 &&
      ((ball.goes !== 0 && ball.vx > -2 && this.wait > 100) || this.wait > 420)
    ) {
      // prettier-ignore
      this.done++;
      this.world.tell("save", ball.x, ball.y, ball.z, 1, 0);
      this.next();
    }
  }
  private next(): void {
    if (this.sent >= 10) this.sent = 11;
    else this.serve();
  }
}
