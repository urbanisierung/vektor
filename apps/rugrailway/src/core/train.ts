/** A train on the track. It knows the stretches under it, so its wagons go exactly where the engine went. */
import { type Edge, type Link, locate, type Network, type Place, place } from "./network";

interface Leg {
  edge: Edge;
  /** Against the edge's own direction. */
  back: boolean;
}
/** From the front of the train to the middle of each body. */
export const BODIES = [0.95, 2.75, 4.35] as const;
const LENGTH = 5.2;
const SPEED = 3.6;
/** The very small snail is a delicate passenger. */
const CREEP = 0.8;
const PULL = 2.6;

export type Halt = "none" | "end" | "board" | "meet" | "sleep";

export class Train {
  /** From the tail to the front. */
  private way: Leg[] = [];
  /** Distance of the front from the start of `way`. */
  private front = 0;
  /** -1: it backs up. */
  heading: 1 | -1 = 1;
  speed = 0;
  halt: Halt = "none";
  /** Seconds in this halt. */
  waited = 0;
  slow = false;
  /** How often another train has stood in its way. */
  blocked = 0;
  /** Whole distance gone, for wheels and sound. */
  gone = 0;
  readonly bodies: readonly Place[];

  constructor(
    readonly net: Network,
    /** Engine and wagons. */
    readonly count = 3,
  ) {
    this.bodies = BODIES.slice(0, count).map(place);
  }
  get length(): number {
    return LENGTH - (BODIES.length - this.count) * 1.6;
  }
  get placed(): boolean {
    return this.way.length > 0;
  }

  /** Stands on an edge with its front `s` from the edge's start, as far as it fits. */
  put(edge: Edge, s: number, back = false): void {
    this.way = [{ edge, back }];
    this.front = back ? edge.length - s : s;
    this.front = Math.min(edge.length, Math.max(this.front, Math.min(this.length, edge.length)));
    this.heading = 1;
    this.speed = 0;
    this.halt = "none";
    this.waited = 0;
    this.reach();
    this.settle();
  }

  onSplit(old: Edge, first: Edge, second: Edge): void {
    this.way = this.way.flatMap((leg): Leg[] => {
      if (leg.edge !== old) return [leg];
      const both = [
        { edge: first, back: leg.back },
        { edge: second, back: leg.back },
      ];
      return leg.back ? both.toReversed() : both;
    });
    this.trim();
  }
  on(edge: Edge): boolean {
    return this.way.some((leg) => leg.edge === edge);
  }

  private get total(): number {
    let l = 0;
    for (const { edge } of this.way) l += edge.length;
    return l;
  }
  /** Leaves out what lies behind. What lies ahead has been chosen already and stays. */
  private trim(): void {
    if (this.heading > 0)
      while (this.way.length > 1 && this.front - this.length > this.way[0]!.edge.length) {
        this.front -= this.way[0]!.edge.length;
        this.way.shift();
      }
    else
      while (this.way.length > 1 && this.total - this.way.at(-1)!.edge.length > this.front)
        this.way.pop();
  }
  /** The next stretch at the front or the tail, or false at an end. `turn`: a switch moves on. */
  private extend(ahead: boolean, turn: boolean): boolean {
    const leg = ahead ? this.way.at(-1)! : this.way[0]!;
    const end = (leg.back === ahead ? 0 : 1) as 0 | 1;
    const node = end === 0 ? leg.edge.a : leg.edge.b;
    const ways = this.net.onward(node, { edge: leg.edge, end });
    if (ways.length === 0) return false;
    const next = ways[node.turn % ways.length]!;
    if (turn && ways.length > 1) node.turn++;
    const back = ahead ? next.end === 1 : next.end === 0;
    if (ahead) this.way.push({ edge: next.edge, back });
    else {
      this.way.unshift({ edge: next.edge, back });
      this.front += next.edge.length;
    }
    return true;
  }
  /** Finds track for the wagons, when a train is put down on a short piece. */
  private reach(): void {
    for (let k = 0; k < 8 && this.front < this.length && this.extend(false, false); k++);
  }

  /** The place `behind` the front. */
  at(behind: number, out: Place): void {
    let s = this.front - behind;
    for (let i = 0; i < this.way.length; i++) {
      const { edge, back } = this.way[i]!;
      if (s <= edge.length || i === this.way.length - 1) {
        locate(edge, back ? edge.length - s : s, out, back);
        // On a piece shorter than the train the last wagon stands beyond its end.
        if (s < 0) for (let k = 0; k < 3; k++) out.pos[k]! += out.way[k]! * s;
        return;
      }
      s -= edge.length;
    }
  }
  /** Where its nose, or when backing up its tail, will be in `d`. */
  ahead(d: number, out: Place): void {
    this.at(this.heading > 0 ? -d : this.length + d, out);
  }
  /** How far the track goes on, looked at to `far`. */
  private room(far: number): number {
    for (let k = 0; k < 12; k++) {
      const left = this.heading > 0 ? this.total - this.front : this.front - this.length;
      if (left >= far || !this.extend(this.heading > 0, true)) return left;
    }
    return far;
  }

  turnBack(): void {
    this.heading = this.heading > 0 ? -1 : 1;
    this.speed = 0;
    this.rest("none");
  }
  rest(halt: Halt): void {
    if (this.halt !== halt) this.waited = 0;
    this.halt = halt;
  }

  /** `stopIn`: metres to where it has to stand, Infinity for nowhere. */
  step(dt: number, stopIn = Infinity): void {
    if (!this.placed) return;
    this.waited += dt;
    const held = this.halt === "board" || this.halt === "meet" || this.halt === "sleep";
    const track = this.room(6);
    const left = Math.max(0, Math.min(track, stopIn));
    const top = this.slow ? CREEP : SPEED;
    const climb = this.bodies[0]!.way[1]! * this.heading;
    const wanted = held ? 0 : Math.min(top * (1 - 0.55 * climb), Math.sqrt(2 * PULL * left));
    const change = PULL * (wanted > this.speed ? 0.7 : 2.5) * dt;
    this.speed += Math.max(-change, Math.min(change, wanted - this.speed));
    const d = Math.min(track, this.speed * dt);
    this.front += d * this.heading;
    this.gone += d * this.heading;
    if (!held) {
      if (track < 0.03) {
        this.speed = 0;
        this.rest("end");
      } else if (this.halt === "end") this.rest("none");
    }
    this.trim();
    this.settle();
  }
  private settle(): void {
    for (let i = 0; i < this.bodies.length; i++) this.at(BODIES[i]!, this.bodies[i]!);
  }
  /** Edge under the front, and where on it: for saving. */
  where(): { edge: Edge; s: number; back: boolean } {
    let s = this.front;
    for (const { edge, back } of this.way) {
      if (s <= edge.length) return { edge, s: back ? edge.length - s : s, back };
      s -= edge.length;
    }
    const { edge, back } = this.way.at(-1)!;
    return { edge, s: back ? 0 : edge.length, back };
  }
}
export type { Link };
