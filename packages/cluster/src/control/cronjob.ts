import type { Manifest } from "../api";
import { isTrue } from "../store/conditions";
import { remove } from "../store/deletion";
import { uidOf } from "../store/store";
import type { Json } from "../util/json";
import { iso, seconds, START } from "../util/time";
import { type Controller, type Core, ownerReference, watchOwned } from "./loop";
import { nextRun } from "./schedule";

const SOURCE = { component: "cronjob-controller" };
const over = (job: Manifest): boolean => isTrue(job, "Complete") || isTrue(job, "Failed");

export function cronJob(core: Core): Controller {
  const { store, events, objects } = core;
  /** By uid: when the next run is due. */
  const due = new Map<string, { schedule: string; at: number | undefined }>();

  function run(it: Manifest, at: number, active: readonly Manifest[]): Manifest | undefined {
    const { concurrencyPolicy, jobTemplate } = it["spec"];
    if (active.length && concurrencyPolicy === "Forbid") {
      events.normal(
        it,
        "JobAlreadyActive",
        "Not starting job because prior execution is running and concurrency policy is Forbid",
        SOURCE,
      );
      return undefined;
    }
    if (concurrencyPolicy === "Replace") for (const j of active) remove(store, j);
    const made = objects.create({
      apiVersion: "batch/v1",
      kind: "Job",
      metadata: {
        name: `${it.metadata.name}-${Math.floor((START / 1000 + at) / 60)}`,
        namespace: it.metadata.namespace!,
        labels: { ...jobTemplate.metadata?.labels },
        annotations: {
          ...jobTemplate.metadata?.annotations,
          "batch.kubernetes.io/cronjob-scheduled-timestamp": iso(at),
        },
        ownerReferences: [ownerReference(it)],
      },
      spec: jobTemplate.spec,
    });
    events.normal(it, "SuccessfulCreate", `Created job ${made.metadata.name}`, SOURCE);
    return made;
  }

  return {
    name: SOURCE.component,
    watch: watchOwned("cronjob", "job"),
    sync(key, again) {
      const it = store.at("cronjob", key);
      if (!it || it.metadata["deletionTimestamp"]) return;
      const { schedule, suspend, successfulJobsHistoryLimit, failedJobsHistoryLimit } = it["spec"];
      const status: Json = { ...it["status"] };
      const jobs = store
        .owned(uidOf(it), "job")
        .toSorted(
          (a, b) =>
            seconds(a.metadata["creationTimestamp"] as string) -
            seconds(b.metadata["creationTimestamp"] as string),
        );
      let active = jobs.filter((j) => !over(j));
      for (const { name, uid } of status.active ?? []) {
        const ended = jobs.find((j) => uidOf(j) === uid && over(j));
        if (!ended) continue;
        const how = isTrue(ended, "Complete") ? "Complete" : "Failed";
        events.normal(
          it,
          "SawCompletedJob",
          `Saw completed job: ${name}, condition: ${how}`,
          SOURCE,
        );
        if (how === "Complete") status.lastSuccessfulTime = iso(store.now);
      }
      let plan = due.get(uidOf(it));
      if (plan?.schedule !== schedule) plan = { schedule, at: nextRun(schedule, store.now) };
      if (plan!.at !== undefined && plan!.at <= store.now) {
        if (!suspend) {
          const made = run(it, plan!.at, active);
          if (made) {
            active = it["spec"].concurrencyPolicy === "Replace" ? [made] : [...active, made];
            status.lastScheduleTime = iso(plan!.at);
          }
        }
        plan = { schedule, at: nextRun(schedule, store.now) };
      }
      due.set(uidOf(it), plan!);
      if (plan!.at !== undefined) again(plan!.at - store.now);
      for (const [type, limit] of [
        ["Complete", successfulJobsHistoryLimit],
        ["Failed", failedJobsHistoryLimit],
      ]) {
        const old = jobs.filter((j) => isTrue(j, type));
        for (const j of old.slice(0, Math.max(0, old.length - limit))) {
          remove(store, j);
          events.normal(it, "SuccessfulDelete", `Deleted job ${j.metadata.name}`, SOURCE);
        }
      }
      delete status.active;
      if (active.length)
        status.active = active.map((j) => ({
          kind: "Job",
          namespace: j.metadata.namespace,
          name: j.metadata.name,
          uid: uidOf(j),
          apiVersion: "batch/v1",
        }));
      store.status(it, status);
    },
  };
}
