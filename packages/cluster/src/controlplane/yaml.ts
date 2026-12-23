/** A reader for the YAML that people write into manifests, with the errors of Go's parser. */
import type { Json } from "../util/json";
import { Flow, plain, YamlError } from "./yaml-flow";

export { YamlError } from "./yaml-flow";

const KEY =
  /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#"'[\]{},&*!|>%@`][^#]*?|[^\s"'][^\s]*?)\s*:(?=\s|$)/;
const NOT_HERE = "mapping values are not allowed in this context";
const NO_KEY = "did not find expected key";
const NO_DASH = "did not find expected '-' indicator";

const isItem = (text: string): boolean => /^-(\s|$)/.test(text);
/** Without the comment behind it. */
const bare = (text: string): string => text.replace(/(^|\s)#.*$/, "").trimEnd();

class Reader {
  private readonly lines: string[];
  private at = 0;

  constructor(text: string) {
    this.lines = text.replaceAll("\r", "").split("\n");
  }

  /** The next line with something on it; undefined at the end of the document. */
  private next(): { indent: number; text: string } | undefined {
    for (; this.at < this.lines.length; this.at++) {
      const line = this.lines[this.at]!;
      if (/^\s*(#.*)?$/.test(line)) continue;
      if (/^(---|\.\.\.)(\s|$)/.test(line)) return undefined;
      const indent = /^ */.exec(line)![0].length;
      const text = line.slice(indent);
      if (text.startsWith("\t"))
        throw new YamlError(this.at + 1, "found character that cannot start any token");
      return { indent, text };
    }
    return undefined;
  }

  private fail(problem: string, late = false): never {
    throw new YamlError(this.at + 1, problem, late);
  }

  document(): Json {
    while (/^(\s*(#.*)?|%.*|---\s*)$/.test(this.lines[this.at] ?? "x")) this.at++;
    const first = this.next();
    if (!first) return null;
    const value = this.node(first.indent, -1);
    if (this.next()) this.fail("did not find expected <document start>", true);
    return value;
  }

  /** What stands at the cursor; `outer` is the indent of what it belongs to. */
  private node(indent: number, outer: number): Json {
    const { text } = this.next()!;
    if (isItem(text)) return this.list(indent);
    if (KEY.test(text) && !/^[[{]/.test(text)) return this.map(indent);
    return this.value(text, outer);
  }

  private list(indent: number, inMap = false): Json[] {
    const items: Json[] = [];
    for (;;) {
      const line = this.next();
      if (!line || line.indent < indent) return items;
      if (line.indent > indent || !isItem(line.text)) {
        if (inMap && line.indent === indent) return items;
        this.fail(inMap ? NO_KEY : NO_DASH, true);
      }
      const rest = line.text.slice(1);
      const inner = rest.trimStart();
      if (/^(#|$)/.test(inner)) {
        this.at++;
        items.push(this.below(indent));
        continue;
      }
      // The rest of the line is a node of its own, further in.
      const column = indent + 1 + rest.length - inner.length;
      this.lines[this.at] = " ".repeat(column) + inner;
      items.push(this.node(column, indent));
    }
  }

  /** The value of a key or a dash that has nothing behind it. */
  private below(indent: number, inMap = false): Json {
    const line = this.next();
    if (line && line.indent > indent) return this.node(line.indent, indent);
    if (inMap && line?.indent === indent && isItem(line.text)) return this.list(indent, true);
    return null;
  }

  private map(indent: number): Json {
    const map: Record<string, Json> = {};
    for (;;) {
      const line = this.next();
      if (!line || line.indent < indent) return map;
      if (line.indent > indent || isItem(line.text)) this.fail(NO_KEY, true);
      const found = KEY.exec(line.text);
      if (!found) {
        if (/^[@`%]/.test(line.text)) this.fail("found character that cannot start any token");
        this.at++;
        this.next();
        this.fail("could not find expected ':'");
      }
      const word = found[1]!;
      const key = /^["']/.test(word)
        ? new Flow(word, this.at + 1).quoted()
        : typeof plain(word) === "boolean"
          ? String(plain(word))
          : word;
      const rest = line.text.slice(found[0].length).trimStart();
      if (/^(#|$)/.test(rest)) {
        this.at++;
        map[key] = this.below(indent, true);
      } else map[key] = this.value(rest, indent);
    }
  }

  /** A scalar or a flow collection that begins with `text` on this line. */
  private value(text: string, outer: number): Json {
    if (/^[|>]/.test(text)) return this.block(text, outer);
    if (isItem(text)) this.fail("block sequence entries are not allowed in this context");
    if (/^[@`%]/.test(text) || text.startsWith("\t"))
      this.fail("found character that cannot start any token");
    if (/^["'[{]/.test(text)) return this.flow(text);
    const words = [this.scalar(text)];
    for (let gap = 0; ;) {
      const line = this.lines[++this.at];
      if (line === undefined) break;
      if (line.trim() === "") {
        gap++;
        continue;
      }
      const indent = /^ */.exec(line)![0].length;
      if (indent <= outer || /^\s*#/.test(line) || /^(---|\.\.\.)(\s|$)/.test(line)) break;
      if (/(^|\s)#/.test(text)) this.fail(NO_KEY, true);
      words.push(gap ? "\n".repeat(gap) : " ", this.scalar(line.trim()));
      gap = 0;
    }
    return words.length === 1 ? plain(words[0]!) : words.join("");
  }

  private scalar(text: string): string {
    const word = bare(text);
    if (/:(\s|$)/.test(word)) this.fail(NOT_HERE);
    return word;
  }

  private flow(text: string): Json {
    const reader = new Flow([text, ...this.lines.slice(this.at + 1)].join("\n"), this.at + 1);
    const value = reader.value();
    const [rest = ""] = [text, ...this.lines.slice(this.at + 1)]
      .join("\n")
      .slice(reader.at)
      .split("\n");
    this.at = reader.here - 1;
    if (bare(rest).trim()) this.fail(/^\s*:/.test(rest) ? NOT_HERE : NO_KEY, !/^\s*:/.test(rest));
    this.at++;
    return value;
  }

  private block(head: string, outer: number): string {
    const [, style, options = ""] = /^([|>])([-+\d]*)/.exec(head)!;
    const lines: string[] = [];
    let indent = /\d/.test(options) ? Math.max(outer, 0) + Number(/\d/.exec(options)![0]) : 0;
    for (this.at++; this.at < this.lines.length; this.at++) {
      const line = this.lines[this.at]!;
      if (line.trim() === "") {
        lines.push(indent ? line.slice(indent) : "");
        continue;
      }
      const own = /^ */.exec(line)![0].length;
      if (own <= outer || (indent && own < indent)) break;
      indent ||= own;
      lines.push(line.slice(indent));
    }
    let end = lines.length;
    while (end > 0 && lines[end - 1]!.trim() === "") end--;
    const text = lines.slice(0, end);
    const body =
      style === "|"
        ? text.join("\n")
        : text.reduce((all, line, i) => {
            if (i === 0) return line;
            const before = text[i - 1]!;
            const keep = /^\s/.test(line) || /^\s/.test(before) || line === "";
            return all + (keep ? "\n" : before === "" ? "" : " ") + line;
          }, "");
    if (options.includes("-") || !text.length) return body;
    return body + (options.includes("+") ? "\n".repeat(lines.length - end + 1) : "\n");
  }
}

/** The first document of `text`. Throws a `YamlError`. */
export const parseYaml = (text: string): Json => new Reader(text).document();
