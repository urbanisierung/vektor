import { expect, test } from "vite-plus/test";
import type { Manifest } from "../api";
import { baseline, kubectl } from "../testing";

const pod = (name: string, spec: object = {}, resources: object = {}): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: "default", labels: { app: name.replace(/-\d+$/, "") } },
  spec: { containers: [{ name: "web", image: "nginx", resources }], ...spec },
});

test("an important pod pushes others out; one that may not preempt waits", async () => {
  const c = baseline();
  c.advance(30);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  // Only node-4 has the disk; six of these fill it.
  const disk = { nodeSelector: { disk: "ssd" } };
  for (let i = 0; i < 6; i++) c.apply(pod(`filler-${i}`, disk, { requests: { cpu: "1200m" } }));
  c.advance(20);
  await run("create priorityclass polite --value=1000 --preemption-policy=Never");
  await run("create priorityclass urgent --value=1000000");
  c.apply(pod("patient", { ...disk, priorityClassName: "polite" }, { requests: { cpu: "3" } }));
  c.advance(5);
  expect(await run("describe pod patient")).toContain(
    "preemption: not eligible due to preemptionPolicy=Never.",
  );
  c.apply(pod("boss", { ...disk, priorityClassName: "urgent" }, { requests: { cpu: "3" } }));
  c.advance(1);
  expect(await run("get pod boss -o wide")).toMatch(/Pending.*<none>\s+node-4/);
  expect(await run("get events --field-selector reason=Preempted")).toMatch(
    /pod\/filler-\d\s+Preempted by pod [0-9a-f-]{36} on node node-4/,
  );
  c.advance(40);
  expect(await run("get pod boss")).toMatch(/1\/1\s+Running/);
});

test("limit ranges fill in and forbid, quotas count, a global default priority applies", async () => {
  const c = baseline();
  c.advance(10);
  const run = async (line: string | string[]): Promise<string> => (await kubectl(c, line)).out;
  c.apply({
    apiVersion: "v1",
    kind: "LimitRange",
    metadata: { name: "bounds", namespace: "default" },
    spec: {
      limits: [{ type: "Container", defaultRequest: { cpu: "100m" }, max: { memory: "256Mi" } }],
    },
  });
  await run("create quota small --hard=requests.cpu=150m,pods=5");
  c.apply({
    apiVersion: "scheduling.k8s.io/v1",
    kind: "PriorityClass",
    metadata: { name: "everyone" },
    value: 7,
    globalDefault: true,
  });
  await run("run one --image=nginx");
  c.advance(10);
  const described = await run("describe pod one");
  expect(described).toContain(
    "LimitRanger plugin set: cpu, memory request for container one; memory limit for container one",
  );
  expect(described).toContain("Priority Class Name:  everyone");
  expect(await run("describe limits bounds")).toMatch(
    /Container\s+memory\s+-\s+256Mi\s+256Mi\s+256Mi/,
  );
  expect(await run("describe quota small")).toMatch(/pods\s+1\s+5\nrequests.cpu\s+100m\s+150m/);
  expect(await run("run two --image=nginx")).toBe(
    'Error from server (Forbidden): pods "two" is forbidden: exceeded quota: small, requested: requests.cpu=100m, used: requests.cpu=100m, limited: requests.cpu=150m\n',
  );
  expect(
    await run(
      "run big --image=nginx --overrides=" +
        JSON.stringify({
          spec: {
            containers: [{ name: "big", image: "nginx", resources: { limits: { memory: "1Gi" } } }],
          },
        }),
    ),
  ).toBe(
    'Error from server (Forbidden): pods "big" is forbidden: maximum memory usage per Container is 256Mi, but limit is 1Gi\n',
  );
});
