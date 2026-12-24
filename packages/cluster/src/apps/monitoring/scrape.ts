/** Where Prometheus looks, every 15 seconds, and what it finds. */
import type { Container, Manifest, Reply } from "../../api";
import type { Process } from "../../kubelet/process";
import { isTrue } from "../../store/conditions";
import type { Json } from "../../util/json";
import { goError, stamp } from "../lib";
import { unix } from "./eval";
import { point, type Point, read } from "./exposition";
import { kubeletMetrics, nodeMetrics } from "./runtime";
import { stateMetrics } from "./state";
import type { Labels, Tsdb } from "./tsdb";

export const INTERVAL = 15;

export interface Target {
  job: string;
  url: string;
  labels: Labels;
  health: "up" | "down";
  error: string;
  /** When it was scraped last. */
  at: number;
}

type Answer = Point[] | string;

/** Pods of an app that are not over, with an address. */
const podsOf = (pods: readonly Manifest[], namespace: string, app: string): Manifest[] =>
  pods.filter(
    (p) =>
      p.metadata.namespace === namespace &&
      p.metadata.labels?.["app"] === app &&
      p["status"]?.podIP &&
      !/Succeeded|Failed/.test(p["status"].phase),
  );

const trouble = (reply: Reply, url: string, host: string, port: number): string => {
  if (reply.error !== undefined) return `Get "${url}": ${goError(reply, host, port)}`;
  return `server returned HTTP status ${reply.status}`;
};

function http(c: Container, ip: string, port: number, path: string): { url: string; got: Answer } {
  const url = `http://${ip}:${port}${path}`;
  const reply = c.dial(ip, port, { protocol: "http", method: "GET", path });
  if (reply.error !== undefined || reply.status >= 300)
    return { url, got: trouble(reply, url, ip, port) };
  return { url, got: read(reply.body) };
}

function redis(c: Container, ip: string): { url: string; got: Answer } {
  const url = `http://${ip}:6379/metrics`;
  const reply = c.dial(ip, 6379, { protocol: "redis", body: "INFO" });
  if (reply.error !== undefined) return { url, got: trouble(reply, url, ip, 6379) };
  const info: string = (JSON.parse(reply.body) as Json).ok ?? "";
  const field = (name: string): number =>
    Number(new RegExp(`^${name}:(\\d+)`, "m").exec(info)?.[1] ?? 0);
  return {
    url,
    got: [
      point("redis_up", 1),
      point("redis_memory_used_bytes", field("used_memory")),
      point("redis_memory_max_bytes", field("maxmemory")),
      point("redis_connected_clients", field("connected_clients")),
      point("redis_db_keys", Number(/^db0:keys=(\d+)/m.exec(info)?.[1] ?? 0), { db: "db0" }),
    ],
  };
}

const APPS: [job: string, namespace: string, app: string, port: number, path: string][] = [
  ["prometheus", "monitoring", "prometheus", 9090, "/metrics"],
  ["alertmanager", "monitoring", "alertmanager", 9093, "/metrics"],
  ["grafana", "monitoring", "grafana", 3000, "/metrics"],
  ["loki", "monitoring", "loki", 3100, "/metrics"],
  ["console-backend", "console", "console-backend", 8080, "/actuator/prometheus"],
  ["rabbitmq", "platform", "rabbitmq", 15692, "/metrics"],
];

export class Scraper {
  targets: Target[] = [];
  private readonly db: Tsdb;

  constructor(db: Tsdb) {
    this.db = db;
  }

  private take(
    c: Container,
    job: string,
    instance: string,
    url: string,
    got: Answer,
    labels: Labels = {},
  ): void {
    const time = unix(c.now);
    const all: Labels = { ...labels, instance, job };
    const up = typeof got !== "string";
    if (up) for (const p of got) this.db.add(p.name, p.labels, time, p.value, job, all);
    this.db.add("up", all, time, Number(up), job);
    this.targets.push({
      job,
      url,
      labels: all,
      health: up ? "up" : "down",
      error: up ? "" : got,
      at: c.now,
    });
  }

  private apps(c: Container, pods: readonly Manifest[]): void {
    for (const [job, namespace, app, port, path] of APPS)
      for (const pod of podsOf(pods, namespace, app)) {
        const ip = pod["status"].podIP as string;
        const { url, got } = http(c, ip, port, path);
        this.take(c, job, `${ip}:${port}`, url, got, {
          namespace,
          pod: pod.metadata.name,
          service: app,
        });
      }
    for (const pod of podsOf(pods, "platform", "redis")) {
      const ip = pod["status"].podIP as string;
      const { url, got } = redis(c, ip);
      this.take(c, "redis", `${ip}:6379`, url, got, {
        namespace: "platform",
        pod: pod.metadata.name,
        service: "redis",
      });
    }
  }

  private cluster(c: Container, pods: readonly Manifest[]): void {
    const tel = (c as Process).observe();
    const [ksm] = podsOf(pods, "monitoring", "kube-state-metrics");
    if (ksm) {
      const ip = ksm["status"].podIP as string;
      const { url, got } = http(c, ip, 8080, "/metrics");
      this.take(
        c,
        "kube-state-metrics",
        `${ip}:8080`,
        url,
        typeof got === "string" ? got : stateMetrics(c),
      );
    }
    for (const node of c.api.list("node")) {
      const { name } = node.metadata;
      const ip = node["status"]?.addresses?.find((a: Json) => a.type === "InternalIP")?.address;
      const url = `https://${ip}:10250/metrics/cadvisor`;
      const silent = node["status"]?.conditions?.find((x: Json) => x.type === "Ready")?.status;
      this.take(
        c,
        "kubelet",
        `${ip}:10250`,
        url,
        silent === "Unknown"
          ? `Get "${url}": dial tcp ${ip}:10250: connect: no route to host`
          : kubeletMetrics(c, tel, name, pods, INTERVAL),
        { node: name },
      );
    }
    for (const pod of podsOf(pods, "monitoring", "node-exporter")) {
      const ip = pod["status"].podIP as string;
      const node = pod["spec"].nodeName as string;
      const url = `http://${ip}:9100/metrics`;
      const got = isTrue(pod, "Ready")
        ? nodeMetrics(c, tel, node, pods)
        : `Get "${url}": dial tcp ${ip}:9100: connect: connection refused`;
      this.take(c, "node-exporter", `${ip}:9100`, url, got, { node });
    }
  }

  /** The blackbox exporter: every host of an Ingress, once a minute. */
  private outside(c: Container): void {
    const tel = (c as Process).observe();
    const before = (c.memory["probes"] ?? []) as [string, Point[]][];
    let found = before;
    if (!before.length || c.now - (c.memory["probed"] as number) >= 60) {
      const hosts = new Map<string, string>();
      for (const ingress of c.api.list("ingress"))
        for (const rule of ingress["spec"].rules ?? [])
          if (rule.host)
            hosts.set(rule.host, rule.host.startsWith("grafana.") ? "/api/health" : "/");
      found = [...hosts].map(([host, path]) => {
        const { status, expires } = tel.probe(host, path);
        const values = [
          point("probe_success", Number(status >= 200 && status < 400)),
          point("probe_http_status_code", status),
        ];
        if (expires !== undefined) values.push(point("probe_ssl_earliest_cert_expiry", expires));
        return [`https://${host}${path}`, values] as [string, Point[]];
      });
      c.memory["probes"] = found;
      c.memory["probed"] = c.now;
    }
    for (const [instance, values] of found)
      this.take(c, "blackbox", instance, `http://blackbox-exporter:9115/probe`, values);
  }

  /** Throws nothing: a cluster that does not answer is a line in the log. */
  run(c: Container): void {
    this.db.begin();
    this.targets = [];
    try {
      const pods = c.api.list("pod");
      this.take(c, "apiserver", "10.0.0.10:6443", "https://10.0.0.10:6443/metrics", []);
      this.apps(c, pods);
      this.cluster(c, pods);
      this.outside(c);
    } catch (error) {
      const why = (error as Error).message;
      c.log(
        `time=${stamp(c)} level=ERROR source=kubernetes.go:141 msg="Unhandled Error" component=k8s_client_runtime logger=UnhandledError err="pkg/mod/k8s.io/client-go/tools/cache/reflector.go: Failed to watch *v1.Pod: failed to list *v1.Pod: ${why.replaceAll('"', '\\"')}"`,
      );
      this.take(
        c,
        "apiserver",
        "10.0.0.10:6443",
        "https://10.0.0.10:6443/metrics",
        `Get "https://10.0.0.10:6443/metrics": ${why}`,
      );
    }
    this.db.end(unix(c.now));
  }
}
