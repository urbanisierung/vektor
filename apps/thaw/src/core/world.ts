/** The rules: one hall, one figure, one hour. No picture, no sound, no chance that a seed does not hold. */
import { Chance, wave } from "./chance";
import { type Hall, levelOf, type Placed } from "./hall";
import { BODY, DUEL, EMBER, FALL, FALL_COSTS, FOES, type FoeKind, HOUR, HZ, LEAP, MELT, MOVE, slowed, WARMTH } from "./tuning"; // prettier-ignore

export type State =
  | "stand" | "step" | "run" | "skid" | "turn" | "vault" | "crouch" | "crawl" | "slide"
  | "wind" | "rise" | "leap" | "fall" | "land" | "hard"
  | "hang" | "pull" | "lower" | "climb" | "swim"
  | "melt" | "rest" | "guard" | "advance" | "retreat" | "thrust" | "parry" | "hurt" | "lost" | "leave"; // prettier-ignore
export type Cause = "fall" | "cold" | "blade" | "ice" | "foe" | "water";
export type What =
  | "foot" | "leap" | "land" | "hard" | "catch" | "pull" | "skid" | "vault" | "splash" | "stroke"
  | "crack" | "break" | "mend" | "drop" | "shatter" | "gate" | "shut" | "plate" | "slam" | "breath"
  | "melting" | "melted" | "brazier" | "spark" | "guest" | "bird" | "eskil"
  | "draw" | "swing" | "clash" | "ward" | "wound" | "hurt" | "open" | "felled" | "roar" | "disarm" | "spare"
  | "lost" | "back" | "leave" | "rest" | "dawn"; // prettier-ignore
export interface Happening {
  what: What;
  x: number;
  y: number;
  n: number;
}
export interface Input {
  x: number;
  y: number;
  leap: boolean;
  careful: boolean;
  ember: boolean;
  thrust: boolean;
  parry: boolean;
}
export const still = (): Input => ({ x: 0, y: 0, leap: false, careful: false, ember: false, thrust: false, parry: false }); // prettier-ignore

export interface Hero {
  state: State;
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  /** Highest since the ground was left. */
  top: number;
  /** Steps since an edge was run over, -1 when it was a leap or a drop. */
  ran: number;
  /** Which way one leant on the stick last, for the turn after a skid. */
  turned: boolean;
  /** Where a pull, a vault, a lowering or a careful step goes, and where it began. */
  toX: number;
  toY: number;
  fromX: number;
  fromY: number;
  /** What is being melted: a thing, or a foe as -2 - its number; -1 nothing. */
  aim: number;
  /** Metres run, for the feet. */
  way: number;
}
export type Doing = "asleep" | "ready" | "come" | "back" | "wind" | "strike" | "rest" | "open" | "reel" | "ward" | "kneel" | "gone"; // prettier-ignore
export interface Foe {
  kind: FoeKind;
  /** Its thing in the hall. */
  at: number;
  x: number;
  y: number;
  dir: number;
  left: number;
  right: number;
  doing: Doing;
  t: number;
  long: number;
  hp: number;
  row: number;
  armed: boolean;
  shield: boolean;
  /** Steps since it was hit, for the picture. */
  hit: number;
  /** Metres walked. */
  way: number;
}
const { abs, floor, max, min, sign } = Math;
export const HALF = BODY.half;
/** Everything of a run that goes from hall to hall. */
export interface Carried {
  /** Seconds of the hour that have gone. */
  time: number;
  runs: boolean;
  ember: number;
  warmth: number;
  birds: number;
  guests: number;
  /** The Host was spared. */
  spared: boolean;
  falls: number;
  steps: number;
  seed: number;
  /** Halls through which one came, by name, for the results. */
  seen: string[];
  /** Guards take their time, and a fall costs nothing. */
  gentle: boolean;
}
/** What a hall is like in the middle of a run, to go on from its last brazier. */
export interface Mark {
  hearth: number;
  molten: number[];
  gone: number[];
}
export const setOut = (more: Partial<Carried> = {}): Carried => ({ time: 0, runs: true, ember: 1, warmth: 1, birds: 0, guests: 0, spared: false, falls: 0, steps: 0, seed: 7, seen: [], gentle: false, ...more }); // prettier-ignore

const busy: ReadonlySet<State> = new Set(["vault", "pull", "lower", "hard", "lost", "leave", "hurt"]); // prettier-ignore

export class World {
  readonly hero: Hero;
  readonly foes: Foe[] = [];
  readonly input = still();
  /** 0 air, 1 solid, 2 smooth: stone and ice of this moment. */
  readonly live: Uint8Array;
  /** Per thing: its state, a clock of its own, how far it is molten 0..1. */
  readonly st: Float64Array;
  readonly tm: Float64Array;
  readonly pr: Float64Array;
  /** Height of each pool. */
  readonly level: Float64Array;
  tick = 0;
  /** The brazier that one comes back to: a thing, -1 the door one came in by. */
  hearth = -1;
  /** The exit that was taken: a thing, else -1. */
  left = -1;
  cause: Cause = "fall";
  /** Steps left in which a key that was pressed still counts. */
  leapFor = 0;
  thrustFor = 0;
  parryFor = 0;
  downFor = 0;
  /** The foe one fights, -1 none. */
  against = -1;
  /** Turned off by the solver. */
  loud = true;
  readonly events: Happening[] = Array.from({ length: 64 }, () => ({ what: "foot", x: 0, y: 0, n: 0 })); // prettier-ignore
  eventCount = 0;
  private was = still();
  chance: Chance;
  private late = -1;
  /** The minute at which any ice next comes or goes. */
  private due = -1;

  constructor(
    readonly hall: Hall,
    readonly run: Carried,
  ) {
    const n = hall.things.length;
    this.live = new Uint8Array(hall.stone);
    this.st = new Float64Array(n);
    this.tm = new Float64Array(n);
    this.pr = new Float64Array(n);
    this.level = new Float64Array(hall.pools.length);
    this.chance = new Chance(run.seed + hall.id.length * 977 + hall.w);
    this.hero = { state: "stand", t: 0, x: hall.start.x, y: hall.start.y, vx: 0, vy: 0, dir: 1, top: 0, ran: -1, turned: false, toX: 0, toY: 0, fromX: 0, fromY: 0, aim: -1, way: 0 }; // prettier-ignore
    if (hall.start.x > hall.w / 2) this.hero.dir = -1;
    this.settle();
    this.people();
  }
  get minute(): number {
    return min(HOUR, this.run.time / 60);
  }
  /** For the solver: this world becomes like `o`, which has the same hall. */
  copy(o: World): void {
    Object.assign(this.hero, o.hero);
    for (let i = 0; i < this.foes.length; i++) Object.assign(this.foes[i]!, o.foes[i]!);
    this.live.set(o.live);
    this.st.set(o.st);
    this.tm.set(o.tm);
    this.pr.set(o.pr);
    this.level.set(o.level);
    Object.assign(this.was, o.was);
    Object.assign(this.input, o.input);
    const { seen } = this.run;
    Object.assign(this.run, o.run);
    this.run.seen = seen;
    this.tick = o.tick;
    this.hearth = o.hearth;
    this.left = o.left;
    this.cause = o.cause;
    this.leapFor = o.leapFor;
    this.thrustFor = o.thrustFor;
    this.parryFor = o.parryFor;
    this.downFor = o.downFor;
    this.against = o.against;
    this.late = o.late;
    this.due = o.due;
    this.chance.set(o.chance.at);
  }
  mark(): Mark {
    const molten: number[] = [];
    for (let i = 0; i < this.pr.length; i++) if (this.pr[i]! >= 1) molten.push(i);
    return { hearth: this.hearth, molten, gone: this.foes.flatMap((f, i) => (f.doing === "gone" ? [i] : [])) }; // prettier-ignore
  }
  /** As it was at a mark; numbers that do not fit this hall are left out. */
  restore({ hearth, molten, gone }: Mark): void {
    const { things } = this.hall;
    for (const i of molten) if (things[i] && things[i].kind !== "eskil") this.pr[i] = 1;
    for (const i of gone) if (this.foes[i]) this.foes[i].doing = "gone";
    if (things[hearth]?.kind === "brazier") {
      this.hearth = hearth;
      this.hero.x = things[hearth].x + 0.5;
      this.hero.y = things[hearth].y;
    }
    this.settle();
  }
  say(what: What, x = this.hero.x, y = this.hero.y, n = 0): void {
    if (!this.loud || this.eventCount >= this.events.length) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.x = x;
    e.y = y;
    e.n = n;
  }

  // ---- What stands where

  private people(): void {
    this.foes.length = 0;
    for (const [i, t] of this.hall.things.entries()) {
      if (t.spec.kind !== "foe") continue;
      const row = FOES[t.spec.foe];
      this.foes.push({ kind: t.spec.foe, at: i, x: t.x + 0.5, y: t.y, dir: t.x + 0.5 > this.hall.start.x ? -1 : 1, left: 0, right: 0, doing: "asleep", t: 0, long: 0, hp: row.hp, row: 0, armed: true, shield: t.spec.foe === "porter", hit: 99, way: 0 }); // prettier-ignore
      const f = this.foes.at(-1)!;
      f.left = this.reach(f.x, f.y, -1);
      f.right = this.reach(f.x, f.y, 1);
    }
  }
  /** How far the floor goes on in stone. */
  private reach(x: number, y: number, dir: number): number {
    const { hall } = this;
    let cx = floor(x);
    const there = (a: number, b: number): boolean => a >= 0 && a < hall.w && b >= 0 && b < hall.h && hall.stone[b * hall.w + a] !== 0; // prettier-ignore
    while (there(cx + dir, y - 1) && !there(cx + dir, y) && !there(cx + dir, y + 1)) cx += dir;
    return dir > 0 ? cx + 0.6 : cx + 0.4;
  }
  /** Whether a thing is solid now. */
  standsNow(i: number): boolean {
    const { spec } = this.hall.things[i]!;
    const m = this.minute;
    switch (spec.kind) {
      case "ice":
        return m >= (spec.from ?? 0) && m < (spec.to ?? 99) && this.pr[i]! < 1;
      case "floor":
        return m < spec.to && this.st[i]! < 2;
      case "door":
        return m < spec.to && this.pr[i]! < 1;
      case "gate":
        return this.tm[i]! <= 0;
      case "piston":
        return this.st[i] === 2;
      default:
        return false;
    }
  }
  /** Writes one thing into the cells. */
  private lay(i: number): void {
    const t = this.hall.things[i]!;
    const v = this.standsNow(i) ? (t.spec.kind === "ice" && t.spec.slick ? 2 : 1) : 0;
    for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) this.live[y * this.hall.w + x] = v; // prettier-ignore
  }
  /** Everything as the minute has it. */
  settle(): void {
    const { things, pools } = this.hall;
    const m = this.minute;
    this.due = 999;
    for (let i = 0; i < things.length; i++) {
      const { spec } = things[i]!;
      if (this.hall.owner[things[i]!.y * this.hall.w + things[i]!.x] === i) this.lay(i);
      if (spec.kind === "ice" || spec.kind === "floor" || spec.kind === "door")
        for (const at of [spec.kind === "ice" ? (spec.from ?? 0) : 0, spec.to ?? 99]) if (at > m && at < this.due) this.due = at; // prettier-ignore
    }
    for (let i = 0; i < pools.length; i++) this.level[i] = levelOf(pools[i]!, m);
    this.late = m;
  }
  cell(cx: number, cy: number): number {
    const { hall } = this;
    // The sides of a hall are walls, except where its doors are; below and above is nothing.
    if (cx < 0 || cx >= hall.w) return 1;
    if (cy < 0 || cy >= hall.h) return 0;
    return this.live[cy * hall.w + cx]!;
  }
  /** What a body touches between two heights: true when free. */
  free(x: number, y: number, tall: number, half = HALF - 0.03): boolean {
    const [a, b] = [floor(x - half), floor(x + half)];
    const top = floor(y + tall - 0.02);
    for (let cy = floor(y + 0.02); cy <= top; cy++)
      for (let cx = a; cx <= b; cx++) if (this.cell(cx, cy)) return false;
    return true;
  }
  /** What is underfoot: 0 nothing. */
  under(x: number, y: number, wide = 0.17): number {
    const cy = floor(y - 0.02);
    return max(this.cell(floor(x - wide), cy), this.cell(floor(x + wide), cy));
  }
  /** Metres from the middle of the feet to the edge ahead, at most 2. */
  edge(x: number, y: number, dir: number): number {
    const cy = floor(y - 0.02);
    let cx = floor(x);
    for (let k = 0; k < 3; k++) {
      if (!this.cell(cx, cy)) return max(0, dir > 0 ? cx - x : x - cx - 1);
      cx += dir;
    }
    return 2;
  }
  /** Surface of the water at a place, or -99. */
  water(x: number, y: number): number {
    for (let i = 0; i < this.hall.pools.length; i++) {
      const p = this.hall.pools[i]!;
      if (x > p.x && x < p.x + p.w && y >= p.y - 1.5 && y < this.level[i]! + 0.3) return this.level[i]!; // prettier-ignore
    }
    return -99;
  }

  // ---- One step

  step(): void {
    this.tick++;
    this.run.steps++;
    if (this.run.runs) {
      this.run.time += 1 / HZ;
      if (this.run.time >= HOUR * 60) {
        this.run.time = HOUR * 60;
        this.say("dawn");
        this.run.runs = false;
      }
    }
    if (this.minute >= this.due || this.minute < this.late || this.tick % 60 === 0) this.settle();
    const { input, was, hero } = this;
    this.leapFor = input.leap && !was.leap ? MOVE.early : this.leapFor - 1;
    this.thrustFor = input.thrust && !was.thrust ? MOVE.early : this.thrustFor - 1;
    this.parryFor = input.parry && !was.parry ? 7 : this.parryFor - 1;
    this.downFor = input.y < -0.5 && was.y >= -0.5 ? 9 : this.downFor - 1;
    this.stir();
    hero.t++;
    this.move();
    this.fight();
    this.climate();
    Object.assign(was, input);
  }
  private set(state: State): void {
    this.hero.state = state;
    this.hero.t = 0;
  }
  private get lean(): number {
    return abs(this.input.x) > 0.35 ? sign(this.input.x) : 0;
  }

  private move(): void {
    const { hero, input } = this;
    switch (hero.state) {
      case "stand":
        return this.standing();
      case "step":
        return this.stepping();
      case "run":
        return this.running();
      case "skid":
      case "slide":
        return this.skidding();
      case "turn":
        if (hero.t === floor(MOVE.turn / 2)) hero.dir = -hero.dir;
        if (hero.t >= MOVE.turn) this.set("stand");
        this.grounded();
        return;
      case "crouch":
      case "crawl":
        return this.crouching();
      case "wind":
        return this.winding();
      case "rise":
      case "leap":
      case "fall":
        return this.flying();
      case "land":
        // One runs on right away, or stands.
        if (this.lean && hero.t > 2 && !input.careful)
          this.set(this.lean === hero.dir ? "run" : "stand"); // prettier-ignore
        else if (hero.t >= MOVE.land) this.set("stand");
        hero.vx *= 0.86;
        this.grounded();
        return;
      case "hard":
        hero.vx = 0;
        if (hero.t >= MOVE.hard) this.set("crouch");
        this.grounded();
        return;
      case "vault":
      case "pull":
      case "lower":
        return this.carried();
      case "hang":
        return this.hanging();
      case "climb":
        return this.climbing();
      case "swim":
        return this.swimming();
      case "melt":
        return this.melting();
      case "rest":
        return this.resting();
      case "guard":
      case "advance":
      case "retreat":
      case "thrust":
      case "parry":
      case "hurt":
        return this.dueling();
      case "leave":
        hero.x += hero.dir * 0.032;
        hero.way += 0.032;
        return;
      case "lost":
        hero.vy = max(-LEAP.most, hero.vy - LEAP.fall / HZ);
        if (this.cause !== "fall" && !this.under(hero.x, hero.y)) hero.y += hero.vy / HZ;
        if (hero.t >= 84) this.comeBack();
    }
  }
  /** Everything that a figure on its feet and at rest may begin. */
  private begin(): boolean {
    const { hero, input } = this;
    const { lean } = this;
    if (input.ember && this.kindle()) return true;
    const up = this.leapFor > 0 || input.y > 0.5;
    if (up && this.grip()) return true;
    if (this.leapFor > 0) {
      this.leapFor = 0;
      if (lean) hero.dir = lean;
      hero.turned = lean !== 0;
      if (lean && this.step1(lean)) return true;
      this.set("wind");
      return true;
    }
    if (up && !lean && this.catchAbove()) return true;
    if (this.downFor > 0) {
      this.downFor = 0;
      if (this.lowerSelf()) return true;
      this.set("crouch");
      return true;
    }
    if (input.y < -0.5) {
      this.set("crouch");
      return true;
    }
    return false;
  }
  private standing(): void {
    const { hero, input } = this;
    hero.vx = 0;
    if (!this.grounded()) return;
    if (this.begin()) return;
    const { lean } = this;
    if (!lean) return;
    if (lean !== hero.dir) {
      this.set("turn");
      return;
    }
    if (input.careful) this.careful();
    else if (this.edge(hero.x, hero.y, hero.dir) < 0.3 && hero.t < 14) {
      // Right at an edge one waits a moment before one runs over it.
    } else if (this.blocked(hero.dir)) this.step1(hero.dir);
    else this.set("run");
  }
  /** Half a metre, never over an edge. */
  private careful(): void {
    const { hero } = this;
    const edge = this.edge(hero.x, hero.y, hero.dir);
    const drop = !this.cell(floor(hero.x + hero.dir * 0.6), floor(hero.y - 0.02));
    let far = drop || edge < 2 ? min(MOVE.step, edge - 0.06) : MOVE.step;
    while (far > 0.04 && !this.free(hero.x + hero.dir * far, hero.y, BODY.tall)) far -= 0.08;
    if (far < 0.05) {
      if (this.step1(hero.dir)) return;
      return;
    }
    hero.fromX = hero.x;
    hero.toX = hero.x + hero.dir * far;
    this.set("step");
  }
  private stepping(): void {
    const { hero } = this;
    const k = min(1, hero.t / MOVE.stepTicks);
    const x = hero.fromX + (hero.toX - hero.fromX) * k * k * (3 - 2 * k);
    hero.way += abs(x - hero.x);
    hero.x = x;
    if (hero.t === 13) this.say("foot", hero.x, hero.y, 0);
    if (!this.grounded()) return;
    if (hero.t >= MOVE.stepTicks) {
      this.set("stand");
      // Without a pause, as long as one leans.
      if (this.lean === hero.dir && this.input.careful && this.leapFor <= 0) this.careful();
    }
  }
  private blocked(dir: number): boolean {
    const { hero } = this;
    return !this.free(hero.x + dir * 0.1, hero.y, BODY.tall);
  }
  /** Up a step of one metre, if there is one right ahead. */
  private step1(dir: number): boolean {
    const { hero } = this;
    const cx = floor(hero.x + dir * (HALF + 0.4));
    const cy = floor(hero.y + 0.1);
    if (cx === floor(hero.x)) return false;
    if (!this.cell(cx, cy) || this.cell(cx, cy + 1) || this.cell(cx, cy + 2)) return false;
    if (!this.free(hero.x, hero.y, BODY.tall + 0.9)) return false;
    hero.dir = dir;
    this.carry("vault", dir > 0 ? cx + 0.34 : cx + 0.66, cy + 1);
    this.say("vault");
    return true;
  }
  private carry(state: "vault" | "pull" | "lower", x: number, y: number): void {
    const { hero } = this;
    hero.fromX = hero.x;
    hero.fromY = hero.y;
    hero.toX = x;
    hero.toY = y;
    hero.vy = 0;
    this.set(state);
  }
  private carried(): void {
    const { hero } = this;
    const long = hero.state === "vault" ? MOVE.vault : hero.state === "pull" ? MOVE.pull : MOVE.lower; // prettier-ignore
    const k = min(1, hero.t / long);
    // First up, then over; lowering the other way round.
    const ease = (v: number): number => {
      const u = max(0, min(1, v));
      return u * u * (3 - 2 * u);
    };
    const [up, over] = hero.state === "lower" ? [ease((k - 0.3) / 0.7), ease(k / 0.55)] : [ease(k / 0.72), ease((k - 0.42) / 0.58)]; // prettier-ignore
    hero.x = hero.fromX + (hero.toX - hero.fromX) * over;
    hero.y = hero.fromY + (hero.toY - hero.fromY) * up;
    if (k < 1) return;
    if (hero.state === "lower") {
      hero.vx = 0;
      this.set("hang");
      return;
    }
    const vault = hero.state === "vault";
    hero.vx = vault ? hero.dir * MOVE.run * 0.7 : 0;
    if (!this.under(hero.x, hero.y)) return this.drop(false);
    if (!this.free(hero.x, hero.y, BODY.tall)) this.set("crouch");
    else this.set(vault && this.lean === hero.dir && !this.input.careful ? "run" : "stand");
  }
  private running(): void {
    const { hero, input } = this;
    const { lean } = this;
    if (input.ember && !lean && this.kindle()) return;
    if (this.downFor > 0) {
      this.downFor = 0;
      this.set("slide");
      return;
    }
    if (lean !== hero.dir) {
      hero.turned = lean === -hero.dir;
      if (abs(hero.vx) < 1.8) this.set(hero.turned ? "turn" : "stand");
      else {
        this.say("skid");
        this.set("skid");
      }
      return;
    }
    const smooth = this.under(hero.x, hero.y) === 2;
    const deep = this.water(hero.x, hero.y) - hero.y > 0.3;
    const most = (input.careful ? 1.9 : MOVE.run) * (deep ? MOVE.wade : 1);
    const v = abs(hero.vx);
    hero.vx = hero.dir * (v < most ? min(most, v + MOVE.gain * (smooth ? 0.5 : 1)) : max(most, v - 0.3)); // prettier-ignore
    if (input.careful && v < 2.1) {
      this.set("stand");
      return;
    }
    if (this.leapFor > 0) {
      if (this.blocked(hero.dir) || hero.t < 5 ? this.grip() : false) return;
      const edge = this.edge(hero.x, hero.y, hero.dir);
      if (hero.t > 5 && edge < LEAP.wait && edge > abs(hero.vx) / HZ + 0.02) this.leapFor = 2;
      else {
        this.leapFor = 0;
        this.jump(v > 2.4);
        return;
      }
    }
    this.go();
  }
  /** Moves along the ground, and says what it met. */
  private go(): boolean {
    const { hero } = this;
    const before = hero.x;
    const x = hero.x + hero.vx / HZ;
    if (!this.free(x, hero.y, BODY.tall)) {
      if (hero.state === "run" && this.step1(hero.dir)) return false;
      hero.vx = 0;
      if (hero.state === "run") this.set("stand");
      return false;
    }
    const way = hero.way + abs(x - before);
    if (floor(way / 1.18) !== floor(hero.way / 1.18)) this.say("foot", x, hero.y, 1);
    hero.way = way;
    hero.x = x;
    return this.grounded();
  }
  private skidding(): void {
    const { hero } = this;
    const smooth = this.under(hero.x, hero.y) === 2;
    const v = max(0, abs(hero.vx) - MOVE.loss * (smooth ? 0.3 : 1) * (hero.state === "slide" ? 0.45 : 1)); // prettier-ignore
    hero.vx = v * hero.dir;
    // Whoever stops never slides over an edge.
    const edge = this.edge(hero.x, hero.y, hero.dir);
    let far = v / HZ;
    if (hero.state === "skid" && edge < 1.5 && far > edge - 0.05) far = max(0, edge - 0.05);
    const tall = hero.state === "slide" ? BODY.low : BODY.tall;
    if (this.free(hero.x + hero.dir * far, hero.y, tall)) {
      hero.x += hero.dir * far;
      hero.way += far;
    } else hero.vx = 0;
    if (hero.state === "skid" && this.leapFor > 0 && !hero.turned) {
      this.leapFor = 0;
      this.jump(v > 2.4);
      return;
    }
    if (hero.state === "slide") {
      if (v < 1.4) this.set("crouch");
      this.grounded();
      return;
    }
    if (hero.turned && hero.t >= MOVE.skidTurn && v < 2.2) {
      hero.dir = -hero.dir;
      hero.vx = 0;
      this.set(this.lean === hero.dir ? "run" : "stand");
    } else if (v < 0.4) this.set("stand");
    else if (!hero.turned && this.lean === hero.dir && hero.t > 2) this.set("run");
    this.grounded();
  }
  private crouching(): void {
    const { hero, input } = this;
    if (!this.grounded()) return;
    const { lean } = this;
    if (input.y > -0.5 && this.free(hero.x, hero.y, BODY.tall) && hero.t > 6) {
      this.set("stand");
      return;
    }
    if (input.ember && this.kindle()) return;
    if (this.downFor > 0 && this.lowerSelf()) return;
    if (!lean) {
      if (hero.state === "crawl") this.set("crouch");
      return;
    }
    if (hero.state === "crouch") this.set("crawl");
    hero.dir = lean;
    const x = hero.x + (lean * MOVE.crawl) / HZ;
    // A crawl is careful, too.
    if (this.free(x, hero.y, BODY.low) && this.under(x + lean * 0.05, hero.y, 0.05)) {
      hero.way += abs(x - hero.x);
      hero.x = x;
    }
  }
  /** False when there is nothing underfoot any more. */
  private grounded(): boolean {
    const { hero } = this;
    if (this.under(hero.x, hero.y)) return true;
    this.drop(hero.state === "run");
    return false;
  }
  private drop(ran: boolean): void {
    const { hero } = this;
    hero.vy = 0;
    hero.top = hero.y;
    hero.ran = ran ? 0 : -1;
    this.set("fall");
  }
  private jump(far: boolean): void {
    const { hero } = this;
    hero.vx = hero.dir * (far ? LEAP.speed : LEAP.standSpeed);
    hero.vy = far ? LEAP.up : LEAP.standUp;
    hero.top = hero.y;
    hero.ran = -1;
    this.set("leap");
    this.say("leap", hero.x, hero.y, far ? 1 : 0);
  }
  /** Knees bent, about to leap from a stand. */
  private winding(): void {
    const { hero } = this;
    if (!this.grounded()) return;
    if (hero.t < 7) return;
    if (this.lean === hero.dir || hero.turned) return this.jump(false);
    if (this.catchAbove()) return;
    hero.vx = 0;
    hero.vy = LEAP.hopUp;
    hero.top = hero.y;
    hero.ran = -1;
    this.set("leap");
    this.say("leap", hero.x, hero.y, 0);
  }
  /** Whether an edge can be held: its solid cell, with room above it. */
  private isEdge(cx: number, top: number): boolean {
    return this.cell(cx, top - 1) !== 0 && !this.cell(cx, top) && !this.cell(cx, top + 1);
  }
  /** An edge two or three metres up, beside where one stands. */
  private catchAbove(): boolean {
    const { hero } = this;
    const base = floor(hero.y + 0.1);
    for (const high of [2, 3])
      for (const dir of [hero.dir, -hero.dir])
        for (const shift of [0, dir, -dir]) {
          const own = floor(hero.x) + shift;
          const cx = own + dir;
          const top = base + high;
          if (!this.isEdge(cx, top)) continue;
          const x = dir > 0 ? cx - 0.28 : cx + 1.28;
          if (abs(x - hero.x) > 0.82) continue;
          if (!this.free(x, hero.y, high + 0.4)) continue;
          if (!this.free((x + hero.x) / 2, hero.y, 1.4)) continue;
          hero.dir = dir;
          hero.fromX = hero.x;
          hero.fromY = hero.y;
          hero.toX = x;
          hero.toY = top - BODY.reach;
          this.leapFor = 0;
          this.set("rise");
          this.say("leap", hero.x, hero.y, 0);
          return true;
        }
    return false;
  }
  /** Hands on a frozen fall of water. */
  private grip(): boolean {
    const { hero } = this;
    const t = this.cascade(hero.x, hero.y + 0.5);
    if (t < 0) return false;
    const c = this.hall.things[t]!;
    if (hero.y + 1 > c.y + c.h) return false;
    hero.toX = max(c.x + 0.3, min(c.x + c.w - 0.3, hero.x));
    hero.vx = hero.vy = 0;
    this.leapFor = 0;
    this.set("climb");
    this.say("catch");
    return true;
  }
  /** The frozen cascade at a place, -1 for none. */
  private cascade(x: number, y: number): number {
    const { things } = this.hall;
    for (let i = 0; i < things.length; i++) {
      const t = things[i]!;
      if (t.spec.kind !== "cascade" || this.minute >= t.spec.to) continue;
      if (x > t.x - 0.25 && x < t.x + t.w + 0.25 && y > t.y - 0.2 && y < t.y + t.h) return i;
    }
    return -1;
  }
  private climbing(): void {
    const { hero, input } = this;
    const t = this.cascade(hero.x, hero.y + 0.5);
    if (t < 0) return this.drop(false);
    hero.x += max(-0.03, min(0.03, hero.toX - hero.x));
    if (this.leapFor > 0) {
      this.leapFor = 0;
      if (this.lean) hero.dir = this.lean;
      return this.jump(false);
    }
    const up = input.y > 0.5 ? 1 : input.y < -0.5 ? -1 : 0;
    if (!up) return;
    const y = hero.y + (up * MOVE.climb) / HZ;
    if (up > 0) {
      // Over the edge that it hangs from.
      for (const dir of [hero.dir, -hero.dir]) {
        const cx = floor(hero.x) + dir;
        const top = floor(hero.y + BODY.reach);
        if (!this.isEdge(cx, top) || hero.y + BODY.reach - top > 0.2) continue;
        if (this.cell(floor(hero.x), top) || this.cell(floor(hero.x), top + 1)) continue;
        hero.dir = dir;
        this.carry("pull", dir > 0 ? cx + 0.36 : cx + 0.64, top);
        this.say("pull");
        return;
      }
      if (!this.free(hero.x, y, BODY.tall) || y + 0.6 > this.hall.things[t]!.y + this.hall.things[t]!.h) return; // prettier-ignore
    } else if (this.under(hero.x, y)) {
      hero.y = floor(hero.y);
      if (!this.under(hero.x, hero.y)) hero.y += 1;
      this.set("stand");
      return;
    }
    hero.way += abs(y - hero.y);
    hero.y = y;
  }
  /** Down over the nearest edge, to hang from it. */
  private lowerSelf(): boolean {
    const { hero } = this;
    const top = floor(hero.y + 0.1);
    for (const dir of [hero.dir, -hero.dir]) {
      const edge = this.edge(hero.x, hero.y, dir);
      if (edge > 0.75) continue;
      const cx = floor(hero.x + dir * (edge + 0.1));
      if (this.cell(cx, top - 1) || this.cell(cx, top - 2)) continue;
      const x = dir > 0 ? cx + 0.28 : cx + 0.72;
      if (!this.free(x, hero.y - 1.9, 1.9 + 1.2)) continue;
      hero.dir = -dir;
      this.carry("lower", x, top - BODY.reach);
      return true;
    }
    return false;
  }
  private hanging(): void {
    const { hero, input } = this;
    const cx = floor(hero.x + hero.dir * 0.6);
    const top = floor(hero.y + BODY.reach + 0.05);
    hero.vx = hero.vy = 0;
    if (!this.cell(cx, top - 1)) return this.drop(false);
    if (input.y < -0.5 && this.downFor > 0) {
      this.downFor = 0;
      if (this.grip()) return;
      this.drop(false);
      hero.ran = -2;
      return;
    }
    const up = this.leapFor > 0 || input.y > 0.5 || (hero.t > 16 && this.lean === hero.dir);
    if (up && hero.t > 5) {
      if (this.leapFor > 0 && this.lean === -hero.dir) {
        // Off the wall.
        this.leapFor = 0;
        hero.dir = -hero.dir;
        this.jump(false);
        return;
      }
      if (!this.isEdge(cx, top)) return;
      this.leapFor = 0;
      this.carry("pull", hero.dir > 0 ? cx + 0.36 : cx + 0.64, top);
      this.say("pull");
    }
  }
  /** Catches the edge ahead if hands reach it. */
  private snatch(dir: number, near = 0.62): boolean {
    const { hero } = this;
    const cx = floor(hero.x + dir * near);
    if (cx === floor(hero.x)) return false;
    for (let top = floor(hero.y + 2.25); top >= hero.y + 1.05; top--) {
      if (!this.isEdge(cx, top)) continue;
      const x = dir > 0 ? cx - 0.28 : cx + 1.28;
      if (!this.free(x, top - BODY.reach + 0.25, BODY.reach + 0.6)) continue;
      if (this.under(x, top - BODY.reach + 0.3) && hero.y < top - 1.6) continue;
      hero.dir = dir;
      hero.x = x;
      hero.y = top - BODY.reach;
      hero.vx = hero.vy = 0;
      this.set("hang");
      this.say("catch");
      return true;
    }
    return false;
  }
  private flying(): void {
    const { hero, input } = this;
    if (hero.state === "rise") {
      const k = min(1, hero.t / 17);
      const up = k * (2 - k);
      hero.x = hero.fromX + (hero.toX - hero.fromX) * min(1, k * 1.6);
      hero.y = max(hero.fromY, hero.fromY + (hero.toY - hero.fromY) * up);
      if (k >= 1) {
        hero.y = hero.toY;
        this.set("hang");
        this.say("catch");
      }
      return;
    }
    if (hero.ran >= 0) {
      hero.ran++;
      if (hero.ran <= MOVE.late && this.leapFor > 0) {
        this.leapFor = 0;
        hero.y = hero.top;
        return this.jump(true);
      }
      // Whoever lets go of the key while running over an edge catches it behind.
      if (hero.ran < 16 && !this.lean && this.behind()) return;
      if (hero.ran > 16) hero.ran = -1;
    }
    const low = hero.y < hero.top - 0.02 && hero.vy < 0;
    const g = hero.state === "leap" && !(low && hero.vy < -LEAP.up) ? LEAP.gravity : LEAP.fall;
    hero.vy = max(-LEAP.most, hero.vy - g / HZ);
    const { lean } = this;
    if (hero.state === "fall") hero.vx = hero.vx * 0.985 + lean * 0.035;
    const x = hero.x + hero.vx / HZ;
    if (this.free(x, hero.y, BODY.tall - 0.1)) {
      hero.way += abs(x - hero.x);
      hero.x = x;
    } else hero.vx *= 0.5;
    let y = hero.y + hero.vy / HZ;
    if (hero.vy > 0 && !this.free(hero.x, y, BODY.tall - 0.1)) {
      hero.vy = 0;
      ({ y } = hero);
    }
    if (hero.vy <= 0 || hero.state === "leap") {
      const ready = hero.t > 5 && hero.ran !== -2 && input.y > -0.5;
      if (ready && hero.vy < 2 && (this.snatch(hero.dir) || (hero.t > 12 && this.grip()))) return;
      if (hero.ran === -2 && hero.t > 14) hero.ran = -1;
    }
    // Ground between here and there?
    if (hero.vy <= 0) {
      const floorY = floor(y);
      if (floorY + 1 <= hero.y + 0.04 && this.under(hero.x, floorY + 1, 0.2) && y <= floorY + 1) return this.touch(floorY + 1); // prettier-ignore
    }
    hero.top = max(hero.top, y);
    hero.y = y;
    const surface = this.water(hero.x, hero.y);
    if (surface - hero.y > 1.25) {
      this.say("splash", hero.x, surface, min(1, abs(hero.vy) / 9));
      hero.vx *= 0.4;
      hero.vy = 0;
      this.set("swim");
    }
    if (hero.y < -3) this.lose("fall");
  }
  private behind(): boolean {
    const { hero } = this;
    const top = floor(hero.top + 0.1);
    const dir = -hero.dir;
    const cx = floor(hero.x) + dir;
    if (!this.isEdge(cx, top) || this.cell(floor(hero.x), top - 2)) return false;
    const x = dir > 0 ? cx - 0.28 : cx + 1.28;
    if (abs(x - hero.x) > 0.8) return false;
    hero.dir = dir;
    this.carry("lower", x, top - BODY.reach);
    hero.t = 14;
    this.say("catch");
    return true;
  }
  private touch(y: number): void {
    const { hero } = this;
    const deep = this.water(hero.x, y + 0.1) - y;
    let far = hero.top - y;
    // Snow and water take the weight.
    const cy = floor(y - 0.02);
    const own = this.hall.owner[cy * this.hall.w + floor(hero.x)] ?? -1;
    const spec = own >= 0 ? this.hall.things[own]!.spec : null;
    if (spec?.kind === "ice" && spec.look === "snow") far = min(far, 1);
    if (deep > 0.5) far -= deep * 3;
    hero.y = y;
    hero.vy = 0;
    hero.ran = -1;
    if (far > FALL.hard) return this.lose("fall");
    if (far > FALL.soft) {
      this.set("hard");
      this.say("hard");
      this.chill(WARMTH.hard, "fall");
      return;
    }
    if (deep > 0.3) this.say("splash", hero.x, y + deep, 0.4);
    else this.say("land", hero.x, y, min(1, far / 3));
    if (far < 1.4 && this.lean === hero.dir && !this.input.careful && abs(hero.vx) > 1)
      this.set("run"); // prettier-ignore
    else this.set("land");
  }
  private swimming(): void {
    const { hero, input } = this;
    const surface = this.water(hero.x, hero.y);
    if (surface < -50) return this.drop(false);
    const want = surface - 1.3;
    const bottom = floor(want - 0.02);
    if (this.cell(floor(hero.x), bottom) && bottom + 1 > want) {
      hero.y = bottom + 1;
      this.set("stand");
      return;
    }
    hero.y += max(-0.05, min(0.035, want - hero.y));
    const { lean } = this;
    if (lean) hero.dir = lean;
    hero.vx = hero.vx * 0.92 + lean * MOVE.swim * 0.08;
    const x = hero.x + hero.vx / HZ;
    if (this.free(x, hero.y, BODY.tall)) {
      hero.way += abs(x - hero.x);
      hero.x = x;
    } else if (lean || this.leapFor > 0) {
      // Out, at an edge that hands reach.
      const cx = floor(hero.x + hero.dir * 0.6);
      for (let top = floor(hero.y + 0.9); top <= hero.y + 2.45; top++) {
        if (!this.isEdge(cx, top) || cx === floor(hero.x)) continue;
        if (!this.free(hero.x, hero.y, top - hero.y + 0.6)) continue;
        hero.y = max(hero.y, top - BODY.reach);
        this.leapFor = 0;
        this.carry("pull", hero.dir > 0 ? cx + 0.36 : cx + 0.64, top);
        this.say("pull");
        return;
      }
    }
    if (input.y > 0.5 && this.grip()) return;
    if (hero.t % 46 === 20 && lean) this.say("stroke");
    if (hero.t > 6000) hero.t = 0;
  }

  // ---- The ember

  /** What the ember can melt from here, -1 for nothing. Foes are -2 - their number. */
  near(): number {
    const { hero } = this;
    const { things } = this.hall;
    let best = -1;
    let least: number = EMBER.reach;
    for (let i = 0; i < things.length; i++) {
      if (!this.melts(i)) continue;
      const t = things[i]!;
      const dx = max(t.x - hero.x, 0, hero.x - t.x - t.w);
      const dy = max(t.y - hero.y - 1.6, 0, hero.y - 0.4 - t.y - t.h);
      if (dy > 0.6) continue;
      // What one looks at comes first.
      const ahead = (t.x + t.w / 2 - hero.x) * hero.dir > -0.3 ? 0 : 0.7;
      const d = dx + dy + ahead;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best;
  }
  melts(i: number): boolean {
    const { spec } = this.hall.things[i]!;
    if (this.pr[i]! >= 1) return false;
    const m = this.minute;
    switch (spec.kind) {
      case "ice":
        return spec.thin === true && this.standsNow(i);
      case "door":
        return this.standsNow(i);
      case "plate":
        return spec.frozen !== undefined && m < spec.frozen;
      case "guest":
        return (this.run.guests & (1 << spec.who)) === 0;
      case "breath":
        return m < (spec.to ?? 99);
      case "eskil":
        return !this.foes.some(
          (f) => f.kind === "host" && f.doing !== "gone" && f.doing !== "kneel",
        );
      case "foe": {
        const f = this.foes.find((o) => o.at === i)!;
        return f.kind === "bear" ? f.doing === "asleep" : f.doing === "kneel";
      }
      default:
        return false;
    }
  }
  private cost(i: number): readonly [number, number] {
    const { kind } = this.hall.things[i]!;
    if (kind === "eskil" || kind === "foe") return [300, 0.3];
    return kind in MELT ? MELT[kind as keyof typeof MELT] : MELT.ice;
  }
  private kindle(): boolean {
    const { hero } = this;
    const at = this.near();
    if (at < 0) return this.warms();
    hero.aim = at;
    hero.vx = 0;
    const t = this.hall.things[at]!;
    const mid = t.x + t.w / 2;
    if (abs(mid - hero.x) > 0.3) hero.dir = sign(mid - hero.x);
    this.set("melt");
    this.say("melting", mid, t.y + min(1, t.h / 2), at);
    return true;
  }
  /** By a fire, with nothing to melt, one may sit down and let the hour go. */
  private warms(): boolean {
    const { hero, run, hearth } = this;
    const fire = this.hall.things[hearth];
    if (!fire || this.st[hearth] !== 1 || !run.runs || this.minute > HOUR - 1.5) return false;
    hero.vx = 0;
    if (abs(fire.x + 0.5 - hero.x) > 0.2) hero.dir = sign(fire.x + 0.5 - hero.x);
    this.set("rest");
    return true;
  }
  private resting(): void {
    const { hero, input, run } = this;
    if (!this.grounded()) return;
    if (!input.ember || this.minute > HOUR - 1.5) {
      this.set("crouch");
      return;
    }
    if (hero.t === 24) this.say("rest");
    // A minute goes by in two seconds.
    if (hero.t > 24) run.time += 0.5;
  }
  private melting(): void {
    const { hero, input, run } = this;
    if (!this.grounded()) return;
    const i = hero.aim;
    if (!input.ember || i < 0 || !this.melts(i)) {
      hero.aim = -1;
      this.set("stand");
      return;
    }
    const [long, cost] = this.cost(i);
    const pace = run.ember > EMBER.spark ? 1 : EMBER.slow;
    this.pr[i] = min(1, this.pr[i]! + pace / long);
    run.ember = max(0, run.ember - cost / long);
    if (this.pr[i]! >= 1 - 1e-9) {
      this.pr[i] = 1;
      this.molten(i);
      hero.aim = -1;
      this.set("stand");
    }
  }
  private molten(i: number): void {
    const { run } = this;
    const t = this.hall.things[i]!;
    const [x, y] = [t.x + t.w / 2, t.y + t.h / 2];
    if (t.spec.kind === "guest") {
      run.guests |= 1 << t.spec.who;
      run.warmth = min(1, run.warmth + 0.3);
      this.say("guest", x, t.y, t.spec.who);
    } else if (t.spec.kind === "eskil") {
      this.say("eskil", x, t.y);
      this.left = i;
    } else if (t.spec.kind === "foe") {
      const f = this.foes.find((o) => o.at === i)!;
      f.doing = "gone";
      f.t = 0;
      f.hp = 0;
      if (f.kind === "host") {
        run.spared = true;
        this.pr[i] = 1;
      }
      this.say("spare", x, t.y, f.kind === "host" ? 1 : 0);
    } else {
      if (this.hall.owner[t.y * this.hall.w + t.x] === i) this.lay(i);
      this.say("melted", x, y, i);
    }
  }

  // ---- Things that move by themselves

  /** Where a skate is in its swing, -1..1, and whether it swings. */
  swing(i: number): number {
    const { spec } = this.hall.things[i]!;
    if (spec.kind !== "skate") return 0;
    const m = this.minute;
    if (m < (spec.from ?? 0)) return 0.92;
    return wave(this.tick / (spec.beat * HZ) + (spec.at ?? 0)) * (spec.swing ?? 1);
  }
  /** Steps into the beat of a piston or a breath, and whether it works at all at this minute. */
  private beat(i: number): number {
    const { spec } = this.hall.things[i]!;
    if (spec.kind !== "piston" && spec.kind !== "breath") return 0;
    const long = spec.beat * HZ;
    const t = (this.tick + (spec.at ?? 0) * long) % long;
    return t < 0 ? t + long : t;
  }
  private stir(): void {
    const { hall, hero, st, tm } = this;
    const m = this.minute;
    const { things } = hall;
    const alive = hero.state !== "lost";
    for (let i = 0; i < things.length; i++) {
      const t = things[i]!;
      const { spec } = t;
      switch (spec.kind) {
        case "floor": {
          if (m >= spec.to) break;
          const on = alive && abs(hero.y - t.y - 1) < 0.05 && hero.x > t.x - 0.12 && hero.x < t.x + 1.12; // prettier-ignore
          if (st[i] === 0) {
            if (on && m >= spec.crack && hero.state !== "leap") {
              st[i] = 1;
              tm[i] = 0;
              this.say("crack", t.x + 0.5, t.y + 1);
            }
          } else if (st[i] === 1) {
            // Whoever treads with care has more time.
            tm[i]! += hero.state === "step" || hero.state === "crawl" || hero.state === "crouch" ? 0.35 : 1; // prettier-ignore
            if (tm[i]! > 30) {
              st[i] = 2;
              tm[i] = 0;
              this.lay(i);
              this.say("break", t.x + 0.5, t.y + 0.5);
            }
          } else if (++tm[i]! > 540 && !(abs(hero.x - t.x - 0.5) < 1 && abs(hero.y - t.y) < 2.4)) {
            // Frost mends what one breaks, as long as there is frost.
            st[i] = 0;
            this.lay(i);
            this.say("mend", t.x + 0.5, t.y + 1);
          }
          break;
        }
        case "gate":
          if (tm[i]! > 0 && --tm[i]! <= 0) {
            // It never comes down on somebody.
            if (
              hero.x > t.x - 0.4 &&
              hero.x < t.x + t.w + 0.4 &&
              hero.y < t.y + t.h &&
              hero.y > t.y - 1.7
            )
              tm[i] = 1; // prettier-ignore
            else {
              this.lay(i);
              this.say("shut", t.x + 0.5, t.y);
            }
          }
          break;
        case "plate": {
          if (spec.frozen !== undefined && m < spec.frozen && this.pr[i]! < 1) break;
          const on = alive && abs(hero.y - t.y) < 0.05 && abs(hero.x - t.x - 0.5) < 0.62;
          if (on && st[i] === 0) this.say("plate", t.x + 0.5, t.y);
          st[i] = on ? 1 : 0;
          if (!on) break;
          for (let k = 0; k < things.length; k++) {
            const g = things[k]!;
            if (g.spec.kind !== "gate" || g.letter !== spec.opens) continue;
            if (tm[k]! <= 0) this.say("gate", g.x + 0.5, g.y);
            const shut = tm[k]! <= 0;
            tm[k] = g.spec.hold * HZ;
            if (shut) this.lay(k);
          }
          break;
        }
        case "icicle": {
          if (m < spec.from || m >= spec.to) {
            st[i] = 0;
            break;
          }
          if (st[i] === 0) {
            const below = hero.y < t.y && t.y - hero.y < 9;
            if (
              alive &&
              below &&
              abs(hero.x + hero.vx * 0.28 - t.x - 0.5) < 0.62 &&
              this.clear(t)
            ) {
              st[i] = 1;
              tm[i] = 0;
              this.say("crack", t.x + 0.5, t.y + 0.5, 1);
            }
          } else if (st[i] === 1) {
            if (++tm[i]! >= 20) {
              st[i] = 2;
              tm[i] = 0;
              this.say("drop", t.x + 0.5, t.y);
            }
          } else if (st[i] === 2) {
            tm[i]!++;
            const y = this.icicleY(i);
            if (
              alive &&
              abs(hero.x - t.x - 0.5) < 0.36 &&
              y < hero.y + 1.6 &&
              y > hero.y - 0.3 &&
              hero.state !== "hang" &&
              hero.state !== "pull"
            ) {
              st[i] = 3;
              tm[i] = 0;
              this.say("shatter", t.x + 0.5, y, 1);
              this.struck(WARMTH.icicle, "ice");
            } else if (this.cell(t.x, floor(y - 0.05)) || y < 0) {
              st[i] = 3;
              tm[i] = 0;
              this.say("shatter", t.x + 0.5, y);
            }
          } else if (++tm[i]! > 900) st[i] = 0;
          break;
        }
        case "skate": {
          if (m >= (spec.to ?? 99) || m < (spec.from ?? 0) || !alive) break;
          const a = this.swing(i) * 1.05;
          // A pendulum that swings a sixth of a turn to each side: its blade is a line on a circle.
          const s = wave(a / 6.283185307);
          const c = wave(a / 6.283185307 + 0.25);
          const [bx, by] = [t.x + 0.5 + s * spec.long, t.y + 1 - c * spec.long];
          const dy =
            by < hero.y ? hero.y - by : by > hero.y + this.tall ? by - hero.y - this.tall : 0;
          const dx = abs(bx - hero.x) - 0.42;
          if (dx < 0 && dy < 0.16 && hero.state !== "hurt") this.lose("blade");
          if (abs(this.swing(i)) < 0.09 && this.tick % 4 === 0) this.say("swing", bx, by, 9);
          break;
        }
        case "piston": {
          const works = m >= (spec.from ?? 0) && m < (spec.to ?? 99);
          const b = this.beat(i);
          const down = spec.down * HZ;
          const next = !works ? 0 : b < down ? 2 : b > spec.beat * HZ - 26 ? 1 : 0;
          if (next === st[i]) break;
          const before = st[i];
          st[i] = next;
          if (next === 2) {
            if (alive && hero.x > t.x - 0.2 && hero.x < t.x + t.w + 0.2 && hero.y < t.y + t.h && hero.y + this.tall > t.y) this.lose("ice"); // prettier-ignore
            this.say("slam", t.x + t.w / 2, t.y);
          }
          if (next === 2 || before === 2) this.lay(i);
          break;
        }
        case "breath": {
          const on = m < (spec.to ?? 99) && this.pr[i]! < 1 && this.beat(i) < spec.on * HZ;
          if (on && st[i] === 0) this.say("breath", t.x + t.w / 2, t.y, i);
          st[i] = on ? 1 : 0;
          if (!on || !alive) break;
          if (
            hero.x > t.x &&
            hero.x < t.x + t.w &&
            hero.y < t.y + t.h &&
            hero.y + this.tall > t.y
          ) {
            this.run.ember = max(0, this.run.ember - 0.35 / HZ);
            this.chill(WARMTH.breath / HZ, "cold");
            const x = hero.x + (spec.push ?? 0) / HZ;
            if (!busy.has(hero.state) && hero.state !== "hang" && this.free(x, hero.y, this.tall)) hero.x = x; // prettier-ignore
          }
          break;
        }
        case "brazier": {
          if (!alive || abs(hero.x - t.x - 0.5) > 0.95 || abs(hero.y - t.y) > 0.6) {
            st[i] = 0;
            break;
          }
          if (st[i] === 0 && (this.hearth !== i || this.run.ember < 0.9)) this.say("brazier", t.x + 0.5, t.y); // prettier-ignore
          st[i] = 1;
          this.hearth = i;
          this.run.ember = min(1, this.run.ember + 0.02);
          this.run.warmth = min(1, this.run.warmth + 0.01);
          break;
        }
        case "bird":
          if (
            (this.run.birds & (1 << spec.id)) === 0 &&
            alive &&
            abs(hero.x - t.x - 0.5) < 0.6 &&
            hero.y < t.y + 0.9 &&
            hero.y + 1.9 > t.y
          ) {
            this.run.birds |= 1 << spec.id;
            this.say("bird", t.x + 0.5, t.y + 0.5, spec.id);
          }
          break;
        case "exit":
          if (
            alive &&
            this.left < 0 &&
            hero.x > t.x &&
            hero.x < t.x + t.w &&
            hero.y >= t.y - 0.1 &&
            hero.y < t.y + t.h &&
            this.onFeet
          ) {
            this.left = i;
            hero.dir = spec.way;
            this.set("leave");
            this.say("leave", hero.x, hero.y, i);
          }
      }
    }
  }
  private get tall(): number {
    const { state } = this.hero;
    return state === "crouch" || state === "crawl" || state === "slide" ? BODY.low : BODY.tall;
  }
  get onFeet(): boolean {
    return ["stand", "step", "run", "skid", "turn", "land", "guard", "advance", "retreat", "crouch", "crawl"].includes(this.hero.state); // prettier-ignore
  }
  /** Nothing between an icicle and the figure. */
  private clear(t: Placed): boolean {
    for (let y = t.y - 1; y > this.hero.y; y--) if (this.cell(t.x, y)) return false;
    return true;
  }
  /** The tip of a falling icicle. */
  icicleY(i: number): number {
    const t = this.hall.things[i]!;
    const s = this.tm[i]! / HZ;
    return t.y + 0.1 - 10.5 * s * s;
  }

  // ---- Cold, blows, falls

  private climate(): void {
    const { run, hero } = this;
    if (hero.state === "lost" || hero.state === "leave") return;
    const before = run.ember;
    run.ember = max(0, run.ember - 1 / (EMBER.burns * HZ));
    if (before > EMBER.spark && run.ember <= EMBER.spark) this.say("spark");
    if (hero.state === "swim") this.chill(1 / (WARMTH.water * HZ), "water");
    else if (run.ember <= EMBER.spark) this.chill(1 / (WARMTH.cold * HZ), "cold");
    else run.warmth = min(1, run.warmth + 1 / (WARMTH.back * HZ));
    // Water that runs puts the ember out.
    for (const t of this.hall.things)
      if (t.spec.kind === "cascade" && this.minute >= t.spec.to && hero.x > t.x && hero.x < t.x + t.w && hero.y < t.y + t.h && hero.y + 1.6 > t.y) run.ember = max(0, run.ember - 0.02); // prettier-ignore
  }
  private chill(by: number, cause: Cause): void {
    this.run.warmth -= by;
    if (this.run.warmth <= 0) this.lose(cause);
  }
  private struck(by: number, cause: Cause): void {
    const { hero } = this;
    if (hero.state === "lost") return;
    this.chill(by, cause);
    if ((hero.state as State) === "lost") return;
    this.say("hurt", hero.x, hero.y, by);
    if (this.under(hero.x, hero.y) && !busy.has(hero.state)) {
      hero.vx = 0;
      this.set("hurt");
    } else if (hero.state === "leap" || hero.state === "climb") this.drop(false);
  }
  private lose(cause: Cause): void {
    if (this.hero.state === "lost") return;
    this.cause = cause;
    this.hero.vx = 0;
    this.set("lost");
    this.run.falls++;
    this.say("lost");
  }
  /** Back at the last brazier: the hour has gone on, else nothing is lost. */
  comeBack(): void {
    const { hall, hero, run, st, tm } = this;
    if (run.runs && !run.gentle) run.time = min(HOUR * 60 - 1 / HZ, run.time + FALL_COSTS);
    const at = this.hearth >= 0 ? hall.things[this.hearth]! : null;
    hero.x = at ? at.x + 0.5 : hall.start.x;
    hero.y = at ? at.y : hall.start.y;
    hero.vx = hero.vy = 0;
    hero.aim = -1;
    run.ember = max(run.ember, 0.85);
    run.warmth = 1;
    this.against = -1;
    for (let i = 0; i < hall.things.length; i++) {
      const { kind } = hall.things[i]!;
      if (kind === "floor" || kind === "icicle" || kind === "gate") st[i] = tm[i] = 0;
    }
    for (const f of this.foes) {
      if (f.doing === "gone" || f.doing === "kneel") continue;
      const home = hall.things[f.at]!;
      f.x = home.x + 0.5;
      f.doing = "asleep";
      f.t = 0;
      f.hp = FOES[f.kind].hp;
      f.armed = true;
      f.shield = f.kind === "porter";
    }
    this.settle();
    this.set("crouch");
    this.say("back");
  }

  // ---- Duels

  /** Whether a foe is there at all at this minute. */
  about(f: Foe): boolean {
    const { spec } = this.hall.things[f.at]!;
    if (spec.kind !== "foe" || f.doing === "gone") return false;
    return this.minute >= (spec.from ?? 0) && this.minute < (spec.to ?? 99);
  }
  private sees(f: Foe): boolean {
    const { hero } = this;
    if (abs(f.y - hero.y) > 0.9) return false;
    const [a, b] = hero.x < f.x ? [hero.x, f.x] : [f.x, hero.x];
    if (b - a > 7) return false;
    for (let cx = floor(a); cx <= floor(b); cx++) if (this.cell(cx, floor(f.y + 1))) return false;
    return true;
  }
  private fight(): void {
    const { hero } = this;
    const pace = slowed(this.minute) * (this.run.gentle ? 1.4 : 1);
    let nearest = -1;
    let least: number = DUEL.leave;
    for (let i = 0; i < this.foes.length; i++) {
      const f = this.foes[i]!;
      f.hit++;
      f.t++;
      if (!this.about(f)) continue;
      const sees = this.sees(f) && hero.state !== "lost" && hero.state !== "leave";
      const far = abs(hero.x - f.x);
      if (sees && f.kind !== "bear" && f.doing !== "kneel" && far < least && f.doing !== "asleep") {
        least = far;
        nearest = i;
      }
      this.act(f, sees, far, pace);
      // Nobody walks through anybody.
      if (
        f.doing !== "kneel" &&
        f.kind !== "bear" &&
        abs(hero.y - f.y) < 1.5 &&
        far < FOES[f.kind].half + HALF &&
        hero.state !== "lost"
      ) {
        const away = hero.x < f.x ? -1 : 1;
        const x = f.x + away * (FOES[f.kind].half + HALF);
        if (this.free(x, hero.y, BODY.tall)) hero.x = x;
        if (hero.state === "run" || hero.state === "slide") hero.vx = 0;
      }
    }
    this.against = nearest;
    if (nearest < 0) return;
    const f = this.foes[nearest]!;
    const calm = hero.state === "stand" || hero.state === "run" || hero.state === "skid" || hero.state === "land" || hero.state === "step"; // prettier-ignore
    const towards = (f.x - hero.x) * hero.dir > 0;
    if (calm && least < DUEL.near && (towards || hero.state === "stand")) {
      hero.dir = f.x > hero.x ? 1 : -1;
      hero.vx = 0;
      this.set("guard");
      this.say("draw");
    }
  }
  private dueling(): void {
    const { hero, input } = this;
    if (!this.grounded()) return;
    const f = this.against >= 0 ? this.foes[this.against]! : null;
    const slip = (by: number): void => {
      const x = hero.x + by;
      if (this.free(x, hero.y, BODY.tall) && this.under(x + sign(by) * 0.12, hero.y, 0.05)) {
        hero.x = x;
        hero.way += abs(by);
      }
    };
    if (hero.state === "hurt") {
      if (hero.t < 9) slip(-hero.dir * 0.03);
      if (hero.t >= DUEL.hurt) this.set(f ? "guard" : "stand");
      return;
    }
    if (hero.state === "thrust") {
      const { up, down, reach } = DUEL.thrust;
      if (hero.t < up) slip(hero.dir * 0.036);
      if (hero.t === up) {
        this.say("swing", hero.x + hero.dir, hero.y + 1.2, 1);
        if (f && abs(f.x - hero.x) <= reach + FOES[f.kind].half - 0.2) this.strike(f);
      }
      if (hero.state === "thrust" && hero.t >= up + down) this.set("guard");
      return;
    }
    if (hero.state === "parry") {
      if (hero.t >= DUEL.parry.ticks) this.set("guard");
      return;
    }
    if (hero.state === "advance" || hero.state === "retreat") {
      const way = hero.state === "advance" ? 1 : -1;
      const k = hero.t / DUEL.stepTicks;
      slip((way * hero.dir * DUEL.step * 1.5 * (1 - (2 * k - 1) ** 2)) / DUEL.stepTicks);
      if (hero.t >= DUEL.stepTicks) this.set("guard");
      else if (hero.t < 5) return;
    }
    if (!f || f.doing === "kneel") {
      this.set("stand");
      return;
    }
    hero.dir = f.x > hero.x ? 1 : -1;
    if (this.parryFor > 0 || this.leapFor > 0) {
      this.parryFor = this.leapFor = 0;
      this.set("parry");
      return;
    }
    if (this.thrustFor > 0) {
      this.thrustFor = 0;
      this.set("thrust");
      return;
    }
    if (input.ember && f.armed && abs(f.x - hero.x) < 2.3 && this.run.ember > EMBER.spark) {
      // Close to its blade the ember takes it, but one stands open.
      hero.aim = -2 - this.against;
      this.run.ember -= MELT.blade[1] / MELT.blade[0];
      f.long += 0; // it goes on as it was
      this.pr[f.at] = this.pr[f.at]! + 1 / MELT.blade[0];
      if (this.pr[f.at]! >= 1) {
        this.pr[f.at] = 0;
        hero.aim = -1;
        if (f.shield) f.shield = false;
        else f.armed = false;
        f.doing = "open";
        f.t = 0;
        f.long = DUEL.open + 30;
        this.say("disarm", f.x, f.y);
      }
      return;
    }
    hero.aim = -1;
    const { lean } = this;
    if (lean && hero.state === "guard") {
      // Who turns the back and is far enough away gets away.
      if (lean !== hero.dir && abs(f.x - hero.x) > DUEL.near + 0.5) {
        this.set("run");
        hero.dir = lean;
        return;
      }
      this.set(lean === hero.dir ? "advance" : "retreat");
      this.say("foot", hero.x, hero.y, 0);
    }
  }
  private strike(f: Foe): void {
    const { hero } = this;
    const row = FOES[f.kind];
    const open = f.doing === "open" || f.doing === "reel" || (f.doing === "rest" && !f.shield && f.t < f.long * 0.55); // prettier-ignore
    const ward = f.shield ? 1 : f.armed ? row.ward : 0;
    if (!open && this.chance.next() < ward) {
      this.say("ward", f.x - f.dir * 0.4, f.y + 1.2);
      if (f.doing !== "wind") {
        f.doing = "ward";
        f.t = 0;
        f.long = 16;
      }
      this.set("guard");
      return;
    }
    f.hp--;
    f.hit = 0;
    f.x += hero.dir * 0.18;
    f.x = max(f.left, min(f.right, f.x));
    this.say("wound", f.x, f.y + 1.2, f.hp);
    f.doing = "reel";
    f.t = 0;
    f.row = 0;
    f.long = 20;
    if (f.hp > 0) return;
    if (f.kind === "host") {
      f.doing = "kneel";
      this.pr[f.at] = 0;
      this.say("open", f.x, f.y);
    } else {
      f.doing = "gone";
      this.say("felled", f.x, f.y);
    }
  }
  private act(f: Foe, sees: boolean, far: number, pace: number): void {
    const { hero } = this;
    const row = FOES[f.kind];
    const go = (by: number): void => {
      const x = max(f.left, min(f.right, f.x + by));
      f.way += abs(x - f.x);
      f.x = x;
    };
    const set = (doing: Doing, long: number): void => {
      f.doing = doing;
      f.t = 0;
      f.long = long;
    };
    const reach = row.reach * (f.armed ? 1 : 0.62) + HALF;
    switch (f.doing) {
      case "asleep": {
        // A bear in the ice sleeps until the ice is gone.
        if (f.kind === "bear" && this.pr[f.at]! >= 1) return;
        if (sees && far < 6 && (hero.x - f.x) * f.dir > -1) {
          set("ready", 34);
          if (f.kind === "bear") this.say("roar", f.x, f.y);
        }
        return;
      }
      case "ready":
      case "come": {
        if (!sees) {
          if (f.t > 240) set("asleep", 0);
          return;
        }
        f.dir = hero.x > f.x ? 1 : -1;
        if (far > reach - 0.12) {
          if (f.t >= f.long) {
            if (f.doing === "ready") set("come", 0);
            go((f.dir * row.speed) / pace / HZ);
          }
        } else if (f.t >= f.long || f.doing === "come") {
          f.row = row.row;
          set("wind", floor(row.wind * pace * (0.94 + 0.16 * this.chance.next())));
        } else if (f.doing === "ready" && far < reach * 0.6 && f.kind !== "porter")
          go(-f.dir * 0.012);
        return;
      }
      case "wind":
        f.dir = f.t < f.long - 8 ? (hero.x > f.x ? 1 : -1) : f.dir;
        if (f.t >= f.long) {
          set("strike", 9);
          this.say("swing", f.x + f.dir * 0.9, f.y + 1.2, 2);
        }
        return;
      case "strike": {
        if (f.t <= 3) go(f.dir * 0.05);
        if (f.t === 4 && sees && (hero.x - f.x) * f.dir > 0 && far <= reach + 0.1) {
          const { from, to } = DUEL.parry;
          if (hero.state === "parry" && hero.t >= from && hero.t <= to && f.kind !== "bear") {
            this.say("clash", (hero.x + f.x) / 2, hero.y + 1.25);
            hero.t = max(hero.t, 9);
            // The row is broken off at its last blow only.
            if (--f.row <= 0) {
              set("open", floor(DUEL.open * (0.7 + 0.3 * pace)));
              this.say("open", f.x, f.y);
              return;
            }
            set("wind", floor(row.wind * pace * 0.62));
            return;
          }
          if (hero.state !== "hurt" && hero.state !== "hang" && hero.state !== "pull") {
            hero.dir = f.x > hero.x ? 1 : -1;
            this.struck(row.hurts, "foe");
          }
          set("rest", floor(row.rest * pace));
          return;
        }
        if (f.t >= f.long) {
          if (--f.row > 0 && far < reach + 1) set("wind", floor(row.wind * pace * 0.62));
          else set("rest", floor(row.rest * pace));
        }
        return;
      }
      case "rest":
        // Who skates is not there any more when one strikes back; only a ward stops him.
        if (f.kind === "skater" && sees && far < 4.6) go((f.x < hero.x ? -1 : 1) * (row.speed * 0.8) / pace / HZ); // prettier-ignore
        if (f.t >= f.long) set("ready", 8 + this.chance.below(26));
        return;
      case "open":
      case "reel":
      case "ward":
        if (f.t >= f.long) set("ready", 8 + this.chance.below(26));
        return;
      default:
        return;
    }
  }
}
