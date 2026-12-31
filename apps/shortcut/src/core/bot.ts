/**
 * A player that is a program, by the real rules: it only steers and lifts the blades. It proves that a garden can be done, and by how much
 * hiding helps: `hides: false` plays as well as it can as if long grass were only slow.
 */
import { Mode, type Mower } from "./beast";
import { back, beside, Edge } from "./maze";
import { DEEP, HUNTERS, MOWER, sec } from "./tuning";
import type { World } from "./world";

export interface Habit {
  hides?: boolean;
  /** Which mower. */
  who?: number;
}
/** Seconds that are kept between the mower and whoever is after it. */
const MARGIN = 0.55;
/** It vanishes when somebody could be with it in so many seconds. */
const PRESSED = 1;
/** By so much it has to be there first. */
const LEAD = 0.6;
/** Hidden it stays while anybody is nearer than this, in cells. */
const STAY = 2.2;

export class Bot {
  private readonly mine: Float32Array;
  private readonly theirs: Float32Array;
  private readonly from: Int8Array;
  private readonly heap: number[] = [];
  private readonly far: Float32Array;
  private cell = -1;
  private dir = -1;
  private plan = -1;
  /** Where it is about to vanish. */
  private dive = -1;
  private lift = false;
  private age = 0;
  constructor(
    private readonly world: World,
    private readonly habit: Habit = {},
  ) {
    const n = world.cells;
    this.mine = new Float32Array(n);
    this.theirs = new Float32Array(n);
    this.far = new Float32Array(n);
    this.from = new Int8Array(n);
  }
  /** Seconds from cell to cell for whoever goes `short` and `long` cells a second. */
  private flood(
    out: Float32Array,
    starts: readonly (readonly [number, number])[],
    short: number,
    long: number,
    open: (cell: number, d: number) => boolean,
    may: (cell: number, at: number) => boolean,
    from?: Int8Array,
  ): void {
    const { maze, long: tall } = this.world;
    const { heap } = this;
    heap.length = 0;
    for (const [c, at] of starts) {
      if (at >= out[c]!) continue;
      out[c] = at;
      heap.push(c);
    }
    while (heap.length > 0) {
      // Few cells: looking through them all is quick enough.
      let k = 0;
      for (let i = 1; i < heap.length; i++) if (out[heap[i]!]! < out[heap[k]!]!) k = i;
      const c = heap[k]!;
      heap[k] = heap[heap.length - 1]!;
      heap.pop();
      for (let d = 0; d < 4; d++) {
        if (!open(c, d)) continue;
        const o = beside(maze, c, d);
        let cost = 1 / (tall[o] ? long : short);
        if (maze.edge[c * 4 + d] === Edge.stairs) cost /= MOWER.stairs;
        if (this.world.wet[o]) cost /= MOWER.wet;
        const at = out[c]! + cost;
        if (at >= out[o]! || !may(o, at)) continue;
        if (from) from[o] = d;
        if (!Number.isFinite(out[o]!)) heap.push(o);
        out[o] = at;
      }
    }
  }
  /** Does this animal know where the mower is, or will it in a moment? */
  private danger(m: Mower, i: number): number {
    const { world } = this;
    const b = world.beasts[i]!;
    if (b.ball > 60 || b.kind === "mole") return -1;
    const after = b.mode === Mode.hunt || b.hurry || b.alarm > 0 || b.mode === Mode.ready && b.kind === "boar"; // prettier-ignore
    if (m.deep && !after) return 3;
    return after ? 0 : 0.5;
  }
  private choose(m: Mower): void {
    const { world, mine, theirs, from } = this;
    const { maze, long } = world;
    const n = world.cells;
    const hides = this.habit.hides !== false;
    const at = m.dir >= 0 ? m.next : m.cell;
    const rest = m.dir >= 0 ? (1 - m.t) / Math.max(1.2, m.speed) : 0;
    this.lift = false;
    theirs.fill(Infinity);
    this.far.fill(Infinity);
    const sharp = m.sharp > sec(1.2);
    if (!sharp)
      world.beasts.forEach((b, i) => {
        const wait = this.danger(m, i);
        if (wait < 0) return;
        const s = HUNTERS[b.kind];
        this.flood(theirs, [[b.at, wait + (b.ball + (b.mode === Mode.rest ? b.wait : 0)) / 60]], Math.max(b.kind === "boar" ? 3.3 : 0, wait ? s.short : Math.min(s.haste, 4.2)) * world.pace, s.long * 1.1 * world.pace, (c, d) => world.opens(b, c, d), () => true); // prettier-ignore
      });
    const blocked = (c: number): boolean => {
      // Where the ground trembles, and right before the dragon.
      for (const b of world.beasts)
        if (b.kind === "mole" && b.ball === 0 && b.cell === c && !sharp && (b.mode === Mode.ready || b.mode === Mode.look)) return true; // prettier-ignore
      if (world.dragon.length > 0 && !sharp) {
        const h = world.dragon[0]!;
        const d = Math.abs((h % maze.w) - (c % maze.w)) + Math.abs(Math.floor(h / maze.w) - Math.floor(c / maze.w)); // prettier-ignore
        if (d < 4) return true;
      }
      return false;
    };
    const flows = (margin: number): void => {
      mine.fill(Infinity);
      from.fill(-1);
      this.flood(mine, [[at, rest]], MOWER.short * 0.97, MOWER.long, (c, d) => world.free(c, d), (c, t) => t + margin < theirs[c]! && !blocked(c), from); // prettier-ignore
    };
    flows(MARGIN);
    const { goal } = world.night;
    let [best, worth] = [-1, -1e9];
    const near = (c: number): number => (!Number.isFinite(theirs[c]) ? 6 : Math.min(6, theirs[c]! - mine[c]!)); // prettier-ignore
    const free = world.stones.filter((s) => s.wait === 0).map((s) => s.cell);
    let pressed = 9;
    for (let d = -1; d < 4; d++) {
      const o = d < 0 ? at : world.free(at, d) ? beside(maze, at, d) : -1;
      if (o >= 0) pressed = Math.min(pressed, theirs[o]!);
    }
    if (hides && !sharp && goal.kind !== "dragon" && this.vanish(m, at, pressed)) return;
    for (let c = 0; c < n; c++) {
      if (!Number.isFinite(mine[c]!) || c === at) continue;
      let v = -mine[c]! * 1.4 + near(c) * 0.5;
      let wants = false;
      const flower = maze.flowers[c] === 1;
      if (goal.kind === "gate" && world.gateOpen) wants = maze.gates.includes(c);
      else if (goal.kind === "balls") {
        wants = world.balls.includes(c);
      } else if (goal.kind === "hedgehog") {
        const h = world.hedgehog!;
        if (!h.awake) wants = c === h.cell;
        else {
          // A way for him: long cells on the straight way from him to his home.
          wants = long[c] === 1 && this.onWay(h.cell, c);
          v += wants ? 2 : 0;
        }
      } else if (goal.kind === "dragon" || goal.kind === "great") {
        if (sharp) {
          if (goal.kind === "dragon") {
            for (let d = 0; d < 4; d++) {
              const o = beside(maze, c, d);
              const k = o >= 0 && maze.open[c]! & (1 << d) ? world.dragon.indexOf(o) : -1;
              if (k > 2) [wants, v] = [true, v + 3 - k * 0.12];
            }
          } else {
            const b = world.beasts[0]!;
            wants = b.at === c && b.ball === 0;
            if (b.kind === "mole") wants = false;
          }
        } else {
          wants = free.includes(c);
          if (goal.kind === "great" && world.beasts[0]!.kind === "mole") {
            // He needs a few places to come up: near the stone they stay.
            if (long[c] && free.length === 0) wants = true;
          } else if (free.length === 0) wants = long[c] === 1;
          // Close to him, or the blades are blunt before one is there.
          if (wants && goal.kind === "great" && free.includes(c)) v += 2;
        }
      } else wants = long[c] === 1 && !flower;
      if (goal.kind === "gate" && !world.gateOpen) wants = long[c] === 1;
      if (goal.kind === "hold") v += long[c] ? 0 : -1;
      if (free.includes(c) && pressed < 2.4 && !sharp && mine[c]! < 3) {
        wants = true;
        v += 4;
      }
      if (!wants) continue;
      if (long[c] && goal.kind !== "dragon") {
        // What is left alone in a corner is dear later on.
        let lone = 0;
        for (let d = 0; d < 4; d++) {
          const o = maze.open[c]! & (1 << d) ? beside(maze, c, d) : -1;
          if (o >= 0 && long[o] && !maze.flowers[o]) lone++;
        }
        v += lone <= 1 ? 0.9 : 0;
      }
      // Two that are equally near must not pull it to and fro.
      if (c === this.plan) v += 1.3;
      if (v > worth) [best, worth] = [c, v];
    }
    if (best < 0 || (pressed < 0.9 && worth < 4)) best = this.escape(m, at, hides, flows, best);
    if (goal.kind === "great" && sharp && world.beasts[0]!.kind === "mole") best = this.wait(at);
    this.plan = best;
    let way = -1;
    if (best >= 0 && best !== at)
      for (let c = best, i = 0; c !== at && i < n; i++) {
        way = from[c]!;
        c = beside(maze, c, back(way));
      }
    if (way < 0 && best !== at) {
      // Nothing is safe: the least bad.
      let most = -1;
      for (let d = 0; d < 4; d++) {
        if (!world.free(at, d)) continue;
        const v = theirs[beside(maze, at, d)]! - (long[beside(maze, at, d)] ? 0.3 : 0);
        if (v > most) [way, most] = [d, v];
      }
    }
    // What it has begun it finishes, or two cells pull it to and fro.
    if (m.dir >= 0 && way === back(m.dir) && long[at] && m.t < 0.8 && theirs[at]! > rest + 1.2)
      way = -1;
    this.dir = way;
    if (best === at && (goal.kind === "great" || (hides && pressed < 2 && long[at]))) {
      // Blades up and nobody steers: it stands.
      this.dir = -1;
      this.lift = true;
      return;
    }
    // Flowers stay, and nobody hears or smells one with the blades up.
    const to = way >= 0 ? beside(maze, at, way) : at;
    const next = m.next;
    const guard = (c: number): boolean => maze.flowers[c] === 1 && long[c] === 1 && (goal.kind === "picture"); // prettier-ignore
    if (guard(next) || (guard(to) && m.t > 0.7)) this.lift = true;
  }
  /**
   * Blades up in grass that stands, before whoever hunts is near enough to see it. Hidden it waits, or creeps on through the grass, and comes
   * out when nobody is about. True: that is what it does now.
   */
  private vanish(m: Mower, at: number, pressed: number): boolean {
    const { world, mine, theirs, from } = this;
    const { maze, long } = world;
    let [hunted, near] = [false, 99];
    for (const b of world.beasts) {
      if (b.ball > 0) continue;
      const far = Math.abs(b.x - m.x) + Math.abs(b.y - m.y);
      if (b.kind === "mole") {
        // It feels where one is.
        if (b.mode === Mode.ready && far < 1.5) return false;
        continue;
      }
      if (b.mode === Mode.hunt || b.hurry || b.alarm > 0) hunted ||= far < 7;
      near = Math.min(near, far);
    }
    this.lift = true;
    // Where grass grows again, or the gate stands open, waiting is dear.
    const dear =
      world.night.goal.kind === "hold" || (world.night.goal.kind === "gate" && world.gateOpen);
    const stay = dear ? 1.6 : STAY;
    if (m.deep && near < (hunted ? stay + (dear ? 0.5 : 1.5) : stay)) {
      if (m.still < sec(near < 2.4 ? 8.5 : 4)) {
        this.plan = at;
        this.dir = -1;
        return true;
      }
      // Before the engine coughs: on to the next patch, away from whoever stands there.
      let [way, most] = [-1, -1];
      for (let d = 0; d < 4; d++) {
        const o = world.free(at, d) ? beside(maze, at, d) : -1;
        if (o < 0 || !long[o]) continue;
        const [ox, oy] = [o % maze.w, Math.floor(o / maze.w)];
        let v = 9;
        for (const b of world.beasts) if (b.ball === 0) v = Math.min(v, Math.abs(b.x - ox) + Math.abs(b.y - oy)); // prettier-ignore
        if (v > most) [way, most] = [d, v];
      }
      if (way >= 0) {
        this.plan = at;
        this.dir = way;
        return true;
      }
    }
    this.lift = false;
    const { dive } = this;
    this.dive = -1;
    if (
      m.deep ||
      m.exposed > 0 ||
      !hunted ||
      (m.watched && near < DEEP.near) ||
      (pressed > PRESSED && dive < 0)
    )
      return false;
    let [best, worth] = [-1, -1e9];
    for (let c = 0; c < world.cells; c++) {
      if (!long[c] || !Number.isFinite(mine[c]!) || mine[c]! > 2) continue;
      if (world.beasts.some((b) => b.kind === "mole" && b.goal === c)) continue;
      const lead = Math.min(2.5, theirs[c]! - mine[c]!);
      if (lead < (c === dive ? 0.3 : LEAD)) continue;
      // A patch with more beside it: from there it can creep on.
      let more = 0;
      for (let d = 0; d < 4; d++) if (world.free(c, d) && long[beside(maze, c, d)]) more++;
      const v = lead - mine[c]! + more * 0.35 + (c === dive ? 3 : 0);
      if (v > worth) [best, worth] = [c, v];
    }
    if (best < 0) return false;
    this.plan = this.dive = best;
    this.lift = m.next === best || best === at;
    this.dir = -1;
    for (let c = best, i = 0; c !== at && i < world.cells; i++) {
      this.dir = from[c]!;
      c = beside(maze, c, back(this.dir));
    }
    return true;
  }
  private escape(
    m: Mower,
    at: number,
    hides: boolean,
    flows: (margin: number) => void,
    kept: number,
  ): number {
    // prettier-ignore
    const { world, mine, theirs } = this;
    const { maze, long } = world;
    flows(0.12);
    let [best, worth] = [kept, -1e9];
    for (let c = 0; c < world.cells; c++) {
      if (!Number.isFinite(mine[c]!)) continue;
      const slack = Math.min(5, theirs[c]! - mine[c]!);
      let ways = 0;
      for (let d = 0; d < 4; d++) if (world.free(c, d)) ways++;
      let v = slack + ways * 0.25 - mine[c]! * 0.12 - (c === at ? 1.5 : 0);
      if (world.stones.some((s) => s.cell === c && s.wait === 0)) v += 5;
      if (maze.flowers[c] && long[c]) v -= 1;
      if (c === this.plan) v += 0.6;
      if (v > worth) [best, worth] = [c, v];
    }
    void m;
    return best;
  }
  /** Beside the place where the mole comes up, and in when he is there. */
  private wait(at: number): number {
    const { world, mine } = this;
    const { maze, long } = world;
    const b = world.beasts[0]!;
    if (b.ball > 0) return at;
    if (b.mode === Mode.look) return b.cell;
    let [best, worth] = [at, -1e9];
    for (let c = 0; c < world.cells; c++) {
      if (!Number.isFinite(mine[c]!) || c === b.cell) continue;
      let v = -mine[c]!;
      if (b.mode === Mode.ready) {
        const o = [0, 1, 2, 3].some((d) => beside(maze, c, d) === b.cell && world.free(c, d));
        v += o ? 9 : 0;
      } else {
        // Short here, long a little further on.
        for (let o = 0; o < world.cells; o++)
          if (long[o] && Math.abs((o % maze.w) - (c % maze.w)) + Math.abs(Math.floor(o / maze.w) - Math.floor(c / maze.w)) === 2) v += 1; // prettier-ignore
        if (long[c]) v -= 3;
      }
      if (v > worth) [best, worth] = [c, v];
    }
    return best;
  }
  /** Is this cell on a shortest way from the hedgehog to his home? */
  private onWay(from: number, c: number): boolean {
    const { world } = this;
    const { maze } = world;
    if (this.homeFor !== world.changes || this.hogFrom !== from) {
      this.homeFor = world.changes;
      this.hogFrom = from;
      const n = world.cells;
      this.road = new Uint8Array(n);
      // Short cells cost next to nothing: what is mown is used.
      const cost = new Float32Array(n).fill(Infinity);
      const came = new Int16Array(n).fill(-1);
      cost[from] = 0;
      const wait = [from];
      while (wait.length > 0) {
        let k = 0;
        for (let i = 1; i < wait.length; i++) if (cost[wait[i]!]! < cost[wait[k]!]!) k = i;
        const a = wait.splice(k, 1)[0]!;
        for (let d = 0; d < 4; d++) {
          if (!world.free(a, d)) continue;
          const o = beside(maze, a, d);
          const v = cost[a]! + (world.long[o] ? 1 : 0.15);
          if (v >= cost[o]!) continue;
          cost[o] = v;
          came[o] = a;
          wait.push(o);
        }
      }
      for (let a = maze.gates[0]!; a >= 0; a = came[a]!) this.road[a] = 1;
    }
    return this.road[c] === 1;
  }
  private homeFor = -1;
  private hogFrom = -1;
  private road = new Uint8Array(0);

  /** Before each step of the world. */
  think(): void {
    const { world } = this;
    const m = world.mowers[this.habit.who ?? 0]!;
    if (world.phase === "ready") {
      this.cell = -1;
      for (let d = 0; d < 4; d++) if (world.free(m.cell, d)) this.dir = d;
    }
    const key = m.dir < 0 ? m.cell : m.next * 8 + m.dir + 1024;
    if (key !== this.cell || ++this.age > 7) {
      this.cell = key;
      this.age = 0;
      this.choose(m);
    }
    const { input } = m;
    input.x = this.dir === 0 ? 1 : this.dir === 2 ? -1 : 0;
    input.y = this.dir === 1 ? 1 : this.dir === 3 ? -1 : 0;
    // Turns in the middle of a cell only where the plan says so; a corner is asked for late enough.
    if (m.dir >= 0 && this.dir >= 0 && this.dir !== m.dir && this.dir !== back(m.dir) && m.t < 0.6) input.x = input.y = 0; // prettier-ignore
    input.button = this.lift;
  }
}
/** Plays a night to its end. The steps that it took. */
export function playOut(world: World, habit: Habit = {}, most = 60 * 300): number {
  const bot = new Bot(world, habit);
  for (let i = 0; i < most; i++) {
    if (world.phase === "won" || world.phase === "lost") return i;
    bot.think();
    world.step();
    world.eventCount = 0;
  }
  return most;
}
