import type { Terminal } from "@vektor/cluster";
import { expect, test, vi } from "vite-plus/test";
import { columns, commonStart, keysOf, Line, LineView } from "./line";
import { createSession } from "./session";

const type = (line: Line, data: string) => keysOf(data).map((k) => line.key(k));

test("splits what xterm sends into keys", () => {
  expect(keysOf("ab\x1b[A\x1bOB\x7f\rc\x1b[1;5D\x1bb")).toEqual([
    "ab",
    "\x1b[A",
    "\x1bOB",
    "\x7f",
    "\r",
    "c",
    "\x1b[1;5D",
    "\x1bb",
  ]);
});

test("edits in the middle of the line", () => {
  const line = new Line();
  type(line, "kubectl gt pods");
  type(line, "\x1bb\x1b[D\x1b[D"); // back a word, then two characters
  type(line, "e");
  expect(line.text).toBe("kubectl get pods");
  type(line, "\x17"); // to the start of the word
  expect(line.text).toBe("kubectl t pods");
  type(line, "\x01\x0b");
  expect(line.text).toBe("");
  type(line, "abc\x1b[D\x15");
  expect(line.text).toBe("c");
  type(line, "\x1b[3~🍞\x7f");
  expect(line.text).toBe("");
});

test("history keeps the draft and skips repetitions", () => {
  const line = new Line();
  for (const text of ["one", "two", "two", " "]) {
    line.insert(text);
    line.take();
  }
  type(line, "dra\x1b[A");
  expect(line.text).toBe("two");
  type(line, "\x1b[A\x1b[A");
  expect(line.text).toBe("one");
  type(line, "\x1b[B\x1b[B\x1b[B");
  expect(line.text).toBe("dra");
});

/** What a terminal of `cols` columns shows, for the few codes that are used. */
function screenOf(cols: number) {
  const rows: string[][] = [[]];
  let [r, c] = [0, 0];
  let log = "";
  return {
    cols,
    get log() {
      return log;
    },
    get cursor() {
      return [r, c];
    },
    lines: () => rows.map((row) => row.join("").trimEnd()),
    write(text: string) {
      log += text;
      // oxlint-disable-next-line no-control-regex
      for (const token of text.match(/\x1b\[\d*[A-Z]|[\s\S]/gu) ?? []) {
        const n = Number(token.slice(2, -1) || 1);
        if (token === "\r") c = 0;
        else if (token === "\n") rows[++r] ??= [];
        else if (token.startsWith("\x1b")) {
          const code = token.at(-1);
          if (code === "A") r -= n;
          else if (code === "C") c += n;
          else if (code === "D") c -= n;
          else if (code === "J" && token.includes("2")) {
            rows.splice(0, rows.length, []);
            [r, c] = [0, 0];
          } else if (code === "J" && token === "\x1b[J") {
            rows.splice(r + 1);
            rows[r]!.splice(c);
          }
        } else {
          if (c === cols) {
            c = 0;
            rows[++r] ??= [];
          }
          rows[r]![c++] = token;
        }
      }
    },
  };
}

test("draws a line longer than the screen, with the cursor in its place", () => {
  const screen = screenOf(10);
  const view = new LineView();
  for (const [text, cursor] of [
    ["abcdefgh", 8],
    ["abcdefghijklmnopqrstu", 21],
    ["abcdefghijklmnopqrstu", 3],
    ["abc", 1],
  ] as const) {
    screen.write(view.draw("$ ", { text, cursor }, 10));
    expect(screen.lines().join("").trimEnd()).toBe(`$ ${text}`);
    expect(screen.cursor).toEqual([Math.floor((cursor + 2) / 10), (cursor + 2) % 10]);
  }
});

test("completions share a start and stand in columns", () => {
  expect(commonStart(["console-backend", "console-frontend"])).toBe("console-");
  expect(commonStart([])).toBe("");
  expect(columns(["a", "b", "c", "d", "e"], 9)).toBe("a  c  e\r\nb  d");
});

function terminal(over: Partial<Terminal> = {}): Terminal {
  return {
    prompt: "$ ",
    run: vi.fn(async (line, io) => {
      io?.write(1, `ran ${line}\n`);
      return 0;
    }),
    complete: async () => [],
    ...over,
  };
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

test("runs a line and shows the prompt again", async () => {
  const screen = screenOf(40);
  const session = createSession(terminal(), screen, async () => null);
  session.start();
  session.data("get pods\r");
  await settle();
  expect(screen.lines()).toEqual(["$ get pods", "ran get pods", "$"]);
});

test("keys typed while a command runs come after it", async () => {
  const gate = Promise.withResolvers<number>();
  const run = vi.fn((_line: string) => gate.promise);
  const session = createSession(terminal({ run }), screenOf(40), async () => null);
  session.data("slow\rnext\r");
  expect(session.busy).toBe(true);
  expect(run).toHaveBeenCalledTimes(1);
  gate.resolve(0);
  await settle();
  expect(run.mock.calls.map((c) => c[0])).toEqual(["slow", "next"]);
});

const endless: Terminal["run"] = (_line, io) =>
  new Promise((done) => io!.signal!.addEventListener("abort", () => done(130)));

test("Ctrl-C ends a command, or drops the line", async () => {
  const screen = screenOf(40);
  const session = createSession(terminal({ run: endless }), screen, async () => null);
  session.start();
  session.data("logs -f\r");
  session.data("\x03");
  await settle();
  expect(session.busy).toBe(false);
  session.data("oops\x03");
  expect(screen.lines()).toEqual(["$ logs -f", "^C", "$ oops^C", "$"]);
});

test("Ctrl-L keeps the line", () => {
  const screen = screenOf(40);
  const session = createSession(terminal(), screen, async () => null);
  session.start();
  session.data("abc\x0c");
  expect(screen.lines()).toEqual(["$ abc"]);
});

test("Tab completes one word, the common start of many, then lists them", async () => {
  const screen = screenOf(40);
  const words = ["console-backend", "console-frontend", "mailer"];
  const complete = async (line: string): Promise<string[]> =>
    words.filter((w) => w.startsWith(line.split(" ").at(-1)!));
  const session = createSession(terminal({ complete }), screen, async () => null);
  session.start();
  session.data("logs m\t");
  await settle();
  expect(screen.lines()).toEqual(["$ logs mailer"]);
  expect(screen.cursor).toEqual([0, 14]);
  session.data("\x15logs c\t\tb\t");
  for (let i = 0; i < 5; i++) await settle();
  expect(screen.lines()).toEqual([
    "$ logs console-",
    "console-backend   console-frontend",
    "$ logs console-backend",
  ]);
});

const past = () => ["kubectl get pods", "ls", "kubectl get nodes"];

test("Ctrl-R finds what was typed before, the newest first", async () => {
  const run = vi.fn(async () => 0);
  const screen = screenOf(60);
  const session = createSession(
    terminal({ run, history: past, motd: "Hello\n" }),
    screen,
    async () => null,
  );
  session.start();
  session.data("\x12get");
  expect(screen.lines()).toEqual(["Hello", "(reverse-i-search)`get': kubectl get nodes"]);
  session.data("\x12");
  expect(screen.lines().at(-1)).toBe("(reverse-i-search)`get': kubectl get pods");
  session.data("\r");
  await settle();
  expect(run.mock.calls[0]).toEqual(["kubectl get pods", expect.anything()]);
  session.data("\x12nodes\x03");
  expect(screen.lines().at(-1)).toBe("$");
});

test("a pasted here-document is run line by line, and Ctrl-C at its prompt forgets it", async () => {
  const got: string[] = [];
  let waiting = false;
  const asks: Terminal = {
    get prompt() {
      return waiting ? "> " : "$ ";
    },
    run: async (line) => {
      got.push(line);
      waiting = line !== "EOF";
      return 0;
    },
    interrupt: () => void (waiting = false),
    complete: async () => [],
  };
  const screen = screenOf(80);
  const session = createSession(asks, screen, async () => null);
  session.start();
  session.data("cat <<EOF\ra: 1\rEOF\r");
  await vi.waitFor(() => expect(got).toEqual(["cat <<EOF", "a: 1", "EOF"]));
  expect(screen.lines()).toEqual(["$ cat <<EOF", "> a: 1", "> EOF", "$"]);
  session.data("cat <<EOF\r");
  await vi.waitFor(() => expect(session.busy).toBe(false));
  session.data("\x03");
  expect(screen.lines().at(-1)).toBe("$");
});

test("a field can mirror the line and write it", async () => {
  const screen = screenOf(40);
  const run = vi.fn(async (_line: string) => 0);
  const session = createSession(terminal({ run }), screen, async () => null);
  const seen: [string, number, boolean][] = [];
  session.onLine(() => seen.push([session.line.text, session.line.cursor, session.busy]));
  session.start();
  session.edit("get pods", 3);
  expect(screen.lines()).toEqual(["$ get pods"]);
  expect(screen.cursor).toEqual([0, 5]);
  expect(seen.at(-1)).toEqual(["get pods", 3, false]);
  session.data("\r");
  expect(seen.at(-1)).toEqual(["", 0, true]);
  await settle();
  expect(seen.at(-1)).toEqual(["", 0, false]);
  expect(session.history).toEqual(["get pods"]);
  expect(run.mock.calls[0]?.[0]).toBe("get pods");
});

test("writing the line ends a search; typing during a command waits on it", async () => {
  const gate = Promise.withResolvers<number>();
  const screen = screenOf(40);
  const session = createSession(terminal({ run: () => gate.promise }), screen, async () => null);
  session.start();
  session.data("\x12");
  expect(session.line.search).toBe(true);
  session.edit("ls", 2);
  expect(session.line.search).toBe(false);
  session.data("\r");
  session.edit("next", 4);
  expect(screen.lines().at(-1)).toBe("");
  gate.resolve(0);
  await settle();
  expect(screen.lines().at(-1)).toBe("$ next");
});
