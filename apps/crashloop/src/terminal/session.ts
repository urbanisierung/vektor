/** One machine's command line: keys in, screen out, commands to the cluster. No DOM. */
import type { Terminal, TerminalIo } from "@vektor/cluster";
import { columns, commonStart, keysOf, Line, LineView } from "./line";

export interface Screen {
  write(text: string): void;
  readonly cols: number;
}

export interface Session {
  /** What xterm's `onData` gives. */
  data(data: string): void;
  /** Shows the greeting and the prompt: the first time, and when the machine has started anew. */
  start(): void;
  readonly busy: boolean;
  /** The line being typed, and whether Ctrl-R searches. */
  readonly line: { readonly text: string; readonly cursor: number; readonly search: boolean };
  /** What was typed before, the oldest first. */
  readonly history: readonly string[];
  /** Writes the line, as a text field does. */
  edit(text: string, cursor: number): void;
  /** Called after every change of the line and of `busy`. */
  onLine(listener: () => void): void;
}

/** More than this many completions are only counted. */
const MANY = 200;

export function createSession(
  terminal: Terminal,
  screen: Screen,
  edit: NonNullable<TerminalIo["edit"]>,
): Session {
  const line = new Line();
  const view = new LineView();
  let running: AbortController | undefined;
  /** Waiting for completions: keys typed meanwhile come after them. */
  let completing = false;
  let ahead: string[] = [];
  /** The last key was a Tab that did not help: the next one lists. */
  let tabbed = false;
  /** The output so far ends in the middle of a row. */
  let open = false;
  const listeners: (() => void)[] = [];
  const tell = (): void => {
    for (const listener of listeners) listener();
  };

  const occupied = (): boolean => running !== undefined || completing;
  const draw = (): void =>
    screen.write(view.draw(line.search ?? terminal.prompt, line, screen.cols));
  /** Leaves the line that was typed on the screen and goes below it. */
  const below = (mark = ""): void => {
    line.cursor = line.text.length;
    draw();
    screen.write(`${mark}\r\n`);
    view.fresh();
  };

  const run = async (text: string): Promise<void> => {
    const abort = new AbortController();
    running = abort;
    open = false;
    try {
      await terminal.run(text, {
        signal: abort.signal,
        edit,
        write(_fd, out) {
          if (!out) return;
          open = !out.endsWith("\n");
          screen.write(out.replaceAll(/\r?\n/g, "\r\n"));
        },
      });
    } finally {
      running = undefined;
      if (open) screen.write("\r\n");
      draw();
      replay();
      tell();
    }
  };

  const complete = async (): Promise<void> => {
    const before = line.text.slice(0, line.cursor);
    completing = true;
    let words: string[] = [];
    try {
      words = await terminal.complete(before);
    } finally {
      completing = false;
      // A field has written another line meanwhile.
      if (line.text.slice(0, line.cursor) !== before) words = [];
      const last = /\S*$/.exec(before)![0];
      const start = commonStart(words);
      if (words.length === 1) {
        const done = /[/=:]$/.test(start) ? "" : " ";
        line.insert(start.slice(last.length) + done);
        draw();
      } else if (start.length > last.length) {
        line.insert(start.slice(last.length));
        draw();
      } else if (words.length > 1 && tabbed) {
        const { cursor } = line;
        below();
        const list =
          words.length > MANY ? `${words.length} possibilities` : columns(words, screen.cols);
        screen.write(`${list}\r\n`);
        line.cursor = cursor;
        draw();
      }
      tabbed = true;
      replay();
      tell();
    }
  };

  const key = (k: string): void => {
    if (running) {
      if (k !== "\x03") return void ahead.push(k);
      ahead = [];
      screen.write("^C\r\n");
      open = false;
      running.abort();
      return;
    }
    if (completing) return void ahead.push(k);
    const event = line.key(k);
    if (event !== "tab") tabbed = false;
    switch (event) {
      case "changed":
        return draw();
      case "tab":
        void complete();
        return;
      case "enter": {
        below();
        void run(line.take());
        return;
      }
      case "interrupt":
        below("^C");
        line.reset();
        terminal.interrupt?.();
        return draw();
      case "clear":
        screen.write("\x1b[2J\x1b[3J\x1b[H");
        view.fresh();
        return draw();
      case "end":
        if (terminal.prompt === "> ") {
          below("^C");
          terminal.interrupt?.();
          return draw();
        }
        // As in bash: leaves the container, or the program in it.
        line.insert("exit");
        below();
        void run(line.take());
    }
  };
  /** Keys that were typed while something ran. */
  const replay = (): void => {
    while (ahead.length > 0 && !occupied()) key(ahead.shift()!);
  };

  return {
    get busy() {
      return running !== undefined;
    },
    get line() {
      return { text: line.text, cursor: line.cursor, search: line.search !== null };
    },
    get history() {
      return line.past;
    },
    edit(text, cursor) {
      line.set(text, cursor);
      tabbed = false;
      if (!occupied()) draw();
      tell();
    },
    onLine: (listener) => void listeners.push(listener),
    start() {
      line.reset();
      line.remember(terminal.history?.() ?? []);
      ahead = [];
      view.fresh();
      const { motd } = terminal;
      if (motd) screen.write(`${motd.trimEnd().replaceAll(/\r?\n/g, "\r\n")}\r\n`);
      draw();
      tell();
    },
    data(data) {
      for (const k of keysOf(data)) key(k);
      tell();
    },
  };
}
