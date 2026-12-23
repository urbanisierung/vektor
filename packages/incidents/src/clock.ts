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

/** `Cluster.now` when the cluster of an incident is made. Without an incident: when the shift starts. */
export function startOf(incident?: Incident): number {
  const [first] = incident?.problems ?? [];
  const clock = first && clockOf(first);
  return clock === undefined ? SHIFT : clock - LEAD;
}

/** Lets the time pass until `problem` has to break, so that its symptoms are there at its `clock`. */
export function waitFor(cluster: Cluster, problem: Problem): void {
  const clock = clockOf(problem);
  if (clock === undefined) return;
  const ahead = clock - (problem.settle ?? 60) - timeOfDay(cluster.now);
  if (ahead > 0) cluster.advance(ahead);
}
