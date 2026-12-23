import { resolvePath } from "@vektor/kubectl";
import { beforeEach, expect, test } from "vite-plus/test";
import type { Cluster } from "../../api";
import { baseline } from "../../testing";
import { builtins } from "../programs";
import { Shell } from "../shell";
import { machine } from "./index";

let cluster: Cluster;
beforeEach(() => {
  cluster = baseline();
  cluster.advance(90);
});

function on(host: string) {
  const shell = new Shell(cluster, "admin", host, {});
  const { files, programs } = machine(host);
  for (const [path, text] of Object.entries(files))
    shell.files.write(resolvePath(shell.home, path), text);
  for (const [name, program] of Object.entries({ ...builtins, ...programs }))
    shell.programs.set(name, program);
  const run = async (line: string, signal?: AbortSignal) => {
    let out = "";
    const add = (t: string) => (out += t);
    const streams = { out: add, err: add, stdin: null, signal };
    const session = shell.sessions.at(-1);
    const code = session ? session.run(line, streams) : await shell.script(line, streams);
    return { code, out };
  };
  return { shell, run };
}

test("machines: what each has", () => {
  expect(machine("laptop").files["notes.txt"]).toMatch(/handbook/);
  expect(Object.keys(machine("toilet").programs)).toEqual([]);
  expect(Object.keys(machine("bastion").programs).toSorted()).toEqual(
    "crictl etcdctl git journalctl k9s psql rabbitmqctl redis-cli ssh systemctl".split(" "),
  );
  expect(machine("legacy").motd).toContain("\x1b[32m");
  for (const host of ["laptop", "noc", "bastion", "database", "vault", "node", "legacy"])
    expect(machine(host).motd).not.toBe("");
});

test("k9s shows the unhealthy first", async () => {
  cluster.patch("console/deployment/mailer", {
    spec: {
      template: {
        spec: { containers: [{ name: "mailer", image: "registry.hyperloaf.example/x:1" }] },
      },
    },
  });
  cluster.advance(60);
  const { run } = on("noc");
  const { code, out } = await run("k9s -n console");
  expect(code).toBe(0);
  expect(out).toMatch(/ImagePullBackOff|ErrImagePull/);
  expect(out.search(/ImagePull/)).toBeLessThan(out.indexOf("console-frontend-"));
  expect(out).toContain("\x1b[31m");
  expect(out).not.toContain("loaf-orbit");
  expect((await run("k9s --frob")).out).toBe("Error: unknown flag: --frob\n");
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 20);
  expect((await run("k9s", stop.signal)).code).toBe(130);
});

test("psql finds the pod behind -h", async () => {
  const { run, shell } = on("database");
  expect((await run('psql -c "\\dt"')).out).toContain("List of tables");
  expect((await run("psql -l")).out).toContain("accounts");
  expect((await run('psql -h db.loaf-orbit -c "\\conninfo"')).out).toContain('"toast"');
  expect(
    (await run('psql -hdb.loaf-grandma.svc.cluster.local -U postgres -d toast -c "\\dt"')).code,
  ).toBe(0);
  expect((await run("psql -h nowhere -c 'select 1'")).out).toContain(
    'could not translate host name "nowhere"',
  );
  expect((await run("psql -U nobody -c 'select 1'")).out).toContain('role "nobody"');

  await run("psql -h db.loaf-orbit");
  expect(shell.sessions.at(-1)?.prompt).toBe("toast=# ");
  expect((await run("\\dt")).out).toContain("List of tables");
  await run("\\q");
  expect(shell.sessions).toHaveLength(0);
});

test("redis-cli and rabbitmqctl", async () => {
  const { run, shell } = on("database");
  expect((await run("redis-cli ping")).out).toBe("PONG\n");
  expect((await run("redis-cli -h redis.platform set a b && redis-cli get a")).out).toContain(
    '"b"',
  );
  expect((await run("redis-cli -h nowhere ping")).code).toBe(1);
  await run("redis-cli");
  expect((await run("get a")).out).toBe('"b"\n');
  await run("exit");
  expect(shell.sessions).toHaveLength(0);
  expect((await run("rabbitmqctl list_queues")).out).toContain("invoices");
});

test("crictl and ssh", async () => {
  const { run } = on("node");
  expect((await run("crictl ps")).out).not.toContain("toast-engine-0\nnode");
  await run("ssh node-1");
  const pod = cluster.list("pod").find((p) => p["spec"].nodeName === "node-1")!;
  const { out } = await run("crictl ps");
  expect(out).toContain(pod.metadata.name);
  expect((await run("crictl pods")).out).toContain(pod.metadata.name);
  expect((await run("crictl images")).out).toContain("IMAGE ID");
  const id = out.split("\n")[1]!.split(" ")[0]!;
  expect(id).toMatch(/^[0-9a-f]{13}$/);
  expect((await run("crictl ps")).out).toContain(id);
  expect(JSON.parse((await run(`crictl inspect ${id}`)).out).status.state).toBe(
    "CONTAINER_RUNNING",
  );
  expect((await run(`crictl logs ${id}`)).code).toBe(0);
  expect((await run(`crictl rm ${id}`)).out).toContain("running");
  expect((await run("crictl logs ffff")).code).toBe(1);
  expect((await run("ssh node-9")).out).toContain("Could not resolve hostname node-9");
});

const annotation = (c: Cluster) =>
  c.get("node/node-2")?.metadata.annotations?.["hyperloaf.example/kubelet"];

test("systemctl and journalctl", async () => {
  const { run } = on("node");
  await run("ssh node-2");
  expect((await run("systemctl status kubelet")).out).toContain("active (running)");
  await run("systemctl stop kubelet");
  expect(annotation(cluster)).toBe("stopped");
  const status = await run("systemctl status kubelet");
  expect(status.code).toBe(3);
  expect(status.out).toContain("inactive (dead)");
  expect((await run("journalctl -u kubelet -n 1")).out).toContain("Stopped");
  await run("systemctl restart kubelet");
  expect(annotation(cluster)).toBeUndefined();
  expect((await run("journalctl -u kubelet -n 3")).out.trim().split("\n")).toHaveLength(3);
  expect((await run("systemctl status toaster")).code).toBe(4);
  await run("systemctl stop containerd");
  expect((await run("crictl ps")).out).toContain("connection refused");
});

test("etcdctl on the control plane only", async () => {
  const { run, shell } = on("node");
  expect((await run("etcdctl endpoint health")).out).toContain("is healthy");
  expect((await run("etcdctl endpoint status -w table")).out).toContain("IS LEADER");
  expect((await run("etcdctl member list")).out).toContain("control-1");
  expect((await run("etcdctl snapshot save snap.db")).out).toContain("Snapshot saved at snap.db");
  expect(shell.files.read(`${shell.home}/snap.db`)).not.toBeNull();
  await run("ssh node-1");
  expect((await run("etcdctl member list")).code).toBe(127);
});

test("git: it was always Kevin", async () => {
  const { run } = on("legacy");
  expect((await run("git log")).out).toContain("not a git repository");
  await run("cd toastmaster");
  const log = (await run("git log")).out;
  expect(log).toContain("Author: Kevin <kevin@hyperloaf.example>");
  expect((await run("git log --oneline -n 2")).out.trim().split("\n")).toHaveLength(2);
  const blame = (await run("git blame toast.conf")).out.trim().split("\n");
  expect(blame.every((l) => /^\^?[0-9a-f]{7,8} \(Kevin /.test(l))).toBe(true);
  await run("echo hi >> toast.conf");
  expect((await run("git blame toast.conf")).out).toContain("Not Committed Yet");
  expect((await run("git push")).code).toBe(1);
});
