/** Prometheus: scrapes, keeps an hour of samples, evaluates the rules, tells the Alertmanager. */
import type { App, Container } from "../../api";
import { parseYaml } from "../../controlplane/yaml";
import type { Process } from "../../kubelet/process";
import type { Json } from "../../util/json";
import { hash } from "../../util/random";
import { goError, OPEN, out, parseUrl, stamp } from "../lib";
import { handle } from "./api";
import { unix } from "./eval";
import { promtool } from "./promtool";
import { evaluateRules, type Group, loadRules, RuleError } from "./rules";
import { INTERVAL, Scraper } from "./scrape";
import { Tsdb } from "./tsdb";

const DATA = "/prometheus";
const CONFIG = "/etc/prometheus/prometheus.yml";
const RULES = "/etc/prometheus/rules/";
const ALERTMANAGER = "alertmanager:9093";

export interface State {
  db: Tsdb;
  scraper: Scraper;
  groups: Group[];
  /** What was read last, to see that it has changed. */
  text: string;
  reloaded: boolean;
  alertmanager: string;
  /** Bytes of the write-ahead log. */
  wal: number;
}

const stateOf = (c: Container): State => c.memory["state"] as State;

const log = (
  c: Container,
  level: "INFO" | "WARN" | "ERROR",
  source: string,
  msg: string,
  more = "",
): void =>
  c.log(`time=${stamp(c)} level=${level} source=${source} msg=${JSON.stringify(msg)}${more}`);

const err = (text: string): string => ` err=${JSON.stringify(text)}`;

/** The configuration and the rule files, as the kubelet has them now. */
function files(c: Container): { config: string | undefined; rules: [string, string][] } {
  const rules = (c as Process).mounts
    .paths()
    .filter((p) => p.startsWith(RULES) && /\.ya?ml$/.test(p))
    .toSorted()
    .map((p): [string, string] => [p, c.file(p) ?? ""]);
  return { config: c.file(CONFIG), rules };
}

/** False, with the lines of the original, when something does not parse. */
function load(c: Container, found = files(c)): boolean {
  const state = stateOf(c);
  state.text = JSON.stringify(found);
  const fail = (why: string): boolean => {
    log(c, "ERROR", "main.go:1562", "Failed to apply configuration", err(why));
    state.reloaded = false;
    return false;
  };
  log(c, "INFO", "main.go:1543", "Loading configuration file", ` filename=${CONFIG}`);
  let config: Json;
  try {
    config = parseYaml(found.config ?? "") ?? {};
  } catch (error) {
    return fail(
      `couldn't load configuration (--config.file="${CONFIG}"): parsing YAML file ${CONFIG}: ${(error as Error).message}`,
    );
  }
  const groups: Group[] = [];
  try {
    for (const [file, text] of found.rules) groups.push(...loadRules(file, text));
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    log(
      c,
      "ERROR",
      "manager.go:204",
      "loading groups failed",
      ` component="rule manager"${err(error.message)}`,
    );
    return fail("error loading rules, previous rule set restored");
  }
  // What an alert has waited for stays.
  const before = new Map(
    state.groups.flatMap((g) => g.rules.map((r) => [`${g.name}/${r.name}/${r.query}`, r.alerts])),
  );
  for (const g of groups)
    for (const r of g.rules) r.alerts = before.get(`${g.name}/${r.name}/${r.query}`) ?? r.alerts;
  state.groups = groups;
  state.alertmanager =
    config.alerting?.alertmanagers?.[0]?.static_configs?.[0]?.targets?.[0] ?? ALERTMANAGER;
  state.reloaded = true;
  log(c, "INFO", "main.go:1581", "Completed loading of configuration file", ` filename=${CONFIG}`);
  return true;
}

function notify(c: Container): void {
  const state = stateOf(c);
  const alerts = state.groups.flatMap((g) =>
    g.rules.flatMap((r) =>
      [...r.alerts.values()]
        .filter((a) => a.state !== "pending")
        .map((a) => ({
          labels: a.labels,
          annotations: a.annotations,
          startsAt: new Date(unix(a.activeAt + r.hold) * 1000).toISOString(),
          endsAt: new Date(unix(a.resolvedAt ?? c.now + 120) * 1000).toISOString(),
          generatorURL: `http://prometheus-0:9090/graph?g0.expr=${encodeURIComponent(r.query)}&g0.tab=1`,
        })),
    ),
  );
  if (!alerts.length) return;
  const at = parseUrl(state.alertmanager)!;
  const url = `http://${state.alertmanager}/api/v2/alerts`;
  const reply = c.dial(at.host, at.port, {
    protocol: "http",
    method: "POST",
    path: "/api/v2/alerts",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(alerts),
  });
  // Right after the start, DNS and the Alertmanager may not be there yet.
  if ((reply.error === undefined && reply.status < 300) || c.age < 30) return;
  log(
    c,
    "ERROR",
    "notifier.go:624",
    "Error sending alerts",
    ` component=notifier alertmanager=${url} count=${alerts.length}${err(
      reply.error === undefined
        ? `bad response status ${reply.status}`
        : `Post "${url}": ${reply.error === "timeout" ? "context deadline exceeded" : goError(reply, at.host, at.port)}`,
    )}`,
  );
}

/** True while there is room for the write-ahead log. */
const roomy = (c: Container): boolean => (c.space(DATA)?.free ?? Infinity) >= 1 << 20;
const segment = `${DATA}/wal/00000000`;

export const prometheus: App & { tags: readonly string[] } = {
  image: "prometheus/prometheus",
  tags: ["v3.9.0", "v3.8.1"],
  start(c) {
    const version = c.tag.replace(/^v/, "");
    log(
      c,
      "INFO",
      "main.go:1482",
      "Starting Prometheus Server",
      ` mode=server version="(version=${version}, branch=HEAD, revision=${(hash(version) >>> 0).toString(16)})"`,
    );
    if (!roomy(c)) {
      log(
        c,
        "ERROR",
        "main.go:1335",
        "Fatal error",
        err(`opening storage failed: open ${segment}: no space left on device`),
      );
      c.exit(1);
      return;
    }
    // The blocks are on the volume: they are there again after a restart.
    const disk = c.disk(DATA) ?? c.memory;
    const db = (disk["tsdb"] ??= new Tsdb()) as Tsdb;
    c.memory["state"] = {
      db,
      scraper: new Scraper(db),
      groups: [],
      text: "",
      reloaded: false,
      alertmanager: ALERTMANAGER,
      wal: 0,
    } satisfies State;
    if (!load(c)) {
      log(
        c,
        "ERROR",
        "main.go:1190",
        "Error loading config",
        ` err="error loading config from \\"${CONFIG}\\": one or more errors occurred while applying the new configuration (--config.file=\\"${CONFIG}\\")"`,
      );
      c.exit(1);
      return;
    }
    log(
      c,
      "INFO",
      "web.go:654",
      "Start listening for connections",
      " component=web address=0.0.0.0:9090",
    );
    log(c, "INFO", "main.go:1315", "Server is ready to receive web requests.");
  },
  tick(c) {
    const state = stateOf(c);
    c.use(35, 420);
    // A changed ConfigMap is in the files after a while; then it is loaded again.
    if (c.age % 5 === 0) {
      const found = files(c);
      if (JSON.stringify(found) !== state.text) load(c, found);
    }
    if (c.age % INTERVAL !== 1) return;
    if (!roomy(c)) {
      log(
        c,
        "ERROR",
        "scrape.go:1738",
        "Scrape commit failed",
        ` component="scrape manager"${err(`write to WAL: log samples: write ${segment}: no space left on device`)}`,
      );
      return;
    }
    const before = state.db.samples;
    state.scraper.run(c);
    state.wal += Math.max(0, state.db.samples - before) * 2;
    c.space(DATA)?.set(state.wal);
    if (c.age % (2 * INTERVAL) !== 1) return;
    evaluateRules(state.db, state.groups, c.now);
    notify(c);
  },
  serve(c, port, message) {
    if (port !== 9090) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol !== "http") return { error: "reset" };
    return handle(stateOf(c), c, message);
  },
  programs: {
    promtool,
    prometheus: (c) => out(`prometheus, version ${c.tag.replace(/^v/, "")}\n`),
  },
};
