/** A run through the palace, from the gate to its heart: what goes along, what one may go back to, and how it ends. */
import type { HallId } from "./hall";
import { BEAR, GUESTS, hallOf, ORDER, type PlanId } from "./halls";
import { HOUR } from "./tuning";
import { type Carried, type Mark, setOut, World } from "./world";

/** As it was when one came into a hall. */
export interface Arrival {
  hall: PlanId;
  run: Carried;
}
export interface Saved extends Arrival {
  mark: Mark;
  arrivals: Arrival[];
  /** Minute at which one set out. */
  began: number;
}
export type EndingId = "flood" | "two" | "sleigh" | "feast";
export interface Ending {
  id: EndingId;
  spared: boolean;
  guests: number;
  minute: number;
  /** Which light it was: 0 night, 1 rose, 2 gold. */
  light: 0 | 1 | 2;
}
export const count = (bits: number): number => {
  let n = 0;
  for (let b = bits; b; b &= b - 1) n++;
  return n;
};
export function endingOf(run: Carried, out: boolean): Ending {
  const guests = count(run.guests);
  const minute = Math.min(HOUR, run.time / 60);
  const id = !out ? "flood" : guests >= GUESTS ? "feast" : guests > 0 ? "sleigh" : "two";
  return { id, spared: out && run.spared, guests, minute, light: minute < 20 ? 0 : minute < 40 ? 1 : 2 }; // prettier-ignore
}
/** Names of endings that one may have seen: each with the Host spared or not, but for the flood. */
export const ENDINGS: readonly string[] = ["two", "two+", "sleigh", "sleigh+", "feast", "feast+", "flood"]; // prettier-ignore
export const keyOf = (e: Ending): string => e.id + (e.spared ? "+" : "");

const copy = (run: Carried): Carried => ({ ...run, seen: [...run.seen] });
export class Journey {
  arrivals: Arrival[] = [];
  world: World;
  constructor(
    readonly began = 0,
    more: Partial<Carried> = {},
  ) {
    const run = setOut({ time: began * 60, ...more });
    this.world = this.into("gate", run);
  }
  /** Comes into a hall and remembers how. */
  private into(id: PlanId, run: Carried): World {
    if (!run.seen.includes(id)) run.seen.push(id);
    run.warmth = Math.max(run.warmth, 0.7);
    run.ember = Math.max(run.ember, 0.3);
    this.arrivals = [...this.arrivals.filter((a) => a.hall !== id), { hall: id, run: copy(run) }];
    return new World(hallOf(id), run);
  }
  /** Through the exit that was taken. Null when there is no hall behind it. */
  next(): World | null {
    const { world } = this;
    const t = world.hall.things[world.left];
    if (t?.spec.kind !== "exit" || !isPlan(t.spec.to)) return null;
    return (this.world = this.into(t.spec.to, world.run));
  }
  /** Back to an arrival of this run; what came after it has not been. */
  back(at: number): World {
    const a = this.arrivals[at] ?? this.arrivals[0]!;
    this.arrivals = this.arrivals.slice(0, this.arrivals.indexOf(a) + 1);
    return (this.world = new World(hallOf(a.hall), copy({ ...a.run, runs: true })));
  }
  save(): Saved {
    const { world } = this;
    return { hall: world.hall.id as PlanId, run: copy(world.run), mark: world.mark(), arrivals: this.arrivals.map((a) => ({ hall: a.hall, run: copy(a.run) })), began: this.began }; // prettier-ignore
  }
  static load(s: Saved): Journey {
    const j = new Journey(s.began);
    j.arrivals = s.arrivals.map((a) => ({ hall: a.hall, run: copy(a.run) }));
    if (j.arrivals.length === 0) j.arrivals.push({ hall: s.hall, run: copy(s.run) });
    j.world = new World(hallOf(s.hall), copy(s.run));
    j.world.restore(s.mark);
    return j;
  }
}
export const isPlan = (id: HallId | "dawn" | string): id is PlanId => (ORDER as readonly string[]).includes(id); // prettier-ignore
export { BEAR };
