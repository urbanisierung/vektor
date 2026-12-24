import { expect, test } from "vite-plus/test";
import type { App, Cluster, Manifest } from "../api";
import { createCluster } from "../cluster";
import { kubectl, newborn, small } from "../testing";
import { BASELINE } from "../baseline";
import { podStatus } from "../tables/workloads";
import { parseImage } from "./images";

const pod = (container: object, spec = {}): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "web", namespace: "default" },
  spec: { containers: [{ name: "a", image: "busybox:1", ...container }], ...spec },
});
const config = (kind: string, data: Record<string, string>): Manifest => ({
  apiVersion: "v1",
  kind,
  metadata: { name: "conf", namespace: "default" },
  data,
});
const web = (c: Cluster): Manifest => c.get("default/pod/web")!;
const status = (c: Cluster): string => podStatus(web(c));
const said = (c: Cluster, reason: string): string[] =>
  c
    .list("event", "default")
    .filter((e) => e["reason"] === reason)
    .map((e) => e["message"]);

test("image names", () => {
  expect(parseImage("redis")).toEqual({
    full: "docker.io/library/redis",
    name: "library/redis",
    tag: "latest",
  });
  expect(parseImage("registry.example:5000/a/b:1@sha256:ff")).toEqual({
    full: "registry.example:5000/a/b",
    name: "a/b",
    tag: "1",
  });
});

test("images that are not there", () => {
  const c = small(pod({ image: "docker.io/library/redis:9.9" }));
  c.advance(2);
  expect(status(c)).toBe("ErrImagePull");
  c.advance(3);
  expect(status(c)).toBe("ImagePullBackOff");
  expect(said(c, "Failed")).toContain(
    'Failed to pull image "docker.io/library/redis:9.9": rpc error: code = NotFound desc = failed to pull and unpack image "docker.io/library/redis:9.9": failed to resolve reference "docker.io/library/redis:9.9": docker.io/library/redis:9.9: not found',
  );
  c.patch("default/pod/web", {
    spec: { containers: [{ name: "a", image: "docker.io/library/redis:8.4.0" }] },
  });
  c.advance(10);
  expect(status(c)).toBe("Running");
});

test("missing configuration, and its healing", () => {
  const env = [{ name: "X", valueFrom: { configMapKeyRef: { name: "conf", key: "x" } } }];
  const c = small(pod({ command: ["sleep", "infinity"], env }));
  c.advance(5);
  expect(status(c)).toBe("CreateContainerConfigError");
  expect(said(c, "Failed")).toEqual(['Error: configmap "conf" not found']);
  c.apply(config("ConfigMap", { y: "1" }));
  c.advance(6);
  expect(said(c, "Failed")).toContain("Error: couldn't find key x in ConfigMap default/conf");
  c.apply(config("ConfigMap", { x: "1" }));
  c.advance(6);
  expect(status(c)).toBe("Running");
  expect(c.exec("default/pod/web", undefined, ["printenv", "X"], "").stdout).toBe("1\n");
});

test("mounted files: missing at first, later they follow", () => {
  const mounted = pod(
    { command: ["sleep", "infinity"], volumeMounts: [{ name: "v", mountPath: "/conf" }] },
    { volumes: [{ name: "v", secret: { secretName: "conf" } }] },
  );
  const c = small(mounted);
  c.advance(5);
  expect(status(c)).toBe("ContainerCreating");
  expect(said(c, "FailedMount")).toEqual([
    'MountVolume.SetUp failed for volume "v" : secret "conf" not found',
  ]);
  c.apply(config("Secret", { key: btoa("one") }));
  c.advance(10);
  const cat = () => c.exec("default/pod/web", "a", ["cat", "/conf/key"], "").stdout;
  expect(cat()).toBe("one");
  c.apply(config("Secret", { key: btoa("two") }));
  c.advance(2);
  expect(cat()).toBe("one");
  c.advance(20);
  expect(cat()).toBe("two");
});

test("a crash, the wait that doubles, the log before", async () => {
  const c = small(pod({ command: ["sh", "-c", "echo burnt; exit 3"] }));
  const seen = new Map<number, number>();
  for (let i = 0; i < 200; i++) {
    c.advance(1);
    const { restartCount } = web(c)["status"].containerStatuses?.[0] ?? {};
    if (restartCount !== undefined && !seen.has(restartCount)) seen.set(restartCount, i);
  }
  const waits = [...seen.values()].slice(1, 7).map((at, i, all) => (i ? at - all[i - 1]! : 0));
  expect(waits.slice(1)).toEqual([10, 20, 40, 60, 60].slice(0, waits.length - 1));
  expect(status(c)).toBe("CrashLoopBackOff");
  const state = web(c)["status"].containerStatuses[0];
  expect(state.state.waiting.message).toMatch(
    /^back-off 1m0s|^back-off 60s restarting failed container=a pod=web_default\(/,
  );
  expect(state.lastState.terminated).toMatchObject({ exitCode: 3, reason: "Error" });
  expect((await kubectl(c, "logs web -p")).out).toBe("burnt\n");
  expect((await kubectl(c, "get pod web")).out).toMatch(
    /web +0\/1 +CrashLoopBackOff +\d \(\d+s ago\) +/,
  );
});

test("probes, out of memory, exit in place: with an app", async () => {
  const toaster: App = {
    image: "test/toaster",
    tick(c) {
      if (c.file("/tmp/never")) c.exit(1);
      if (c.memory["leak"]) c.use(10, 1000);
    },
    serve(c, port, { protocol, path }) {
      if (port !== 80) return null;
      if (path === "/break") c.memory["broken"] = true;
      if (path === "/leak") c.memory["leak"] = true;
      return { status: c.memory["broken"] && protocol === "http" ? 500 : 200, body: "" };
    },
  };
  const probe = { httpGet: { path: "/", port: 80 }, periodSeconds: 2, failureThreshold: 2 };
  const c = createCluster({
    apps: [Object.assign(toaster, { tags: ["1"] })],
    manifests: [
      ...BASELINE.filter((m) => m.metadata.name === "node-1").map(newborn),
      pod({
        image: "test/toaster:1",
        readinessProbe: probe,
        livenessProbe: { ...probe, failureThreshold: 4 },
        resources: { limits: { memory: "100Mi" } },
      }),
    ],
  });
  c.advance(10);
  expect(status(c)).toBe("Running");
  const ip = web(c)["status"].podIP;
  const call = (path: string) => c.dial("default/pod/web", ip, 80, { protocol: "http", path });
  expect(call("/").error).toBeUndefined();
  call("/break");
  c.advance(5);
  expect((await kubectl(c, "get pod web")).out).toMatch(/web +0\/1 +Running/);
  expect(said(c, "Unhealthy")).toContain(
    "Readiness probe failed: HTTP probe failed with statuscode: 500",
  );
  c.advance(10);
  expect(said(c, "Killing")).toEqual(["Container a failed liveness probe, will be restarted"]);
  expect(web(c)["status"].containerStatuses[0]).toMatchObject({ restartCount: 1, ready: true });
  call("/leak");
  c.advance(1);
  expect(status(c)).toBe("OOMKilled");
  c.advance(2);
  expect(web(c)["status"].containerStatuses[0].lastState.terminated).toMatchObject({
    exitCode: 137,
    reason: "OOMKilled",
  });
});

const init = (name: string, script: string) => ({
  name,
  image: "busybox:1",
  command: ["sh", "-c", script],
});

test("init containers one after the other, then the rest", () => {
  const c = small(
    pod(
      { command: ["sleep", "infinity"] },
      { initContainers: [init("one", "sleep 3"), init("two", "exit 1")] },
    ),
  );
  c.advance(4);
  expect(status(c)).toBe("Init:0/2");
  c.advance(12);
  expect(status(c)).toMatch(/^Init:(CrashLoopBackOff|Error)$/);
  c.patch("default/pod/web", {
    spec: { initContainers: [init("one", "true"), init("two", "true")] },
  });
  c.advance(30);
  expect(status(c)).toBe("Running");
});

const end = (script: string, restartPolicy: string): string => {
  const c = small(pod({ command: ["sh", "-c", script] }, { restartPolicy }));
  c.advance(10);
  return web(c)["status"].phase;
};

test("restartPolicy decides how a pod ends", () => {
  expect(end("exit 0", "Never")).toBe("Succeeded");
  expect(end("exit 1", "Never")).toBe("Failed");
  expect(end("exit 0", "OnFailure")).toBe("Succeeded");
  expect(end("exit 1", "OnFailure")).toBe("Running");
});

test("logs: follow, tail, and why there are none", async () => {
  const c = small(pod({ command: ["sh", "-c", "while true; do echo toast; sleep 1; done"] }));
  expect((await kubectl(c, "logs web")).out).toContain("Error from server (BadRequest): ");
  c.advance(1);
  expect((await kubectl(c, "logs web")).out).toContain(
    'container "a" in pod "web" is waiting to start: ContainerCreating',
  );
  c.advance(10);
  expect((await kubectl(c, "logs web --tail=2")).out).toBe("toast\ntoast\n");
  expect((await kubectl(c, "logs web -p")).out).toContain(
    'previous terminated container "a" in pod "web" not found',
  );
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 800);
  const { code, out } = await kubectl(c, "logs -f web --tail=1", {
    flow: true,
    signal: stop.signal,
  });
  expect(code).toBe(130);
  expect(out.split("\n").length).toBeGreaterThan(5);
});

test("describe tells the story of a pod", async () => {
  const c = small(pod({ command: ["slep", "1"] }));
  c.advance(8);
  const { out } = await kubectl(c, "describe pod web");
  for (const part of [
    /State: +Waiting\n +Reason: +CrashLoopBackOff/,
    /Last State: +Terminated\n +Reason: +StartError\n +Message: .*exec: "slep": executable file not found in \$PATH: unknown\n +Exit Code: +128/,
    /Successfully assigned default\/web to node-/,
    /Back-off restarting failed container a in pod web_default/,
  ])
    expect(out).toMatch(part);
});
