/** The part of LogQL that one greps with: a selector and line filters. */
import { lex, ParseError, type Token, unquote } from "./lex";
import { type Matcher, matcher, matches } from "./parse";

export interface LogQuery {
  matchers: Matcher[];
  filters: { op: "|=" | "!=" | "|~" | "!~"; test(line: string): boolean }[];
}

/** Throws a `ParseError`, in Loki's words. */
export function parseLogQuery(input: string): LogQuery {
  const tokens: Token[] = lex(input);
  let at = 0;
  const fail = (problem: string): never => {
    throw new ParseError(input, tokens[at]!.at, `syntax error: ${problem}`);
  };
  const next = (kind: Token["kind"], wanted: string): Token => {
    const token = tokens[at]!;
    if (token.kind !== kind)
      fail(
        `unexpected ${token.kind === "end" ? "$end" : token.kind === "ident" ? "IDENTIFIER" : token.text}, expecting ${wanted}`,
      );
    at++;
    return token;
  };
  const eat = (text: string): boolean => {
    if (tokens[at]!.text !== text) return false;
    at++;
    return true;
  };
  if (!eat("{")) next("op", "{");
  const matchers: Matcher[] = [];
  while (!eat("}")) {
    const name = next("ident", "IDENTIFIER").text;
    const op = tokens[at]!.text as Matcher["op"];
    if (!/^(=|!=|=~|!~)$/.test(op)) fail("unexpected IDENTIFIER, expecting = or =~ or !~ or !=");
    at++;
    matchers.push(matcher(name, op, unquote(next("string", "STRING").text)));
    if (!eat(",") && tokens[at]!.text !== "}") fail("unexpected $end, expecting } or ,");
  }
  const filters: LogQuery["filters"] = [];
  while (tokens[at]!.kind !== "end") {
    const op = tokens[at]!.text as LogQuery["filters"][number]["op"];
    if (!/^(\|=|!=|\|~|!~)$/.test(op)) fail(`unexpected ${tokens[at]!.text}`);
    at++;
    const text = unquote(next("string", "STRING").text);
    if (op.endsWith("~")) {
      const pattern = new RegExp(text);
      filters.push({ op, test: (line) => pattern.test(line) === (op === "|~") });
    } else filters.push({ op, test: (line) => line.includes(text) === (op === "|=") });
  }
  if (matchers.every((m) => matches({}, [m])))
    throw new Error(
      'parse error : queries require at least one regexp or equality matcher that does not have an empty-compatible value. For instance, app=~".*" does not meet this requirement, but app=~".+" will',
    );
  return { matchers, filters };
}
