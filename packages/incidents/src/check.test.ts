import type { Cluster, Manifest, Terminal } from "@vektor/cluster";
import { expect, test } from "vite-plus/test";
import { applyChanges, evaluate, playIncident } from "./check";
import type { Incident } from "./format";

/** A cluster that is one Deployment with one pod and a ConfigMap. */
function fake() {
  const objects = new Map<string, Manifest>();
  const put = (ref: string, manifest: object) => objects.set(ref, manifest as Manifest);
  put("shop/configmap/cfg", { metadata: { name: "cfg" }, data: { mode: "good" } });
  put("shop/deployment/api", {
    metadata: { name: "api", namespace: "shop" },
    spec: { replicas: 1, selector: { matchLabels: { app: "api" } } },
    status: { readyReplicas: 1 },
  });
  put("shop/pod/api-1", { metadata: { name: "api-1", namespace: "shop", labels: { app: "api" } } });
  const bindings: Manifest[] = [];
  const execs: string[] = [];
  const hostFiles = new Map([["/etc/a", "one two"]]);
  const good = () => objects.get("shop/configmap/cfg")!.data.mode === "good";
  const cluster = {
    now: 0,
    revision: 0,
    advance(seconds: number) {
      (this as { now: number }).now += seconds;
    },
    get: (ref: string) => objects.get(ref),
    list: (kind: string) =>
      [...objects].filter(([ref]) => ref.includes(`/${kind}/`)).map(([, o]) => o),
    apply(manifest: Manifest) {
      bindings.push(manifest);
    },
    patch(ref: string, merge: { data: object }) {
      Object.assign(objects.get(ref)!.data, merge.data);
    },
    delete: (ref: string) => objects.delete(ref),
    exec(ref: string, _: unknown, argv: string[]) {
      execs.push(`${ref} ${argv.join(" ")}`);
      return { code: 0, stdout: "", stderr: "" };
    },
    host: (node: string) =>
      node === "n1"
        ? {
            file: (path: string) => hostFiles.get(path),
            write: (path: string, text: string) => hostFiles.set(path, text),
            remove: (path: string) => hostFiles.delete(path),
          }
        : undefined,
    dial: () => (good() ? { status: 200, body: "toast" } : { error: "refused" }),
    logs: () => [],
  } as unknown as Cluster;
  const terminal: Terminal = {
    prompt: "$ ",
    async run(line, io) {
      if (line === "fix" || line.startsWith("vi ")) {
        const text = line === "fix" ? "good" : await io?.edit?.("f", "mode: bad");
        cluster.patch("shop/configmap/cfg", { data: { mode: text?.replace("mode: ", "") } });
        return 0;
      }
      if (line.startsWith("kubectl logs")) io?.write(1, good() ? "ok\n" : "boom\n");
      else io?.write(1, "hello\n");
      return line === "nonsense" ? 1 : 0;
    },
    complete: async () => [],
  };
  return { cluster, terminal, bindings, execs, hostFiles };
}

test("changes reach the cluster, a workload means its first pod", () => {
  const { cluster, execs } = fake();
  applyChanges(cluster, [
    { patch: "shop/configmap/cfg", merge: { data: { mode: "bad" } } },
    { exec: "shop/deployment/api", command: ["rm", "x"] },
    { wait: 5 },
    { delete: "shop/configmap/cfg" },
  ]);
  expect(execs).toEqual(["shop/pod/api-1 rm x"]);
  expect(cluster.now).toBe(5);
  expect(cluster.get("shop/configmap/cfg")).toBeUndefined();
});

test("changes reach files on a node", () => {
  const { cluster, hostFiles } = fake();
  applyChanges(cluster, [{ host: "n1", file: "/etc/a", replace: ["two", "three"] }]);
  expect(hostFiles.get("/etc/a")).toBe("one three");
  expect(() =>
    applyChanges(cluster, [{ host: "n1", file: "/etc/a", replace: ["two", "x"] }]),
  ).toThrow("has no");
  expect(() => applyChanges(cluster, [{ host: "n2", file: "/etc/a", remove: true }])).toThrow("n2");
  applyChanges(cluster, [{ host: "n1", file: "/etc/a", remove: true }]);
  expect(hostFiles.size).toBe(0);
});

test("every check", async () => {
  const { cluster, terminal } = fake();
  const ok = async (check: Parameters<typeof evaluate>[2]) =>
    (await evaluate(cluster, terminal, check)).ok;
  const dep = "shop/deployment/api";
  expect(await ok({ that: dep, path: "status.readyReplicas", atLeast: 1 })).toBe(true);
  expect(await ok({ that: dep, path: "status.unavailableReplicas", atMost: 0 })).toBe(true);
  expect(await ok({ that: dep, path: "spec.selector.matchLabels['app']", is: "api" })).toBe(true);
  expect(await ok({ that: dep, path: "spec.replicas", not: 1 })).toBe(false);
  expect(await ok({ that: dep, path: "spec.nope" })).toBe(false);
  expect(await ok({ exists: dep })).toBe(true);
  expect(await ok({ gone: dep })).toBe(false);
  expect(await ok({ reach: "http://api.shop/x", status: 200, body: "toast" })).toBe(true);
  expect(await ok({ reach: "http://api.shop/x", from: dep, status: 0 })).toBe(false);
  expect(await ok({ run: "echo", prints: "hell" })).toBe(true);
  expect(await ok({ log: dep, matches: "o+k" })).toBe(true);
  expect(await ok({ log: dep, never: "boom" })).toBe(true);
});

const incident = (solution: Incident["problems"][number]["solution"]): Incident =>
  ({
    id: "i",
    problems: [
      {
        id: "p",
        fault: [{ patch: "shop/configmap/cfg", merge: { data: { mode: "bad" } } }],
        symptoms: [{ reach: "http://api.shop", status: 0 }],
        goal: [{ reach: "http://api.shop", status: 200 }],
        solution,
        talks: [
          {
            id: "t",
            with: "a",
            options: [
              {
                id: "ask",
                say: "?",
                reply: [],
                // The format's own field name.
                // oxlint-disable-next-line unicorn/no-thenable
                then: [
                  {
                    id: "please",
                    say: "!",
                    reply: [],
                    grants: [{ role: "edit", namespace: "shop" }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  }) as unknown as Incident;

async function play(solution: Incident["problems"][number]["solution"]) {
  const made: ReturnType<typeof fake>[] = [];
  const report = await playIncident(incident(solution), {
    create: () => {
      const stage = fake();
      made.push(stage);
      return { cluster: stage.cluster, user: "you", terminal: () => stage.terminal };
    },
  });
  return { said: report.findings.map((f) => `${f.incident}/${f.problem}: ${f.say}`), made };
}

test("a good solution has no findings, and talks grant access", async () => {
  const { said, made } = await play([
    { say: "please" },
    "kubectl get pods",
    { type: "vi f", replace: [["bad", "good"]] },
    { wait: 1 },
  ]);
  expect(said).toEqual([]);
  expect(made[0]!.bindings).toMatchObject([
    {
      kind: "RoleBinding",
      metadata: { namespace: "shop" },
      roleRef: { name: "edit" },
      subjects: [{ name: "you" }],
    },
  ]);
});

test("an alternative starts where the earlier problems ended, without typing them again", async () => {
  const typed: string[][] = [];
  const first = incident(["fix"]).problems[0]!;
  const second = { ...first, id: "q", alternatives: [["kubectl get pods", "fix"]] };
  const both = { id: "i", problems: [first, second] } as unknown as Incident;
  const clocks: Cluster[] = [];
  const report = await playIncident(both, {
    create: () => {
      const { cluster, terminal } = fake();
      const lines: string[] = [];
      typed.push(lines);
      clocks.push(cluster);
      const run: Terminal["run"] = (line, io) => {
        lines.push(line);
        return terminal.run(line, io);
      };
      return { cluster, user: "you", terminal: () => ({ ...terminal, run }) };
    },
  });
  expect(report.findings).toEqual([]);
  expect(typed).toEqual([
    ["fix", "fix"],
    ["kubectl get pods", "fix"],
  ]);
  expect(clocks[1]!.now).toBe(clocks[0]!.now);
});

test("tells the author what is wrong", async () => {
  const { said } = await play([
    "nonsense",
    { say: "nope" },
    { type: "vi f", replace: [["zz", "good"]] },
  ]);
  const all = said.join("\n");
  expect(all).toContain("i/p: ");
  for (const part of ["`nonsense` exited 1", "no talk option `nope`", "`zz`", "goal"])
    expect(all).toContain(part);
});
