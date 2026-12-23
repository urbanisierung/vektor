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
  /** `<<`: the target is the text itself. */
  op: ">" | ">>" | "<" | ">&" | "<<";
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
  /** `for name in words; do body; done`; `pipeline` is empty then. */
  loop?: { name: string; words: Word[]; body: Item[] };
}

export class SyntaxFault extends Error {}
/** A here-document or a loop whose last line has not come yet. */
export class Unfinished extends SyntaxFault {}

const near = (token: string) => new SyntaxFault(`syntax error near unexpected token \`${token}'`);
const open = (what: string) =>
  new SyntaxFault(`unexpected EOF while looking for matching \`${what}'`);

const OPERATORS = [
  "&&",
  "||",
  "<<-",
  "<<",
  ">>",
  ">&",
  "&>",
  "|",
  ";",
  "\n",
  ">",
  "<",
  "&",
  "(",
  ")",
];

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

/** Makes the text of a here-document: with a quoted delimiter as it is, else `$` expands. */
function document(body: string, quoted: boolean): Word {
  if (quoted) return [{ type: "text", value: body, quoted: true }];
  const word: Word = [];
  let plain = "";
  const flush = () => {
    if (plain) word.push({ type: "text", value: plain, quoted: true });
    plain = "";
  };
  for (let i = 0; i < body.length;) {
    if (body[i] === "$") {
      flush();
      i = dollar(body, i, true, word);
    } else if (body[i] === "\\" && "$\\`\n".includes(body[i + 1] ?? " ")) {
      if (body[i + 1] !== "\n") plain += body[i + 1];
      i += 2;
    } else plain += body[i++];
  }
  flush();
  return word;
}

/** Reads the lines from `from` up to the delimiter; returns the index after it. */
function heredoc(line: string, from: number, delimiter: Word, tabs: boolean): number {
  const end = delimiter.map((p) => p.value).join("");
  let body = "";
  for (let at = from; at < line.length;) {
    const next = line.indexOf("\n", at);
    const stop = next < 0 ? line.length : next;
    const row = tabs ? line.slice(at, stop).replace(/^\t+/, "") : line.slice(at, stop);
    at = stop + 1;
    if (row !== end) {
      body += `${row}\n`;
      continue;
    }
    const quoted = delimiter.some((p) => p.quoted);
    delimiter.splice(0, delimiter.length, ...document(body, quoted));
    return at;
  }
  throw new Unfinished(`here-document delimited by end-of-file (wanted \`${end}')`);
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
  /** `<<` or `<<-` has been read and its delimiter not yet. */
  let marked = "";
  const pending: { delimiter: Word; tabs: boolean }[] = [];
  const end = () => {
    if (word) {
      out.push({ word });
      if (marked) pending.push({ delimiter: word, tabs: marked === "<<-" });
      marked = "";
    }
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
      out.push({ op: op === "<<-" ? "<<" : op, ...(digit && { fd: Number(digit) }) });
      i += op.length;
      if (op.startsWith("<<")) marked = op;
      if (op === "\n" && pending.length > 0) {
        for (const { delimiter, tabs } of pending.splice(0)) i = heredoc(line, i, delimiter, tabs);
      }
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
  if (pending.length > 0) heredoc("", 0, pending[0]!.delimiter, false);
  return out;
}

/** The word as typed, when it is plain: keywords are never quoted. */
const plain = (token: Token | undefined): string | null =>
  token && "word" in token && token.word.length === 1 && !token.word[0]!.quoted
    ? token.word[0]!.value
    : null;

const unclosed = () => new Unfinished("syntax error: unexpected end of file");

/** The rest of a `for` from the word after it; returns the index of its `done`. */
function forLoop(all: Token[], at: number): [NonNullable<Item["loop"]>, number] {
  let i = at;
  const newlines = () => {
    for (let t = all[i]; t && "op" in t && t.op === "\n"; t = all[++i]);
  };
  const expected = (what: string) => {
    const token = all[i];
    if (!token) throw unclosed();
    if (plain(token) !== what) throw near("op" in token ? token.op : (plain(token) ?? "for"));
    i++;
  };
  const name = plain(all[i]);
  if (name === null || !/^[A-Za-z_]\w*$/.test(name)) {
    if (!all[i]) throw unclosed();
    throw near(name ?? "for");
  }
  i++;
  newlines();
  expected("in");
  const words: Word[] = [];
  for (let t = all[i]; t && "word" in t; t = all[++i]) words.push(t.word);
  const separator = all[i];
  if (!separator) throw unclosed();
  if (!("op" in separator) || (separator.op !== ";" && separator.op !== "\n"))
    throw near("op" in separator ? separator.op : "for");
  i++;
  newlines();
  expected("do");
  const [body, done] = list(all, i, true);
  return [{ name, words, body }, done];
}

/** Commands up to the end, or up to the `done` of a loop, whose index comes back. */
function list(all: Token[], from: number, inLoop: boolean): [Item[], number] {
  const items: Item[] = [];
  let join: Item["join"] = ";";
  let pipeline: Command[] = [];
  let command: Command = { words: [], redirects: [] };
  const empty = () => command.words.length === 0 && command.redirects.length === 0;
  let i = from;
  let closed = false;
  for (; i < all.length; i++) {
    const token = all[i]!;
    if ("word" in token) {
      const first = empty() && pipeline.length === 0;
      if (first && plain(token) === "for") {
        const [loop, done] = forLoop(all, i + 1);
        i = done;
        const next = all[i + 1];
        const op = next && "op" in next ? next.op : null;
        if (next && op !== ";" && op !== "\n" && op !== "&&" && op !== "||")
          throw near(op ?? plain(next) ?? "done");
        items.push({ pipeline: [], join, loop });
        join = op === "&&" || op === "||" ? op : ";";
        if (next) i++;
      } else if (first && inLoop && plain(token) === "done") {
        closed = true;
        break;
      } else command.words.push(token.word);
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
        command.redirects.push({ fd: fd ?? (kind.startsWith("<") ? 0 : 1), op: kind, target });
      }
    }
  }
  if (inLoop && !closed) throw unclosed();
  if (!empty()) pipeline.push(command);
  else if (pipeline.length > 0 || join !== ";")
    throw new SyntaxFault("syntax error: unexpected end of file");
  if (pipeline.length > 0) items.push({ pipeline, join });
  return [items, i];
}

export const parse = (line: string): Item[] => list(tokens(line), 0, false)[0];

const text = (value: string): Part => ({ type: "text", value, quoted: false });
