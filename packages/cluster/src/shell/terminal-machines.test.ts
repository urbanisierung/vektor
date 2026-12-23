import { expect, test } from "vite-plus/test";
import { PLAYER } from "../baseline";
import { baseline, kubectlProgram } from "../testing";
import { createTerminal } from ".";

async function on(host: string) {
  const cluster = baseline();
  cluster.advance(90);
  const terminal = createTerminal({ cluster, kubectl: await kubectlProgram(), user: PLAYER, host });
  const run = async (line: string, signal?: AbortSignal) => {
    let out = "";
    const code = await terminal.run(line, {
      write: (_, t) => (out += t),
      ...(signal && { signal }),
    });
    return { code, out };
  };
  return { cluster, terminal, run };
}

test("a machine has its greeting, its files and their history", async () => {
  const { terminal, run } = await on("database");
  expect(terminal.motd).toContain("psql");
  expect(terminal.history!()).toContain("psql -l");
  expect((await run("cat TODO.txt")).out).toContain("donut");
  expect((await run("psql -l")).out).toContain("accounts");
});

test("cd stays in a container's shell", async () => {
  const { terminal, run } = await on("laptop");
  // The player may not exec into customers' or platform pods, the console's are fine.
  await run("kubectl exec -it -n console accounts-db-0 -- sh");
  await run("cd /var/lib");
  expect(terminal.prompt).toContain("/var/lib");
  expect((await run("pwd")).out).toBe("/var/lib\n");
  expect((await run("ls")).out).toContain("postgresql");
  expect((await run("cd nowhere")).code).toBe(1);
  await run("exit");
  expect(terminal.prompt).toBe("you@laptop:~$ ");
});

test("sudo works for the node's own tools, and completion knows the programs", async () => {
  const { terminal, run } = await on("node");
  expect((await run("sudo systemctl status kubelet")).out).toContain("active (running)");
  expect((await run("sudo kubectl get pods")).code).toBe(1);
  expect(await terminal.complete("systemctl res")).toEqual(["restart"]);
  expect(await terminal.complete("vault operator ")).toEqual(["unseal"]);
  expect(await terminal.complete("ssh node-5")).toEqual(["node-5"]);
});

test("a followed log goes through grep as it comes", async () => {
  const { cluster, run } = await on("laptop");
  const stop = new AbortController();
  const timer = setInterval(() => cluster.advance(5), 5);
  setTimeout(() => stop.abort(), 600);
  const { out } = await run("k logs -f -n console deploy/console-backend | grep .", stop.signal);
  clearInterval(timer);
  expect(out.split("\n").length).toBeGreaterThan(1);
});
