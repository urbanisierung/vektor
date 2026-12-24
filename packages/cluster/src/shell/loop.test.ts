import { expect, test, vi } from "vite-plus/test";
import { PLAYER } from "../baseline";
import { baseline, kubectlProgram } from "../testing";
import { createTerminal } from ".";

async function on() {
  const kubectl = await kubectlProgram();
  const terminal = createTerminal({ cluster: baseline(), kubectl, user: PLAYER, host: "laptop" });
  let out = "";
  const run = async (line: string) => {
    out = "";
    await terminal.run(line, { write: (_, t) => (out += t) });
    return out;
  };
  return { terminal, run };
}

test("for over a word list, on one line", async () => {
  const { run } = await on();
  expect(await run('for s in a "b c"; do echo got $s; done; echo end')).toBe(
    "got a\ngot b c\nend\n",
  );
  expect(await run("X='p q'; for s in $X r; do echo $s && echo .; done && echo ok")).toBe(
    "p\n.\nq\n.\nr\n.\nok\n",
  );
});

test("for over several lines waits for done", async () => {
  const { terminal, run } = await on();
  const before = terminal.prompt;
  expect(await run("for s in 1 2")).toBe("");
  expect(terminal.prompt).toBe("> ");
  expect(await run("do")).toBe("");
  expect(await run("  echo $s")).toBe("");
  expect(await run("done")).toBe("1\n2\n");
  expect(terminal.prompt).toBe(before);
});

test("a for without in is a syntax error, and for stays an ordinary argument", async () => {
  const { run } = await on();
  expect(await run("for s; do echo; done")).toMatch(/syntax error/);
  expect(await run("echo for done")).toBe("for done\n");
});

test("a sleep in the middle of a line goes on afterwards", async () => {
  const { run } = await on();
  vi.useFakeTimers();
  try {
    const done = run("echo a && sleep 20; echo b");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await done).toBe("a\nb\n");
  } finally {
    vi.useRealTimers();
  }
});
