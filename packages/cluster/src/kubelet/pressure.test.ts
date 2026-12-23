import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "../api";
import { kubectl, small } from "../testing";

const pod = (name: string, script: string, more: object = {}, spec: object = {}): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: "default" },
  spec: {
    nodeName: "node-1",
    containers: [{ name: "a", image: "busybox:1", command: ["sh", "-c", script], ...more }],
    ...spec,
  },
});
const scratch = (emptyDir: object) => ({ volumes: [{ name: "cache", emptyDir }] });
const mounted = { volumeMounts: [{ name: "cache", mountPath: "/cache" }] };
const said = (c: Cluster, reason: string): string[] =>
  c
    .list("event", "default")
    .filter((e) => e["reason"] === reason)
    .map((e) => e["message"]);

test("limits of ephemeral storage and of an emptyDir", async () => {
  const c = small(
    pod(
      "dir",
      "fallocate -l 600M /cache/x; sleep infinity",
      mounted,
      scratch({ sizeLimit: "500Mi" }),
    ),
    pod("layer", "fallocate -l 2G /tmp/x; sleep infinity", {
      resources: { limits: { "ephemeral-storage": "1Gi" } },
    }),
  );
  c.advance(30);
  const { out } = await kubectl(c, "get pods");
  expect(out).toMatch(/dir +0\/1 +Evicted/);
  expect(out).toMatch(/layer +0\/1 +Evicted/);
  expect(said(c, "Evicted").toSorted()).toEqual([
    "Pod ephemeral local storage usage exceeds the total limit of containers 1Gi. ",
    'Usage of EmptyDir volume "cache" exceeds the limit "500Mi". ',
  ]);
}, 30_000);

test("disk pressure: taint, eviction of the biggest, and recovery", async () => {
  const c = small(
    pod("quiet", "sleep infinity"),
    pod("hog", "fallocate -l 75G /cache/x; sleep infinity", mounted, scratch({})),
  );
  c.advance(21);
  const node = (await kubectl(c, "describe node node-1")).out;
  expect(node).toMatch(/DiskPressure +True +.*KubeletHasDiskPressure +kubelet has disk pressure/);
  expect(node).toContain("node.kubernetes.io/disk-pressure:NoSchedule");
  expect(node).toContain("Attempting to reclaim ephemeral-storage");
  const shown = (await kubectl(c, "describe pod hog")).out;
  expect(shown).toMatch(
    /Status: +Failed\nReason: +Evicted\nMessage: +The node was low on resource: ephemeral-storage\. Threshold quantity: 10737418240, available: \S+\. \n/,
  );
  expect((await kubectl(c, "get pods")).out).toMatch(/quiet +1\/1 +Running/);
  c.advance(90);
  expect((await kubectl(c, "describe node node-1")).out).toMatch(/DiskPressure +False/);
  expect(c.get("node/node-1")!["spec"].taints).toBeUndefined();
}, 30_000);

test("memory pressure evicts who is over the request", () => {
  const room = { resources: { requests: { memory: "1Gi" } } };
  const c = small(
    pod("fair", "sleep infinity", room),
    pod("greedy", "dd if=/dev/zero of=/cache/x bs=1M count=16300; sleep infinity", mounted, {
      ...scratch({ medium: "Memory", sizeLimit: "16Gi" }),
    }),
  );
  c.advance(21);
  expect(c.get("default/pod/greedy")!["status"].reason).toBe("Evicted");
  expect(c.get("default/pod/greedy")!["status"].message).toMatch(
    /^The node was low on resource: memory\. Threshold quantity: 100Mi, available: 0\. Container a was using \S+, request is 0, has larger consumption of memory\. $/,
  );
  expect(c.get("default/pod/fair")!["status"].phase).toBe("Running");
});
