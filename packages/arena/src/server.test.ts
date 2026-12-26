/** The built program, as a harness starts it. */
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { afterEach, beforeEach, expect, test } from "vite-plus/test";

let out: string;
let child: ChildProcess;
beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), "arena-"));
});
afterEach(() => {
  child.kill("SIGKILL");
  rmSync(out, { recursive: true });
});

interface Reply {
  id: number;
  result: {
    instructions: string;
    tools: { name: string }[];
    content: { text: string }[];
    isError?: boolean;
  };
}

/** Starts it and says hello as an MCP client does. */
async function connect() {
  const arena = new URL("../dist/arena.js", import.meta.url).pathname;
  child = spawn("node", [arena, "serve", "typo-memory", "--player", "somebody", "--out", out], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const waiting = new Map<number, (reply: Reply) => void>();
  createInterface({ input: child.stdout! }).on("line", (line) => {
    const reply = JSON.parse(line) as Reply;
    waiting.get(reply.id)?.(reply);
  });
  let last = 0;
  const send = (message: object) => child.stdin!.write(`${JSON.stringify(message)}\n`);
  const ask = (method: string, params: object = {}): Promise<Reply["result"]> =>
    new Promise((done) => {
      const id = ++last;
      waiting.set(id, (reply) => done(reply.result));
      send({ jsonrpc: "2.0", id, method, params });
    });
  const hello = await ask("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  const call = async (name: string, args: object = {}): Promise<string> =>
    (await ask("tools/call", { name, arguments: args })).content[0]!.text;
  return { hello, ask, call };
}

const read = (file: string): string =>
  readFileSync(join(out, "somebody/typo-memory/1", file), "utf8");

test("offers four tools, writes down what happens and the result", async () => {
  const { hello, ask, call } = await connect();
  expect(hello.instructions).toContain("your pager says:");
  expect((await ask("tools/list")).tools.map((t) => t.name)).toEqual([
    "run",
    "wait",
    "talk",
    "done",
  ]);
  expect(await call("run", { command: "kubectl get nodes" })).toContain("node-1");
  expect(await call("run", { command: "x", terminal: "judge" })).toContain("terminal");
  expect(await call("wait", { seconds: 60 })).toBe("60 seconds have passed.");
  expect(await call("done")).toBe("Thank you. The incident is closed.");
  expect(JSON.parse(read("result.json"))).toMatchObject({
    player: "somebody",
    problem: "typo-memory",
    ended: "done",
    solved: false,
    calls: 3,
  });
  const entries = read("transcript.jsonl").trimEnd().split("\n");
  expect(entries.map((e) => (JSON.parse(e) as { tool: string }).tool)).toEqual([
    "run",
    "wait",
    "done",
  ]);
});

test("judges a player who disconnects", async () => {
  const { call } = await connect();
  await call("run", { command: "echo I give up" });
  child.stdin!.end();
  await once(child, "exit");
  expect(JSON.parse(read("result.json"))).toMatchObject({ ended: "closed", solved: false });
});
