/** The one clock: what the cluster, the phone and the building show. */
import type { Cluster } from "@vektor/cluster";
import type { Incident, Problem } from "./format";

const DAY = 86_400;
/** The shift starts at 3 a.m., of course. */
const SHIFT = 3 * 3600;
/** A cluster needs these seconds until it stands and its first problem shows. */
const LEAD = 300;

const clockOf = ({ clock }: Problem): number | undefined => {
  const [hours, minutes] = clock?.split(":").map(Number) ?? [];
  return hours === undefined ? undefined : hours * 3600 + minutes! * 60;
};

/** Seconds since midnight, for `Cluster.now`. */
export const timeOfDay = (now: number): number => now % DAY;

/**
 * `Cluster.now` when the cluster of an incident is made; without an incident when the shift starts.
 * With `index` the problems before that one are only made up for: it starts late enough for no waiting.
 */
export function startOf(incident?: Incident, index = 0): number {
  const clocks = incident?.problems.slice(0, index + 1).map(clockOf) ?? [];
  const last = clocks.findLastIndex((c) => c !== undefined);
  return last < 0 ? SHIFT : Math.max(0, clocks[last]! - LEAD * (last + 1));
}

/** Seconds that have to pass until `problem` breaks, so that its symptoms are there at its `clock`. */
export function ahead(cluster: Cluster, problem: Problem): number {
  const clock = clockOf(problem);
  if (clock === undefined) return 0;
  return Math.max(0, clock - (problem.settle ?? 60) - timeOfDay(cluster.now));
}
