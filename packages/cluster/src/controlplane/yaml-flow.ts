/** The part of YAML in one piece of text: quotes, `[a, b]`, `{a: b}`, and what a plain word means. */
import type { Json } from "../util/json";

export class YamlError extends Error {
  /** `line` counts from 1. The parser of Go names the line before for faults that it finds late. */
  constructor(line: number, problem: string, late = false) {
    super(`yaml: ${line > 1 ? `line ${late ? line - 1 : line}: ` : ""}${problem}`);
  }
}

const TRUE = /^(y|yes|true|on)$/;
const FALSE = /^(n|no|false|off)$/;
const cased = (word: string): boolean =>
  word === word.toLowerCase() ||
  word === word.toUpperCase() ||
  word === word[0]!.toUpperCase() + word.slice(1).toLowerCase();

/** As YAML 1.1 has it: `yes` is true, `0755` is octal. */
export function plain(word: string): Json {
  if (word === "" || word === "~" || /^(null|Null|NULL)$/.test(word)) return null;
  if (cased(word)) {
    const low = word.toLowerCase();
    if (TRUE.test(low)) return true;
    if (FALSE.test(low)) return false;
  }
  if (/^[-+]?(0|[1-9][\d_]*)$/.test(word)) return Number(word.replaceAll("_", ""));
  if (/^0o?[0-7]+$/.test(word)) return Number.parseInt(word.replace("o", ""), 8);
  if (/^0x[\da-fA-F]+$/.test(word)) return Number.parseInt(word, 16);
  if (/^[-+]?(\.\d+|\d+(\.\d*)?)([eE][-+]?\d+)?$/.test(word)) return Number(word);
  return word;
}

const ESCAPES: Record<string, string> = {
  "0": "\0",
  a: "\u0007",
  b: "\b",
  e: "\u001b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v",
};
const HEX: Record<string, number> = { x: 2, u: 4, U: 8 };

/** Reads one value from `text`, which may go over several lines. */
export class Flow {
  at = 0;
  private readonly text: string;
  private readonly line: number;

  /** `line`: where the text begins, from 1. */
  constructor(text: string, line: number) {
    this.text = text;
    this.line = line;
  }

  /** The line that the reader is in, from 1. */
  get here(): number {
    return this.line + this.text.slice(0, this.at).split("\n").length - 1;
  }

  private skip(): void {
    const found = /^(\s+(#[^\n]*)?)*/.exec(this.text.slice(this.at));
    this.at += found![0].length;
  }

  value(): Json {
    this.skip();
    const start = this.text[this.at];
    if (start === '"' || start === "'") return this.quoted();
    if (start === "[") return this.list();
    if (start === "{") return this.map();
    const [word] = /^(:(?![\s,[\]{}]|$)|[^\s,[\]{}:#]|(?<!\s)#|[^\S\n]+(?=[^\s,[\]{}:#]))*/.exec(
      this.text.slice(this.at),
    )!;
    this.at += word.length;
    return plain(word.trim());
  }

  quoted(): string {
    const quote = this.text[this.at++]!;
    const start = this.here;
    let out = "";
    for (;;) {
      const c = this.text[this.at++];
      if (c === undefined) {
        // The scanner stands behind the last line then.
        this.at = this.text.length;
        throw new YamlError(Math.max(start, this.here), "found unexpected end of stream");
      }
      if (c === quote) {
        if (quote === '"' || this.text[this.at] !== "'") return out;
        this.at++;
        out += "'";
      } else if (c === "\n") {
        // A single break is a space, each further one stays.
        const more = /^\s*/.exec(this.text.slice(this.at))![0];
        this.at += more.length;
        const breaks = more.split("\n").length - 1;
        out = out.replace(/[ \t]+$/, "") + (breaks ? "\n".repeat(breaks) : " ");
      } else if (c === "\\" && quote === '"') {
        const next = this.text[this.at++] ?? "";
        const digits = HEX[next];
        if (digits) {
          out += String.fromCodePoint(
            Number.parseInt(this.text.slice(this.at, (this.at += digits)), 16),
          );
        } else if (next === "\n") this.at += /^[ \t]*/.exec(this.text.slice(this.at))![0].length;
        else if (/[\w]/.test(next) && !ESCAPES[next])
          throw new YamlError(this.here, "found unknown escape character");
        else out += ESCAPES[next] ?? next;
      } else out += c;
    }
  }

  private close(end: string): boolean {
    this.skip();
    if (this.text[this.at] === end) {
      this.at++;
      return true;
    }
    return false;
  }

  private comma(end: string): void {
    this.skip();
    const next = this.text[this.at];
    if (next === ",") this.at++;
    else if (next !== end)
      throw new YamlError(this.here, `did not find expected ',' or '${end}'`, true);
  }

  private list(): Json[] {
    this.at++;
    const items: Json[] = [];
    while (!this.close("]")) {
      const item = this.value();
      this.skip();
      // `[a: b]` is a list with a small map in it.
      if (/^:(\s|$)/.test(this.text.slice(this.at))) {
        this.at++;
        items.push({ [String(item)]: this.value() });
      } else items.push(item);
      this.comma("]");
    }
    return items;
  }

  private map(): Json {
    this.at++;
    const map: Record<string, Json> = {};
    while (!this.close("}")) {
      const key = String(this.value());
      this.skip();
      if (this.text[this.at] === ":") {
        this.at++;
        map[key] = this.value();
      } else map[key] = null;
      this.comma("}");
    }
    return map;
  }
}
