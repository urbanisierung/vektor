/** Where a pod may run, as far as the node itself decides: selector, affinity, taints. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { matches } from "./selectors";

const tolerates = (t: Json, taint: Json): boolean =>
  (!t.effect || t.effect === taint.effect) &&
  (!t.key || t.key === taint.key) &&
  (t.operator === "Exists" || (t.value ?? "") === (taint.value ?? ""));

/** Taints of these effects that the pod does not tolerate. */
export const untolerated = (node: Manifest, spec: Json, ...effects: string[]): Json[] =>
  (node["spec"].taints ?? []).filter(
    (taint: Json) =>
      effects.includes(taint.effect) &&
      !(spec.tolerations ?? []).some((t: Json) => tolerates(t, taint)),
  );

export function selected(node: Manifest, spec: Json): boolean {
  if (spec.nodeSelector && !matches({ matchLabels: spec.nodeSelector }, node.metadata.labels))
    return false;
  const terms: Json[] | undefined =
    spec.affinity?.nodeAffinity?.requiredDuringSchedulingIgnoredDuringExecution?.nodeSelectorTerms;
  return (
    !terms ||
    terms.some(
      (term) =>
        matches({ matchExpressions: term.matchExpressions }, node.metadata.labels) &&
        matches({ matchExpressions: term.matchFields }, { "metadata.name": node.metadata.name }),
    )
  );
}

export const fits = (node: Manifest, spec: Json): boolean =>
  selected(node, spec) && untolerated(node, spec, "NoSchedule", "NoExecute").length === 0;
