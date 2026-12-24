import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { matches } from "../store/selectors";
import { keyOf, type Store } from "../store/store";
import type { Controller, Core } from "./loop";
import { isActive, isReady, share } from "./pods";

interface Disruption {
  /** Whether the budget is about `pod`. */
  covers: boolean;
  allowed: number;
  healthy: number;
  needed: number;
  expected: number;
}

export function disruption(store: Store, budget: Manifest, pod?: Manifest): Disruption {
  const { selector, minAvailable, maxUnavailable } = budget["spec"];
  const pods = store
    .list("pod", budget.metadata.namespace)
    .filter((p) => isActive(p) && matches(selector, p.metadata.labels));
  const expected = pods.length;
  const healthy = pods.filter(isReady).length;
  const needed =
    maxUnavailable === undefined
      ? share(minAvailable, expected, true)
      : expected - share(maxUnavailable, expected, true);
  return {
    covers: pod !== undefined && pods.some((p) => p.metadata.name === pod.metadata.name),
    allowed: Math.max(0, healthy - needed),
    healthy,
    needed,
    expected,
  };
}

/** Status of the PodDisruptionBudgets. */
export function budgets({ store }: Core): Controller {
  return {
    name: "disruption-controller",
    watch({ kind, object }, add) {
      if (kind.singular === "poddisruptionbudget") add(keyOf(object));
      else if (kind.singular === "pod")
        for (const b of store.list("poddisruptionbudget", object.metadata.namespace)) add(keyOf(b));
    },
    sync(key) {
      const budget = store.at("poddisruptionbudget", key);
      if (!budget) return;
      const { allowed, healthy, needed, expected } = disruption(store, budget);
      store.status(budget, {
        ...budget["status"],
        currentHealthy: healthy,
        desiredHealthy: needed,
        disruptionsAllowed: allowed,
        expectedPods: expected,
        observedGeneration: budget.metadata["generation"],
        conditions: withCondition(
          budget["status"]?.conditions,
          allowed > 0
            ? { type: "DisruptionAllowed", status: "True", reason: "SufficientPods", message: "" }
            : {
                type: "DisruptionAllowed",
                status: "False",
                reason: "InsufficientPods",
                message: "",
              },
          store.now,
        ),
      });
    },
  };
}
