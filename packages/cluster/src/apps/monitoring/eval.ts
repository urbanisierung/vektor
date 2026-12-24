/** Evaluates an expression over the samples, at one moment. */
import { START } from "../../util/time";
import { type Expr, type Matcher, matches, RANGE_FUNCTIONS } from "./parse";
import { keyOf, lastAt, type Labels, type Series, type Tsdb, valueAt } from "./tsdb";

export interface Sample {
  labels: Labels;
  v: number;
}
export type Value = number | string | Sample[];

/** Seconds since 1970, as PromQL counts. */
export const unix = (now: number): number => START / 1000 + now;

export class QueryError extends Error {}

const picked = (labels: Labels, names: readonly string[], without: boolean): Labels => {
  const out: Labels = {};
  if (without) {
    for (const k in labels) if (k !== "__name__" && !names.includes(k)) out[k] = labels[k]!;
  } else for (const k of names) if (labels[k]) out[k] = labels[k]!;
  return out;
};
const unnamed = (labels: Labels): Labels => picked(labels, [], true);

function select(db: Tsdb, sel: Expr & { t: "sel" }): Series[] {
  const all: Matcher[] = sel.matchers;
  const name = sel.name || all.find((m) => m.name === "__name__" && m.op === "=")?.value || "";
  const found: Series[] = [];
  for (const s of db.series(name)) if (matches(s.labels, all)) found.push(s);
  return found;
}

/** rate, increase and delta: what Prometheus makes of the samples of a window. */
function change(points: [number, number][], from: number, to: number, fn: string): number {
  const counter = fn !== "delta";
  const [first, last] = [points[0]!, points.at(-1)!];
  if (fn === "irate") {
    const [a, b] = [points.at(-2)!, last];
    return (b[1] < a[1] ? b[1] : b[1] - a[1]) / (b[0] - a[0]);
  }
  let result = last[1] - first[1];
  if (counter)
    for (let i = 1; i < points.length; i++)
      if (points[i]![1] < points[i - 1]![1]) result += points[i - 1]![1];
  // Extrapolated to the ends of the window, as far as the samples allow.
  const sampled = last[0] - first[0];
  const between = sampled / (points.length - 1);
  let before = first[0] - from;
  let after = to - last[0];
  if (before >= between * 1.1) before = between / 2;
  if (after >= between * 1.1) after = between / 2;
  if (counter && result > 0 && first[1] >= 0)
    before = Math.min(before, (sampled * first[1]) / result);
  result *= (sampled + before + after) / sampled;
  return fn === "rate" ? result / (to - from) : result;
}

function overRange(db: Tsdb, sel: Expr & { t: "sel" }, fn: string, time: number): Sample[] {
  const from = time - sel.range!;
  const out: Sample[] = [];
  for (const series of select(db, sel)) {
    const points: [number, number][] = [];
    for (let i = lastAt(series, time); i >= 0 && series.times[i]! > from; i--) {
      const v = series.values[i];
      if (v !== null && v !== undefined) points.push([series.times[i]!, v]);
    }
    points.reverse();
    if (!points.length) continue;
    const values = points.map((p) => p[1]);
    let v: number;
    if (/^(rate|irate|increase|delta)$/.test(fn)) {
      if (points.length < 2) continue;
      v = change(points, from, time, fn);
    } else if (fn === "changes") v = values.filter((x, i) => i && x !== values[i - 1]).length;
    else if (fn === "resets") v = values.filter((x, i) => i && x < values[i - 1]!).length;
    else if (fn === "max_over_time") v = Math.max(...values);
    else if (fn === "min_over_time") v = Math.min(...values);
    else if (fn === "count_over_time") v = values.length;
    else {
      v = values.reduce((a, b) => a + b, 0);
      if (fn === "avg_over_time") v /= values.length;
    }
    out.push({ labels: unnamed(series.labels), v });
  }
  return out;
}

function call(db: Tsdb, e: Expr & { t: "call" }, time: number): Value {
  const { fn, args } = e;
  if (RANGE_FUNCTIONS.has(fn)) return overRange(db, args[0] as Expr & { t: "sel" }, fn, time);
  if (fn === "time") return time;
  const first = evaluate(db, args[0]!, time);
  if (fn === "vector") return [{ labels: {}, v: first as number }];
  const vector = first as Sample[];
  if (fn === "scalar") return vector.length === 1 ? vector[0]!.v : NaN;
  if (fn === "sort") return vector.toSorted((a, b) => a.v - b.v);
  if (fn === "sort_desc") return vector.toSorted((a, b) => b.v - a.v);
  if (fn === "absent") {
    if (vector.length) return [];
    const [sel] = args;
    const labels: Labels = {};
    if (sel!.t === "sel")
      for (const m of sel!.matchers)
        if (m.op === "=" && m.name !== "__name__") labels[m.name] = m.value;
    return [{ labels, v: 1 }];
  }
  const step = args[1] ? (evaluate(db, args[1], time) as number) : 1;
  const apply: Record<string, (v: number) => number> = {
    abs: Math.abs,
    ceil: Math.ceil,
    floor: Math.floor,
    round: (v) => Math.round(v / step) * step,
    timestamp: () => time,
  };
  return vector.map((s) => ({ labels: unnamed(s.labels), v: apply[fn]!(s.v) }));
}

function aggregate(db: Tsdb, e: Expr & { t: "agg" }, time: number): Sample[] {
  const { op, by, without } = e;
  const groups = new Map<string, { labels: Labels; all: Sample[] }>();
  for (const sample of evaluate(db, e.expr, time) as Sample[]) {
    const labels = picked(sample.labels, by, without);
    const key = keyOf(labels);
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { labels, all: [] }));
    group.all.push(sample);
  }
  if (op === "topk" || op === "bottomk") {
    const k = evaluate(db, e.param!, time) as number;
    const sign = op === "topk" ? -1 : 1;
    return [...groups.values()].flatMap((g) =>
      g.all.toSorted((a, b) => sign * (a.v - b.v)).slice(0, k),
    );
  }
  return [...groups.values()].map(({ labels, all }) => {
    const values = all.map((s) => s.v);
    let v: number;
    if (op === "count") v = values.length;
    else if (op === "group") v = 1;
    else if (op === "max") v = values.reduce((a, b) => Math.max(a, b), -Infinity);
    else if (op === "min") v = values.reduce((a, b) => Math.min(a, b), Infinity);
    else {
      v = values.reduce((a, b) => a + b, 0);
      if (op === "avg") v /= values.length;
    }
    return { labels, v };
  });
}

const MATH: Record<string, (a: number, b: number) => number> = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "*": (a, b) => a * b,
  "/": (a, b) => a / b,
  "%": (a, b) => a % b,
  "^": (a, b) => a ** b,
  "==": (a, b) => Number(a === b),
  "!=": (a, b) => Number(a !== b),
  ">": (a, b) => Number(a > b),
  "<": (a, b) => Number(a < b),
  ">=": (a, b) => Number(a >= b),
  "<=": (a, b) => Number(a <= b),
};

function binary(db: Tsdb, e: Expr & { t: "bin" }, time: number): Value {
  const { op, bool, on, ignoring } = e;
  const l = evaluate(db, e.l, time);
  const r = evaluate(db, e.r, time);
  const signature = (labels: Labels): string =>
    keyOf(on ? picked(labels, on, false) : picked(labels, ["__name__", ...(ignoring ?? [])], true));
  if (op === "and" || op === "unless" || op === "or") {
    const [left, right] = [l as Sample[], r as Sample[]];
    const there = new Set((op === "or" ? left : right).map((s) => signature(s.labels)));
    if (op === "or") return [...left, ...right.filter((s) => !there.has(signature(s.labels)))];
    return left.filter((s) => there.has(signature(s.labels)) === (op === "and"));
  }
  const compare = /^(==|!=|>|<|>=|<=)$/.test(op);
  const math = MATH[op]!;
  if (typeof l === "number" && typeof r === "number") return math(l, r);
  const one = (labels: Labels, a: number, b: number, kept: number): Sample[] => {
    if (compare && !bool) return math(a, b) ? [{ labels, v: kept }] : [];
    const out = !compare && on ? picked(labels, on, false) : unnamed(labels);
    return [{ labels: out, v: math(a, b) }];
  };
  if (typeof r === "number") return (l as Sample[]).flatMap((s) => one(s.labels, s.v, r, s.v));
  if (typeof l === "number") return (r as Sample[]).flatMap((s) => one(s.labels, l, s.v, s.v));
  const right = new Map<string, Sample>();
  for (const s of r as Sample[]) {
    const key = signature(s.labels);
    if (right.has(key))
      throw new QueryError(
        `found duplicate series for the match group on the right hand-side of the operation; many-to-many matching not allowed: matching labels must be unique on one side`,
      );
    right.set(key, s);
  }
  const seen = new Set<string>();
  return (l as Sample[]).flatMap((s) => {
    const key = signature(s.labels);
    const other = right.get(key);
    if (!other) return [];
    if (seen.has(key))
      throw new QueryError(
        "multiple matches for labels: many-to-one matching must be explicit (group_left/group_right)",
      );
    seen.add(key);
    return one(s.labels, s.v, other.v, s.v);
  });
}

export function evaluate(db: Tsdb, e: Expr, time: number): Value {
  switch (e.t) {
    case "num":
      return e.v;
    case "str":
      return e.v;
    case "neg": {
      const v = evaluate(db, e.expr, time);
      return typeof v === "number"
        ? -v
        : (v as Sample[]).map((s) => ({ labels: unnamed(s.labels), v: -s.v }));
    }
    case "sel": {
      const out: Sample[] = [];
      for (const series of select(db, e)) {
        const v = valueAt(series, time);
        if (v !== undefined) out.push({ labels: series.labels, v });
      }
      return out;
    }
    case "call":
      return call(db, e, time);
    case "agg":
      return aggregate(db, e, time);
    case "bin":
      return binary(db, e, time);
  }
}

/** A value as Prometheus writes it: "NaN", "+Inf". */
export const number = (v: number): string =>
  v === Infinity ? "+Inf" : v === -Infinity ? "-Inf" : String(v);

/** `{job="x", pod="y"}`, sorted, the name in front. */
export function show({ __name__: name = "", ...rest }: Labels): string {
  const inner = Object.keys(rest)
    .toSorted()
    .map((k) => `${k}=${JSON.stringify(rest[k])}`)
    .join(", ");
  return inner || !name ? `${name}{${inner}}` : name;
}
