import type { Builtin } from "../types";
import { inputs, options } from "./args";

type Filter = (value: unknown) => unknown[];

const kind = (v: unknown): string => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

class Fault extends Error {}

/** `.`, `.a.b`, `.items[]`, `.[0]`, `.["a.b"]`. */
function path(source: string): Filter {
  if (source === ".") return (v) => [v];
  const step = /\.?\[(\d*|-\d+|"[^"]*")\]\??|\.([A-Za-z_]\w*|"[^"]*")\??/y;
  const steps: (string | number | null)[] = [];
  let at = source.startsWith(".[") ? 1 : 0;
  while (at < source.length) {
    step.lastIndex = at;
    const found = step.exec(source);
    if (!found) throw new SyntaxError(source);
    const [all, index, name] = found;
    if (name !== undefined) steps.push(name.replace(/"/g, ""));
    else if (index === "") steps.push(null);
    else steps.push(index!.startsWith('"') ? index!.slice(1, -1) : Number(index));
    at += all.length;
  }
  if (!source.startsWith(".")) throw new SyntaxError(source);
  return (input) =>
    steps.reduce<unknown[]>(
      (values, key) =>
        values.flatMap((v) => {
          if (key === null) {
            if (v !== null && typeof v === "object") return Object.values(v);
            throw new Fault(`Cannot iterate over ${kind(v)}`);
          }
          if (v === null) return [null];
          if (typeof key === "number" && Array.isArray(v)) return [v.at(key) ?? null];
          if (typeof key === "string" && kind(v) === "object")
            return [(v as Record<string, unknown>)[key] ?? null];
          throw new Fault(`Cannot index ${kind(v)} with ${typeof key} ${JSON.stringify(key)}`);
        }),
      [input],
    );
}

function stage(source: string): Filter {
  if (source === "length")
    return (v) => [
      v === null
        ? 0
        : typeof v === "number"
          ? Math.abs(v)
          : typeof v === "string" || Array.isArray(v)
            ? v.length
            : Object.keys(v as object).length,
    ];
  if (source === "keys")
    return (v) => [Array.isArray(v) ? v.map((_, i) => i) : Object.keys(v as object).toSorted()];
  const select = /^select\((.*?)\s*(==|!=)\s*(.*)\)$/s.exec(source);
  if (select) {
    const left = program(select[1]!);
    const right: unknown = JSON.parse(select[3]!);
    const equal = select[2] === "==";
    return (v) => left(v).flatMap((got) => ((got === right) === equal ? [v] : []));
  }
  return path(source);
}

/** Splits at `|` outside strings and brackets. */
function program(source: string): Filter {
  const parts = [""];
  let depth = 0;
  let quoted = false;
  for (const c of source) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === "(") depth++;
    else if (!quoted && c === ")") depth--;
    if (c === "|" && !quoted && depth === 0) parts.push("");
    else parts[parts.length - 1] += c;
  }
  const stages = parts.map((p) => stage(p.trim()));
  return (input) => stages.reduce<unknown[]>((values, f) => values.flatMap(f), [input]);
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
  return code;
};
