/** The packs, looked up. Used on both sides of the worker's border. */
import {
  type Character,
  type Errand,
  type Incident,
  INCIDENTS,
  type Pack,
  type Page,
  type Problem,
  type Talk,
  type Tier,
} from "@vektor/incidents";
import { EXAMPLE } from "@vektor/incidents/example";
import { PACKS } from "@vektor/incidents/packs";
import { SMALLTALK } from "./smalltalk";
import type { Save, StoryView } from "./view";

export interface Content {
  incidents: readonly Incident[];
  characters: ReadonlyMap<string, Character>;
  pages: ReadonlyMap<string, Page>;
  errands: readonly Errand[];
  smalltalk: readonly Talk[];
}

/** The problems that the cluster can show already. */
export const problemsOf = (incident: Incident): Problem[] =>
  incident.problems.filter((p) => p.waitsFor === undefined);

export function problemOf(
  content: Content,
  view: Pick<StoryView, "incident" | "problem">,
): Problem | undefined {
  const incident = content.incidents.find((i) => i.id === view.incident);
  return incident && problemsOf(incident)[view.problem];
}

export function contentOf(packs: readonly Pack[]): Content {
  const smalltalk = packs.flatMap((p) => p.smalltalk ?? []);
  const own = new Set(smalltalk.map((t) => t.with));
  return {
    incidents: packs
      .flatMap((p) => p.incidents)
      .filter((i) => problemsOf(i).length > 0)
      .toSorted((a, b) => a.number - b.number),
    characters: new Map(packs.flatMap((p) => p.characters ?? []).map((c) => [c.id, c])),
    pages: new Map(packs.flatMap((p) => p.pages ?? []).map((p) => [p.id, p])),
    errands: packs.flatMap((p) => p.errands ?? []),
    smalltalk: [...smalltalk, ...SMALLTALK.filter((t) => !own.has(t.with))],
  };
}

/** `example`: the authors' pattern as the only incident, for tests and for a building without content. */
export function loadContent(example: boolean): Content {
  if (example || PACKS.every((p) => p.incidents.length === 0))
    return contentOf([...PACKS.map((p) => ({ ...p, incidents: [] })), EXAMPLE]);
  return contentOf(PACKS);
}

/** Every incident that it builds on is solved, or is not there. */
export function isOpen(content: Content, incident: Incident, save: Save): boolean {
  return incident.after.every(
    (id) => id in save.done || !content.incidents.some((i) => i.id === id),
  );
}

/** How far the player is: the highest tier of a solved incident, plus one. */
export function tierOf(save: Save): Tier {
  const solved = Object.keys(save.done).map((id) => INCIDENTS[id]?.tier ?? 1);
  return Math.min(5, Math.max(0, ...solved) + 1) as Tier;
}
