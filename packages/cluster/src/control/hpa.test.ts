import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { baseline, kubectl } from "../testing";

const out = async (c: Cluster, line: string): Promise<string> => (await kubectl(c, line)).out;

/** Orders from the mailer's pod: billing-worker takes twenty of them every five seconds in each pod. */
function flood(c: Cluster, from: string, messages: number): void {
  for (let i = 0; i < messages; i++)
    c.dial(`console/pod/${from}`, "rabbitmq.platform", 5672, {
      protocol: "amqp",
      method: "publish",
      path: "invoices",
      headers: { user: "console", password: "crumbs" },
      body: "1",
    });
}
const mailerPod = (c: Cluster): string =>
  c.list("pod", "console").find((p) => p.metadata.name.startsWith("mailer"))!.metadata.name;

test("workers are busy while the queue is full, and the autoscaler follows", async () => {
  const c = baseline();
  c.advance(90);
  expect(
    await out(c, "autoscale deployment billing-worker -n console --min=2 --max=8 --cpu=80%"),
  ).toBe("horizontalpodautoscaler.autoscaling/billing-worker autoscaled\n");
  c.advance(20);
  expect(await out(c, "get hpa -n console")).toMatch(
    /billing-worker\s+Deployment\/billing-worker\s+cpu: \d+%\/80%\s+2\s+8\s+2\b/,
  );
  const pod = mailerPod(c);
  for (let i = 0; i < 12; i++) {
    flood(c, pod, 200);
    c.advance(10);
  }
  expect(c.get("console/deployment/billing-worker")!["spec"].replicas).toBe(8);
  expect(await out(c, "top pods -n console --sort-by=cpu")).toMatch(/billing-worker-\S+\s+1\d\dm/);
  const described = await out(c, "describe hpa billing-worker -n console");
  expect(described).toContain("AbleToScale");
  expect(described).toContain(
    "ScalingActive   True    ValidMetricFound  the HPA was able to successfully calculate a replica count from cpu resource utilization (percentage of request)",
  );
  expect(described).toContain(
    "ScalingLimited  True    TooManyReplicas   the desired replica count is more than the maximum replica count",
  );
  expect(described).toMatch(
    /SuccessfulRescale.*New size: 3; reason: cpu resource utilization \(percentage of request\) above target/,
  );
  // Quiet again: nothing goes down for five minutes.
  c.advance(120);
  expect(await out(c, "describe hpa billing-worker -n console")).toContain("ScaleDownStabilized");
  expect(c.get("console/deployment/billing-worker")!["spec"].replicas).toBe(8);
  c.advance(300);
  expect(c.get("console/deployment/billing-worker")!["spec"].replicas).toBe(2);
});

test("without requests or without a metrics-server the targets are unknown, and say why", async () => {
  const c = baseline();
  const { spec } = c.get("console/deployment/mailer")!;
  const [mailer] = spec.template.spec.containers;
  c.patch("console/deployment/mailer", {
    spec: { template: { spec: { containers: [{ ...mailer, resources: {} }] } } },
  });
  c.advance(60);
  await out(c, "autoscale deployment mailer -n console --max=3");
  c.advance(20);
  expect(await out(c, "get hpa -n console")).toContain("cpu: <unknown>/80%");
  expect(await out(c, "describe hpa mailer -n console")).toContain(
    "failed to get cpu utilization: missing request for cpu in container mailer of Pod mailer-",
  );
  await out(c, "scale deployment metrics-server -n kube-system --replicas=0");
  c.advance(60);
  expect(await out(c, "top nodes")).toBe("error: Metrics API not available\n");
  expect(await out(c, "describe hpa mailer -n console")).toContain(
    "unable to fetch metrics from resource metrics API: the server is currently unable to handle the request (get pods.metrics.k8s.io)",
  );
});
