/** The line being typed: editing, history, and how it looks on the screen. No DOM. */

export type LineEvent = "changed" | "enter" | "tab" | "interrupt" | "clear" | "end" | null;

/** One key each, or a run of plain text: xterm sends pasted text in one piece. */
// oxlint-disable-next-line no-control-regex
const KEYS = /\x1b\[[0-9;]*[~A-Za-z]|\x1bO[A-Za-z]|\x1b[^[O]|[\x00-\x1f\x7f]|[^\x00-\x1f\x7f]+/g;
export const keysOf = (data: string): string[] => data.match(KEYS) ?? [];

const HISTORY = 200;

export class Line {
  text = "";
  /** Index in `text`. */
  cursor = 0;
  private readonly history: string[] = [];
  /** What Ctrl-R looks for, null when it does not. */
  private query: string | null = null;
  /** Position in the history; its length is the line being written. */
  private at = 0;
  private draft = "";

  /** Handles one key of `keysOf`. */
  key(key: string): LineEvent {
    if (this.query !== null) {
      const found = this.seek(key);
      if (found !== "over") return found;
    } else if (key === "\x12") {
      this.query = "";
      this.at = this.history.length;
      return "changed";
    }
    const { text, cursor } = this;
    switch (key) {
      case "\r":
      case "\n":
        return "enter";
      case "\t":
        return "tab";
      case "\x03":
        return "interrupt";
      case "\x0c":
        return "clear";
      case "\x04":
        if (text === "") return "end";
        return this.erase(cursor, this.next());
      case "\x7f":
      case "\b":
        return this.erase(this.previous(), cursor);
      case "\x1b[3~":
        return this.erase(cursor, this.next());
      case "\x01":
      case "\x1b[H":
      case "\x1bOH":
      case "\x1b[1~":
        return this.move(0);
      case "\x05":
      case "\x1b[F":
      case "\x1bOF":
      case "\x1b[4~":
        return this.move(text.length);
      case "\x02":
      case "\x1b[D":
      case "\x1bOD":
        return this.move(this.previous());
      case "\x06":
      case "\x1b[C":
      case "\x1bOC":
        return this.move(this.next());
      case "\x1bb":
      case "\x1b[1;5D":
      case "\x1b[1;3D":
        return this.move(this.word());
      case "\x1bf":
      case "\x1b[1;5C":
      case "\x1b[1;3C":
        return this.move(cursor + /^\s*\S*/.exec(text.slice(cursor))![0].length);
      case "\x15":
        return this.erase(0, cursor);
      case "\x0b":
        return this.erase(cursor, text.length);
      case "\x17":
      case "\x1b\x7f":
        return this.erase(this.word(), cursor);
      case "\x10":
      case "\x1b[A":
      case "\x1bOA":
        return this.recall(this.at - 1);
      case "\x0e":
      case "\x1b[B":
      case "\x1bOB":
        return this.recall(this.at + 1);
    }
    // oxlint-disable-next-line no-control-regex
    if (/^[\x00-\x1f\x7f]/.test(key)) return null;
    this.insert(key);
    return "changed";
  }

  /** The line as a field wrote it: ends a search. */
  set(text: string, cursor: number): void {
    this.query = null;
    this.text = text;
    this.cursor = Math.max(0, Math.min(text.length, cursor));
  }

  get past(): readonly string[] {
    return this.history;
  }

  /** Shown instead of the prompt while Ctrl-R searches. */
  get search(): string | null {
    return this.query === null ? null : `(reverse-i-search)\`${this.query}': `;
  }

  /** Lines typed before the player came. */
  remember(lines: readonly string[]): void {
    this.history.splice(0, this.history.length, ...lines.slice(-HISTORY));
    this.at = this.history.length;
  }

  /** Null when the key ends the search and means what it always means. */
  private seek(key: string): LineEvent | "over" {
    const find = (from: number): void => {
      for (let i = from; i >= 0; i--) {
        if (!this.query || !this.history[i]!.includes(this.query)) continue;
        this.at = i;
        this.text = this.history[i]!;
        this.cursor = this.text.indexOf(this.query);
        return;
      }
    };
    if (key === "\x12") find(this.at - 1);
    else if (key === "\x7f" || key === "\b") {
      this.query = this.query!.slice(0, -1);
      find(this.history.length - 1);
    } else if (key === "\x07" || key === "\x03") {
      this.query = null;
      this.reset();
      // oxlint-disable-next-line no-control-regex
    } else if (/^[\x00-\x1f]/.test(key)) {
      this.query = null;
      return "over";
    } else {
      this.query += key;
      find(Math.min(this.at, this.history.length - 1));
    }
    return "changed";
  }

  insert(text: string): void {
    this.text = this.text.slice(0, this.cursor) + text + this.text.slice(this.cursor);
    this.cursor += text.length;
  }

  /** Ends the line and starts a new one. */
  take(): string {
    const { text } = this;
    if (text.trim() && this.history.at(-1) !== text) this.history.push(text);
    if (this.history.length > HISTORY) this.history.shift();
    this.reset();
    return text;
  }

  reset(): void {
    this.text = this.draft = "";
    this.cursor = 0;
    this.at = this.history.length;
  }

  private recall(at: number): LineEvent {
    if (at < 0 || at > this.history.length) return null;
    if (this.at === this.history.length) this.draft = this.text;
    this.at = at;
    this.text = this.history[at] ?? this.draft;
    this.cursor = this.text.length;
    return "changed";
  }

  private move(to: number): LineEvent {
    this.cursor = to;
    return "changed";
  }

  private erase(from: number, to: number): LineEvent {
    this.text = this.text.slice(0, from) + this.text.slice(to);
    this.cursor = from;
    return "changed";
  }

  /** Whole characters, also those of two units. */
  private previous(): number {
    return Math.max(
      0,
      this.cursor - (Array.from(this.text.slice(0, this.cursor)).at(-1)?.length ?? 0),
    );
  }

  private next(): number {
    return this.cursor + (Array.from(this.text.slice(this.cursor))[0]?.length ?? 0);
  }

  private word(): number {
    return /\S*\s*$/.exec(this.text.slice(0, this.cursor))!.index;
  }
}

/** Draws prompt and line again and again over the same rows of a screen `cols` wide. */
export class LineView {
  /** Row of the cursor, from the row of the prompt. */
  private row = 0;

  /** Everything to write to the screen. */
  draw(prompt: string, { text, cursor }: Pick<Line, "text" | "cursor">, cols: number): string {
    const start = [...prompt].length;
    const end = start + [...text].length;
    const at = start + Array.from(text.slice(0, cursor)).length;
    const up = this.row > 0 ? `\x1b[${this.row}A` : "";
    // A full last row leaves the cursor in it; a space brings it to the next.
    const wrap = end % cols === 0 ? " \x1b[D" : "";
    const endRow = Math.floor(end / cols);
    this.row = Math.floor(at / cols);
    const back = endRow > this.row ? `\x1b[${endRow - this.row}A` : "";
    const column = at % cols;
    const right = column > 0 ? `\x1b[${column}C` : "";
    return `${up}\r\x1b[J${prompt}${text}${wrap}${back}\r${right}`;
  }

  /** The next `draw` starts where the cursor is. */
  fresh(): void {
    this.row = 0;
  }
}

/** The longest start that all words share. */
export function commonStart(words: readonly string[]): string {
  let start = words[0] ?? "";
  for (const word of words) while (!word.startsWith(start)) start = start.slice(0, -1);
  return start;
}

/** Words in columns, as a shell lists its completions. */
export function columns(words: readonly string[], cols: number): string {
  const width = Math.max(...words.map((w) => w.length)) + 2;
  const across = Math.max(1, Math.floor(cols / width));
  const down = Math.ceil(words.length / across);
  return Array.from({ length: down }, (_, row) =>
    words
      .filter((_word, i) => i % down === row)
      .map((w) => w.padEnd(width))
      .join("")
      .trimEnd(),
  ).join("\r\n");
}
