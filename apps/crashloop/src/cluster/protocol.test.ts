import { BASELINE, type Manifest, type TerminalIo } from "@vektor/cluster";
import type { Kubectl } from "@vektor/kubectl";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { createClient } from "./client";
import { counted, lazily, type Progress, unpacked } from "./kubectl";
import { ports } from "./ports";
import { serve } from "./serve";
import { standInCluster, standInTerminal } from "./standin";
import { createView, refOf } from "./view";

beforeEach(() => vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] }));
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});
const stops: (() => void)[] = [];

const standIn = (id: string) => standInTerminal("you", id);

function pair() {
  const { page, worker } = ports();
  const cluster = standInCluster(BASELINE);
  let progress: Progress | undefined;
  stops.push(
    serve(worker, (_seed, tell) => {
      progress = tell;
      return () => ({ cluster, user: "you", terminal: standIn, admin: () => standIn("control-1") });
    }),
  );
  const client = createClient(page);
  return { client, cluster, progress: (a: number, b: number) => progress?.(a, b) };
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const running = (pods: Manifest[]): number =>
  pods.filter((p) => p["status"].phase === "Running").length;

test("the view has the whole cluster when ready", async () => {
  const { client } = pair();
  await client.ready;
  expect(client.view.list("pod", "console").length).toBeGreaterThan(5);
  expect(client.view.get("console/deployment/console-backend")?.kind).toBe("Deployment");
  expect(client.view.get("node/node-1")?.kind).toBe("Node");
  expect(client.view.get("console/deployment/nothing")).toBeUndefined();
});

test("time passes by itself, not while paused, and can be skipped", async () => {
  const { client, cluster } = pair();
  await client.ready;
  vi.advanceTimersByTime(3000);
  await settle();
  expect(cluster.now).toBe(3);
  expect(running(client.view.list("pod"))).toBe(9);
  client.pause(true);
  await settle();
  vi.advanceTimersByTime(10_000);
  expect(cluster.now).toBe(3);
  client.advance(30);
  await settle();
  expect(client.view.now).toBe(33);
  client.pause(false);
  await settle();
  vi.advanceTimersByTime(1000);
  expect(cluster.now).toBe(34);
});

test("changes arrive four times a second, deletions too", async () => {
  const { client, cluster } = pair();
  await client.ready;
  const heard = vi.fn();
  const stop = client.view.onChange(heard);
  expect(heard).toHaveBeenCalledOnce();
  cluster.delete("console/pod/mailer-0");
  vi.advanceTimersByTime(250);
  await settle();
  expect(heard).toHaveBeenLastCalledWith([], ["console/pod/mailer-0"]);
  expect(client.view.get("console/pod/mailer-0")).toBeUndefined();
  stop();
  cluster.delete("console/pod/billing-worker-0");
  vi.advanceTimersByTime(250);
  await settle();
  expect(heard).toHaveBeenCalledTimes(2);
});

test("what moves in the cluster is told once a second", async () => {
  const { page, worker } = ports();
  const flows = [{ from: "a/pod/b", via: null, to: null, ok: false, count: 1 }];
  stops.push(
    serve(worker, () => () => ({
      cluster: standInCluster(BASELINE),
      user: "you",
      admin: () => standInTerminal("admin", "control-1"),
      terminal: (id) => standInTerminal("you", id),
      watch: (tell) => () => tell({ trips: [], flows }),
    })),
  );
  const client = createClient(page);
  await client.ready;
  const heard = vi.fn();
  const stop = client.onTraffic(heard);
  vi.advanceTimersByTime(2000);
  await settle();
  expect(heard).toHaveBeenCalledTimes(2);
  expect(heard).toHaveBeenLastCalledWith({ trips: [], flows });
  stop();
  vi.advanceTimersByTime(1000);
  await settle();
  expect(heard).toHaveBeenCalledTimes(2);
});

test("an object that is made again between two looks stays", () => {
  const view = createView();
  const pod: Manifest = { apiVersion: "v1", kind: "Pod", metadata: { name: "a", namespace: "b" } };
  expect(refOf(pod)).toBe("b/pod/a");
  view.take({ now: 1, revision: 1, changed: [pod], gone: ["b/pod/a"] });
  expect(view.get("b/pod/a")).toBeDefined();
});

test("a terminal runs lines, one after the other and at different machines", async () => {
  const { client } = pair();
  const laptop = client.terminal("laptop");
  expect(client.terminal("laptop")).toBe(laptop);
  await laptop.opened;
  expect(laptop.prompt).toBe("you@laptop:~$ ");
  const out: string[] = [];
  const io: TerminalIo = { write: (fd, text) => out.push(`${fd}:${text}`) };
  expect(await laptop.run("echo hello world", io)).toBe(0);
  expect(await laptop.run("nonsense", io)).toBe(127);
  expect(await laptop.run("fail", io)).toBe(1);
  expect(await client.terminal("vault").run("echo other", io)).toBe(0);
  expect(out).toEqual([
    "1:hello world\n",
    "2:nonsense: command not found\n",
    "2:failed as asked\n",
    "1:other\n",
  ]);
});

test("Ctrl-C, completion and the editor cross the border", async () => {
  const { client } = pair();
  const laptop = client.terminal("laptop");
  const abort = new AbortController();
  const slow = laptop.run("sleep 100", { write() {}, signal: abort.signal });
  await settle();
  abort.abort();
  expect(await slow).toBe(130);

  expect(await laptop.complete("ec")).toEqual(["echo"]);

  let out = "";
  const write = (_: number, text: string): void => void (out += text);
  await laptop.run("vi a.txt", { write, edit: async (name, text) => `${name} ${text}` });
  expect(out).toBe("saved: a.txt one\ntwo\n");
  out = "";
  await laptop.run("vi a.txt", { write });
  expect(out).toBe("unchanged\n");

  const leave = new AbortController();
  const open = laptop.run("vi a.txt", {
    write,
    signal: leave.signal,
    edit: () => new Promise(() => {}),
  });
  await settle();
  leave.abort();
  expect(await open).toBe(0);
});

test("a cluster that cannot be made says so", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { page, worker } = ports();
  serve(worker, () => {
    throw new Error("no manifests");
  });
  await expect(createClient(page).ready).rejects.toThrow("no manifests");
});

test("on a phone kubectl is fetched when the player begins", async () => {
  const warm = vi.fn();
  const start = async (later: boolean) => {
    const { page, worker } = ports();
    const world = {
      cluster: standInCluster(BASELINE),
      user: "you",
      terminal: standIn,
      admin: () => standIn("control-1"),
      warm,
    };
    stops.push(serve(worker, () => () => world));
    const client = createClient(page, { later });
    await client.ready;
    return client;
  };
  const client = await start(true);
  client.pause(true);
  await settle();
  expect(warm).not.toHaveBeenCalled();
  client.pause(false);
  await settle();
  expect(warm).toHaveBeenCalledOnce();
  await start(false);
  expect(warm).toHaveBeenCalledTimes(2);
});

test("shows how much of kubectl is loaded", async () => {
  const { client, progress } = pair();
  await client.ready;
  expect(client.progress).toBe(0);
  progress(5, 20);
  await settle();
  expect(client.progress).toBe(0.25);
});

test("kubectl unpacks whether or not the browser already did", async () => {
  const plain = new TextEncoder().encode("\0asm and so on");
  const zipped = await new Response(
    new Response(plain).body!.pipeThrough(new CompressionStream("gzip")),
  ).arrayBuffer();
  for (const body of [plain, zipped])
    expect(new Uint8Array(await (await unpacked(new Response(body))).arrayBuffer())).toEqual(plain);
  await expect(unpacked(new Response("", { status: 404 }))).rejects.toThrow("404");
});

test("a command waits for kubectl, can be given up, and a failed load is tried again", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const program: Kubectl = { run: async (args) => args.length };
  const loads = [Promise.withResolvers<Kubectl>(), Promise.withResolvers<Kubectl>()];
  const load = vi.fn(() => loads[load.mock.calls.length - 1]!.promise);
  const kubectl = lazily(load);
  expect(load).not.toHaveBeenCalled();
  kubectl.warm();
  expect(load).toHaveBeenCalledOnce();
  const early = kubectl.run(["get", "pods"], {} as never);
  loads[0]!.reject(new Error("offline"));
  await expect(early).rejects.toThrow("offline");
  const abort = new AbortController();
  const given = kubectl.run(["get"], { signal: abort.signal } as never);
  const waiting = kubectl.run(["get", "pods"], {} as never);
  abort.abort();
  expect(await given).toBe(130);
  loads[1]!.resolve(program);
  expect(await waiting).toBe(2);
  expect(load).toHaveBeenCalledTimes(2);
});

test("counts a download without changing it", async () => {
  const bytes = new Uint8Array(1000).fill(7);
  const told: number[] = [];
  const response = new Response(bytes, { headers: { "content-length": "1000" } });
  const copy = counted(response, (loaded, total) => told.push(loaded / total));
  expect(new Uint8Array(await copy.arrayBuffer())).toEqual(bytes);
  expect(told.every((v) => v < 1)).toBe(true);
});
