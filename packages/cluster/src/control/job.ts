import type { Manifest } from "../api";
import { isTrue, withCondition } from "../store/conditions";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso, seconds } from "../util/time";
import { type Controller, type Core, watchOwned } from "./loop";
import { indexEnv, indexOf, INDEX, missing, ranges } from "./job-index";
import { createPod, isActive, isReady } from "./pods";

const SOURCE = "job-controller";
const FINISHED = ["Complete", "Failed"];

/** Labels that a Job gives to itself, its selector and its pods. */
function labelled(it: Manifest): Json {
  const uid = uidOf(it);
  const labels = {
    "batch.kubernetes.io/controller-uid": uid,
    "batch.kubernetes.io/job-name": it.metadata.name,
    "controller-uid": uid,
    "job-name": it.metadata.name,
  };
  const { template } = it["spec"];
  return {
    ...it["spec"],
    selector: { matchLabels: { "batch.kubernetes.io/controller-uid": uid } },
    template: {
      ...template,
      metadata: { ...template.metadata, labels: { ...template.metadata?.labels, ...labels } },
    },
  };
}

export function job(core: Core): Controller {
  const { store, events } = core;

  function finish(it: Manifest, status: Json, ok: boolean, reason: string, message: string): void {
    const type = ok ? "Complete" : "Failed";
    const before = ok ? "SuccessCriteriaMet" : "FailureTarget";
    let conditions: Json[] = status.conditions ?? [];
    for (const t of [before, type])
      conditions = withCondition(
        conditions,
        { type: t, status: "True", reason, message },
        store.now,
      );
    conditions = conditions.map((c) => ({
      ...c,
      lastProbeTime: c.lastProbeTime ?? iso(store.now),
    }));
    store.status(it, { ...status, conditions, ...(ok && { completionTime: iso(store.now) }) });
    const source = { component: SOURCE };
    if (ok) events.normal(it, "Completed", "Job completed", source);
    else events.warning(it, reason, message, source);
  }

  return {
    name: SOURCE,
    watch: watchOwned("job", "pod"),
    sync(key, again) {
      let it = store.at("job", key);
      if (!it || it.metadata["deletionTimestamp"]) return;
      if (!it["spec"].selector) it = store.update({ ...it, spec: labelled(it) });
      const {
        completionMode,
        parallelism,
        completions,
        backoffLimit,
        activeDeadlineSeconds,
        ttlSecondsAfterFinished,
        suspend,
        template,
      } = it["spec"];
      const ended = FINISHED.find((type) => isTrue(it, type));
      if (ended) {
        if (ttlSecondsAfterFinished === undefined) return;
        const at = seconds(
          it["status"].conditions.find((c: Json) => c.type === ended).lastTransitionTime,
        );
        if (store.now - at >= ttlSecondsAfterFinished)
          remove(store, it, { propagation: "Background" });
        else again(ttlSecondsAfterFinished - (store.now - at));
        return;
      }
      const pods = store.owned(uidOf(it), "pod");
      const count = (phase: string): number =>
        pods.filter((p) => p["status"]?.phase === phase).length;
      const indexed = completionMode === "Indexed";
      const done = new Set(
        indexed ? pods.filter((p) => p["status"]?.phase === "Succeeded").map(indexOf) : [],
      );
      const succeeded = indexed ? done.size : count("Succeeded");
      // With OnFailure the pod stays and its containers count.
      const failed =
        count("Failed") +
        (template.spec.restartPolicy === "OnFailure"
          ? pods
              .filter(isActive)
              .reduce((n, p) => n + (p["status"]?.containerStatuses?.[0]?.restartCount ?? 0), 0)
          : 0);
      let active = pods.filter(isActive);
      const source = { component: SOURCE };
      const paused = isTrue(it, "Suspended");
      // A suspended Job has no start time; resuming sets a new one.
      const startTime = suspend
        ? undefined
        : ((paused ? undefined : it["status"]?.startTime) ?? iso(store.now));
      const status = (): Json => ({
        ...(it!["status"]?.conditions && { conditions: it!["status"].conditions }),
        ...(startTime && { startTime }),
        ...(indexed && done.size > 0 && { completedIndexes: ranges(done) }),
        ...(active.length > 0 && { active: active.length }),
        ...(succeeded > 0 && { succeeded }),
        ...(count("Failed") > 0 && { failed: count("Failed") }),
        ready: active.filter(isReady).length,
        terminating: pods.filter((p) => p.metadata["deletionTimestamp"]).length,
        uncountedTerminatedPods: {},
      });
      const stop = (): void => {
        for (const p of active) {
          remove(store, p);
          events.normal(it!, "SuccessfulDelete", `Deleted pod: ${p.metadata.name}`, source);
        }
        active = [];
      };
      // Without a count it is done when one pod succeeded and the others have ended.
      if (
        completions === undefined ? succeeded > 0 && active.length === 0 : succeeded >= completions
      ) {
        finish(
          it,
          status(),
          true,
          "CompletionsReached",
          "Reached expected number of succeeded pods",
        );
        return;
      }
      if (failed > backoffLimit) {
        stop();
        finish(
          it,
          status(),
          false,
          "BackoffLimitExceeded",
          "Job has reached the specified backoff limit",
        );
        return;
      }
      if (activeDeadlineSeconds !== undefined && startTime) {
        const age = store.now - seconds(startTime);
        if (age >= activeDeadlineSeconds) {
          stop();
          finish(
            it,
            status(),
            false,
            "DeadlineExceeded",
            "Job was active longer than specified deadline",
          );
          return;
        }
        again(activeDeadlineSeconds - age);
      }
      if (Boolean(suspend) !== paused) {
        const conditions = withCondition(
          it["status"]?.conditions,
          {
            type: "Suspended",
            status: suspend ? "True" : "False",
            reason: suspend ? "JobSuspended" : "JobResumed",
            message: suspend ? "Job suspended" : "Job resumed",
          },
          store.now,
        );
        it = store.status(it, { ...it["status"], conditions });
        const verb = suspend ? "Suspended" : "Resumed";
        events.normal(it, verb, `Job ${verb.toLowerCase()}`, source);
      }
      if (suspend) stop();
      else {
        const left = completions === undefined ? parallelism : completions - succeeded;
        const want = succeeded && completions === undefined ? 0 : Math.min(parallelism, left);
        // After a failure it waits 10 s, 20 s, 40 s, a minute.
        const wait = failed ? Math.min(60, 10 * 2 ** (failed - 1)) : 0;
        const last = Math.max(
          ...pods
            .filter((p) => p["status"]?.phase === "Failed")
            .map((p) =>
              seconds(
                p["status"].containerStatuses?.[0]?.state?.terminated?.finishedAt ??
                  p.metadata["creationTimestamp"],
              ),
            ),
          -Infinity,
        );
        const free = indexed ? missing(completions, done, active) : [];
        if (active.length < want && last + wait > store.now) again(last + wait - store.now);
        else
          for (let i = active.length; i < want; i++) {
            const index = indexed ? free.shift() : undefined;
            const name = `${it.metadata.name}-${index === undefined ? "" : `${index}-`}`;
            const pod = createPod(
              core,
              it,
              index === undefined ? template : indexEnv(template, index),
              {
                generateName: name,
                ...(index !== undefined && {
                  labels: { [INDEX]: String(index) },
                  annotations: { [INDEX]: String(index) },
                }),
              },
              SOURCE,
            );
            if (!pod) {
              again(10);
              break;
            }
            active.push(pod);
          }
      }
      store.status(it, status());
    },
  };
}
