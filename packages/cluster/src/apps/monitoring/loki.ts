/** Loki: the pods' logs, by their labels. Those of pods that are gone stay a while. */
import type { App, Container, Message, Reply } from "../../api";
import type { Log } from "../../kubelet/logs";
import type { Process } from "../../kubelet/process";
import { answer, OPEN, page, stamp } from "../lib";
import { unix } from "./eval";
import { expose, point } from "./exposition";
import { duration } from "./lex";
import { parseLogQuery } from "./logql";
import { matches } from "./parse";
import type { Labels } from "./tsdb";

/** Seconds that the streams of a container stay after it has gone. */
const RETAINED = 600;

interface Stream {
  labels: Labels;
  seen: number;
}
type Streams = Map<Log, Stream>;

const streamsOf = (c: Container): Streams => (c.memory["streams"] ??= new Map()) as Streams;

/** As the agent on each node does: it follows every file. */
function collect(c: Container): void {
  const streams = streamsOf(c);
  for (const { pod, container, log } of (c as Process).observe().logs()) {
    const found = streams.get(log);
    if (found) found.seen = c.now;
    else {
      const { namespace = "", name, labels } = pod.metadata;
      const app = labels?.["app"] ?? labels?.["k8s-app"];
      streams.set(log, {
        labels: {
          namespace,
          pod: name,
          container,
          ...(app && { app }),
          node_name: pod["spec"].nodeName,
          stream: "stdout",
        },
        seen: c.now,
      });
    }
  }
  for (const [log, { seen }] of streams) if (c.now - seen > RETAINED) streams.delete(log);
}

/** Seconds since 1970 from what clients send: nanoseconds, seconds or RFC 3339. */
function timeOf(text: string | null, otherwise: number): number {
  if (text === null) return otherwise;
  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    return n > 1e12 ? n / 1e9 : n;
  }
  const t = Date.parse(text) / 1000;
  if (Number.isNaN(t)) throw new Error(`parsing time "${text}": invalid syntax`);
  return t;
}

const bad = (text: string): Reply => page(`${text}\n`, 400);

function query(c: Container, params: URLSearchParams, instant: boolean): Reply {
  const { matchers, filters } = parseLogQuery(params.get("query") ?? "");
  const now = unix(c.now);
  const end = timeOf(params.get(instant ? "time" : "end"), now + 1);
  const since = duration(params.get("since") ?? "") ?? 3600;
  const start = timeOf(params.get("start"), end - since);
  const limit = Number(params.get("limit") ?? 100);
  const forward = params.get("direction") === "forward";
  collect(c);
  const found: { at: number; ns: string; text: string; stream: Stream }[] = [];
  for (const [log, stream] of streamsOf(c)) {
    if (!matches(stream.labels, matchers)) continue;
    for (const [i, line] of log.lines.entries()) {
      const at = unix(line.at);
      if (at < start || at > end || !filters.every((f) => f.test(line.text))) continue;
      // Lines of one second keep their order.
      found.push({
        at,
        ns: `${Math.floor(at)}${String(i).padStart(9, "0")}`,
        text: line.text,
        stream,
      });
    }
  }
  const sign = forward ? 1 : -1;
  found.sort((a, b) => sign * (a.at - b.at || a.ns.localeCompare(b.ns)));
  const result = new Map<Stream, [string, string][]>();
  for (const { ns, text, stream } of found.slice(0, limit)) {
    let values = result.get(stream);
    if (!values) result.set(stream, (values = []));
    values.push([ns, text]);
  }
  c.log(
    `level=info ts=${stamp(c)} caller=metrics.go:237 component=querier org_id=fake latency=fast query=${JSON.stringify(params.get("query"))} query_type=filter returned_lines=${Math.min(found.length, limit)} status=200`,
  );
  return answer({
    status: "success",
    data: {
      resultType: "streams",
      result: [...result].map(([stream, values]) => ({ stream: stream.labels, values })),
      stats: {},
    },
  });
}

function handle(c: Container, message: Message): Reply {
  const { method = "GET", path = "/", body = "" } = message;
  const url = new URL(path, "http://localhost");
  const at = url.pathname;
  if (at === "/ready") return page("ready\n");
  if (at === "/metrics") return expose([point("loki_ingester_memory_streams", streamsOf(c).size)]);
  const params = url.searchParams;
  if (method === "POST") for (const [k, v] of new URLSearchParams(body)) params.append(k, v);
  try {
    if (at === "/loki/api/v1/query_range") return query(c, params, false);
    if (at === "/loki/api/v1/labels")
      return answer({
        status: "success",
        data: [
          ...new Set([...streamsOf(c).values()].flatMap((s) => Object.keys(s.labels))),
        ].toSorted(),
      });
    const [, label] = /^\/loki\/api\/v1\/label\/(\w+)\/values$/.exec(at) ?? [];
    if (label)
      return answer({
        status: "success",
        data: [
          ...new Set([...streamsOf(c).values()].flatMap((s) => s.labels[label] ?? [])),
        ].toSorted(),
      });
  } catch (error) {
    return bad((error as Error).message);
  }
  return page("404 page not found\n", 404);
}

export const loki: App & { tags: readonly string[] } = {
  image: "grafana/loki",
  tags: ["3.7.0", "3.6.4"],
  start(c) {
    const version = c.tag;
    c.log(
      `level=info ts=${stamp(c)} caller=main.go:126 msg="Starting Loki" version="(version=${version}, branch=release-3.7.x)"`,
    );
    c.log(
      `level=info ts=${stamp(c)} caller=server.go:386 msg="server listening on addresses" http=[::]:3100 grpc=[::]:9095`,
    );
    c.log(
      `level=info ts=${stamp(c)} caller=loki.go:585 msg="Loki started" startup_time=${(c.age + 1.2).toFixed(1)}s`,
    );
  },
  tick(c) {
    c.use(20, 90);
    if (c.age % 2 === 0) collect(c);
  },
  serve(c, port, message) {
    if (port !== 3100) return null;
    if (message.protocol === "tcp") return OPEN;
    return message.protocol === "http" ? handle(c, message) : { error: "reset" };
  },
};
