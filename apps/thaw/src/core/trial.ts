/** One hall against the clock: a fixed minute for each, so that all find it in the same state. */
import { hallOf, type PlanId } from "./halls";
import { setOut, World } from "./world";

/** Minute at which it is run, and steps in which the computer's way did it, found by `PARS=1` in `trial.test.ts`. */
export const TRIALS: Readonly<Record<Exclude<PlanId, "lesson">, readonly [minute: number, computer: number]>> = {
  gate: [3, 1966],
  gallery: [8, 2329],
  ball: [13, 1349],
  kitchen: [18, 2278],
  organ: [22, 2140],
  library: [27, 1406],
  bears: [32, 1655],
  aqueduct: [32, 2090],
  garden: [37, 1877],
  clock: [44, 2968],
  roofs: [44, 1822],
  heart: [50, 1938],
}; // prettier-ignore
/** Steps for gold, silver, bronze. */
export const medals = (id: PlanId): readonly [number, number, number] => {
  const [, best] = TRIALS[id as "gate"];
  const to = (k: number): number => Math.ceil((best * k) / 300) * 300;
  return [to(1.35), to(1.8), to(2.8)];
};
export const MEDALS = ["Gold", "Rose", "Night"] as const;
/** 0 the best, 3 none. */
export const medalOf = (id: PlanId, steps: number): number => {
  const at = medals(id).findIndex((m) => steps <= m);
  return at < 0 ? 3 : at;
};
export const trialWorld = (id: PlanId): World => new World(hallOf(id), setOut({ time: TRIALS[id as "gate"][0] * 60, runs: false })); // prettier-ignore
