/**
 * The little of CEL that rules of CustomResourceDefinitions here may use: paths from self and
 * oldSelf, literals, ! && || == != < <= > >= + -, has(), size() and .size().
 */
import { equal, type Json } from "../util/json";

export interface Rule {
  /** Uses oldSelf: only asked about an update. */
  transition: boolean;
  /** Throws what the evaluation says, "no such key: x". */
  test(self: Json, oldSelf: Json): boolean;
}

type Node = (self: Json, old: Json) => Json;

const TOKEN = /\s*(\d+(?:\.\d+)?|'[^']*'|"[^"]*"|\w+|\|\||&&|[=!<>]=|[-+!<>().])/y;

const sizeOf = (v: Json): number =>
  typeof v === "string" || Array.isArray(v) ? v.length : Object.keys(v ?? {}).length;

const BINARY: Record<string, (a: Json, b: Json) => Json> = {
  "==": (a, b) => equal(a, b),
  "!=": (a, b) => !equal(a, b),
  "<": (a, b) => a < b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  ">=": (a, b) => a >= b,
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
};
const LEVELS = [
  ["==", "!=", "<", "<=", ">", ">="],
  ["+", "-"],
];

/** `schema` is that of self; `names`: what self and oldSelf are called. Throws the compile error, "ERROR: <input>:1:5: …". */
export function compile(
  text: string,
  schema: Json,
  [own, before] = ["self", "oldSelf"] as [string, string],
): Rule {
  const tokens: { word: string; column: number }[] = [];
  TOKEN.lastIndex = 0;
  let end = 0;
  for (let found = TOKEN.exec(text); found; found = TOKEN.exec(text)) {
    end = TOKEN.lastIndex;
    tokens.push({ word: found[1]!, column: end - found[1]!.length + 1 });
  }
  let at = 0;
  let transition = false;
  const column = (): number => tokens[at]?.column ?? text.length + 1;
  const fail = (why: string, where = column()): never => {
    throw new Error(`ERROR: <input>:1:${where}: ${why}`);
  };
  if (text.slice(end).trim()) fail("Syntax error: token recognition error", end + 1);
  const peek = (): string => tokens[at]?.word ?? "<EOF>";
  const next = (): string => tokens[at++]?.word ?? "<EOF>";
  const expect = (word: string): void => {
    if (peek() !== word) fail(`Syntax error: missing '${word}' at '${peek()}'`);
    at++;
  };

  /** `self.a.b`; with `test` the answer is whether the last one is there. */
  const path = (test = false): Node => {
    const root = next();
    if (root !== own && root !== before)
      fail(`undeclared reference to '${root}' (in container '')`, tokens[at - 1]?.column);
    if (root === before) transition = true;
    const steps: string[] = [];
    let known = schema;
    while (peek() === "." && tokens[at + 2]?.word !== "(") {
      at++;
      const step = next();
      if (known?.properties && !known.properties[step] && step !== "metadata")
        fail(`undefined field '${step}'`, tokens[at - 1]?.column);
      known = known?.properties?.[step];
      steps.push(step);
    }
    return (self, old) => {
      let value = root === own ? self : old;
      for (const [i, step] of steps.entries()) {
        const there = value?.[step] !== undefined && value[step] !== null;
        if (test && i === steps.length - 1) return there;
        if (!there) throw new Error(`no such key: ${step}`);
        value = value[step];
      }
      return value;
    };
  };

  const primary = (): Node => {
    const word = peek();
    if (word === "!") {
      at++;
      const inner = primary();
      return (s, o) => !inner(s, o);
    }
    let node: Node;
    if (word === "(") {
      at++;
      node = or();
      expect(")");
    } else if (/^\d|^['"]|^(true|false)$/.test(word)) {
      at++;
      const value = /^['"]/.test(word) ? word.slice(1, -1) : JSON.parse(word);
      node = () => value;
    } else if (word === "has" || word === "size") {
      at++;
      expect("(");
      if (word === "has") node = path(true);
      else {
        const inner = or();
        node = (s, o) => sizeOf(inner(s, o));
      }
      expect(")");
    } else node = path();
    while (peek() === ".") {
      at++;
      if (peek() !== "size") fail(`undeclared reference to '${peek()}' (in container '')`);
      at++;
      expect("(");
      expect(")");
      const inner = node;
      node = (s, o) => sizeOf(inner(s, o));
    }
    return node;
  };

  const binary = (level: number): Node => {
    const words = LEVELS[level];
    if (!words) return primary();
    let node = binary(level + 1);
    while (words.includes(peek())) {
      const [left, apply] = [node, BINARY[next()]!];
      const right = binary(level + 1);
      node = (s, o) => apply(left(s, o), right(s, o));
    }
    return node;
  };
  const and = (): Node => {
    let node = binary(0);
    while (peek() === "&&") {
      at++;
      const [left, right] = [node, binary(0)];
      node = (s, o) => left(s, o) && right(s, o);
    }
    return node;
  };
  const or = (): Node => {
    let node = and();
    while (peek() === "||") {
      at++;
      const [left, right] = [node, and()];
      node = (s, o) => left(s, o) || right(s, o);
    }
    return node;
  };

  const whole = or();
  if (at < tokens.length) fail(`Syntax error: extraneous input '${peek()}' expecting <EOF>`);
  return { transition, test: (self, oldSelf) => whole(self, oldSelf) === true };
}
