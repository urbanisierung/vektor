import { expect, test } from "vite-plus/test";
import { PLAYER } from "../baseline";
import { baseline, kubectlProgram } from "../testing";
import { createTerminal } from ".";

async function on(host: string) {
  const cluster = baseline();
  cluster.advance(90);
  const terminal = createTerminal({ cluster, kubectl: await kubectlProgram(), user: PLAYER, host });
  return async (line: string) => {
    let out = "";
    const stop = new AbortController();
    const code = await terminal.run(line, { write: (_, t) => (out += t), signal: stop.signal });
    return { code, out, prompt: terminal.prompt };
  };
}

test("a list and a pipe in a container's shell keep the directory", async () => {
  const run = await on("laptop");
  await run("k exec -it -n console accounts-db-0 -- sh");
  expect((await run("cd /var/lib && ls")).out).toContain("postgresql");
  expect((await run("ls | grep post")).out).toContain("postgresql");
  expect((await run("cd /etc; pwd")).out).toBe("/etc\n");
});

test("ssh runs a line over there, and exit leaves the node", async () => {
  const run = await on("node");
  expect((await run('ssh node-1 "systemctl status kubelet"')).out).toContain("active (running)");
  expect((await run("ssh node-5")).prompt).toContain("@node-5:");
  expect((await run("hostname")).out).toBe("node-5\n");
  expect((await run("exit")).prompt).toContain("@node:");
});

test("a followed command that fails sets the status", async () => {
  const run = await on("laptop");
  await run("true");
  expect((await run("kubectl apply -f nope.yaml | grep x")).code).toBe(1);
});

test("curl -f and jq's comparisons", async () => {
  const run = await on("laptop");
  expect((await run("curl -sf http://nothing.hyperloaf.example/")).code).toBe(22);
  expect((await run('echo \'{"n":2}\' | jq -c "select(.n > 1)"')).out).toBe('{"n":2}\n');
});

test("a command with & runs beside the prompt until it is killed", async () => {
  const run = await on("laptop");
  const started = await run("kubectl logs -f -n console deploy/console-backend &");
  expect(started.out).toMatch(/^\[1\] \d+/);
  expect((await run("jobs")).out).toContain("Running");
  expect((await run("kill %1")).out).toContain("Terminated");
  expect((await run("jobs")).out).toBe("");
  expect((await run("kill %1")).code).toBe(1);
  await run("true &");
  expect((await run("echo ok")).out).toContain("Done");
});

test("port-forward in the background answers curl on localhost", async () => {
  const run = await on("laptop");
  const started = await run("kubectl port-forward -n console svc/console-backend 8080:8080 &");
  expect(started.out).toContain("Forwarding from 127.0.0.1:8080");
  expect((await run("curl -s -o /dev/null -w %{http_code} localhost:8080/healthz")).out).toBe(
    "200",
  );
  await run("kill %1");
  expect((await run("curl -s localhost:8080/healthz")).code).toBe(7);
});
