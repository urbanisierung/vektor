/** HorizontalPodAutoscalers: every 15 seconds, from the same numbers as `kubectl top`. */
import type { Manifest } from "../api";
import { withCondition } from "../store/conditions";
import { matches } from "../store/selectors";
import { keyOf, uidOf } from "../store/store";
import { equal, type Json } from "../util/json";
import { iso } from "../util/time";
import { type History, normalize } from "./hpa-behavior";
import { type Proposal, propose } from "./hpa-metrics";
import type { Controller, Core } from "./loop";

const SOURCE = { component: "horizontal-pod-autoscaler" };
const PERIOD = 15;

interface Memory extends History {
  at: number;
  spec: Json;
}

export function autoscaler(core: Core): Controller {
  const { store, events } = core;
  /** By uid. */
  const known = new Map<string, Memory>();

  function reconcile(it: Manifest, memory: Memory): void {
    const { scaleTargetRef: ref, minReplicas: min, maxReplicas: max, metrics } = it["spec"];
    const status: Json = { ...it["status"] };
    let conditions: Json[] = status.conditions ?? [];
    const set = (type: string, ok: string, reason: string, message: string): void => {
      conditions = withCondition(
        conditions,
        { type, status: ok as "True", reason, message },
        store.now,
      );
    };
    const write = (current: number, desired: number): void => {
      store.status(it, {
        ...status,
        currentReplicas: current,
        desiredReplicas: desired,
        conditions,
      });
    };
    const kind = String(ref.kind).toLowerCase();
    const target = store.get(kind, it.metadata.namespace, ref.name);
    if (!target) {
      const text = `${kind}s/scale.apps "${ref.name}" not found`;
      events.warning(it, "FailedGetScale", text, SOURCE);
      set(
        "AbleToScale",
        "False",
        "FailedGetScale",
        `the HPA controller was unable to get the target's current scale: ${text}`,
      );
      write(status.currentReplicas ?? 0, status.desiredReplicas ?? 0);
      return;
    }
    set(
      "AbleToScale",
      "True",
      "SucceededGetScale",
      "the HPA controller was able to get the target's current scale",
    );
    const current: number = target["spec"].replicas;
    let desired = 0;
    let reason = "";
    if (current === 0) {
      set(
        "ScalingActive",
        "False",
        "ScalingDisabled",
        "scaling is disabled since the replica count of the target is zero",
      );
      write(0, 0);
      return;
    } else if (current > max) {
      desired = max;
      reason = "Current number of replicas above Spec.MaxReplicas";
    } else if (current < min) {
      desired = min;
      reason = "Current number of replicas below Spec.MinReplicas";
    } else {
      const pods = store
        .list("pod", it.metadata.namespace)
        .filter((p) => matches(target["spec"].selector, p.metadata.labels));
      const proposals: Proposal[] = [];
      const errors: Error[] = [];
      for (const metric of metrics) {
        try {
          proposals.push(propose(core, metric, pods, current));
        } catch (error) {
          const { message } = error as Error;
          events.warning(it, "FailedGetResourceMetric", message, SOURCE);
          set(
            "ScalingActive",
            "False",
            "FailedGetResourceMetric",
            `the HPA was unable to compute the replica count: ${message}`,
          );
          errors.push(
            new Error(`failed to get ${metric.resource.name} resource metric value: ${message}`),
          );
        }
      }
      status.currentMetrics = proposals.map((p) => p.status);
      const best = proposals.toSorted((a, b) => b.replicas - a.replicas)[0];
      // With a broken metric it may still grow, but not shrink.
      if (!best || (errors.length > 0 && best.replicas < current)) {
        const text = `invalid metrics (${errors.length} invalid out of ${metrics.length}), first error is: ${errors[0]!.message}`;
        events.warning(it, "FailedComputeMetricsReplicas", text, SOURCE);
        write(current, status.desiredReplicas ?? 0);
        return;
      }
      set(
        "ScalingActive",
        "True",
        "ValidMetricFound",
        `the HPA was able to successfully calculate a replica count from ${best.metric}`,
      );
      const result = normalize(
        memory,
        store.now,
        current,
        best.replicas,
        { min, max },
        it["spec"].behavior,
      );
      desired = result.replicas;
      set(
        "AbleToScale",
        "True",
        ...(result.stabilized ?? ["ReadyForNewScale", "recommended size matches current size"]),
      );
      set("ScalingLimited", ...result.limited);
      reason = desired > current ? `${best.metric} above target` : "All metrics below target";
    }
    if (desired !== current) {
      store.update({ ...target, spec: { ...target["spec"], replicas: desired } });
      set(
        "AbleToScale",
        "True",
        "SucceededRescale",
        `the HPA controller was able to update the target scale to ${desired}`,
      );
      events.normal(it, "SuccessfulRescale", `New size: ${desired}; reason: ${reason}`, SOURCE);
      memory.made.push({ at: store.now, change: desired - current });
      status.lastScaleTime = iso(store.now);
    }
    write(current, desired);
  }

  return {
    name: SOURCE.component,
    watch({ kind, object, old }, add) {
      if (kind.singular === "horizontalpodautoscaler" && object["spec"] !== old?.["spec"])
        add(keyOf(object));
    },
    sync(key, again) {
      const it = store.at("horizontalpodautoscaler", key);
      if (!it) return;
      let memory = known.get(uidOf(it));
      if (!memory) {
        memory = { at: -PERIOD, spec: undefined, wanted: [], made: [] };
        known.set(uidOf(it), memory);
      }
      const due = memory.at + PERIOD - store.now;
      if (due > 0 && equal(memory.spec, it["spec"])) {
        again(due);
        return;
      }
      memory.at = store.now;
      memory.spec = it["spec"];
      reconcile(it, memory);
      again(PERIOD);
    },
  };
}
