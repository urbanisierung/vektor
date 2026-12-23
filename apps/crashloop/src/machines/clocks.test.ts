import { APPS, BASELINE, type Cluster, createCluster, type Manifest } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { handsAt, jobState, jobsOf } from "./clocks";

function live() {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  return c;
}
const job = (c: Cluster, name: string, command: string[]): Manifest => ({
  apiVersion: "batch/v1",
  kind: "Job",
  metadata: {
    name,
    namespace: "console",
    ownerReferences: [
      {
        apiVersion: "batch/v1",
        kind: "CronJob",
        name: "invoice-run",
        uid: c.get("console/cronjob/invoice-run")!.metadata["uid"],
      },
    ],
  },
  spec: {
    backoffLimit: 0,
    template: {
      spec: { restartPolicy: "Never", containers: [{ name: "a", image: "busybox", command }] },
    },
  },
});

test("the hands show the time of the cluster, eight in the morning at second 0", () => {
  const turn = Math.PI * 2;
  expect(handsAt(8 * 3600)).toEqual({ hour: (8 / 12) * turn, minute: 0 });
  expect(handsAt(8.5 * 3600)).toEqual({ hour: (8.5 / 12) * turn, minute: turn / 2 });
  expect(handsAt(12 * 3600).hour).toBe(0);
});

test("a worker for every job: busy, done or on its back", () => {
  const c = live();
  c.apply(job(c, "busy", ["sleep", "600"]));
  c.apply(job(c, "good", ["true"]));
  c.apply(job(c, "bad", ["false"]));
  c.advance(30);
  const jobs = jobsOf(c.list("job", "console"), "invoice-run");
  expect(Object.fromEntries(jobs.map((j) => [j.metadata.name, jobState(j)]))).toEqual({
    busy: "running",
    good: "done",
    bad: "failed",
  });
  expect(jobsOf(c.list("job", "console"), "db-backup")).toEqual([]);
});
