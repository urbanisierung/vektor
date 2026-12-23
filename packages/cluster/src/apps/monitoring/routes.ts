/** The routing tree of `alertmanager.yml`: who is told what, and how often. */
import { parseYaml } from "../../controlplane/yaml";
import type { Json } from "../../util/json";
import { duration } from "./lex";
import { type Matcher, matcher, matches } from "./parse";
import type { Labels } from "./tsdb";

export interface Route {
  receiver: string;
  groupBy: string[];
  wait: number;
  interval: number;
  repeat: number;
  matchers: Matcher[];
  routes: Route[];
}
/** `alertname = Watchdog`, `severity=~"warn|crit"`. */
function matcherOf(text: string): Matcher {
  const [, name, op, value = ""] = /^\s*(\w+)\s*(=~|!~|!=|=)\s*"?(.*?)"?\s*$/.exec(text) ?? [];
  if (!name) throw new Error(`bad matcher format: ${text}`);
  return matcher(name, op as Matcher["op"], value);
}

function routeOf(given: Json, receivers: Set<string>, parent?: Route): Route {
  const receiver: string = given.receiver ?? parent?.receiver ?? "";
  if (!receivers.has(receiver)) {
    if (!receiver) throw new Error("root route must specify a default receiver");
    throw new Error(`undefined receiver "${receiver}" used in route`);
  }
  const time = (key: string, otherwise: number): number => {
    if (given[key] === undefined) return otherwise;
    const found = duration(String(given[key]));
    if (found === undefined) throw new Error(`not a valid duration string: "${given[key]}"`);
    return found;
  };
  const route: Route = {
    receiver,
    groupBy: given.group_by ?? parent?.groupBy ?? [],
    wait: time("group_wait", parent?.wait ?? 30),
    interval: time("group_interval", parent?.interval ?? 300),
    repeat: time("repeat_interval", parent?.repeat ?? 14_400),
    matchers: (given.matchers ?? []).map(matcherOf),
    routes: [],
  };
  route.routes = (given.routes ?? []).map((r: Json) => routeOf(r, receivers, route));
  return route;
}

/** Throws with the words of Alertmanager. */
export function readConfig(text: string): Route {
  const config: Json = parseYaml(text);
  if (!config?.route) throw new Error("no route provided in config");
  const receivers = new Set<string>((config.receivers ?? []).map((r: Json) => r.name));
  return routeOf(config.route, receivers);
}

export const routeFor = (route: Route, labels: Labels): Route => {
  const child = route.routes.find((r) => matches(labels, r.matchers));
  return child ? routeFor(child, labels) : route;
};
