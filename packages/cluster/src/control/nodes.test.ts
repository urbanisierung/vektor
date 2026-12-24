import { expect, test } from "vite-plus/test";
import type { Manifest } from "../api";
import { baseline, kubectl } from "../testing";

const deployment = (name: string, replicas: number, spec: object): Manifest => ({
  apiVersion: "apps/v1",
  kind: "Deployment",
  metadata: { name, namespace: "default" },
  spec: {
    replicas,
    selector: { matchLabels: { app: name } },
    template: {
      metadata: { labels: { app: name } },
      spec: { containers: [{ name: "web", image: "nginx" }], ...spec },
    },
  },
});
const onNode = (name: string): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "old", namespace: "default" },
  spec: { nodeName: name, containers: [{ name: "web", image: "nginx" }] },
});

test("a stopped kubelet: NotReady after 40 seconds, pods Terminating until it is back", async () => {
  const c = baseline();
  c.apply(onNode("node-5"));
  c.advance(60);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  const pod = c.list("pod", "console").find((p) => p["spec"].nodeName === "node-5")!;
  const { podIP } = pod["status"];
  c.host("node-5")!.setRunning("kubelet", false);
  c.advance(20);
  expect(await run("get node node-5")).toMatch(/node-5\s+Ready/);
  expect(await run(`logs -n console ${pod.metadata.name}`)).toContain(
    ":10250: connect: connection refused",
  );
  c.advance(40);
  expect(await run("get node node-5")).toMatch(/node-5\s+NotReady/);
  const described = await run("describe node node-5");
  expect(described).toMatch(
    /Ready\s+Unknown.*NodeStatusUnknown\s+Kubelet stopped posting node status\./,
  );
  expect(described).toContain("node.kubernetes.io/unreachable:NoExecute");
  expect(await run("top nodes")).toMatch(/node-5\s+<unknown>/);
  // The containers know nothing of this.
  expect(c.dial(null, podIP, 8080, { protocol: "tcp" }).error).toBeUndefined();
  c.advance(330);
  expect(await run("get pod old")).toMatch(/old\s+1\/1\s+Terminating|old\s+0\/1\s+Terminating/);
  c.host("node-5")!.setRunning("kubelet", true);
  c.advance(10);
  expect(await run("get node node-5")).toMatch(/node-5\s+Ready/);
  expect(await run("get pod old")).toContain("NotFound");
});

test("without containerd the node says so; without power its pods do not answer", async () => {
  const c = baseline();
  c.apply(onNode("node-4"));
  c.advance(60);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  const { podIP } = c.get("default/pod/old")!["status"];
  c.host("node-4")!.setRunning("containerd", false);
  c.advance(5);
  expect(await run("describe node node-4")).toMatch(
    /Ready\s+False.*KubeletNotReady\s+container runtime is down/,
  );
  c.host("node-4")!.setRunning("containerd", true);
  c.advance(5);
  expect(await run("get node node-4")).toMatch(/node-4\s+Ready/);
  c.patch("node/node-4", { metadata: { annotations: { "hyperloaf.example/power": "off" } } });
  expect(c.dial(null, podIP, 80, { protocol: "tcp" }).error).toBe("timeout");
  c.advance(60);
  expect(await run("get node node-4")).toMatch(/node-4\s+NotReady/);
  c.patch("node/node-4", { metadata: { annotations: { "hyperloaf.example/power": null } } });
  c.advance(30);
  expect(await run("get pod old")).toMatch(/1\/1\s+Running\s+1 /);
});

test("cordon, taints and drain, with a budget that makes kubectl wait", async () => {
  const c = baseline();
  c.advance(60);
  const run = async (line: string): Promise<string> => (await kubectl(c, line, { flow: true })).out;
  c.apply(deployment("shop", 2, { nodeSelector: { disk: "ssd" } }));
  c.apply({
    apiVersion: "policy/v1",
    kind: "PodDisruptionBudget",
    metadata: { name: "shop", namespace: "default" },
    spec: { minAvailable: 2, selector: { matchLabels: { app: "shop" } } },
  });
  c.advance(20);
  const out = await run("drain node-4 --ignore-daemonsets --delete-emptydir-data --timeout=7s");
  expect(out).toContain("evicting pod default/shop-");
  expect(out).toContain(
    `(will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.`,
  );
  expect(await run("get node node-4")).toContain("Ready,SchedulingDisabled");
  expect(await run("get pdb shop -o yaml")).toContain("reason: InsufficientPods");
  expect(await run("uncordon node-4")).toBe("node/node-4 uncordoned\n");
});

test("the scheduler says why a pod fits nowhere", async () => {
  const c = baseline();
  c.advance(40);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  c.apply(
    deployment("apart", 6, {
      affinity: {
        podAntiAffinity: {
          requiredDuringSchedulingIgnoredDuringExecution: [
            {
              labelSelector: { matchLabels: { app: "apart" } },
              topologyKey: "kubernetes.io/hostname",
            },
          ],
        },
      },
    }),
  );
  c.apply(
    deployment("even", 2, {
      nodeSelector: { disk: "ssd" },
      topologySpreadConstraints: [
        {
          maxSkew: 1,
          minDomains: 2,
          topologyKey: "kubernetes.io/hostname",
          whenUnsatisfiable: "DoNotSchedule",
          labelSelector: { matchLabels: { app: "even" } },
        },
      ],
    }),
  );
  c.advance(10);
  const events = await run("get events --field-selector reason=FailedScheduling");
  expect(events).toContain(
    "0/6 nodes are available: 1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: }, 5 node(s) didn't match pod anti-affinity rules. preemption: ",
  );
  expect(events).toContain("1 node(s) didn't match pod topology spread constraints");
});
