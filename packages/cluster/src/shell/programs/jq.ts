import type { Builtin } from "../types";
import { inputs, options } from "./args";

type Filter = (value: unknown) => unknown[];

const kind = (v: unknown): string => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

class Fault extends Error {}

const truthy = (v: unknown): boolean => v !== null && v !== false;
const record = (v: unknown) => v as Record<string, unknown>;

const RANKS = ["null", "boolean", "number", "string", "array", "object"];
function compare(a: unknown, b: unknown): number {
  const rank = RANKS.indexOf(kind(a)) - RANKS.indexOf(kind(b));
  if (rank !== 0 || a === null) return rank;
  if (typeof a !== "object")
    return a === b ? 0 : (a as number | string) < (b as number | string) ? -1 : 1;
  const x = Object.keys(a).toSorted();
  const y = Object.keys(b as object).toSorted();
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const order =
      (Array.isArray(a) ? 0 : compare(x[i], y[i])) ||
      compare(record(a)[Array.isArray(a) ? i : x[i]!], record(b)[Array.isArray(a) ? i : y[i]!]);
    if (order !== 0) return order;
  }
  return x.length - y.length;
}

function index(v: unknown, key: unknown): unknown {
  if (v === null) return null;
  if (typeof key === "number" && Array.isArray(v)) return v.at(key) ?? null;
  if (typeof key === "string" && kind(v) === "object")
    return Object.hasOwn(record(v), key) ? record(v)[key] : null;
  throw new Fault(`Cannot index ${kind(v)} with ${typeof key} ${JSON.stringify(key)}`);
}

function each(v: unknown): unknown[] {
  if (v !== null && typeof v === "object") return Object.values(v);
  throw new Fault(`Cannot iterate over ${kind(v)}`);
}

function array(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  throw new Fault(`${kind(v)} (${JSON.stringify(v)}) is not an array`);
}

function object(v: unknown, what: string): Record<string, unknown> {
  if (v !== null && typeof v === "object") return record(v);
  throw new Fault(`${kind(v)} (${JSON.stringify(v)}) ${what}`);
}

const tsv = (v: unknown): string => {
  if (v !== null && typeof v === "object") throw new Fault(`${kind(v)} is not valid in a tsv row`);
  const escapes: Record<string, string> = { "\t": "\\t", "\n": "\\n", "\r": "\\r", "\\": "\\\\" };
  return v === null ? "" : String(v).replace(/[\t\n\r\\]/g, (c) => escapes[c]!);
};

const NAMED: Record<string, (v: unknown) => unknown> = {
  length: (v) =>
    v === null
      ? 0
      : typeof v === "number"
        ? Math.abs(v)
        : typeof v === "string"
          ? [...v].length
          : Object.keys(object(v, "has no length")).length,
  keys: (v) => {
    const keys = Object.keys(object(v, "has no keys"));
    return Array.isArray(v) ? keys.map(Number) : keys.toSorted();
  },
  to_entries: (v) =>
    Object.entries(object(v, "has no keys")).map(([key, value]) => ({
      key: Array.isArray(v) ? Number(key) : key,
      value,
    })),
  unique: (v) =>
    array(v)
      .toSorted(compare)
      .filter((x, i, all) => i === 0 || compare(x, all[i - 1])),
  "@base64d": (v) =>
    new TextDecoder().decode(Uint8Array.from(atob(String(v)), (c) => c.charCodeAt(0))),
  "@tsv": (v) => array(v).map(tsv).join("\t"),
};

const WITH_ARGUMENT: Record<string, (f: Filter) => Filter> = {
  select: (f) => (v) => f(v).flatMap((got) => (truthy(got) ? [v] : [])),
  map: (f) => (v) => [each(v).flatMap(f)],
  has: (f) => (v) => f(v).map((key) => Object.hasOwn(object(v, "has no keys"), String(key))),
  sort_by: (f) => (v) => [
    array(v)
      .map((item) => ({ item, by: f(item) }))
      .toSorted((a, b) => compare(a.by, b.by))
      .map(({ item }) => item),
  ],
};

const HOLDS: Record<string, (order: number) => boolean> = {
  "==": (o) => o === 0,
  "!=": (o) => o !== 0,
  "<": (o) => o < 0,
  "<=": (o) => o <= 0,
  ">": (o) => o > 0,
  ">=": (o) => o >= 0,
};

const TOKEN =
  /\s*("(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?|==|!=|<=|>=|<|>|@?[A-Za-z_]\w*|[.|,:()[\]{}?])\s*/y;
const isName = (t: string | undefined): boolean => /^[A-Za-z_]/.test(t ?? "");

/** A recursive descent: `|`, `,`, `or`, `and`, `==`, then paths. */
function program(source: string): Filter {
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    const found = TOKEN.exec(source);
    if (!found) throw new SyntaxError(source);
    tokens.push(found[1]!);
  }
  let at = 0;
  const eat = (token: string): boolean => {
    if (tokens[at] !== token) return false;
    at++;
    return true;
  };
  const need = (token: string): void => {
    if (!eat(token)) throw new SyntaxError(source);
  };

  const chain =
    (next: () => Filter, token: string, join: (a: Filter, b: Filter) => Filter) => (): Filter => {
      let filter = next();
      while (eat(token)) filter = join(filter, next());
      return filter;
    };
  const then =
    (a: Filter, b: Filter): Filter =>
    (v) =>
      a(v).flatMap(b);
  const binary =
    (a: Filter, b: Filter, of: (x: unknown, y: unknown) => unknown): Filter =>
    (v) =>
      b(v).flatMap((y) => a(v).map((x) => of(x, y)));

  const comparison = (): Filter => {
    const left = postfix();
    const operator = tokens[at] ?? "";
    const holds = Object.hasOwn(HOLDS, operator) ? HOLDS[operator] : undefined;
    if (!holds) return left;
    at++;
    return binary(left, postfix(), (x, y) => holds(compare(x, y)));
  };
  const and = chain(comparison, "and", (a, b) => binary(a, b, (x, y) => truthy(x) && truthy(y)));
  const or = chain(and, "or", (a, b) => binary(a, b, (x, y) => truthy(x) || truthy(y)));
  const comma = chain(or, ",", (a, b) => (v) => [...a(v), ...b(v)]);
  const pipe = chain(comma, "|", then);
  /** In `{…}` a comma ends the value. */
  const value = chain(or, "|", then);

  const literal = (): string | undefined => {
    const token = tokens[at];
    if (!/^["-]|^\d/.test(token ?? "")) return undefined;
    at++;
    return token;
  };

  /** `.name`, `."name"`, `[]`, `[0]`, `["name"]`, each with `?`. */
  function suffixes(filter: Filter, dot: boolean): Filter {
    for (;;) {
      let step: Filter;
      if (dot && (isName(tokens[at]) || tokens[at]?.startsWith('"'))) {
        const token = tokens[at++]!;
        const key: string = token.startsWith('"') ? JSON.parse(token) : token;
        step = (v) => [index(v, key)];
      } else if (eat("[")) {
        const token = literal();
        need("]");
        if (token === undefined) step = each;
        else {
          const key: unknown = JSON.parse(token);
          step = (v) => [index(v, key)];
        }
      } else return filter;
      if (eat("?")) {
        const loud = step;
        step = (v) => {
          try {
            return loud(v);
          } catch (error) {
            if (error instanceof Fault) return [];
            throw error;
          }
        };
      }
      filter = then(filter, step);
      dot = eat(".");
    }
  }

  function entry(): [Filter, Filter] {
    const token = tokens[at++] ?? "";
    if (!isName(token) && !token.startsWith('"')) throw new SyntaxError(source);
    const key: string = token.startsWith('"') ? JSON.parse(token) : token;
    return [() => [key], eat(":") ? value() : (v) => [index(v, key)]];
  }

  function primary(): Filter {
    const token = tokens[at++];
    if (token === undefined) throw new SyntaxError(source);
    if (token === ".") return suffixes((v) => [v], true);
    if (token === "(") {
      const inner = pipe();
      need(")");
      return inner;
    }
    if (token === "[") {
      if (eat("]")) return () => [[]];
      const inner = pipe();
      need("]");
      return (v) => [inner(v)];
    }
    if (token === "{") {
      const entries: [Filter, Filter][] = [];
      if (!eat("}")) {
        do entries.push(entry());
        while (eat(","));
        need("}");
      }
      return (v) =>
        entries.reduce<object[]>(
          (all, [key, of]) =>
            all.flatMap((o) => of(v).map((x) => ({ ...o, [key(v)[0] as string]: x }))),
          [{}],
        );
    }
    if (/^["-]|^\d|^(true|false|null)$/.test(token)) {
      const constant: unknown = JSON.parse(token);
      return () => [constant];
    }
    if (Object.hasOwn(NAMED, token)) return (v) => [NAMED[token]!(v)];
    if (Object.hasOwn(WITH_ARGUMENT, token)) {
      need("(");
      const inner = pipe();
      need(")");
      return WITH_ARGUMENT[token]!(inner);
    }
    throw new SyntaxError(source);
  }

  function postfix(): Filter {
    return suffixes(primary(), eat("."));
  }

  const whole = pipe();
  if (at < tokens.length) throw new SyntaxError(source);
  return whole;
}

export const jq: Builtin = (args, context) => {
  const { flags, rest } = options(args);
  const source = rest.shift() ?? ".";
  let filter: Filter;
  try {
    filter = program(source);
  } catch {
    context.write(2, `jq: error: syntax error in '${source}' (this jq is a small one)\n`);
    return 3;
  }
  const { found, code } = inputs("jq", rest, context);
  let last: { result: unknown } | undefined;
  for (const { text } of found) {
    if (!text.trim()) continue;
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch (error) {
      context.write(2, `jq: parse error: ${(error as Error).message}\n`);
      return 5;
    }
    try {
      for (const result of filter(value)) {
        last = { result };
        const raw = flags.has("r") && typeof result === "string";
        context.write(
          1,
          `${raw ? result : JSON.stringify(result, null, flags.has("c") ? 0 : 2)}\n`,
        );
      }
    } catch (error) {
      if (!(error instanceof Fault)) throw error;
      context.write(2, `jq: error (at <stdin>:0): ${error.message}\n`);
      return 5;
    }
  }
  if (code !== 0 || !flags.has("e")) return code;
  return last === undefined ? 4 : truthy(last.result) ? 0 : 1;
};
