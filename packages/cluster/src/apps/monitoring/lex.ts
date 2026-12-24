/** The tokens of PromQL, and of the selectors of LogQL. */

export interface Token {
  kind: "number" | "duration" | "ident" | "string" | "op" | "end";
  text: string;
  /** Offset in the input. */
  at: number;
}

/** "1:5: parse error: …", as Prometheus says it. */
export class ParseError extends Error {
  constructor(input: string, at: number, problem: string) {
    const before = input.slice(0, at).split("\n");
    super(`${before.length}:${before.at(-1)!.length + 1}: parse error: ${problem}`);
  }
}

const RULES: [Token["kind"] | "space", RegExp][] = [
  ["space", /^(\s+|#[^\n]*)/],
  ["duration", /^(\d+(ms|[smhdwy]))+(?![\w.])/],
  ["number", /^(0x[\da-fA-F]+|\d+(\.\d*)?([eE][-+]?\d+)?|\.\d+([eE][-+]?\d+)?|(Inf|NaN)(?![\w:]))/],
  ["ident", /^[a-zA-Z_:][\w:]*/],
  ["string", /^("(\\.|[^"\\\n])*"|'(\\.|[^'\\\n])*'|`[^`]*`)/],
  ["op", /^(==|!=|>=|<=|=~|!~|\|=|\|~|[-+*/%^<>=(){}[\],])/],
];

export function lex(input: string): Token[] {
  const tokens: Token[] = [];
  for (let at = 0; at < input.length;) {
    const rest = input.slice(at);
    let found: [Token["kind"] | "space", string] | undefined;
    for (const [kind, pattern] of RULES) {
      const match = pattern.exec(rest);
      if (match) {
        found = [kind, match[0]];
        break;
      }
    }
    if (!found) {
      const [first = ""] = rest;
      const quote = /["'`]/.test(first);
      throw new ParseError(
        input,
        at,
        quote ? "unterminated quoted string" : `unexpected character: '${first}'`,
      );
    }
    if (found[0] !== "space") tokens.push({ kind: found[0], text: found[1], at });
    at += found[1].length;
  }
  tokens.push({ kind: "end", text: "", at: input.length });
  return tokens;
}

export const unquote = (text: string): string =>
  text.startsWith("`")
    ? text.slice(1, -1)
    : text
        .slice(1, -1)
        .replaceAll(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c === "t" ? "\t" : (c as string)));

const UNITS: Record<string, number> = {
  ms: 0.001,
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
  y: 31536000,
};

/** Seconds of "1h30m"; undefined for what is none. */
export function duration(text: string): number | undefined {
  if (!/^(\d+(ms|[smhdwy]))+$/.test(text)) return undefined;
  let sum = 0;
  for (const [, n, unit] of text.matchAll(/(\d+)(ms|[smhdwy])/g)) sum += Number(n) * UNITS[unit!]!;
  return sum;
}
