/** The HTTP API of Prometheus, with the JSON and the errors of the original. */
import type { Container, Message, Reply } from "../../api";
import type { Json } from "../../util/json";
import { answer, page } from "../lib";
import { evaluate, number, QueryError, type Sample, unix, type Value } from "./eval";
import { expose, point } from "./exposition";
import { duration, ParseError } from "./lex";
import { type Expr, matches, parse, typeOf } from "./parse";
import type { State } from "./prometheus";
import { INTERVAL, type Target } from "./scrape";
import type { Labels } from "./tsdb";

const success = (data: unknown): Reply => answer({ status: "success", data });
const bad = (error: string, errorType = "bad_data", status = 400): Reply =>
  answer({ status: "error", errorType, error }, status);
const invalid = (name: string, why: string): Reply => bad(`invalid parameter "${name}": ${why}`);

const rfc = (now: number): string => new Date(unix(now) * 1000).toISOString();

/** Seconds since 1970, from a number or RFC 3339; undefined for neither. */
export function timeOf(text: string): number | undefined {
  const t = /^\d+(\.\d+)?$/.test(text) ? Number(text) : Date.parse(text) / 1000;
  return Number.isNaN(t) ? undefined : t;
}

const metric = (v: Sample) => v.labels;

export function instant(state: State, query: string, time: number): Value {
  return evaluate(state.db, parse(query), time);
}

function instantQuery(state: State, c: Container, params: URLSearchParams): Reply {
  const given = params.get("time");
  const time = given === null ? unix(c.now) : timeOf(given);
  if (time === undefined) return invalid("time", `cannot parse "${given}" to a valid timestamp`);
  const value = instant(state, params.get("query") ?? "", time);
  if (typeof value === "number")
    return success({ resultType: "scalar", result: [time, number(value)] });
  if (typeof value === "string") return success({ resultType: "string", result: [time, value] });
  return success({
    resultType: "vector",
    result: value.map((s) => ({ metric: metric(s), value: [time, number(s.v)] })),
  });
}

function range(state: State, params: URLSearchParams): Reply {
  const numbers: number[] = [];
  for (const name of ["start", "end"]) {
    const text = params.get(name) ?? "";
    const t = timeOf(text);
    if (t === undefined) return invalid(name, `cannot parse "${text}" to a valid timestamp`);
    numbers.push(t);
  }
  const [start, end] = numbers as [number, number];
  if (end < start) return invalid("end", "end timestamp must not be before start time");
  const text = params.get("step") ?? "";
  const step = /^\d+(\.\d+)?$/.test(text) ? Number(text) : duration(text);
  if (step === undefined) return invalid("step", `cannot parse "${text}" to a valid duration`);
  if (step <= 0)
    return invalid(
      "step",
      "zero or negative query resolution step widths are not accepted. Try a positive integer",
    );
  if ((end - start) / step > 11_000)
    return bad(
      "exceeded maximum resolution of 11,000 points per timeseries. Try decreasing the query resolution (?step=XX)",
    );
  const expr: Expr = parse(params.get("query") ?? "");
  const type = typeOf(expr);
  if (type === "range vector" || type === "string")
    return bad(
      `invalid expression type "${type}" for range query, must be Scalar or instant Vector`,
    );
  const rows = new Map<string, { metric: Labels; values: [number, string][] }>();
  for (let t = start; t <= end; t += step) {
    const value = evaluate(state.db, expr, t);
    for (const s of typeof value === "number" ? [{ labels: {}, v: value }] : (value as Sample[])) {
      const key = JSON.stringify(s.labels);
      let row = rows.get(key);
      if (!row) rows.set(key, (row = { metric: s.labels, values: [] }));
      row.values.push([t, number(s.v)]);
    }
  }
  return success({ resultType: "matrix", result: [...rows.values()] });
}

const target = (t: Target): Json => ({
  discoveredLabels: { __address__: new URL(t.url).host, job: t.job },
  labels: t.labels,
  scrapePool: t.job,
  scrapeUrl: t.url,
  globalUrl: t.url,
  lastError: t.error,
  lastScrape: rfc(t.at),
  lastScrapeDuration: t.health === "up" ? 0.004 : 0.001,
  health: t.health,
  scrapeInterval: `${INTERVAL}s`,
  scrapeTimeout: "10s",
});

const alertOf = (a: {
  labels: Labels;
  annotations: Labels;
  state: string;
  activeAt: number;
  value: number;
}) => ({
  labels: a.labels,
  annotations: a.annotations,
  state: a.state,
  activeAt: rfc(a.activeAt),
  value: a.value.toExponential(),
});

const alive = (state: State) =>
  state.groups.flatMap((g) =>
    g.rules.flatMap((r) => [...r.alerts.values()].filter((a) => a.state !== "inactive")),
  );

function rules(state: State): Reply {
  return success({
    groups: state.groups.map((g) => ({
      name: g.name,
      file: g.file,
      interval: 30,
      limit: 0,
      evaluationTime: 0.0004,
      lastEvaluation: rfc(g.at),
      rules: g.rules.map((r) => {
        const open = [...r.alerts.values()].filter((a) => a.state !== "inactive");
        const health = r.error ? "err" : g.at ? "ok" : "unknown";
        const common = {
          name: r.name,
          query: r.query,
          labels: r.labels,
          health,
          ...(r.error && { lastError: r.error }),
          evaluationTime: 0.0001,
          lastEvaluation: rfc(g.at),
        };
        if (r.record) return { ...common, type: "recording" };
        return {
          state: open.some((a) => a.state === "firing")
            ? "firing"
            : open.length
              ? "pending"
              : "inactive",
          ...common,
          duration: r.hold,
          keepFiringFor: 0,
          annotations: r.annotations,
          alerts: open.map(alertOf),
          type: "alerting",
        };
      }),
    })),
  });
}

/** `match[]` selectors, for series and labels. */
function seriesOf(state: State, params: URLSearchParams): Labels[] {
  const wanted = params.getAll("match[]").map((m) => parse(m));
  const out: Labels[] = [];
  for (const s of state.db.series(""))
    if (
      s.values.at(-1) !== null &&
      (!wanted.length ||
        wanted.some(
          (e) =>
            e.t === "sel" &&
            (!e.name || s.labels["__name__"] === e.name) &&
            matches(s.labels, e.matchers),
        ))
    )
      out.push(s.labels);
  return out;
}

function own(state: State, c: Container): Reply {
  let series = 0;
  for (const _ of state.db.series("")) series++;
  return expose([
    point("prometheus_build_info", 1, { version: c.tag.replace(/^v/, "") }),
    point("prometheus_config_last_reload_successful", Number(state.reloaded)),
    point("prometheus_tsdb_head_series", series),
    point("process_resident_memory_bytes", 420 * 2 ** 20),
  ]);
}

const API = "/api/v1/";

export function handle(state: State, c: Container, message: Message): Reply {
  const { method = "GET", path = "/", body = "" } = message;
  const url = new URL(path, "http://localhost");
  const at = url.pathname;
  if (at === "/-/healthy") return page("Prometheus Server is Healthy.\n");
  if (at === "/-/ready") return page("Prometheus Server is Ready.\n");
  if (at === "/metrics") return own(state, c);
  if (at === "/")
    return {
      status: 302,
      body: '<a href="/query">Found</a>.\n\n',
      headers: { location: "/query" },
    };
  if (!at.startsWith(API)) return page("404 page not found\n", 404);
  const params = url.searchParams;
  if (method === "POST") for (const [k, v] of new URLSearchParams(body)) params.append(k, v);
  const what = at.slice(API.length);
  try {
    if (what === "query") return instantQuery(state, c, params);
    if (what === "query_range") return range(state, params);
    if (what === "targets")
      return success({ activeTargets: state.scraper.targets.map(target), droppedTargets: [] });
    if (what === "rules") return rules(state);
    if (what === "alerts") return success({ alerts: alive(state).map(alertOf) });
    if (what === "series")
      return params.has("match[]")
        ? success(seriesOf(state, params))
        : bad("no match[] parameter provided");
    if (what === "labels")
      return success([...new Set(seriesOf(state, params).flatMap(Object.keys))].toSorted());
    const [, label] = /^label\/(\w+)\/values$/.exec(what) ?? [];
    if (label)
      return success(
        [
          ...new Set(seriesOf(state, params).flatMap((l) => (l[label] ? [l[label]!] : []))),
        ].toSorted(),
      );
  } catch (error) {
    if (error instanceof ParseError) return invalid("query", error.message);
    if (error instanceof QueryError) return bad(error.message, "execution", 422);
    throw error;
  }
  return page("404 page not found\n", 404);
}
