/** What there is to do, in the order of `TASKS` in crates/hudson/src/tasks.rs: the index is what the sim speaks of. */

export type TaskKind = "run" | "landing" | "errand" | "tour";
export interface Task {
  id: string;
  kind: TaskKind;
  /** Bits `1 << Aircraft.light` and so on: who can do it. */
  machines: number;
}
const K = 1;
const H = 2;
const W = 4;
const task = (id: string, kind: TaskKind, machines: number): Task => ({ id, kind, machines });

export const TASKS: readonly Task[] = [
  /** Under the bridges of the East River, against the clock. */
  task("bridge-run", "run", K | H | W),
  task("land-jfk", "landing", K),
  task("land-laguardia", "landing", K),
  task("land-newark", "landing", K),
  task("land-teterboro", "landing", K),
  task("land-east-river", "landing", H),
  /** Beside the Statue of Liberty. */
  task("land-upper-bay", "landing", H),
  /** On the East River at 34th Street. */
  task("land-heliport", "landing", W),
  /** A flat roof in Midtown. */
  task("land-roof", "landing", W),
  /** Lower Manhattan from the harbour while the sun goes down. */
  task("photo-sunset", "errand", K | H | W),
  /** To a pier in Brooklyn. */
  task("parcel-pier", "errand", H | W),
  /** To Governors Island. */
  task("parcel-island", "errand", W),
  /** Around Manhattan at dusk, by itself. */
  task("evening-tour", "tour", K | H | W),
];
