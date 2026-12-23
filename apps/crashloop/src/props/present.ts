/** From when on a prop is in the building: with its incident or problem, and for good afterwards. */
import type { Incident } from "@vektor/incidents";
import type { StoryView } from "../story/view";

/** The `from`s of `Placed` that hold now. `problemsOf` gives the problems in the order of `view.problem`. */
export function presentIn(
  view: Pick<StoryView, "incident" | "problem" | "save">,
  incidents: readonly Incident[],
  problemsOf: (incident: Incident) => readonly { id: string }[],
): Set<string> {
  const out = new Set<string>();
  for (const incident of incidents) {
    const done = incident.id in view.save.done;
    if (!done && incident.id !== view.incident) continue;
    out.add(incident.id);
    const problems = done ? incident.problems : problemsOf(incident).slice(0, view.problem + 1);
    for (const p of problems) out.add(`${incident.id}/${p.id}`);
  }
  return out;
}
