/** What a player does with Prometheus, Alertmanager, Loki and Grafana. */
import { expect, test } from "vite-plus/test";
import type { Cluster } from "../../api";
import { baseline, kubectl } from "../../testing";

const prom = async (c: Cluster, ...command: string[]): Promise<string> =>
  (await kubectl(c, ["exec", "-n", "monitoring", "prometheus-0", "--", ...command])).out;
const am = async (c: Cluster, ...command: string[]): Promise<string> =>
  (
    await kubectl(c, [
      "exec",
      "-n",
      "monitoring",
      "deploy/alertmanager",
      "--",
      "amtool",
      ...command,
    ])
  ).out;
const get = (c: Cluster, url: string): Promise<string> => prom(c, "curl", "-sg", url);
const api = async (c: Cluster, path: string): Promise<any> =>
  JSON.parse(await get(c, `http://localhost:9090/api/v1/${path}`));
const alerts = async (c: Cluster): Promise<string[]> =>
  (await api(c, "alerts")).data.alerts.map((a: any) => `${a.labels.alertname}:${a.state}`);
const instant = (c: Cluster, query: string): Promise<string> =>
  prom(c, "promtool", "query", "instant", "http://localhost:9090", query);

test("only Watchdog fires on a good day, and all targets are up", { timeout: 60_000 }, async () => {
  const c = baseline();
  c.advance(900);
  expect(await alerts(c)).toEqual(["Watchdog:firing"]);
  expect(await instant(c, "up == 0")).toBe("");
  expect(await instant(c, 'count(kube_pod_status_phase{phase="Running"} == 1)')).toMatch(
    /^\{\} => \d+ @\[\d+\]\n$/,
  );
  expect(await instant(c, 'absent(up{job="nothing"})')).toContain('{job="nothing"} => 1');
  expect(await instant(c, "rate(http_requests_total[5m])")).toContain('uri="/api/customers"');
  expect(await am(c, "alert")).toMatch(/Watchdog\s+2026-03-13 08:00:\d\d UTC/);
  expect(await get(c, "http://localhost:9090/-/healthy")).toBe("Prometheus Server is Healthy.\n");
  const targets = (await api(c, "targets")).data.activeTargets;
  expect(targets.filter((t: any) => t.health !== "up")).toEqual([]);
  expect((await api(c, "query?query=sum(")).error).toBe(
    'invalid parameter "query": 1:5: parse error: unclosed left parenthesis',
  );
  const range = await api(
    c,
    `query_range?query=up{job="prometheus"}&start=${1773388800 + 300}&end=${1773388800 + 360}&step=30s`,
  );
  expect(range.data.result[0].values.map((v: any) => v[1])).toEqual(["1", "1", "1"]);
  expect((await kubectl(c, "logs -n monitoring prometheus-0")).out).not.toContain("level=ERROR");
});

test("a crash loop is pending, then fires, and can be silenced", { timeout: 60_000 }, async () => {
  const c = baseline();
  c.advance(120);
  await kubectl(c, "set env deployment/mailer -n console QUEUE_PASSWORD=wrong");
  c.advance(90);
  expect(await alerts(c)).toContain("KubePodCrashLooping:pending");
  c.advance(150);
  expect(await alerts(c)).toContain("KubePodCrashLooping:firing");
  c.advance(60);
  expect(await am(c, "alert")).toContain("KubePodCrashLooping");
  expect((await kubectl(c, "logs -n monitoring deploy/alertmanager")).out).toContain(
    'receiver=pager integration=webhook[0] aggrGroup="{}:{namespace=\\"console\\", alertname=\\"KubePodCrashLooping\\"}"',
  );
  expect(await am(c, "silence", "add", "KubePodCrashLooping")).toBe(
    "amtool: error: comment required by config\ncommand terminated with exit code 1\n",
  );
  const id = (
    await am(c, "silence", "add", "alertname=KubePodCrashLooping", "--comment=on it", "-d", "2h")
  ).trim();
  expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-a[\da-f]{3}-[\da-f]{12}$/);
  expect(await am(c, "silence", "query")).toContain('alertname="KubePodCrashLooping"');
  expect(await am(c, "alert")).not.toContain("KubePodCrashLooping");
  await am(c, "silence", "expire", id);
  expect(await am(c, "alert")).toContain("KubePodCrashLooping");
  // Without the Alertmanager Prometheus says so.
  await kubectl(c, "scale deployment/alertmanager -n monitoring --replicas=0");
  c.advance(90);
  expect((await kubectl(c, "logs -n monitoring prometheus-0 --tail=1")).out).toContain(
    'msg="Error sending alerts" component=notifier alertmanager=http://alertmanager:9093/api/v2/alerts',
  );
  expect(await alerts(c)).toContain("Watchdog:firing");
});

test(
  "broken rules and a full volume, in the words of Prometheus",
  { timeout: 60_000 },
  async () => {
    const c = baseline();
    c.advance(60);
    const rules = c.get("monitoring/configmap/prometheus-rules")!["data"]["rules.yaml"] as string;
    c.patch("monitoring/configmap/prometheus-rules", {
      data: { "rules.yaml": rules.replace("vector(1)", "vector(1") },
    });
    c.advance(30);
    const said = (await kubectl(c, "logs -n monitoring prometheus-0")).out;
    expect(said).toContain('msg="loading groups failed"');
    expect(said).toContain(
      'rule 2, \\"Watchdog\\": could not parse expression: 1:9: parse error: unclosed left parenthesis',
    );
    expect(
      await prom(c, "promtool", "check", "rules", "/etc/prometheus/rules/rules.yaml"),
    ).toContain("  FAILED:\n/etc/prometheus/rules/rules.yaml: group");
    expect(await alerts(c)).toContain("Watchdog:firing");
    await kubectl(c, "delete pod -n monitoring prometheus-0 --wait=false");
    c.advance(30);
    expect((await kubectl(c, "logs -n monitoring prometheus-0 --previous")).out).toContain(
      'msg="Error loading config"',
    );
    c.patch("monitoring/configmap/prometheus-rules", { data: { "rules.yaml": rules } });
    c.advance(120);
    await prom(c, "fallocate", "-l", "60G", "/prometheus/big");
    await prom(c, "dd", "if=/dev/zero", "of=/prometheus/fill", "bs=1M");
    c.advance(30);
    expect((await kubectl(c, "logs -n monitoring prometheus-0 --tail=1")).out).toContain(
      "write /prometheus/wal/00000000: no space left on device",
    );
  },
);

test(
  "Loki keeps the logs, also of a pod that is gone; Grafana answers",
  { timeout: 60_000 },
  async () => {
    const c = baseline();
    c.advance(120);
    const loki = (path: string): Promise<string> => get(c, `http://loki:3100${path}`);
    expect(await loki("/ready")).toBe("ready\n");
    const [pod] = c.list("pod", "console").filter((p) => p.metadata.name.startsWith("mailer"));
    await kubectl(c, `delete pod -n console ${pod!.metadata.name} --wait=false`);
    c.advance(60);
    const found = JSON.parse(
      await loki(
        '/loki/api/v1/query_range?query={namespace="console",app="mailer"} |= "waiting" != "nothing"',
      ),
    );
    expect(found.data.result.map((s: any) => s.stream.pod)).toContain(pod!.metadata.name);
    expect(found.data.result[0].values[0][1]).toContain("waiting for work on amqp://");
    expect(await loki('/loki/api/v1/query_range?query={app=~".*"}')).toContain(
      "parse error : queries require at least one",
    );
    expect(await loki("/loki/api/v1/labels")).toContain('"app","container","namespace"');
    const grafana = (path: string): Promise<string> => get(c, `http://grafana:3000${path}`);
    expect(JSON.parse(await grafana("/api/health")).database).toBe("ok");
    expect(JSON.parse(await grafana("/api/search"))).toHaveLength(3);
    expect(await grafana("/api/datasources")).toContain('"url":"http://loki:3100"');
  },
);
