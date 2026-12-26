import { helmRelease } from "@vektor/cluster";
import { expect, test, vi } from "vite-plus/test";
import { grant, terminal } from "./check";
import { runLine } from "./evaluate";
import { createStage } from "./testing";

async function on() {
  const stage = await createStage();
  stage.cluster.advance(60);
  const { now } = stage.cluster;
  const run = (line: string, patience?: number) =>
    runLine(stage.cluster, terminal(stage, "admin"), line, { patience });
  return { stage, run, passed: () => stage.cluster.now - now };
}

test("a command that does not wait takes no time, however slow the computer is", async () => {
  const { run, passed } = await on();
  const real = globalThis.setTimeout;
  // Every promise of the browser comes two seconds late.
  const { instantiate } = WebAssembly;
  const slow = vi.spyOn(WebAssembly, "instantiate").mockImplementation((async (
    ...args: Parameters<typeof instantiate>
  ) => {
    await new Promise((done) => real(done, 2000));
    return instantiate(...args);
  }) as never);
  try {
    expect((await run("kubectl get pods -A")).out).toContain("console-backend");
  } finally {
    slow.mockRestore();
  }
  expect(passed()).toBe(0);
});

const later = <T>(work: Promise<T>): Promise<T> =>
  new Promise((done) => setTimeout(() => done(work), 100));

const release = (version: number) =>
  helmRelease({
    name: "toast",
    namespace: "default",
    version,
    info: { status: version === 2 ? "deployed" : "superseded", description: "", last_deployed: "" },
    chart: { metadata: { name: "toast", version: "1.0.0" }, templates: [], values: {} },
    config: {},
    manifest: "",
  });

test("nor does one take time whose answers are slow to compute", async () => {
  const { stage, run, passed } = await on();
  const { cluster } = stage;
  const request = cluster.request.bind(cluster);
  cluster.request = (...args) => later(request(...args));
  const unpack = Response.prototype.arrayBuffer;
  const slow = vi.spyOn(Response.prototype, "arrayBuffer").mockImplementation(function (
    this: Response,
  ) {
    return later(unpack.call(this));
  });
  grant(stage, { role: "cluster-admin" });
  for (const version of [1, 2]) cluster.apply(release(version));
  const helm = () => runLine(cluster, terminal(stage, "bastion"), "helm rollback toast 1");
  try {
    expect((await run("kubectl create configmap slow")).out).toContain("created");
    expect(await helm()).toMatchObject({ code: 0, err: "" });
  } finally {
    slow.mockRestore();
  }
  expect(passed()).toBe(0);
});

test("the cluster goes on while a command waits, and no longer", async () => {
  const { run, passed } = await on();
  expect((await run("sleep 20 && echo up")).out).toBe("up\n");
  expect(passed()).toBe(20);
  await run("kubectl rollout restart -n console deploy/console-backend");
  const { code, out } = await run("kubectl rollout status -n console deploy/console-backend");
  expect([code, out]).toEqual([0, expect.stringContaining("successfully rolled out")]);
  expect(passed()).toBeGreaterThan(20);
  expect(passed()).toBeLessThan(120);
});

test("a command that never ends gets Ctrl-C", async () => {
  const { run, passed } = await on();
  expect((await run("kubectl get pods -A -w")).code).toBe(130);
  expect(passed()).toBe(180);
  expect((await run("sleep 100", 30)).code).toBe(130);
  expect(passed()).toBe(210);
});

test("a sleep in the background ends in the time of the next lines", async () => {
  const { run } = await on();
  await run("sleep 5 &");
  expect((await run("sleep 3; jobs")).out).toContain("sleep 5");
  await run("sleep 3");
  expect((await run("jobs")).err).toContain("Done");
});

async function madeUp(): Promise<string[] | undefined> {
  const { stage, run } = await on();
  const name = stage.cluster.list("pod", "console")[0]!.metadata.name;
  await run(`kubectl debug -n console ${name} --image=busybox -- sleep 1`);
  return stage.cluster
    .get(`console/pod/${name}`)
    ?.["spec"].ephemeralContainers?.map((c: { name: string }) => c.name);
}

test("the names that kubectl makes up are the same each time", async () => {
  const first = await madeUp();
  expect(first).toHaveLength(1);
  expect(await madeUp()).toEqual(first);
});
