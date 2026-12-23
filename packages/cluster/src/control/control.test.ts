import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "../api";
import { kubectl, small } from "../testing";
import { cronError, nextRun } from "./schedule";

const NS = "default";
const workload = (kind: string, name: string, image: string, spec = {}, pod = {}): Manifest => ({
  apiVersion: "apps/v1",
  kind,
  metadata: { name, namespace: NS },
  spec: {
    selector: { matchLabels: { app: name } },
    template: {
      metadata: { labels: { app: name } },
      spec: { containers: [{ name: "a", image }], ...pod },
    },
    ...spec,
  },
});
const pods = (c: Cluster): Manifest[] =>
  c.list("pod", NS).toSorted((a, b) => (a.metadata.name < b.metadata.name ? -1 : 1));
const names = (c: Cluster): string[] => pods(c).map((p) => p.metadata.name);
const ready = (c: Cluster): number =>
  pods(c).filter((p) =>
    p["status"].conditions?.some((x: Manifest) => x["type"] === "Ready" && x["status"] === "True"),
  ).length;
const events = (c: Cluster, reason: string): string[] =>
  c
    .list("event")
    .filter((e) => e["reason"] === reason)
    .map((e) => e["message"]);

test("a rolling update never goes below its minimum, and can be undone", async () => {
  const c = small(workload("Deployment", "web", "nginx:1", { replicas: 4 }));
  c.advance(10);
  expect(ready(c)).toBe(4);
  expect((await kubectl(c, "set image deploy/web a=nginx:2")).out).toBe(
    "deployment.apps/web image updated\n",
  );
  let least = 4;
  for (let i = 0; i < 30; i++) {
    c.advance(1);
    least = Math.min(least, ready(c));
    expect(pods(c).filter((p) => !p.metadata["deletionTimestamp"]).length).toBeLessThanOrEqual(5);
  }
  expect(least).toBeGreaterThanOrEqual(3);
  expect(pods(c).map((p) => p["spec"].containers[0].image)).toEqual(Array(4).fill("nginx:2"));
  expect((await kubectl(c, "rollout status deploy/web")).out).toBe(
    'deployment "web" successfully rolled out\n',
  );
  expect((await kubectl(c, "rollout undo deploy/web")).out).toBe(
    "deployment.apps/web rolled back\n",
  );
  const status = await kubectl(c, "rollout status deploy/web", { flow: true });
  expect(status.out).toContain("successfully rolled out");
  expect(c.list("replicaset", NS)).toHaveLength(2);
  const { out } = await kubectl(c, "rollout history deploy/web");
  expect(out).toMatch(/REVISION +CHANGE-CAUSE\n2 +<none>\n3 +<none>\n/);
});

test("a new version that does not start leaves the old one alone", () => {
  const c = small(
    workload("Deployment", "web", "nginx:1", { replicas: 2, progressDeadlineSeconds: 30 }),
  );
  c.advance(10);
  c.apply(
    workload("Deployment", "web", "nope/nope:1", { replicas: 2, progressDeadlineSeconds: 30 }),
  );
  c.advance(20);
  expect(ready(c)).toBe(2);
  expect(pods(c)).toHaveLength(3);
  c.advance(20);
  const { conditions } = c.get("default/deployment/web")!["status"];
  const progressing = conditions.find((x: Manifest) => x["type"] === "Progressing");
  expect(progressing).toMatchObject({ status: "False", reason: "ProgressDeadlineExceeded" });
});

test("Recreate stops the old ones first", () => {
  const spec = { replicas: 2, strategy: { type: "Recreate" } };
  const c = small(workload("Deployment", "web", "nginx:1", spec));
  c.advance(10);
  c.apply(workload("Deployment", "web", "nginx:2", spec));
  for (let i = 0; i < 10; i++) {
    c.advance(1);
    expect(new Set(pods(c).map((p) => p["spec"].containers[0].image)).size).toBeLessThan(2);
  }
  expect(ready(c)).toBe(2);
});

test("a pod whose labels change is let go and replaced", () => {
  const c = small(workload("Deployment", "web", "nginx:1"));
  c.advance(10);
  c.patch(`default/pod/${names(c)[0]}`, { metadata: { labels: { app: "sick" } } });
  c.advance(1);
  expect(pods(c)).toHaveLength(2);
  c.delete("default/deployment/web");
  c.advance(5);
  expect(pods(c).map((p) => p.metadata.labels!["app"])).toEqual(["sick"]);
});

test("a StatefulSet goes in order and keeps its disks", async () => {
  const claims = [
    {
      metadata: { name: "data" },
      spec: {
        accessModes: ["ReadWriteOnce"],
        storageClassName: "fast",
        resources: { requests: { storage: "1Gi" } },
      },
    },
  ];
  const c = small(
    workload("StatefulSet", "db", "nginx:1", {
      serviceName: "db",
      replicas: 3,
      volumeClaimTemplates: claims,
    }),
  );
  c.advance(1);
  expect(names(c)).toEqual(["db-0"]);
  c.advance(30);
  expect(names(c)).toEqual(["db-0", "db-1", "db-2"]);
  expect((await kubectl(c, "scale sts/db --replicas=1")).code).toBe(0);
  c.advance(10);
  expect(names(c)).toEqual(["db-0"]);
  expect(c.list("persistentvolumeclaim", NS).map((p) => p["status"].phase)).toEqual([
    "Bound",
    "Bound",
    "Bound",
  ]);
  const { uid } = pods(c)[0]!.metadata;
  await kubectl(c, "rollout restart sts/db");
  expect((await kubectl(c, "rollout status sts/db", { flow: true })).code).toBe(0);
  expect(names(c)).toEqual(["db-0"]);
  expect(pods(c)[0]!.metadata["uid"]).not.toBe(uid);
  expect((await kubectl(c, "rollout undo sts/db")).out).toContain("rolled back");
});

test("a DaemonSet has one pod per node that it tolerates", () => {
  const c = small(workload("DaemonSet", "agent", "nginx:1"));
  c.advance(10);
  expect(
    pods(c)
      .map((p) => p["spec"].nodeName)
      .toSorted(),
  ).toEqual(["node-1", "node-2"]);
  c.patch("node/node-2", { spec: { taints: [{ key: "gpu", effect: "NoSchedule" }] } });
  c.advance(5);
  expect(pods(c).map((p) => p["spec"].nodeName)).toEqual(["node-1"]);
  c.apply(workload("DaemonSet", "agent", "nginx:2"));
  c.advance(15);
  expect(pods(c).map((p) => p["spec"].containers[0].image)).toEqual(["nginx:2"]);
});

const job = (command: string[], spec = {}): Manifest => ({
  apiVersion: "batch/v1",
  kind: "Job",
  metadata: { name: "once", namespace: NS },
  spec: {
    ...spec,
    template: {
      spec: { restartPolicy: "Never", containers: [{ name: "a", image: "busybox:1", command }] },
    },
  },
});

test("Jobs end well, or give up", async () => {
  const good = small(job(["echo", "hi"]));
  good.advance(10);
  expect((await kubectl(good, "get jobs")).out).toMatch(/once +Complete +1\/1 +\ds +10s/);
  expect(good.logs(`default/pod/${names(good)[0]}`)).toEqual(["hi"]);
  const bad = small(job(["false"], { backoffLimit: 1 }));
  bad.advance(40);
  expect(pods(bad)).toHaveLength(2);
  expect(events(bad, "BackoffLimitExceeded")).toEqual([
    "Job has reached the specified backoff limit",
  ]);
});

test("a CronJob makes Jobs and forgets old ones", () => {
  const { spec } = job(["echo", "hi"]);
  const c = small({
    apiVersion: "batch/v1",
    kind: "CronJob",
    metadata: { name: "tick", namespace: NS },
    spec: { schedule: "*/1 * * * *", successfulJobsHistoryLimit: 2, jobTemplate: { spec } },
  });
  c.advance(59);
  expect(c.list("job")).toHaveLength(0);
  c.advance(11);
  expect(c.list("job")).toHaveLength(1);
  expect(events(c, "SawCompletedJob")[0]).toMatch(
    /^Saw completed job: tick-\d+, condition: Complete$/,
  );
  c.advance(180);
  expect(c.list("job")).toHaveLength(2);
  c.patch("default/cronjob/tick", { spec: { suspend: true } });
  const last = c.get("default/cronjob/tick")!["status"].lastScheduleTime;
  c.advance(120);
  expect(c.get("default/cronjob/tick")!["status"].lastScheduleTime).toBe(last);
});

test("cron schedules", () => {
  // Second 0 is Friday, 0:00.
  const morning = 8 * 3600;
  expect(nextRun("0 6 * * *", morning)).toBe(30 * 3600);
  expect(nextRun("*/15 8-10 * * fri", morning + 60)).toBe(morning + 15 * 60);
  expect(nextRun("0 0 1 jan *", 0)).toBe((Date.UTC(2027, 0, 1) - Date.UTC(2026, 2, 13)) / 1000);
  expect(nextRun("0 0 31 2 *", 0)).toBeUndefined();
  expect(cronError("0 25 * * *")).toBe("end of range (25) above maximum (23): 25");
  expect(cronError("0 6 * *")).toContain("expected exactly 5 fields, found 4");
});

const podSpec = (more: object): Manifest["spec"] => ({
  containers: [{ name: "a", image: "nginx" }],
  ...more,
});

const pod = (name: string, more: object): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: NS },
  spec: podSpec(more),
});

test("the scheduler says why not", () => {
  const c = small(
    pod("big", {
      containers: [{ name: "a", image: "nginx", resources: { requests: { memory: "64Gi" } } }],
    }),
    pod("picky", { nodeSelector: { disk: "ssd" } }),
    pod("claimless", { volumes: [{ name: "v", persistentVolumeClaim: { claimName: "nope" } }] }),
  );
  c.patch("node/node-1", { spec: { unschedulable: true } });
  c.advance(2);
  const said = events(c, "FailedScheduling").join("\n");
  expect(said).toContain(
    "0/2 nodes are available: 1 Insufficient memory, 1 node(s) were unschedulable. preemption: ",
  );
  expect(said).toContain("1 node(s) didn't match Pod's node affinity/selector");
  expect(said).toContain('0/2 nodes are available: persistentvolumeclaim "nope" not found.');
  c.patch("node/node-2", { metadata: { labels: { disk: "ssd" } } });
  c.advance(5);
  expect(c.get("default/pod/picky")!["spec"].nodeName).toBe("node-2");
});

const claim = (name: string, storageClassName: string): Manifest => ({
  apiVersion: "v1",
  kind: "PersistentVolumeClaim",
  metadata: { name, namespace: NS },
  spec: {
    accessModes: ["ReadWriteOnce"],
    storageClassName,
    resources: { requests: { storage: "1Gi" } },
  },
});

test("claims: no class, late binding, and a disk that goes with its claim", () => {
  const c = small(claim("a", "fast"), claim("b", "fastest"));
  c.advance(2);
  const volume = c.get("default/persistentvolumeclaim/a")!["spec"].volumeName;
  expect(c.get(`persistentvolume/${volume}`)!["status"].phase).toBe("Bound");
  expect(events(c, "ProvisioningFailed")).toEqual([
    'storageclass.storage.k8s.io "fastest" not found',
  ]);
  c.delete("default/persistentvolumeclaim/a");
  c.advance(2);
  expect(c.list("persistentvolume")).toEqual([]);
});

test("a namespace ends when nothing is left in it", async () => {
  const c = small({ apiVersion: "v1", kind: "Namespace", metadata: { name: "party" } });
  c.apply({
    apiVersion: "v1",
    kind: "ConfigMap",
    metadata: { name: "x", namespace: "party", finalizers: ["example.com/never"] },
  });
  c.delete("namespace/party");
  c.advance(10);
  expect((await kubectl(c, "get ns party")).out).toContain("Terminating");
  const conditions = c.get("namespace/party")!["status"].conditions;
  expect(
    conditions.find((x: Manifest) => x["type"] === "NamespaceFinalizersRemaining").message,
  ).toBe(
    "Some content in the namespace has finalizers remaining: example.com/never in 1 resource instances",
  );
  c.patch("party/configmap/x", { metadata: { finalizers: null } });
  c.advance(2);
  expect(c.get("namespace/party")).toBeUndefined();
});

test("a node that is gone loses its pods after their toleration", () => {
  const c = small(workload("Deployment", "web", "nginx:1", { replicas: 2 }));
  c.advance(10);
  const node = c.get("node/node-1")!;
  const conditions = node["status"].conditions.map((x: Manifest) =>
    x["type"] === "Ready" ? { ...x, status: "Unknown", reason: "NodeStatusUnknown" } : x,
  );
  c.patch("node/node-1", { status: { conditions } });
  c.advance(5);
  expect(ready(c)).toBe(1);
  c.advance(320);
  expect(ready(c)).toBe(2);
  c.patch("node/node-1", { status: { conditions: node["status"].conditions } });
  c.advance(5);
  expect(pods(c)).toHaveLength(2);
  expect(c.get("node/node-1")!["spec"].taints).toBeUndefined();
});
