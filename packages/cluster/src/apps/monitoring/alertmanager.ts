/** Alertmanager: takes the alerts, groups them, lets silences swallow some, and tells the pager. */
import type { App, Container, Message, Reply } from "../../api";
import type { Json } from "../../util/json";
import { answer, OPEN, page, stamp } from "../lib";
import { amtool } from "./amtool";
import { unix } from "./eval";
import { expose, point } from "./exposition";
import { readConfig, type Route, routeFor } from "./routes";
import { hashHex, rfc, silenceApi, silencedBy } from "./silences";
import { keyOf, type Labels } from "./tsdb";

const CONFIG = "/etc/alertmanager/alertmanager.yml";

export interface Alert {
  labels: Labels;
  annotations: Labels;
  /** Seconds since 1970. */
  startsAt: number;
  endsAt: number;
  updatedAt: number;
  generatorURL: string;
}
interface Aggregation {
  next: number;
  sent: string;
  at: number;
}
interface State {
  alerts: Map<string, Alert>;
  route: Route;
  config: string;
  groups: Map<string, Aggregation>;
}

const stateOf = (c: Container): State => c.memory["state"] as State;
const log = (c: Container, level: string, source: string, msg: string, more = ""): void =>
  c.log(`time=${stamp(c)} level=${level} source=${source} msg=${JSON.stringify(msg)}${more}`);

function dispatch(c: Container): void {
  const state = stateOf(c);
  const now = unix(c.now);
  const open = new Map<string, { route: Route; labels: Labels; alerts: Alert[] }>();
  for (const [key, alert] of state.alerts) {
    if (alert.endsAt <= now) {
      state.alerts.delete(key);
      continue;
    }
    if (silencedBy(c, alert.labels).length) continue;
    const route = routeFor(state.route, alert.labels);
    const labels = Object.fromEntries(
      route.groupBy.map((k) => [k, alert.labels[k] ?? ""]).filter(([, v]) => v),
    );
    const id = `${route.receiver}:${keyOf(labels)}`;
    let group = open.get(id);
    if (!group) open.set(id, (group = { route, labels, alerts: [] }));
    group.alerts.push(alert);
  }
  for (const [id, { route, labels, alerts }] of open) {
    let group = state.groups.get(id);
    if (!group) state.groups.set(id, (group = { next: c.now + route.wait, sent: "", at: 0 }));
    if (c.now < group.next) continue;
    group.next = c.now + route.interval;
    const members = alerts
      .map((a) => keyOf(a.labels))
      .toSorted()
      .join();
    if (members === group.sent && c.now - group.at < route.repeat) continue;
    group.sent = members;
    group.at = c.now;
    if (route.receiver === "null") continue;
    const inner = Object.entries(labels)
      .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
      .join(", ");
    log(
      c,
      "DEBUG",
      "notify.go:941",
      "Notify success",
      ` component=dispatcher receiver=${route.receiver} integration=webhook[0] aggrGroup=${JSON.stringify(`{}:{${inner}}`)} alerts=${alerts.length} attempts=1`,
    );
  }
  for (const id of state.groups.keys()) if (!open.has(id)) state.groups.delete(id);
}

function postAlerts(c: Container, given: Json): Reply {
  const now = unix(c.now);
  const { alerts } = stateOf(c);
  if (!Array.isArray(given)) return answer("body must be a list of alerts", 400);
  for (const a of given) {
    const key = keyOf(Object.fromEntries(Object.entries(a.labels ?? {}).toSorted()) as Labels);
    const old = alerts.get(key);
    const endsAt = a.endsAt ? Date.parse(a.endsAt) / 1000 : now + 300;
    const startsAt = a.startsAt ? Date.parse(a.startsAt) / 1000 : now;
    alerts.set(key, {
      labels: a.labels,
      annotations: a.annotations ?? {},
      startsAt: Math.min(startsAt, old?.startsAt ?? Infinity),
      endsAt,
      updatedAt: now,
      generatorURL: a.generatorURL ?? "",
    });
  }
  return page("");
}

function handle(c: Container, message: Message): Reply {
  const { method = "GET", path = "/", body = "" } = message;
  const at = path.split("?")[0]!;
  const now = unix(c.now);
  if (at === "/-/healthy" || at === "/-/ready") return page("OK");
  if (at === "/metrics")
    return expose([
      point("alertmanager_alerts", stateOf(c).alerts.size, { state: "active" }),
      point("alertmanager_config_last_reload_successful", 1),
    ]);
  let given: Json;
  try {
    given = body ? JSON.parse(body) : undefined;
  } catch (error) {
    return answer(`parsing body from "" failed, because ${(error as Error).message}`, 400);
  }
  if (at === "/api/v2/alerts" && method === "POST") return postAlerts(c, given);
  if (at === "/api/v2/alerts")
    return answer(
      [...stateOf(c).alerts.values()]
        .filter((a) => a.endsAt > now)
        .map((a) => {
          const silenced = silencedBy(c, a.labels);
          return {
            annotations: a.annotations,
            endsAt: rfc(a.endsAt),
            fingerprint: hashHex(keyOf(a.labels)) + hashHex(a.labels["alertname"] ?? ""),
            receivers: [{ name: routeFor(stateOf(c).route, a.labels).receiver }],
            startsAt: rfc(a.startsAt),
            status: {
              inhibitedBy: [],
              silencedBy: silenced,
              state: silenced.length ? "suppressed" : "active",
              mutedBy: [],
            },
            updatedAt: rfc(a.updatedAt),
            generatorURL: a.generatorURL,
            labels: a.labels,
          };
        }),
    );
  const silences = silenceApi(c, method, at, given);
  if (silences) return silences;
  if (at === "/api/v2/status")
    return answer({
      cluster: { peers: [], status: "disabled" },
      config: { original: stateOf(c).config },
      uptime: rfc(now - c.age),
      versionInfo: {
        branch: "HEAD",
        buildDate: "20260101-00:00:00",
        buildUser: "root@buildhost",
        goVersion: "go1.26.0",
        revision: hashHex(c.tag),
        version: c.tag.replace(/^v/, ""),
      },
    });
  return page("404 page not found\n", 404);
}

export const alertmanager: App & { tags: readonly string[] } = {
  image: "prometheus/alertmanager",
  tags: ["v0.31.0", "v0.30.1"],
  start(c) {
    log(
      c,
      "INFO",
      "main.go:191",
      "Starting Alertmanager",
      ` version="(version=${c.tag.replace(/^v/, "")}, branch=HEAD)"`,
    );
    log(
      c,
      "INFO",
      "coordinator.go:111",
      "Loading configuration file",
      ` component=configuration file=${CONFIG}`,
    );
    const config = c.file(CONFIG) ?? "route:\n  receiver: default\nreceivers:\n- name: default\n";
    let route: Route;
    try {
      route = readConfig(config);
    } catch (error) {
      log(
        c,
        "ERROR",
        "coordinator.go:117",
        "Loading configuration file failed",
        ` component=configuration file=${CONFIG} err=${JSON.stringify((error as Error).message)}`,
      );
      c.exit(1);
      return;
    }
    c.memory["state"] = { alerts: new Map(), route, config, groups: new Map() } satisfies State;
    log(
      c,
      "INFO",
      "coordinator.go:124",
      "Completed loading of configuration file",
      ` component=configuration file=${CONFIG}`,
    );
    log(c, "INFO", "tls_config.go:347", "Listening on", " address=[::]:9093");
  },
  tick(c) {
    c.use(8, 40);
    dispatch(c);
  },
  serve(c, port, message) {
    if (port !== 9093) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
  programs: { amtool },
};
