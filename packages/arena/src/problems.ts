/** All problems of the game, each as a drill of its own. */
import type { Character, Incident, Problem } from "@vektor/incidents";
import { PACKS } from "@vektor/incidents/packs";

export interface Entry {
  incident: Incident;
  problem: Problem;
  /** Its place within the incident. */
  index: number;
}

export const ENTRIES: readonly Entry[] = PACKS.flatMap((p) => p.incidents)
  .toSorted((a, b) => a.number - b.number)
  .flatMap((incident) => incident.problems.map((problem, index) => ({ incident, problem, index })));

export function entryOf(id: string): Entry {
  const found = ENTRIES.find((e) => e.problem.id === id);
  if (!found) throw new Error(`there is no problem "${id}"; "arena list" shows all of them`);
  return found;
}

const people = new Map<string, Character>(
  PACKS.flatMap((p) => p.characters ?? []).map((c) => [c.id, c]),
);
export const nameOf = (id: string): string => {
  const person = people.get(id);
  return person ? `${person.name} (${person.title})` : id;
};
