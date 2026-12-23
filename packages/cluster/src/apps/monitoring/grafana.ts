/** Grafana: its health, its login, its data sources and three dashboards. */
import type { App, Container, Message, Reply } from "../../api";
import { hash } from "../../util/random";
import { answer, OPEN, page, stamp } from "../lib";
import { expose, point } from "./exposition";

const DASHBOARDS = [
  ["cluster", "Kubernetes / Compute Resources / Cluster", "kubernetes-mixin"],
  ["pods", "Kubernetes / Compute Resources / Pod", "kubernetes-mixin"],
  ["toast", "Toast as a Service / Overview", "hyperloaf"],
] as const;

const DATASOURCES = [
  ["prometheus", "Prometheus", "http://prometheus:9090", true],
  ["loki", "Loki", "http://loki:3100", false],
  ["alertmanager", "Alertmanager", "http://alertmanager:9093", false],
] as const;

const html = (title: string): Reply =>
  page(
    `<!DOCTYPE html>\n<html lang="en-US">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n</head>\n<body><grafana-app></grafana-app></body>\n</html>\n`,
    200,
    "text/html; charset=UTF-8",
  );

const log = (c: Container, logger: string, msg: string, more = "", level = "info"): void =>
  c.log(`logger=${logger} t=${stamp(c)} level=${level} msg=${JSON.stringify(msg)}${more}`);

function route(c: Container, path: string): Reply {
  const url = new URL(path, "http://localhost");
  const at = url.pathname;
  if (at === "/api/health")
    return answer({ database: "ok", version: c.tag, commit: hash(c.tag).toString(16) });
  if (at === "/" || at === "/login") return html("Grafana");
  if (at === "/metrics") return expose([point("grafana_build_info", 1, { version: c.tag })]);
  if (at === "/api/datasources")
    return answer(
      DATASOURCES.map(([uid, name, to, isDefault], i) => ({
        id: i + 1,
        uid,
        orgId: 1,
        name,
        type: uid,
        access: "proxy",
        url: to,
        isDefault,
        readOnly: true,
      })),
    );
  if (at === "/api/search") {
    const wanted = (url.searchParams.get("query") ?? "").toLowerCase();
    return answer(
      DASHBOARDS.flatMap(([uid, title, tag], i) =>
        title.toLowerCase().includes(wanted)
          ? [
              {
                id: i + 1,
                uid,
                title,
                uri: `db/${uid}`,
                url: `/d/${uid}/${uid}`,
                type: "dash-db",
                tags: [tag],
                isStarred: false,
              },
            ]
          : [],
      ),
    );
  }
  const [, uid] = /^\/d\/([\w-]+)/.exec(at) ?? [];
  if (uid && DASHBOARDS.some((d) => d[0] === uid)) return html("Grafana");
  return answer({ message: "Not found" }, 404);
}

function handle(c: Container, message: Message): Reply {
  const { method = "GET", path = "/" } = message;
  const reply = route(c, path);
  // Only what went wrong is written down.
  if (reply.error === undefined && reply.status >= 400)
    log(
      c,
      "context",
      "Request Completed",
      ` userId=0 orgId=1 uname= method=${method} path=${path.split("?")[0]} status=${reply.status} remote_addr=10.244.0.1 duration=1.2ms size=${reply.body.length}`,
    );
  return reply;
}

export const grafana: App & { tags: readonly string[] } = {
  image: "grafana/grafana",
  tags: ["12.4.0", "12.3.2"],
  start(c) {
    log(
      c,
      "settings",
      "Starting Grafana",
      ` version=${c.tag} branch=HEAD compiled=2026-02-11T10:00:00Z`,
    );
    log(c, "sqlstore", "Connecting to DB", " dbtype=sqlite3");
    log(c, "migrator", "migrations completed", " performed=0 skipped=672 duration=412.6µs");
    log(
      c,
      "provisioning.datasources",
      "inserting datasource from configuration",
      " name=Prometheus uid=prometheus",
    );
    log(c, "http.server", "HTTP Server Listen", " address=[::]:3000 protocol=http subUrl= socket=");
  },
  tick: (c) => c.use(12, 70),
  serve(c, port, message) {
    if (port !== 3000) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
};
