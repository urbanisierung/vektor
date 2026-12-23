/** CronJobs, after the controller of Kubernetes: missed runs, deadlines, policies, history. */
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
const MANY = 100;

/** "Fri, 13 Mar 2026 08:00:00 +0000". */
const rfc1123 = (now: number): string =>
  new Date(START + now * 1000).toUTCString().replace("GMT", "+0000");

export function cronJob(core: Core): Controller {
  const { store, events, objects } = core;
  /** By uid: the schedule and the next time that it is due. */
  const next = new Map<string, { key: string; at: number | undefined }>();
  /** By uid: since when it is known here. Runs before that are not missed, however old it claims to be. */
  const known = new Map<string, number>();

  /** The last time that was due since `from`, if there is one. */
  function latest(it: Manifest, from: number): number | undefined {
    const { schedule, timeZone } = it["spec"];
    let found: number | undefined;
    let count = 0;
    for (let at = nextRun(schedule, from, timeZone); at !== undefined && at <= store.now; count++) {
      found = at;
      if (count === MANY) {
        events.warning(
          it,
          "TooManyMissedTimes",
          "too many missed start times. Set or decrease .spec.startingDeadlineSeconds or check clock skew",
          SOURCE,
        );
        at = nextRun(schedule, Math.max(at, store.now - 3600), timeZone);
      } else at = nextRun(schedule, at, timeZone);
    }
    return found;
  }

  function start(it: Manifest, at: number): Manifest {
    const { jobTemplate } = it["spec"];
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

  function drop(it: Manifest, job: Manifest): void {
    remove(store, job, { propagation: "Background" });
    events.normal(it, "SuccessfulDelete", `Deleted job ${job.metadata.name}`, SOURCE);
  }

  return {
    name: SOURCE.component,
    watch: watchOwned("cronjob", "job"),
    sync(key, again) {
      let it = store.at("cronjob", key);
      if (!it || it.metadata["deletionTimestamp"]) return;
      const {
        schedule,
        timeZone,
        suspend,
        concurrencyPolicy,
        startingDeadlineSeconds: deadline,
        successfulJobsHistoryLimit,
        failedJobsHistoryLimit,
      } = it["spec"];
      const status: Json = { ...it["status"] };
      const jobs = store
        .owned(uidOf(it), "job")
        .toSorted(
          (a, b) =>
            seconds(a.metadata["creationTimestamp"] as string) -
            seconds(b.metadata["creationTimestamp"] as string),
        );
      let active: Manifest[] = [];
      for (const { name, uid } of status.active ?? []) {
        const job = jobs.find((j) => uidOf(j) === uid);
        if (!job) events.normal(it, "MissingJob", `Active job went missing: ${name}`, SOURCE);
        else if (!over(job)) active.push(job);
        else {
          const how = isTrue(job, "Complete") ? "Complete" : "Failed";
          const text = `Saw completed job: ${name}, condition: ${how}`;
          events.normal(it, "SawCompletedJob", text, SOURCE);
          if (how === "Complete")
            status.lastSuccessfulTime = job["status"].completionTime ?? iso(store.now);
        }
      }
      for (const job of jobs)
        if (!over(job) && !active.includes(job)) {
          const text = `Saw a job that the controller did not create or forgot: ${job.metadata.name}`;
          events.warning(it, "UnexpectedJob", text, SOURCE);
        }

      const planKey = `${schedule} ${timeZone ?? ""}`;
      let plan = next.get(uidOf(it));
      if (plan?.key !== planKey || (plan.at !== undefined && plan.at <= store.now))
        plan = { key: planKey, at: nextRun(schedule, store.now, timeZone) };
      next.set(uidOf(it), plan);
      if (plan.at !== undefined) again(plan.at - store.now);

      // Runs that were missed while suspended or blocked are made up for, once.
      const seen = known.get(uidOf(it)) ?? store.now;
      known.set(uidOf(it), seen);
      const { lastScheduleTime } = status;
      const since = lastScheduleTime === undefined ? seen : seconds(lastScheduleTime);
      const from = deadline === undefined ? since : Math.max(since, store.now - deadline - 1);
      const at = suspend ? undefined : latest(it, from);
      const tooLate =
        !suspend && deadline !== undefined && at === undefined && latest(it, since) !== undefined;
      if (tooLate) {
        const missed = latest(it, since)!;
        const text = `Missed scheduled time to start a job: ${rfc1123(missed)}`;
        events.warning(it, "MissSchedule", text, SOURCE);
        status.lastScheduleTime = iso(missed);
      }
      if (at !== undefined) {
        if (active.length && concurrencyPolicy === "Forbid")
          events.normal(
            it,
            "JobAlreadyActive",
            "Not starting job because prior execution is running and concurrency policy is Forbid",
            SOURCE,
          );
        else {
          if (concurrencyPolicy === "Replace") {
            for (const job of active) drop(it, job);
            active = [];
          }
          active.push(start(it, at));
          status.lastScheduleTime = iso(at);
        }
      }

      for (const [type, limit] of [
        ["Complete", successfulJobsHistoryLimit],
        ["Failed", failedJobsHistoryLimit],
      ]) {
        const old = jobs.filter((j) => isTrue(j, type));
        for (const job of old.slice(0, Math.max(0, old.length - limit))) drop(it, job);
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
      it = store.at("cronjob", key)!;
      store.status(it, status);
    },
  };
}
