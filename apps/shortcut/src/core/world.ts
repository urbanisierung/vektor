/** The rules of one night in one garden, without a picture. 60 steps a second, the same in every browser. */
import { Beast, Hedgehog, Mode, Mower } from "./beast";
import { Chance } from "./chance";
import { lose, think } from "./hunters";
import { back, beside, distances, Edge, Ground, isLawn, type Maze, parseMaze, setEdge } from "./maze"; // prettier-ignore
import { BARE, BLADES, DEEP, DRAGON, type Fitted, GREAT, MOWER, NEAR, NOISE, PACE, POINTS, ROCKET, SCENT, sec, SPRINKLER, TOUCH } from "./tuning"; // prettier-ignore

export type Goal =
  | { kind: "mow" }
  /** Everything but the flowers; so many of them may be lost. */
  | { kind: "picture"; spare: number }
  | { kind: "balls" }
  /** To the gate; it opens once this share is mown. */
  | { kind: "gate"; share: number }
  | { kind: "hedgehog" }
  /** So much short at the same time, where the grass grows back. */
  | { kind: "hold"; share: number }
  /** Clip the great one for good. */
  | { kind: "great" }
  | { kind: "dragon" };

export interface Night {
  maze: string | Maze;
  goal: Goal;
  seed: number;
  /** Factor on the speed of all animals. */
  pace?: number;
  /** Seconds until the sun is up. */
  dawn?: number;
  /** Seconds until short grass is long again. */
  regrow?: number;
  rockets?: boolean;
  fitted?: Fitted;
  /** 2: a second mower. */
  mowers?: number;
  /** The first animal is led by the second player. */
  led?: boolean;
  /** Catches that end it. */
  lives?: number;
  points?: number;
  chain?: number;
}
export type What =
  | "cut" | "turn" | "stop" | "chain" | "lost-chain" | "sharp" | "blunt" | "clip" | "grown" | "caught" | "bump" | "back" | "near"
  | "smell" | "see" | "paw" | "charge" | "break" | "daze" | "honk" | "tremble" | "up" | "down" | "ball" | "flower" | "cough" | "stone"
  | "curl" | "wake" | "home" | "gate" | "whistle" | "rocket" | "grow" | "segment" | "roar" | "vanish" | "lose" | "pass" | "won" | "lost" | "water" | "dodge"; // prettier-ignore
export interface Happening {
  what: What;
  x: number;
  y: number;
  /** Points, a direction, a count: what fits. */
  n: number;
  /** The mower or the animal that it is about. */
  who: number;
}
const EVENTS = 64;
export type Phase = "ready" | "ride" | "caught" | "won" | "lost";

export class World {
  readonly maze: Maze;
  readonly cells: number;
  readonly chance: Chance;
  readonly long: Uint8Array;
  /** The way in which each cell was mown last, for the stripes; -1 never. */
  readonly laid: Int8Array;
  readonly cutAt: Int32Array;
  /** When a mower was here last with its blades down, 0 never. */
  readonly scent: Int32Array;
  readonly wet: Uint8Array;
  readonly mowers: Mower[] = [];
  readonly beasts: Beast[] = [];
  readonly posts: number[];
  readonly hedgehog: Hedgehog | null;
  /** Head first; empty where there is none. */
  readonly dragon: number[] = [];
  dragonT = 0;
  dragonStunned = 0;
  dragonLong = 0;
  readonly body: Uint8Array;
  /** Steps until each stone works again, and cells until then. */
  readonly stones: { cell: number; wait: number; left: number }[];
  readonly balls: number[];
  /** Ways to each mower's cell, for whoever flees or follows. */
  readonly from: Int16Array[] = [];
  readonly fromCell: number[] = [];
  readonly queue: Int16Array;
  /** Counts up when a hedge breaks. */
  changes = 0;
  tick = 0;
  phase: Phase = "ready";
  wait = 0;
  catches = 0;
  readonly lives: number;
  readonly pace: number;
  readonly scentLife: number;
  readonly fitted: Fitted;
  /** Cells to mow, and mown ones. */
  readonly all: number;
  mown = 0;
  flowersLost = 0;
  points: number;
  chain: number;
  row = 0;
  gap = 0;
  best = 0;
  nears = 0;
  clips = 0;
  breaks = 0;
  /** Steps in which somebody had vanished. */
  hid = 0;
  gateOpen: boolean;
  /** A rocket stands in the sky: the animals look up. */
  glow = 0;
  /** Set for lessons: animals stand still. */
  calm = false;
  readonly events: Happening[] = Array.from({ length: EVENTS }, () => ({ what: "cut", x: 0, y: 0, n: 0, who: 0 })); // prettier-ignore
  eventCount = 0;

  constructor(readonly night: Night) {
    const maze = typeof night.maze === "string" ? parseMaze(night.maze) : night.maze;
    this.maze = maze;
    const n = (this.cells = maze.w * maze.h);
    this.chance = new Chance(night.seed);
    this.fitted = night.fitted ?? BARE;
    this.pace = (night.pace ?? 1) * PACE;
    this.lives = night.lives ?? 3;
    this.points = night.points ?? 0;
    this.chain = night.chain ?? 1;
    this.scentLife = [SCENT, sec(6), sec(4)][this.fitted.mulcher]!;
    this.long = Uint8Array.from({ length: n }, (_, c) => Number(isLawn(maze, c) && !maze.short[c]));
    this.laid = new Int8Array(n).fill(-1);
    this.cutAt = new Int32Array(n);
    this.scent = new Int32Array(n);
    this.wet = new Uint8Array(n);
    this.body = new Uint8Array(n);
    this.queue = new Int16Array(n);
    this.hogCame = new Int8Array(n);
    let all = 0;
    for (let c = 0; c < n; c++) if (this.long[c] && !maze.flowers[c]) all++;
    this.all = all;
    this.stones = maze.sheds.map((cell) => ({ cell, wait: 0, left: 0 }));
    this.balls = [...maze.balls];
    this.gateOpen = night.goal.kind !== "gate" || night.goal.share <= 0;
    for (let i = 0; i < (night.mowers ?? 1); i++) {
      const m = new Mower(maze.w, maze.starts[i] ?? maze.starts[0]!);
      m.bumper = this.fitted.bumper > 0;
      this.mowers.push(m);
      this.from.push(new Int16Array(n));
      this.fromCell.push(-1);
    }
    for (const { kind, cell } of maze.hunters) this.beasts.push(new Beast(maze.w, cell, n, kind));
    if (night.goal.kind === "great" && this.beasts[0]) {
      this.beasts[0].great = true;
      this.beasts[0].life = GREAT;
    }
    if (night.led && this.beasts[0]) this.beasts[0].led = true;
    this.hedgehog = maze.hedgehog < 0 ? null : new Hedgehog(maze.w, maze.hedgehog);
    this.posts = findPosts(maze);
    if (maze.dragon >= 0) this.layDragon(maze.dragon, 18);
    this.ways();
  }
  private layDragon(head: number, length: number): void {
    // Backwards along a way that does not cross itself.
    let c = head;
    while (this.dragon.length < length) {
      this.dragon.push(c);
      this.body[c] = 1;
      let to = -1;
      for (const d of [0, 1, 2, 3]) {
        const o = beside(this.maze, c, d);
        if (o < 0 || this.body[o] || !(this.maze.open[c]! & (1 << d)) || !isLawn(this.maze, o)) continue; // prettier-ignore
        if (this.maze.starts.includes(o) || this.maze.sheds.includes(o)) continue;
        to = o;
        break;
      }
      if (to < 0) break;
      c = to;
    }
    this.dragonLong = this.dragon.length;
  }
  say(what: What, x: number, y: number, n = 0, who = 0): void {
    if (this.eventCount >= EVENTS) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.x = x;
    e.y = y;
    e.n = n;
    e.who = who;
  }
  /** Is the way from `cell` towards `d` free for somebody on wheels? */
  free(cell: number, d: number): boolean {
    if (!(this.maze.open[cell]! & (1 << d))) return false;
    const o = beside(this.maze, cell, d);
    return o >= 0 && isLawn(this.maze, o) && !this.body[o];
  }
  /** For who hunts: herons wade. */
  opens(b: Beast, cell: number, d: number): boolean {
    if (!(this.maze.open[cell]! & (1 << d))) return false;
    const o = beside(this.maze, cell, d);
    return o >= 0 && !this.body[o] && (isLawn(this.maze, o) || (b.kind === "heron" && this.maze.ground[o] === Ground.pond)); // prettier-ignore
  }
  /** Seconds of the night that are left, Infinity when nothing presses. */
  get left(): number {
    return this.night.dawn ? this.night.dawn - this.tick / 60 : Infinity;
  }
  /** 0..1, how far the goal is. */
  get done(): number {
    const { goal } = this.night;
    switch (goal.kind) {
      case "balls":
        return 1 - this.balls.length / Math.max(1, this.maze.balls.length);
      case "hold":
        return this.mown / (this.all * goal.share);
      case "gate":
        return goal.share > 0 ? this.mown / (this.all * goal.share) : 0;
      case "great":
        return 1 - (this.beasts[0]?.life ?? 0) / GREAT;
      case "dragon":
        return (this.dragonLong - this.dragon.length) / Math.max(1, this.dragonLong - DRAGON.least);
      case "hedgehog":
        return Number(this.hedgehog?.safe ?? 1);
      default:
        return this.mown / this.all;
    }
  }
  /** Ways to the mowers, anew when they are in another cell. */
  private ways(): void {
    this.mowers.forEach((m, i) => {
      if (this.fromCell[i] === m.at) return;
      this.fromCell[i] = m.at;
      distances(this.maze, m.at, this.from[i]!, this.queue, true);
    });
  }

  step(): void {
    if (this.phase === "won" || this.phase === "lost") return;
    if (this.phase === "caught") {
      if (--this.wait <= 0) this.again();
      return;
    }
    if (this.phase === "ready") {
      // The night waits for the first touch.
      if (!this.mowers.some((m) => m.input.x || m.input.y)) return;
      this.phase = "ride";
    }
    this.tick++;
    this.weather();
    for (let i = 0; i < this.mowers.length; i++) this.ride(this.mowers[i]!, i);
    this.ways();
    if (!this.calm) {
      for (const b of this.beasts) {
        b.px = b.x;
        b.py = b.y;
        if (this.glow > 0 && !b.led) continue;
        think(this, b);
      }
      if (this.dragon.length > 0) this.crawl();
    }
    this.contacts();
    if (this.hedgehog) this.waddle(this.hedgehog);
    if (this.gap > 0 && --this.gap === 0 && this.chain > 1) {
      this.say("lost-chain", this.mowers[0]!.x, this.mowers[0]!.y, this.chain);
      this.chain = 1;
      this.row = 0;
    }
    if (this.phase === "ride") this.judge();
  }

  private weather(): void {
    const { maze, tick, night } = this;
    if (maze.sprinklers.length > 0) {
      this.wet.fill(0);
      maze.sprinklers.forEach((c, i) => {
        const at = this.sprinkler(i);
        if (at < 0) return;
        if (at === 0) this.say("water", c % maze.w, Math.floor(c / maze.w), i);
        const [sx, sy] = [c % maze.w, Math.floor(c / maze.w)];
        for (let y = sy - 1; y <= sy + 1; y++)
          for (let x = sx - 1; x <= sx + 1; x++) {
            if (x < 0 || y < 0 || x >= maze.w || y >= maze.h) continue;
            const o = y * maze.w + x;
            this.wet[o] = 1;
            // Water washes the track away.
            this.scent[o] = 0;
          }
      });
    }
    if (night.regrow) {
      const old = tick - sec(night.regrow);
      for (let c = 0; c < this.cells; c++)
        if (this.cutAt[c]! > 0 && this.cutAt[c]! < old && !this.long[c] && !this.near(c))
          this.grow(c);
    }
    if (this.glow > 0) this.glow--;
    if (night.rockets) {
      const at = tick % ROCKET.cycle;
      if (at === ROCKET.cycle - ROCKET.whistle) this.say("whistle", 0, 0);
      if (at === 0) {
        this.glow = ROCKET.glow;
        this.say("rocket", 0, 0, Math.floor(tick / ROCKET.cycle));
      }
    }
    for (const s of this.stones) {
      if (s.wait <= 0) continue;
      s.wait--;
      if (s.wait === 0 || s.left <= 0) {
        s.wait = 0;
        this.say("stone", s.cell % maze.w, Math.floor(s.cell / maze.w));
      }
    }
  }
  /** Steps since it was turned on, -1 while it rests. */
  sprinkler(i: number): number {
    const at = (this.tick + i * 251 + SPRINKLER.cycle - sec(3)) % SPRINKLER.cycle;
    return at < SPRINKLER.on ? at : -1;
  }
  private near(c: number): boolean {
    for (const m of this.mowers) if (m.cell === c || m.next === c) return true;
    return false;
  }
  private grow(c: number): void {
    this.long[c] = 1;
    this.cutAt[c] = 0;
    this.scent[c] = 0;
    if (!this.maze.flowers[c]) this.mown--;
    this.say("grow", c % this.maze.w, Math.floor(c / this.maze.w), c);
  }

  private ride(m: Mower, who: number): void {
    m.px = m.x;
    m.py = m.y;
    const { input, w } = m;
    const { fitted } = this;
    if (m.spared > 0) m.spared--;
    if (m.sharp > 0 && --m.sharp === 0) this.say("blunt", m.x, m.y, 0, who);
    m.up = input.button;
    const [ax, ay] = [Math.abs(input.x), Math.abs(input.y)];
    const asks = ax > 0.3 || ay > 0.3;
    if (asks) {
      m.want = ax > ay ? (input.x > 0 ? 0 : 2) : input.y > 0 ? 1 : 3;
      m.wished = MOWER.buffer;
    } else if (m.wished > 0 && --m.wished === 0) m.want = -1;
    if (m.dir < 0) {
      if (m.want >= 0 && this.enter(m, m.want, who)) {
        m.dir = m.face = m.want;
        m.still = 0;
      } else {
        m.speed *= 0.8;
        m.still++;
        // It does not like to idle.
        if (m.still >= (m.deep ? DEEP.coughs : sec(5.5))) {
          m.still = 0;
          m.exposed = DEEP.exposed;
          this.say("cough", m.x, m.y, 0, who);
          for (const b of this.beasts) this.call(b, m.at);
        }
      }
    } else if (m.want >= 0 && m.want !== m.dir) {
      if (m.want === back(m.dir)) {
        if (this.free(m.next, m.want)) {
          m.cell = m.next;
          m.t = 1 - m.t;
          m.dir = m.face = m.want;
          m.mowing = false;
        }
      } else if (m.t <= MOWER.late && this.enter(m, m.want, who)) this.turn(m, who);
      else if (m.t >= 1 - MOWER.early && this.free(m.next, m.want)) {
        this.arrive(m, who);
        m.t = 0;
        this.turn(m, who);
      }
    }
    if (m.dir >= 0) {
      const next = m.next;
      const tall = this.long[next] === 1 || (this.long[m.cell] === 1 && m.t < 0.5 && m.up);
      const edge = this.maze.edge[m.cell * 4 + m.dir];
      let to = tall || m.mowing ? (m.up ? MOWER.lifted : MOWER.long) * (1 + 0.07 * fitted.engine) : MOWER.short * (1 + 0.04 * fitted.tyres); // prettier-ignore
      const ease = [1, 0.5, 0.2][fitted.tyres]!;
      if (this.wet[next]) to *= 1 - (1 - MOWER.wet) * ease;
      if (edge === Edge.stairs) to *= 1 - (1 - MOWER.stairs) * ease;
      if (m.sharp > 0) to *= MOWER.sharp;
      m.speed += (to - m.speed) * 0.16;
      m.t += m.speed / 60;
      if (m.t >= 0.75 && !m.up) this.cut(m, next, who);
      if (m.t >= 1) {
        this.arrive(m, who);
        if (m.want >= 0 && m.want !== m.dir && this.enter(m, m.want, who)) this.turn(m, who);
        else if (!this.enter(m, m.dir, who) || (m.up && !asks)) {
          m.dir = -1;
          m.t = 0;
          this.say("stop", m.x, m.y, 0, who);
        }
      }
    }
    m.place();
    const next = m.next;
    const inside = m.dir < 0 ? this.long[m.cell] : this.long[next] || m.mowing || (this.long[m.cell] && m.t < 0.5); // prettier-ignore
    if (inside) m.cover = MOWER.cover;
    else if (m.cover > 0) m.cover--;
    const under = m.up && this.long[m.at] === 1 && this.long[next] === 1;
    if (m.exposed > 0) m.exposed--;
    m.watched = under && !m.deep && (m.exposed > 0 || this.watched(m));
    if (!under || m.exposed > 0) m.deep = false;
    else if (!m.deep && !m.watched) {
      m.deep = true;
      this.say("vanish", m.x, m.y, 0, who);
    }
    if (m.deep) this.hid++;
    const quiet = [1, 0.75, 0.5][fitted.silencer]!;
    m.noise = m.dir < 0 ? 0 : quiet * (m.up ? NOISE.lifted : m.mowing || this.long[next] ? NOISE.mowing : NOISE.riding); // prettier-ignore
    if (m.deep || this.wet[m.at]) m.noise = 0;
    if (m.turned > 0) m.turned--;
    // The whetstone.
    for (const s of this.stones)
      if (m.at === s.cell && s.wait === 0) {
        s.wait = BLADES.waits;
        s.left = BLADES.rests;
        m.sharp = BLADES.sharp + sec(2) * fitted.stone;
        this.say("sharp", m.x, m.y, 0, who);
      }
    const ball = this.balls.indexOf(m.at);
    if (ball >= 0) {
      this.balls.splice(ball, 1);
      this.points += POINTS.ball;
      this.say("ball", m.at % w, Math.floor(m.at / w), this.balls.length, who);
    }
  }
  /** Is somebody who is after it near enough to see where it dives in? */
  private watched(m: Mower): boolean {
    for (const b of this.beasts) {
      if (b.ball > 0 || b.kind === "mole" || !(b.led || b.hurry || b.mode === Mode.hunt || (b.kind === "boar" && b.mode === Mode.ready))) continue; // prettier-ignore
      if ((b.x - m.x) * (b.x - m.x) + (b.y - m.y) * (b.y - m.y) < DEEP.near * DEEP.near)
        return true;
    }
    return false;
  }
  /** Goes past somebody who has vanished. Only the mole feels them, and a boar at full speed runs over everything. */
  private passes(b: Beast, m: Mower): boolean {
    return m.deep && !b.led && !b.hurry && b.kind !== "mole";
  }
  /** May it go there? A dragon in the way is clipped, if the blades are sharp. */
  private enter(m: Mower, d: number, who: number): boolean {
    if (this.free(m.cell, d)) return true;
    const o = beside(this.maze, m.cell, d);
    if (
      o >= 0 &&
      this.body[o] &&
      m.sharp > 0 &&
      this.maze.open[m.cell]! & (1 << d) &&
      this.dragonStunned === 0
    )
      // prettier-ignore
      this.cutDragon(o, m, who);
    return false;
  }
  private turn(m: Mower, who: number): void {
    m.dir = m.face = m.want;
    m.turned = 12;
    m.mowing = false;
    this.say("turn", m.x, m.y, m.dir, who);
  }
  private arrive(m: Mower, who: number): void {
    const { next } = m;
    if (!m.up) this.cut(m, next, who);
    m.cell = next;
    m.t = Math.max(0, m.t - 1);
    m.mowing = false;
    if (!m.up && !this.wet[next]) this.scent[next] = this.tick;
    this.laid[next] = m.up && this.long[next] ? this.laid[next]! : m.dir;
  }
  private cut(m: Mower, c: number, who: number): void {
    if (!this.long[c]) return;
    this.long[c] = 0;
    m.mowing = true;
    this.cutAt[c] = this.tick;
    this.laid[c] = m.dir;
    const [x, y] = [c % this.maze.w, Math.floor(c / this.maze.w)];
    if (this.maze.flowers[c]) {
      this.flowersLost++;
      this.points = Math.max(0, this.points + POINTS.flower);
      this.say("flower", x, y, this.flowersLost, who);
      return;
    }
    this.mown++;
    this.gap = POINTS.holds;
    if (++this.row % POINTS.link === 0 && this.chain < POINTS.most) this.say("chain", x, y, ++this.chain, who); // prettier-ignore
    this.best = Math.max(this.best, this.chain);
    this.points += POINTS.cell * this.chain;
    this.say("cut", x, y, POINTS.cell * this.chain, who);
    for (const s of this.stones) s.left--;
  }

  /** Lets an animal look for somebody at `cell`. */
  call(b: Beast, cell: number): void {
    b.alarm = sec(4);
    b.target = cell;
  }
  private contacts(): void {
    for (let i = 0; i < this.mowers.length; i++) {
      const m = this.mowers[i]!;
      for (let k = 0; k < this.beasts.length; k++) {
        const b = this.beasts[k]!;
        const far = Math.sqrt((b.x - m.x) * (b.x - m.x) + (b.y - m.y) * (b.y - m.y));
        if (!b.solid) {
          b.close = 9;
          continue;
        }
        if (far < TOUCH) {
          if (m.sharp > 0) this.clip(b, k, m, i);
          else if (this.passes(b, m)) {
            if (b.mode === Mode.hunt) lose(this, b);
            if (b.close < 0) continue;
            b.close = -1;
            this.nears++;
            this.points += POINTS.near * this.chain;
            this.say("pass", m.x, m.y, POINTS.near * this.chain, i);
          } else if (m.spared === 0 && b.mode !== Mode.rest) {
            this.catch(m, i);
            return;
          }
        } else if (m.spared === 0) {
          // Got away: only one who was after somebody counts.
          if (far < NEAR && (b.mode === Mode.hunt || b.hurry)) b.close = Math.min(b.close, far);
          else if (far > NEAR + 0.35 && b.close < NEAR) {
            const past = b.close < 0;
            b.close = 9;
            if (past) continue;
            this.nears++;
            this.points += POINTS.near * this.chain;
            this.say("near", m.x, m.y, POINTS.near * this.chain, i);
          }
        }
      }
      if (this.dragon.length > 0 && this.dragonStunned === 0 && m.spared === 0) {
        const [hx, hy] = this.dragonHead();
        const far = Math.sqrt((hx - m.x) * (hx - m.x) + (hy - m.y) * (hy - m.y));
        if (far < TOUCH + 0.12) {
          this.catch(m, i);
          return;
        }
      }
    }
  }
  private clip(b: Beast, k: number, m: Mower, who: number): void {
    m.sharp = Math.max(1, m.sharp - BLADES.clip);
    this.clips++;
    const worth = POINTS.clip * this.chain;
    this.points += worth;
    b.life--;
    b.dir = -1;
    if (b.t > 0.5) b.cell = b.next;
    b.t = 0;
    b.nose = b.alarm = 0;
    b.close = 9;
    b.hurry = false;
    b.mode = Mode.rest;
    b.wait = BLADES.wakes;
    b.wayTo = -1;
    // A great one gets smaller and is away for a moment only.
    b.ball = b.great ? (b.life > 0 ? sec(4) : 1e9) : BLADES.ball;
    if (!b.great) b.life = 1;
    this.say("clip", b.x, b.y, worth, k);
    void who;
  }
  private catch(m: Mower, who: number): void {
    if (m.bumper) {
      m.bumper = false;
      m.spared = MOWER.spared;
      this.say("bump", m.x, m.y, 0, who);
      return;
    }
    this.catches++;
    this.chain = 1;
    this.row = this.gap = 0;
    this.phase = "caught";
    this.wait = sec(1.7);
    this.say("caught", m.x, m.y, this.lives - this.catches, who);
  }
  /** After a catch: everybody back to their places, the grass stays as it is. */
  private again(): void {
    if (this.catches >= this.lives) {
      this.phase = "lost";
      this.say("lost", 0, 0);
      return;
    }
    this.mowers.forEach((m, i) => {
      m.stand(this.maze.starts[i] ?? this.maze.starts[0]!);
      m.sharp = m.cover = m.speed = 0;
      m.want = -1;
      m.mowing = m.deep = m.watched = false;
      m.still = m.exposed = 0;
      m.spared = MOWER.spared;
    });
    for (const b of this.beasts) {
      if (b.ball > 1e6) continue;
      b.stand(b.home);
      b.mode = Mode.rest;
      b.wait = sec(1);
      b.ball = b.alarm = b.nose = b.blank = 0;
      b.wayTo = b.goal = -1;
      b.hurry = false;
      b.sprint = 0;
      b.close = 9;
    }
    // The smell of the last try is gone.
    this.scent.fill(0);
    this.dragonStunned = DRAGON.stunned;
    this.phase = "ready";
    this.say("back", this.mowers[0]!.x, this.mowers[0]!.y);
  }

  /** Where the dragon's head is: always the same pair, filled again. */
  private readonly head: [number, number] = [0, 0];
  dragonHead(): readonly [number, number] {
    const a = this.dragon[0]!;
    const b = this.dragon[1] ?? a;
    const { w } = this.maze;
    // It comes from the second cell into the first.
    this.head[0] = (b % w) + ((a % w) - (b % w)) * this.dragonT;
    this.head[1] = Math.floor(b / w) + (Math.floor(a / w) - Math.floor(b / w)) * this.dragonT;
    return this.head;
  }
  /** The dragon crawls: its body is a wall that goes with it, and where it has lain the grass is long again. */
  private crawl(): void {
    if (this.glow > 0) return;
    if (this.dragonStunned > 0) {
      this.dragonStunned--;
      return;
    }
    const share = 1 - this.dragon.length / this.dragonLong;
    this.dragonT += ((DRAGON.speed + (DRAGON.angry - DRAGON.speed) * share) * this.pace) / 60;
    if (this.dragonT < 1) return;
    const { maze, dragon } = this;
    const head = dragon[0]!;
    let [best, worth] = [-1, -1e9];
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, head, d);
      if (o < 0 || !(maze.open[head]! & (1 << d)) || !isLawn(maze, o) || this.body[o] || maze.sheds.includes(o)) continue; // prettier-ignore
      // It wants the nearest mower, but it is not very good at it; and it keeps away from its own coils.
      let room = 0;
      for (let e = 0; e < 4; e++) {
        const p = beside(maze, o, e);
        if (p >= 0 && !this.body[p] && maze.open[o]! & (1 << e)) room++;
      }
      let near = 99;
      this.mowers.forEach((m, i) => (near = Math.min(near, m.hidden ? 12 : this.from[i]![o]!)));
      const v = -near + room * 1.3 + this.chance.next() * 5;
      if (v > worth) [best, worth] = [o, v];
    }
    if (best < 0) {
      // Caught in its own coils: its tail becomes the head.
      dragon.reverse();
      this.dragonT = 1;
      this.dragonStunned = 30;
      return;
    }
    this.dragonT = 0;
    dragon.unshift(best);
    this.body[best] = 1;
    const tail = dragon.pop()!;
    this.body[tail] = 0;
    if (!maze.short[tail] && !this.long[tail]) this.grow(tail);
  }
  private cutDragon(cell: number, m: Mower, who: number): void {
    const at = this.dragon.indexOf(cell);
    const keep = Math.max(DRAGON.least, Math.min(at, this.dragon.length - DRAGON.clip));
    const fallen = this.dragon.length - keep;
    while (this.dragon.length > keep) {
      const c = this.dragon.pop()!;
      this.body[c] = 0;
      this.say("segment", c % this.maze.w, Math.floor(c / this.maze.w), c);
    }
    m.sharp = Math.max(1, m.sharp - BLADES.clip * 1.5);
    this.clips++;
    this.points += POINTS.clip * fallen * this.chain;
    this.dragonStunned = DRAGON.stunned;
    this.say("roar", m.x, m.y, fallen, who);
  }

  private waddle(h: Hedgehog): void {
    h.px = h.x;
    h.py = h.y;
    if (h.safe) return;
    if (!h.awake) {
      for (const m of this.mowers)
        if (Math.abs(m.x - h.x) + Math.abs(m.y - h.y) < 1.3) {
          h.awake = true;
          this.say("wake", h.x, h.y);
        }
      return;
    }
    if (h.curled > 0) {
      h.curled--;
      return;
    }
    for (const b of this.beasts)
      if (b.solid && Math.abs(b.x - h.x) + Math.abs(b.y - h.y) < 1.1) {
        h.curled = sec(1.6);
        this.say("curl", h.x, h.y);
        return;
      }
    if (h.dir < 0) {
      h.dir = this.hogWay(h);
      if (h.dir < 0) return;
      h.face = h.dir;
    }
    h.t += 1.45 / 60;
    if (h.t >= 1) {
      h.cell = h.next;
      h.t = 0;
      h.dir = -1;
      if (this.maze.gates.includes(h.cell)) {
        h.safe = true;
        this.say("home", h.x, h.y);
      }
    }
    h.place();
  }
  /** Over short grass only: home if there is a way, else as near to the first mower as it gets. */
  private hogWay(h: Hedgehog): number {
    const { maze, queue } = this;
    const came = this.hogCame;
    came.fill(-1);
    came[h.cell] = 4;
    queue[0] = h.cell;
    let [head, tail] = [0, 1];
    let [best, near] = [h.cell, 1e9];
    const m = this.mowers[0]!;
    while (head < tail) {
      const c = queue[head++]!;
      const d2 = Math.abs((c % maze.w) - m.x) + Math.abs(Math.floor(c / maze.w) - m.y);
      if (maze.gates.includes(c)) {
        best = c;
        break;
      }
      if (d2 < near) [best, near] = [c, d2];
      for (let d = 0; d < 4; d++) {
        const o = beside(maze, c, d);
        if (o < 0 || came[o]! >= 0 || this.long[o] || !this.free(c, d)) continue;
        came[o] = d;
        queue[tail++] = o;
      }
    }
    // Not into the mower: it keeps a step behind.
    if (!maze.gates.includes(best) && near < 1.2) return -1;
    let way = -1;
    for (let c = best; c !== h.cell; c = beside(maze, c, back(came[c]!))) way = came[c]!;
    return way;
  }
  private readonly hogCame: Int8Array;

  /** A hedge goes down between two cells. */
  breakHedge(cell: number, d: number): void {
    setEdge(this.maze, cell, d, Edge.open);
    this.changes++;
    this.breaks++;
    this.fromCell.fill(-1);
  }
  private judge(): void {
    const { goal } = this.night;
    let won = false;
    switch (goal.kind) {
      case "mow":
        won = this.mown >= this.all;
        break;
      case "picture":
        won = this.mown >= this.all;
        if (this.flowersLost > goal.spare) return this.end(false);
        break;
      case "balls":
        won = this.balls.length === 0;
        break;
      case "hold":
        won = this.mown >= Math.ceil(this.all * goal.share);
        break;
      case "gate":
        if (!this.gateOpen && this.mown >= Math.ceil(this.all * goal.share)) {
          this.gateOpen = true;
          const g = this.maze.gates[0]!;
          this.say("gate", g % this.maze.w, Math.floor(g / this.maze.w));
        }
        won = this.gateOpen && this.mowers.some((m) => this.maze.gates.includes(m.at));
        break;
      case "hedgehog":
        won = this.hedgehog!.safe;
        break;
      case "great":
        won = this.beasts[0]!.life <= 0;
        break;
      case "dragon":
        won = this.dragon.length <= DRAGON.least;
    }
    if (won) this.end(true);
    else if (this.left <= 0) this.end(false);
  }
  private end(won: boolean): void {
    this.phase = won ? "won" : "lost";
    this.say(won ? "won" : "lost", this.mowers[0]!.x, this.mowers[0]!.y);
  }
}

/** Corners from which a heron sees far: the best of each neighbourhood. */
export function findPosts(maze: Maze): number[] {
  const worth = Array.from({ length: maze.w * maze.h }, (_, cell) => {
    if (!isLawn(maze, cell) || maze.starts.includes(cell) || maze.sheds.includes(cell)) return 0;
    let [sum, ways] = [0, 0];
    for (let d = 0; d < 4; d++) {
      let c = cell;
      let run = 0;
      while (maze.open[c]! & (1 << d) && run < 14) {
        const o = beside(maze, c, d);
        if (o < 0 || maze.ground[o] === Ground.none) break;
        c = o;
        run++;
      }
      if (run > 0) ways++;
      sum += run;
    }
    return ways >= 2 ? sum + ways : 0;
  });
  const order = worth.map((v, c) => ({ v, c })).filter(({ v }) => v > 0).toSorted((a, b) => b.v - a.v || a.c - b.c); // prettier-ignore
  const out: number[] = [];
  for (const { c } of order) {
    const [x, y] = [c % maze.w, Math.floor(c / maze.w)];
    if (out.some((o) => Math.abs((o % maze.w) - x) + Math.abs(Math.floor(o / maze.w) - y) < 5)) continue; // prettier-ignore
    out.push(c);
    if (out.length === 6) break;
  }
  return out;
}
