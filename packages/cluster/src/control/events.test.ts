import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

test("a refusal that comes again and again is one event with a count", async () => {
  const c = baseline();
  c.advance(90);
  c.apply({
    apiVersion: "v1",
    kind: "ResourceQuota",
    metadata: { name: "none", namespace: "console" },
    spec: { hard: { pods: "1" } },
  });
  const pod = c.list("pod", "console").find((p) => p.metadata.name.startsWith("mailer"))!;
  c.delete(`console/pod/${pod.metadata.name}`);
  c.advance(120);
  const lines = (await kubectl(c, "get events -n console")).out
    .split("\n")
    .filter((l) => l.includes("FailedCreate"));
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatch(/^\S+ \(x\d+ over \S+\) +Warning +FailedCreate +replicaset\/mailer/);
});

test("the metrics-server has its usual label", async () => {
  const c = baseline();
  c.advance(90);
  const out = (await kubectl(c, "get pods -n kube-system -l k8s-app=metrics-server")).out;
  expect(out).toContain("metrics-server-");
});
