/** A small parser for the part of PromQL that people type during an incident. */
import { duration, lex, ParseError, type Token, unquote } from "./lex";

export interface Matcher {
  name: string;
  op: "=" | "!=" | "=~" | "!~";
  value: string;
  pattern?: RegExp;
}

export type Expr =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "sel"; name: string; matchers: Matcher[]; range?: number }
  | { t: "call"; fn: string; args: Expr[] }
  | { t: "agg"; op: string; by: string[]; without: boolean; param?: Expr; expr: Expr }
  | { t: "bin"; op: string; bool: boolean; l: Expr; r: Expr; on?: string[]; ignoring?: string[] }
  | { t: "neg"; expr: Expr };

type Type = "scalar" | "instant vector" | "range vector" | "string";
export const RANGE_FUNCTIONS = new Set(
  "rate irate increase delta changes resets avg_over_time max_over_time min_over_time sum_over_time count_over_time".split(
    " ",
  ),
);
/** Name to the types of the arguments; the last may be missing. */
const FUNCTIONS: Record<string, Type[]> = {
  ...Object.fromEntries([...RANGE_FUNCTIONS].map((f) => [f, ["range vector"] as Type[]])),
  absent: ["instant vector"],
  abs: ["instant vector"],
  ceil: ["instant vector"],
  floor: ["instant vector"],
  round: ["instant vector", "scalar"],
  scalar: ["instant vector"],
  sort: ["instant vector"],
  sort_desc: ["instant vector"],
  time: [],
  timestamp: ["instant vector"],
  vector: ["scalar"],
};
const AGGREGATIONS = new Set("sum avg max min count topk bottomk group".split(" "));
const LEVELS: string[][] = [
  ["or"],
  ["and", "unless"],
  ["==", "!=", "<=", "<", ">=", ">"],
  ["+", "-"],
  ["*", "/", "%"],
  ["^"],
];
const COMPARISON = new Set(LEVELS[2]);

export const typeOf = (e: Expr): Type => {
  switch (e.t) {
    case "num":
      return "scalar";
    case "str":
      return "string";
    case "sel":
      return e.range === undefined ? "instant vector" : "range vector";
    case "call":
      return e.fn === "time" || e.fn === "scalar" ? "scalar" : "instant vector";
    case "agg":
      return "instant vector";
    case "neg":
      return typeOf(e.expr);
    case "bin":
      return typeOf(e.l) === "scalar" && typeOf(e.r) === "scalar" ? "scalar" : "instant vector";
  }
};

export function matcher(name: string, op: Matcher["op"], value: string): Matcher {
  const found: Matcher = { name, op, value };
  if (op.endsWith("~")) found.pattern = new RegExp(`^(?:${value})$`, "s");
  return found;
}

export function matches(labels: Record<string, string>, all: readonly Matcher[]): boolean {
  for (const { name, op, value, pattern } of all) {
    const has = labels[name] ?? "";
    const yes = pattern ? pattern.test(has) : has === value;
    if (yes === op.startsWith("!")) return false;
  }
  return true;
}

class Parser {
  private readonly input: string;
  private readonly tokens: Token[];
  private at = 0;

  constructor(input: string) {
    this.input = input;
    this.tokens = lex(input);
  }

  private get peek(): Token {
    return this.tokens[this.at]!;
  }
  private fail(problem: string, at = this.peek.at): never {
    throw new ParseError(this.input, at, problem);
  }
  private unexpected(where = ""): never {
    const { kind, text } = this.peek;
    const open = this.tokens.filter((t) => t.text === "(").length;
    if (kind === "end" && open > this.tokens.filter((t) => t.text === ")").length)
      return this.fail("unclosed left parenthesis");
    const what =
      kind === "end"
        ? "end of input"
        : kind === "ident"
          ? `identifier "${text}"`
          : kind === "string"
            ? `string ${text}`
            : kind === "number" || kind === "duration"
              ? `${kind} "${text}"`
              : `"${text}"`;
    return this.fail(`unexpected ${what}${where}`);
  }
  private eat(text: string): boolean {
    if (this.peek.text !== text || this.peek.kind === "string") return false;
    this.at++;
    return true;
  }
  private expect(text: string, where: string): void {
    if (!this.eat(text)) this.unexpected(where);
  }

  all(): Expr {
    if (this.peek.kind === "end") this.fail("no expression found in input");
    const e = this.binary(0);
    if (this.peek.text !== "") this.unexpected();
    return e;
  }

  private binary(level: number): Expr {
    const ops = LEVELS[level];
    if (!ops) return this.unary();
    let left = this.binary(level + 1);
    while (ops.includes(this.peek.text) && this.peek.kind !== "string") {
      const { text: op, at } = this.tokens[this.at++]!;
      const bool = this.eat("bool");
      let on: string[] | undefined;
      let ignoring: string[] | undefined;
      if (this.eat("on")) on = this.names();
      else if (this.eat("ignoring")) ignoring = this.names();
      const right = this.binary(level + 1);
      const scalars = typeOf(left) === "scalar" && typeOf(right) === "scalar";
      if (COMPARISON.has(op) && scalars && !bool)
        this.fail("comparisons between scalars must use BOOL modifier", at);
      for (const side of [left, right])
        if (typeOf(side) === "range vector" || typeOf(side) === "string")
          this.fail("binary expression must contain only scalar and instant vector types", at);
      left = {
        t: "bin",
        op,
        bool,
        l: left,
        r: right,
        ...(on && { on }),
        ...(ignoring && { ignoring }),
      };
    }
    return left;
  }

  private unary(): Expr {
    if (this.eat("-")) return { t: "neg", expr: this.unary() };
    if (this.eat("+")) return this.unary();
    return this.postfix(this.primary());
  }

  private postfix(e: Expr): Expr {
    if (!this.eat("[")) return e;
    if (e.t !== "sel" || e.range !== undefined)
      this.fail("ranges only allowed for vector selectors");
    if (this.peek.kind !== "duration")
      this.fail(`bad number or duration syntax: "${this.peek.text}"`);
    const range = duration(this.tokens[this.at++]!.text)!;
    this.expect("]", ' in range vector selector, expected "]"');
    return { ...e, range };
  }

  private primary(): Expr {
    const token = this.peek;
    if (token.kind === "number") {
      this.at++;
      return { t: "num", v: token.text === "Inf" ? Infinity : Number(token.text) };
    }
    if (token.kind === "duration") {
      this.at++;
      return { t: "num", v: duration(token.text)! };
    }
    if (token.kind === "string") {
      this.at++;
      return { t: "str", v: unquote(token.text) };
    }
    if (this.eat("(")) {
      const e = this.binary(0);
      if (!this.eat(")")) {
        this.unexpected();
      }
      return e;
    }
    if (token.text === "{") return this.selector("");
    if (token.kind !== "ident") return this.unexpected();
    this.at++;
    const next = this.peek.text;
    if (AGGREGATIONS.has(token.text) && /^(\(|by|without)$/.test(next))
      return this.aggregation(token.text);
    if (next === "(") return this.call(token);
    return this.selector(token.text);
  }

  private names(): string[] {
    this.expect("(", ' in grouping opts, expected "("');
    const names: string[] = [];
    while (!this.eat(")")) {
      if (this.peek.kind !== "ident") this.unexpected(" in grouping opts");
      names.push(this.tokens[this.at++]!.text);
      if (!this.eat(",") && this.peek.text !== ")") this.unexpected(" in grouping opts");
    }
    return names;
  }

  private aggregation(op: string): Expr {
    let by: string[] = [];
    let without = false;
    const modifier = (): boolean => {
      if (this.eat("by")) by = this.names();
      else if (this.eat("without")) [by, without] = [this.names(), true];
      else return false;
      return true;
    };
    const before = modifier();
    this.expect("(", " in aggregation");
    let param: Expr | undefined;
    if (op === "topk" || op === "bottomk") {
      param = this.binary(0);
      this.expect(",", " in aggregation");
    }
    const expr = this.binary(0);
    this.expect(")", ' in aggregation, expected ")"');
    if (!before) modifier();
    if (typeOf(expr) !== "instant vector")
      this.fail(`expected type instant vector in aggregation expression, got ${typeOf(expr)}`, 0);
    return { t: "agg", op, by, without, expr, ...(param && { param }) };
  }

  private call({ text: fn, at }: Token): Expr {
    const wanted = FUNCTIONS[fn];
    if (!wanted) this.fail(`unknown function with name "${fn}"`, at);
    this.at++;
    const args: Expr[] = [];
    while (!this.eat(")")) {
      args.push(this.binary(0));
      if (!this.eat(",") && this.peek.text !== ")") {
        this.unexpected(" in function call");
      }
    }
    const least = wanted.length - (fn === "round" ? 1 : 0);
    if (args.length < least || args.length > wanted.length)
      this.fail(`expected ${least} argument(s) in call to "${fn}", got ${args.length}`, at);
    for (const [i, arg] of args.entries())
      if (typeOf(arg) !== wanted[i])
        this.fail(`expected type ${wanted[i]} in call to function "${fn}", got ${typeOf(arg)}`, at);
    return { t: "call", fn, args };
  }

  private selector(name: string): Expr {
    const start = this.peek.at;
    const matchers: Matcher[] = [];
    if (this.eat("{"))
      while (!this.eat("}")) {
        if (this.peek.kind !== "ident")
          this.unexpected(' in label matching, expected identifier or "}"');
        const label = this.tokens[this.at++]!.text;
        const op = this.peek.text as Matcher["op"];
        if (!/^(=|!=|=~|!~)$/.test(op))
          this.unexpected(" in label matching, expected label matching operator");
        this.at++;
        if (!/^["'`]/.test(this.peek.text)) this.unexpected(" in label matching, expected string");
        const token = this.tokens[this.at++]!;
        try {
          matchers.push(matcher(label, op, unquote(token.text)));
        } catch (error) {
          this.fail(`error parsing regexp: ${(error as Error).message}`, token.at);
        }
        if (!this.eat(",") && this.peek.text !== "}") {
          if (this.peek.text === "") this.fail("unexpected end of input inside braces");
          this.unexpected(' in label matching, expected "," or "}"');
        }
      }
    if (!name && matchers.every((m) => matches({}, [m])))
      this.fail("vector selector must contain at least one non-empty matcher", start);
    return { t: "sel", name, matchers };
  }
}

export const parse = (input: string): Expr => new Parser(input).all();
