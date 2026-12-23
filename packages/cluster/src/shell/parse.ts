/** A line into a list of pipelines. Words stay unexpanded until they run. */

export interface Part {
  type: "text" | "var" | "sub";
  value: string;
  /** Quoted parts are neither split nor globbed. */
  quoted: boolean;
}
export type Word = Part[];
export interface Redirect {
  fd: number;
  op: ">" | ">>" | "<" | ">&";
  target: Word;
}
export interface Command {
  words: Word[];
  redirects: Redirect[];
}
export interface Item {
  pipeline: Command[];
  /** How it is joined to the one before. */
  join: ";" | "&&" | "||";
  /** Ended by `&`. */
  background?: boolean;
}

export class SyntaxFault extends Error {}

const near = (token: string) => new SyntaxFault(`syntax error near unexpected token \`${token}'`);
const open = (what: string) =>
  new SyntaxFault(`unexpected EOF while looking for matching \`${what}'`);

const OPERATORS = ["&&", "||", ">>", ">&", "&>", "|", ";", "\n", ">", "<", "&", "(", ")"];

/** The index of the `)` that closes a `$(` whose content starts at `from`. */
function closing(line: string, from: number): number {
  let depth = 1;
  let quote = "";
  for (let i = from; i < line.length; i++) {
    const c = line[i]!;
    if (c === "\\" && quote !== "'") i++;
    else if (quote) quote = c === quote ? "" : quote;
    else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i;
  }
  throw open(")");
}

/** Reads `$…` at `i` into `word`; returns the index after it. */
function dollar(line: string, i: number, quoted: boolean, word: Word): number {
  if (line[i + 1] === "(") {
    const end = closing(line, i + 2);
    word.push({ type: "sub", value: line.slice(i + 2, end), quoted });
    return end + 1;
  }
  const found = /^\$(?:\{([A-Za-z_]\w*|\?)\}|([A-Za-z_]\w*|\?))/.exec(line.slice(i));
  if (!found) {
    word.push({ type: "text", value: "$", quoted });
    return i + 1;
  }
  word.push({ type: "var", value: found[1] ?? found[2]!, quoted });
  return i + found[0].length;
}

type Token = { word: Word } | { op: string; fd?: number };

function tokens(line: string): Token[] {
  const out: Token[] = [];
  let word: Word | null = null;
  const add = (value: string, quoted: boolean) => {
    word ??= [];
    const last = word.at(-1);
    if (last?.type === "text" && last.quoted === quoted) last.value += value;
    else word.push({ type: "text", value, quoted });
  };
  const end = () => {
    if (word) out.push({ word });
    word = null;
  };
  let i = 0;
  while (i < line.length) {
    const c = line[i]!;
    const op = OPERATORS.find((o) => line.startsWith(o, i));
    if (c === " " || c === "\t") {
      end();
      i++;
    } else if (c === "#" && !word) {
      while (i < line.length && line[i] !== "\n") i++;
    } else if (op) {
      // "2>" is a redirection of fd 2, not the word 2.
      const digit: string | undefined =
        /^[<>]/.test(op) && word?.length === 1 && !(word as Word)[0]!.quoted
          ? /^\d$/.exec((word as Word)[0]!.value)?.[0]
          : undefined;
      if (digit) word = null;
      else end();
      out.push({ op, ...(digit && { fd: Number(digit) }) });
      i += op.length;
    } else if (c === "\\") {
      if (line[i + 1] !== "\n") add(line[i + 1] ?? "", true);
      i += 2;
    } else if (c === "'") {
      const to = line.indexOf("'", i + 1);
      if (to < 0) throw open("'");
      add(line.slice(i + 1, to), true);
      i = to + 1;
    } else if (c === '"') {
      add("", true);
      for (i++; line[i] !== '"';) {
        if (i >= line.length) throw open('"');
        if (line[i] === "$") i = dollar(line, i, true, (word ??= []));
        else if (line[i] === "\\" && '$"\\`\n'.includes(line[i + 1] ?? " ")) {
          add(line[i + 1] === "\n" ? "" : line[i + 1]!, true);
          i += 2;
        } else add(line[i++]!, true);
      }
      i++;
    } else if (c === "$") {
      i = dollar(line, i, false, (word ??= []));
    } else {
      add(c, false);
      i++;
    }
  }
  end();
  return out;
}

export function parse(line: string): Item[] {
  const items: Item[] = [];
  let join: Item["join"] = ";";
  let pipeline: Command[] = [];
  let command: Command = { words: [], redirects: [] };
  const empty = () => command.words.length === 0 && command.redirects.length === 0;
  const all = tokens(line);
  for (let i = 0; i < all.length; i++) {
    const token = all[i]!;
    if ("word" in token) {
      command.words.push(token.word);
      continue;
    }
    const { op, fd } = token;
    if (op === "|" || op === "&&" || op === "||" || op === ";" || op === "&" || op === "\n") {
      if (empty()) {
        if (op === "\n") continue;
        throw near(op);
      }
      pipeline.push(command);
      command = { words: [], redirects: [] };
      if (op === "|") continue;
      items.push({ pipeline, join, ...(op === "&" && { background: true }) });
      pipeline = [];
      join = op === "\n" || op === "&" ? ";" : op;
    } else if (op === "(" || op === ")") {
      throw near(op);
    } else {
      const next = all[++i];
      if (!next || !("word" in next)) throw near(next ? next.op : "newline");
      const target = next.word;
      if (op === "&>") {
        command.redirects.push({ fd: 1, op: ">", target });
        command.redirects.push({ fd: 2, op: ">&", target: [text("1")] });
      } else {
        const kind = op as Redirect["op"];
        command.redirects.push({ fd: fd ?? (kind === "<" ? 0 : 1), op: kind, target });
      }
    }
  }
  if (!empty()) pipeline.push(command);
  else if (pipeline.length > 0 || join !== ";")
    throw new SyntaxFault("syntax error: unexpected end of file");
  if (pipeline.length > 0) items.push({ pipeline, join });
  return items;
}

const text = (value: string): Part => ({ type: "text", value, quoted: false });
