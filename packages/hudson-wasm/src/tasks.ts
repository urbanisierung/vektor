/** What there is to do, in the order of `TASKS` in crates/hudson/src/tasks.rs: the index is what the sim speaks of. */

/** `route`: a stage of a long way, which goes on in the next place. */
export type TaskKind = "run" | "landing" | "errand" | "tour" | "route";
export interface Task {
  id: string;
  kind: TaskKind;
  /** Bits `1 << Aircraft.light` and so on: who can do it. */
  machines: number;
  /** Where, as `openCity` counts them. */
  place: number;
}
const K = 1;
const H = 2;
const W = 4;
const task = (id: string, kind: TaskKind, machines: number, place = 0): Task => ({
  id,
  kind,
  machines,
  place,
});
/** As `Place` in crates/hudson/src/place.rs numbers them. */
const KARLSRUHE = 1;
const ALLGAEU = 2;
const DOLOMITES = 3;
const VENICE = 4;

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
  /** Up the Murg into the Black Forest and down to Baden-Baden, against the clock. */
  task("murg-run", "run", K | H | W, KARLSRUHE),
  task("land-fkb", "landing", K, KARLSRUHE),
  /** Grass. */
  task("land-baldenau", "landing", K, KARLSRUHE),
  task("land-rhine", "landing", H, KARLSRUHE),
  task("land-goldkanal", "landing", H, KARLSRUHE),
  /** Beside the old tower. */
  task("land-turmberg", "landing", W, KARLSRUHE),
  task("parcel-clinic", "errand", W, KARLSRUHE),
  /** To the top of the hill. */
  task("parcel-merkur", "errand", W, KARLSRUHE),
  task("parcel-rheinstetten", "errand", K | W, KARLSRUHE),
  /** The palace and its avenues from the north. */
  task("photo-palace", "errand", K | H | W, KARLSRUHE),
  /** Round the city and the first hills, by itself. */
  task("karlsruhe-tour", "tour", K | H | W, KARLSRUHE),
  /** From Karlsruhe over the Alps to Venice, a place a stage. */
  task("venice-1", "route", K | H | W, KARLSRUHE),
  task("venice-2", "route", K | H | W, ALLGAEU),
  task("venice-3", "route", K | H | W, DOLOMITES),
  /** Down on the Lido, or on the lagoon. */
  task("venice-4", "route", K | W, VENICE),
  task("venice-4-water", "route", H, VENICE),
  /** Grass, between the mountains. */
  task("land-reutte", "landing", K, ALLGAEU),
  task("land-plansee", "landing", H, ALLGAEU),
  /** The plateau below the summit. */
  task("land-zugspitze", "landing", W, ALLGAEU),
  task("land-drei-zinnen", "landing", W, DOLOMITES),
  task("land-marco-polo", "landing", K, VENICE),
  task("land-lagoon", "landing", H, VENICE),
  /** A playing field. */
  task("land-sant-elena", "landing", W, VENICE),
];
