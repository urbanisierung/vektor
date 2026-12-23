import { APPS, BASELINE, type Cluster, createCluster, DOMAIN, type Hop } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { createTraffic, flowsOf, measure, quantity, type Traffic, tripOf } from "./traffic";

const up = (): Cluster => {
  const c = createCluster({ apps: APPS, manifests: BASELINE });
  c.advance(60);
  c.hops();
  return c;
};
const visit = (c: Cluster, name: string) => {
  c.hops();
  c.dial(null, `${name}.${DOMAIN}`, 443, { protocol: "http", path: "/api/customers" });
  return tripOf(name, c.hops());
};
const ways = (c: Cluster, name: string): (string | null)[] =>
  visit(c, name).legs.map((l) => `${l.ok ? "" : "!"}${l.via}`);

const hop = (status: number, to = "a/pod/y"): Hop => ({
  from: "a/pod/x",
  host: "y",
  port: 1,
  protocol: "tcp",
  via: "a/service/y",
  to,
  depth: 0,
  status,
});

test("a request goes from the door to the database", () => {
  const c = up();
  expect(visit(c, "console").status).toBe(200);
  expect(ways(c, "console")).toEqual([
    "console/ingress/console",
    "console/service/console-frontend",
    "console/service/console-backend",
    "console/service/accounts-db",
  ]);
  expect(ways(c, "grandma")).toEqual([
    "loaf-grandma/ingress/toasters",
    "loaf-grandma/service/toaster-gateway",
    "loaf-grandma/service/toast-engine",
  ]);
});

test("a request that fails ends at the one to blame", () => {
  const c = up();
  c.patch("platform/statefulset/redis", { spec: { replicas: 0 } });
  c.advance(3);
  // While the backend still counts as ready it answers, and says no.
  expect(visit(c, "console")).toMatchObject({ status: 502 });
  expect(visit(c, "console").legs.at(-1)).toMatchObject({ to: null, ok: false });
  c.advance(30);
  // Then nobody is behind the Service any more.
  expect(ways(c, "console").at(-1)).toBe("!console/service/console-backend");
  c.delete("console/ingress/console");
  const lost = visit(c, "console");
  expect(lost.status).toBe(404);
  expect(lost.legs).toHaveLength(1);
});

test("connections of the same way are counted together", () => {
  expect(flowsOf([hop(200), hop(200), hop(503), { ...hop(200), from: null }])).toMatchObject([
    { ok: true, count: 2 },
    { ok: false, count: 1 },
  ]);
});

test("gauges: load, queues, disks; no load without a metrics-server", async () => {
  const c = up();
  const all = await measure(c);
  expect(Object.keys(all.nodes)).toHaveLength(6);
  expect(all.nodes["node-1"]!.memory).toBeGreaterThan(0.02);
  expect(all.nodes["node-1"]!.memory).toBeLessThan(1);
  // The static pods of the control plane have no memory limit, so they show no load.
  const load = Object.entries(all.pods).filter(([name]) => !name.endsWith("-control-1"));
  expect(load.every(([, v]) => v > 0 && v < 1)).toBe(true);
  expect(all.queues["platform/pod/rabbitmq-0"]).toEqual({
    invoices: expect.any(Number),
    mails: expect.any(Number),
  });
  expect(all.disks["console/persistentvolumeclaim/data-accounts-db-0"]).toBeGreaterThan(0);
  c.patch("kube-system/deployment/metrics-server", { spec: { replicas: 0 } });
  c.advance(5);
  expect((await measure(c)).nodes).toEqual({});
});

test("quantities", () => {
  expect([quantity("250m"), quantity("2"), quantity("1Ki"), quantity("5M")]).toEqual([
    0.25, 2, 1024, 5e6,
  ]);
});

test("tells about visitors, talk between apps and gauges, second by second", async () => {
  const c = up();
  const told: Traffic[] = [];
  const step = createTraffic(c, (t) => told.push(t));
  for (let i = 0; i < 20; i++) {
    c.advance(1);
    step();
    await Promise.resolve();
  }
  await new Promise((done) => setTimeout(done, 0));
  expect(told.flatMap((t) => t.trips)).toHaveLength(10);
  expect(told.flatMap((t) => t.trips).every((t) => t.status === 200)).toBe(true);
  expect(told.flatMap((t) => t.flows).some((f) => f.via === "platform/service/rabbitmq")).toBe(
    true,
  );
  expect(told.filter((t) => t.gauges).length).toBeGreaterThan(0);
});
