import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "../api";
import { DOMAIN } from "../baseline";
import { baseline, kubectl } from "../testing";

const http = (path = "/", host?: string) => ({
  protocol: "http",
  path,
  ...(host && { headers: { host } }),
});
const podOf = (c: Cluster, namespace: string, app: string): string =>
  `${namespace}/pod/${c.list("pod", namespace).find((p) => p.metadata.labels?.["app"] === app)!.metadata.name}`;
const up = (): Cluster => {
  const c = baseline();
  c.advance(60);
  return c;
};

test("names", () => {
  const c = up();
  const from = podOf(c, "console", "console-backend");
  const tcp = (host: string, port: number) =>
    c.dial(from, host, port, { protocol: "tcp" }).error ?? "open";
  expect(tcp("accounts-db", 5432)).toBe("open");
  expect(tcp("redis.platform", 6379)).toBe("open");
  expect(tcp("redis-0.redis.platform", 6379)).toBe("open");
  expect(tcp("sso.platform.svc", 8080)).toBe("open");
  expect(tcp("sso.platform.svc.cluster.local", 8080)).toBe("open");
  expect(tcp("sso.platform.svc.cluster.local", 81)).toBe("refused");
  expect(tcp("redis", 6379)).toBe("nxdomain");
  expect(tcp("example.org", 80)).toBe("nxdomain");
  c.apply({
    apiVersion: "v1",
    kind: "Service",
    metadata: { name: "cache", namespace: "console" },
    spec: { type: "ExternalName", externalName: "redis.platform.svc.cluster.local" },
  });
  expect(tcp("cache", 6379)).toBe("open");
  // A Service that has nobody behind it.
  c.patch("platform/service/sso", { spec: { selector: { app: "sos" } } });
  c.advance(1);
  expect(tcp("sso.platform", 8080)).toBe("timeout");
});

test("without CoreDNS no names, but addresses", () => {
  const c = up();
  const from = podOf(c, "console", "console-backend");
  const ip = c.get("platform/service/sso")!["spec"].clusterIP;
  c.patch("kube-system/deployment/coredns", { spec: { replicas: 0 } });
  c.advance(10);
  expect(c.dial(from, "sso.platform", 8080, http())).toEqual({
    error: "nxdomain",
    detail: "server misbehaving",
  });
  expect(c.dial(from, ip, 8080, http())).toMatchObject({ status: 200 });
  expect(c.exec(from, undefined, ["nslookup", "sso.platform"], "").stdout).toContain(
    "no servers could be reached",
  );
});

test("from outside through ingress-nginx", () => {
  const c = up();
  const open = (host: string, path = "/") => c.dial(null, host, 443, http(path));
  expect(open(`console.${DOMAIN}`)).toMatchObject({ status: 200 });
  expect(open(`grandma.${DOMAIN}`)).toMatchObject({ status: 200 });
  expect(open(`nope.${DOMAIN}`)).toMatchObject({
    status: 404,
    body: expect.stringContaining("<center>nginx</center>"),
  });
  expect(open("console-frontend.console")).toMatchObject({ error: "nxdomain" });
  c.patch("monitoring/deployment/grafana", { spec: { replicas: 0 } });
  c.advance(5);
  expect(open(`grafana.${DOMAIN}`)).toMatchObject({ status: 503 });
  expect(c.logs(podOf(c, "ingress-nginx", "ingress-nginx-controller")).join("\n")).toContain(
    '"GET / HTTP/2.0" ',
  );
  c.patch("ingress-nginx/deployment/ingress-nginx-controller", { spec: { replicas: 0 } });
  c.advance(5);
  expect(open(`console.${DOMAIN}`)).toMatchObject({ error: "timeout" });
});

const policy = (name: string, namespace: string, spec: object): Manifest => ({
  apiVersion: "networking.k8s.io/v1",
  kind: "NetworkPolicy",
  metadata: { name, namespace },
  spec,
});

test("NetworkPolicies", () => {
  const c = up();
  const redis = (app: string) =>
    c.dial(podOf(c, "console", app), "redis.platform", 6379, { protocol: "tcp" }).error ?? "open";
  c.apply(
    policy("only-backend", "platform", {
      podSelector: { matchLabels: { app: "redis" } },
      ingress: [
        {
          from: [
            {
              namespaceSelector: { matchLabels: { team: "console" } },
              podSelector: { matchLabels: { app: "console-backend" } },
            },
          ],
          ports: [{ port: 6379 }],
        },
      ],
    }),
  );
  expect([redis("console-backend"), redis("mailer")]).toEqual(["open", "timeout"]);
  // Who forbids all egress forbids DNS.
  c.apply(
    policy("quiet", "console", {
      podSelector: { matchLabels: { app: "console-backend" } },
      policyTypes: ["Egress"],
    }),
  );
  expect(redis("console-backend")).toBe("nxdomain");
  c.apply(
    policy("quiet", "console", {
      podSelector: { matchLabels: { app: "console-backend" } },
      policyTypes: ["Egress"],
      egress: [
        { ports: [{ port: 53, protocol: "UDP" }] },
        { to: [{ namespaceSelector: {} }], ports: [{ port: 6379 }] },
      ],
    }),
  );
  expect(redis("console-backend")).toBe("open");
});

test("kubectl describes a Service whose port has no name", async () => {
  const c = up();
  c.apply({
    apiVersion: "v1",
    kind: "Service",
    metadata: { name: "edge", namespace: "platform" },
    spec: { type: "LoadBalancer", selector: { app: "redis" }, ports: [{ port: 6379 }] },
  });
  c.advance(5);
  const { code, out } = await kubectl(c, "describe svc edge", { namespace: "platform" });
  expect(out).toMatch(/Endpoints: +10\.244\.\d+\.\d+:6379/);
  expect(code).toBe(0);
});

test("tells which way a request from outside took, and where it failed", () => {
  const c = up();
  const visit = () => {
    c.hops();
    c.dial(null, `console.${DOMAIN}`, 443, http("/api/customers"));
    return c.hops();
  };
  const [edge, frontend, backend, ...rest] = visit();
  expect(edge).toMatchObject({
    from: null,
    via: "console/ingress/console",
    depth: 0,
    status: 200,
  });
  expect(edge!.to).toMatch(/^ingress-nginx\/pod\/ingress-nginx-controller/);
  expect(frontend).toMatchObject({
    from: edge!.to,
    via: "console/service/console-frontend",
    depth: 1,
    status: 200,
  });
  expect(backend).toMatchObject({ from: frontend!.to, depth: 2, status: 200 });
  expect(rest.map((h) => h.via)).toContain("platform/service/redis");
  expect(rest.every((h) => h.depth === 3 && h.from === backend!.to && h.to !== null)).toBe(true);
  expect(c.hops()).toEqual([]);

  c.patch("console/service/console-backend", { spec: { selector: { app: "nobody" } } });
  c.advance(1);
  expect(visit().map((h) => [h.depth, h.via, h.to !== null, h.error ?? h.status])).toEqual([
    [0, "console/ingress/console", true, 504],
    [1, "console/service/console-frontend", true, 504],
    [2, "console/service/console-backend", false, "timeout"],
  ]);
});
