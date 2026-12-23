/** Alerting and recording rules: read from their files, evaluated every 30 seconds. */
import { parseYaml } from "../../controlplane/yaml";
import type { Json } from "../../util/json";
import { duration } from "./lex";
import { evaluate, number, type Sample, unix } from "./eval";
import { type Expr, parse } from "./parse";
import { keyOf, type Labels, type Tsdb } from "./tsdb";

export interface Alert {
  labels: Labels;
  annotations: Labels;
  state: "pending" | "firing" | "inactive";
  activeAt: number;
  resolvedAt?: number;
  value: number;
}

export interface Rule {
  name: string;
  record: boolean;
  query: string;
  expr: Expr;
  hold: number;
  labels: Labels;
  annotations: Labels;
  alerts: Map<string, Alert>;
  error: string;
}

export interface Group {
  name: string;
  file: string;
  rules: Rule[];
  at: number;
}

/** Why a file is not taken. One line per fault, as `promtool` lists them. */
export class RuleError extends Error {}

/** The groups of one file; throws a `RuleError`. */
export function loadRules(file: string, text: string): Group[] {
  let document: Json;
  try {
    document = parseYaml(text);
  } catch (error) {
    throw new RuleError(`${file}: ${(error as Error).message}`);
  }
  if (!document) return [];
  if (!Array.isArray(document.groups))
    throw new RuleError(
      `${file}: yaml: unmarshal errors: field groups not found in type rulefmt.RuleGroups`,
    );
  return document.groups.map((group: Json) => {
    const rules: Rule[] = (group.rules ?? []).map((rule: Json, i: number) => {
      const name: string = rule.alert ?? rule.record ?? "";
      const where = `${file}: group "${group.name}", rule ${i + 1}, "${name}"`;
      if (!name) throw new RuleError(`${where}: one of 'record' or 'alert' must be set`);
      if (!rule.expr) throw new RuleError(`${where}: field 'expr' must be set in rule`);
      const hold = rule.for === undefined ? 0 : duration(String(rule.for));
      if (hold === undefined)
        throw new RuleError(`${where}: not a valid duration string: "${rule.for}"`);
      const query = String(rule.expr).trim();
      let expr: Expr;
      try {
        expr = parse(query);
      } catch (error) {
        throw new RuleError(`${where}: could not parse expression: ${(error as Error).message}`);
      }
      return {
        name,
        record: Boolean(rule.record),
        query,
        expr,
        hold,
        labels: rule.labels ?? {},
        annotations: rule.annotations ?? {},
        alerts: new Map(),
        error: "",
      };
    });
    return { name: String(group.name), file, rules, at: 0 };
  });
}

const percent = (v: number): string => `${Number((v * 100).toPrecision(4))}%`;

/** `{{ $labels.pod }}` and `{{ $value | humanizePercentage }}`, the two that rules use. */
function fill(template: string, labels: Labels, value: number): string {
  return template
    .replaceAll(/\{\{\s*\$labels\.(\w+)\s*\}\}/g, (_, name) => labels[name as string] ?? "")
    .replaceAll(/\{\{\s*\$value\s*(\|\s*(\w+)\s*)?\}\}/g, (_, __, how) =>
      how === "humanizePercentage"
        ? percent(value)
        : how
          ? String(Number(value.toPrecision(4)))
          : number(value),
    );
}

/** As Prometheus keeps a resolved alert, so that it is told. */
const KEPT = 900;

function run(db: Tsdb, rule: Rule, now: number): void {
  let found: Sample[];
  try {
    const value = evaluate(db, rule.expr, unix(now));
    found = Array.isArray(value) ? value : [{ labels: {}, v: value as number }];
    rule.error = "";
  } catch (error) {
    rule.error = (error as Error).message;
    return;
  }
  if (rule.record) {
    for (const { labels, v } of found) {
      const { __name__: _, ...own } = labels;
      db.add(rule.name, { ...own, ...rule.labels }, unix(now), v, "rules");
    }
    return;
  }
  const here = new Set<string>();
  for (const { labels, v } of found) {
    const { __name__: _, ...own } = labels;
    const all: Labels = { ...own, ...rule.labels, alertname: rule.name };
    const key = keyOf(all);
    here.add(key);
    let alert = rule.alerts.get(key);
    if (!alert || alert.state === "inactive")
      rule.alerts.set(
        key,
        (alert = { labels: all, annotations: {}, state: "pending", activeAt: now, value: v }),
      );
    alert.value = v;
    alert.annotations = Object.fromEntries(
      Object.entries(rule.annotations).map(([k, t]) => [k, fill(String(t), all, v)]),
    );
    if (now - alert.activeAt >= rule.hold) alert.state = "firing";
  }
  for (const [key, alert] of rule.alerts) {
    if (here.has(key)) continue;
    if (alert.state === "pending" || (alert.resolvedAt ?? now) + KEPT < now)
      rule.alerts.delete(key);
    else if (alert.state === "firing") Object.assign(alert, { state: "inactive", resolvedAt: now });
  }
}

export function evaluateRules(db: Tsdb, groups: readonly Group[], now: number): void {
  for (const group of groups) {
    group.at = now;
    for (const rule of group.rules) run(db, rule, now);
  }
}
