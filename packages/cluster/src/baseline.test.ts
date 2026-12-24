import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "./api";
import { APPS } from "./apps";
import { BASELINE, DOMAIN } from "./baseline";
import { createCluster } from "./cluster";
import { isTrue } from "./store/conditions";
import { podStatus } from "./tables/workloads";
import { kubectl } from "./testing";

const NS = { namespace: "console", flow: true };
const visit = (c: Cluster) => {
  const reply = c.dial(null, `console.${DOMAIN}`, 443, { protocol: "http", path: "/" });
  return reply.error ?? reply.status;
};
const backends = (c: Cluster): Manifest[] =>
  c.list("pod", "console").filter((p) => p.metadata.labels?.["app"] === "console-backend");
const states = (c: Cluster): string[] => backends(c).map(podStatus);

test("the baseline is up within a minute, and stays so", () => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  const pods = c.list("pod");
  expect(pods.length).toBeGreaterThan(55);
  expect(
    pods
      .filter((p) => podStatus(p) !== "Running" || !isTrue(p, "Ready"))
      .map((p) => p.metadata.name),
  ).toEqual([]);
  expect(visit(c)).toBe(200);
  c.advance(300);
  const restarts = c
    .list("pod")
    .flatMap((p) => p["status"].containerStatuses.map((s: Manifest) => s["restartCount"]));
  expect(Math.max(...restarts)).toBe(0);
});

const names = (seed: number) => {
  const c = createCluster({ apps: APPS, manifests: BASELINE, seed });
  c.advance(30);
  return JSON.stringify(c.list("pod"));
};

test("the same seed gives the same cluster", () => {
  expect(names(7)).toBe(names(7));
  expect(names(7)).not.toBe(names(8));
});

test("the password of the backend: gone, wrong, right", async () => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  const secret = c.get("console/secret/console-secrets")!;
  const restart = () => kubectl(c, "rollout restart deploy/console-backend", NS);

  await kubectl(
    c,
    [
      "patch",
      "secret",
      "console-secrets",
      "--type=json",
      "-p",
      '[{"op":"remove","path":"/data/DB_PASSWORD"}]',
    ],
    NS,
  );
  await restart();
  c.advance(15);
  expect(states(c)).toContain("CreateContainerConfigError");
  // The old ones still work.
  expect(visit(c)).toBe(200);

  await kubectl(
    c,
    [
      "patch",
      "secret",
      "console-secrets",
      "-p",
      `{"data":{"DB_PASSWORD":"${btoa("jam-side-down")}"}}`,
    ],
    NS,
  );
  c.advance(30);
  expect(states(c)).toContain("CrashLoopBackOff");
  const broken = backends(c).find((p) => podStatus(p) === "CrashLoopBackOff")!.metadata.name;
  const { out } = await kubectl(c, `logs ${broken} --previous`, { namespace: "console" });
  expect(out).toContain(
    'org.postgresql.util.PSQLException: FATAL: password authentication failed for user "console"',
  );

  c.apply(secret);
  await restart();
  const status = await kubectl(c, "rollout status deploy/console-backend", NS);
  expect(status.out).toContain('deployment "console-backend" successfully rolled out');
  c.advance(5);
  expect(states(c)).toEqual(["Running", "Running", "Running"]);
  expect(visit(c)).toBe(200);
});

test("without redis the console is down", async () => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  await kubectl(c, "scale sts/redis -n platform --replicas=0", NS);
  c.advance(30);
  expect(backends(c).some((p) => isTrue(p, "Ready"))).toBe(false);
  const { podIP, name } = {
    podIP: backends(c)[0]!["status"].podIP,
    name: backends(c)[0]!.metadata.name,
  };
  const ready = c.exec(
    `console/pod/${name}`,
    undefined,
    ["curl", "-s", `http://${podIP}:8080/ready`],
    "",
  );
  expect(JSON.parse(ready.stdout).components).toMatchObject({
    db: { status: "UP" },
    redis: { status: "DOWN" },
  });
  expect(visit(c)).toBeGreaterThanOrEqual(500);
  await kubectl(c, "scale sts/redis -n platform --replicas=1", NS);
  c.advance(30);
  expect(visit(c)).toBe(200);
});

test("a quiet second costs little", () => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(120);
  const start = performance.now();
  c.advance(300);
  const each = (performance.now() - start) / 300;
  expect(each).toBeLessThan(2);
});
