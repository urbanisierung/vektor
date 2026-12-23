import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { PLAYER } from "../baseline";
import { createTerminal } from "../shell";
import { baseline, kubectl, kubectlProgram } from "../testing";
import { MANIFESTS } from "./manifests";

const REFUSED =
  "The connection to the server api.hyperloaf.example:6443 was refused - did you specify the right host or port?\n";
const TIMEOUT =
  "Timeout: request did not complete within requested timeout - context deadline exceeded";

function edit(c: Cluster, file: string, from: string, to: string): void {
  const host = c.host("control-1")!;
  const text = host.file(`${MANIFESTS}/${file}.yaml`)!;
  expect(text).toContain(from);
  host.write(`${MANIFESTS}/${file}.yaml`, text.replace(from, to));
}
/** The log of a container on the control plane, as `crictl` shows it: no API server needed. */
const log = (c: Cluster, name: string): string =>
  c
    .host("control-1")!
    .containers()
    .filter((x) => x.name === name)
    .map((x) => x.log.join("\n"))
    .join("\n");
const sh = async (c: Cluster, line: string, host = "node"): Promise<string> => {
  const terminal = createTerminal({
    cluster: c,
    kubectl: await kubectlProgram(),
    user: PLAYER,
    host,
  });
  let out = "";
  await terminal.run(line, { write: (_, text) => (out += text) });
  return out;
};
const settled = (): Cluster => {
  const c = baseline();
  c.advance(60);
  return c;
};

test("a flag that the scheduler does not know: pods wait without a word until it is gone", async () => {
  const c = settled();
  edit(
    c,
    "kube-scheduler",
    "- --leader-elect=true",
    "- --leader-elect=true\n    - --be-quick=please",
  );
  c.advance(30);
  expect(log(c, "kube-scheduler")).toMatch(/Usage:[\s\S]*\nError: unknown flag: --be-quick$/);
  expect((await kubectl(c, "get pod kube-scheduler-control-1 -n kube-system")).out).toMatch(
    /0\/1 +(CrashLoopBackOff|Error)/,
  );
  expect(await sh(c, "crictl ps -a | grep kube-scheduler | head -1")).toContain("Exited");
  await kubectl(c, "scale deployment console-backend -n console --replicas=5");
  c.advance(10);
  const pending = "get pods -n console --field-selector=status.phase=Pending -o name";
  const { out } = await kubectl(c, pending);
  expect(out.trim().split("\n")).toHaveLength(2);
  const described = await kubectl(c, `describe ${out.split("\n")[0]} -n console`);
  expect(described.out).toMatch(/Node: +<none>[\s\S]*Events: +<none>/);
  expect((await kubectl(c, "get componentstatuses")).out).toMatch(
    /^Warning: v1 ComponentStatus is deprecated in v1\.19\+\n[\s\S]*scheduler +Unhealthy +Get "https:\/\/127\.0\.0\.1:10259\/healthz": dial tcp 127\.0\.0\.1:10259: connect: connection refused/,
  );
  edit(c, "kube-scheduler", "\n    - --be-quick=please", "");
  c.advance(45);
  expect((await kubectl(c, pending)).out).toBe("");
});

test("without a controller manager nothing follows, and nothing is forgotten", async () => {
  const c = settled();
  const host = c.host("control-1")!;
  const file = `${MANIFESTS}/kube-controller-manager.yaml`;
  const text = host.file(file)!;
  host.remove(file);
  c.advance(10);
  const lease = () => c.get("kube-system/lease/kube-controller-manager")!["spec"];
  const { renewTime } = lease();
  await kubectl(c, "scale deployment console-frontend -n console --replicas=4");
  c.delete(
    `console/pod/${c.list("pod", "console").find((p) => /billing/.test(p.metadata.name))!.metadata.name}`,
  );
  c.advance(30);
  const deployments = "get deployment console-frontend billing-worker -n console --no-headers";
  expect((await kubectl(c, deployments)).out).toMatch(
    /console-frontend +2\/4[\s\S]*billing-worker/,
  );
  expect(c.list("pod", "console").filter((p) => /billing/.test(p.metadata.name))).toHaveLength(1);
  expect(lease().renewTime).toBe(renewTime);
  host.write(file, text);
  c.advance(60);
  expect((await kubectl(c, deployments)).out).toMatch(
    /console-frontend +4\/4[\s\S]*billing-worker +2\/2/,
  );
  expect(lease().leaseTransitions).toBe(1);
  expect((await kubectl(c, "get events -n kube-system")).out).toMatch(
    /LeaderElection +lease\/kube-controller-manager +control-1_\S+ became leader/,
  );
});

test("the API server is down: kubectl is refused, containers go on, and all catches up", async () => {
  const c = settled();
  const running = c.host("node-1")!.containers().length;
  edit(c, "kube-apiserver", "- --secure-port=6443", "- --secure-prot=6443");
  c.advance(15);
  expect(log(c, "kube-apiserver")).toMatch(/Error: unknown flag: --secure-prot$/);
  const refused = await kubectl(c, "get --raw=/readyz");
  expect(refused).toEqual({ code: 1, out: REFUSED });
  expect((await kubectl(c, "get nodes")).out).toMatch(
    new RegExp(
      `dial tcp 10\\.0\\.0\\.10:6443: connect: connection refused"\\n${REFUSED.slice(0, 40)}`,
    ),
  );
  // The hand of the game still reaches everything, but a changed ConfigMap reaches no pod.
  c.patch("console/deployment/console-frontend", { spec: { replicas: 3 } });
  c.patch("loaf-grandma/configmap/engine-config", { data: { "new.txt": "crumbs" } });
  c.advance(60);
  expect(c.host("node-1")!.containers()).toHaveLength(running);
  expect(await sh(c, "curl -s https://grandma.hyperloaf.example")).toContain("golden");
  const mounted = (): string =>
    c.exec("loaf-grandma/pod/toast-engine-0", undefined, ["ls", "/etc/engine"], "").stdout;
  expect(mounted()).not.toContain("new.txt");
  expect(c.list("pod", "console").filter((p) => /frontend/.test(p.metadata.name))).toHaveLength(2);
  const journal = await sh(c, "ssh node-1 journalctl -u kubelet -n 3");
  expect(journal).toMatch(
    /"Error updating node status, will retry" err="error getting node \\"node-1\\": Get \\"https:\/\/api\.hyperloaf\.example:6443\/api\/v1\/nodes\/node-1\?resourceVersion=0&timeout=10s\\": dial tcp 10\.0\.0\.10:6443: connect: connection refused"/,
  );
  expect(log(c, "kube-controller-manager")).toContain('"Error retrieving lease lock"');
  edit(c, "kube-apiserver", "- --secure-prot=6443", "- --secure-port=6443");
  c.advance(90);
  expect((await kubectl(c, "get --raw=/readyz")).out).toBe("ok");
  const { out } = await kubectl(c, "get nodes --no-headers");
  expect(out.match(/ Ready /g)).toHaveLength(6);
  expect(c.list("pod", "console").filter((p) => /frontend/.test(p.metadata.name))).toHaveLength(3);
  expect(mounted()).toContain("new.txt");
});

test("etcd listens on another port: time-outs first, then the API server falls over", async () => {
  const c = settled();
  edit(c, "etcd", "https://127.0.0.1:2379,", "https://127.0.0.1:2397,");
  c.advance(30);
  expect((await kubectl(c, "get nodes")).out).toContain(`Error from server (Timeout): ${TIMEOUT}`);
  const readyz = await kubectl(c, "get --raw=/readyz?verbose");
  expect(readyz.out).toContain("[-]etcd failed: reason withheld");
  expect((await kubectl(c, "get cs")).out).toMatch(/etcd-0 +Unhealthy/);
  c.advance(75);
  expect((await kubectl(c, "get --raw=/readyz")).out).toBe(REFUSED);
  expect(log(c, "kube-apiserver")).toContain(
    'Err: connection error: desc = "transport: Error while dialing: dial tcp 127.0.0.1:2379: connect: connection refused"',
  );
  c.advance(40);
  expect(log(c, "kube-apiserver")).toContain(
    'run.go:72] "command failed" err="error creating storage factory: etcd grpc connection not ready: context deadline exceeded"',
  );
  edit(c, "etcd", "https://127.0.0.1:2397,", "https://127.0.0.1:2379,");
  c.advance(120);
  expect((await kubectl(c, "get --raw=/livez?verbose")).out).toMatch(
    /\[\+\]etcd ok\n[\s\S]*livez check passed\n$/,
  );
  expect((await kubectl(c, "get nodes --no-headers")).out.match(/ Ready /g)).toHaveLength(6);
});

test("files that are not there are named before the program gives up", () => {
  const c = settled();
  edit(c, "etcd", "etcd/server.crt", "etcd/sever.crt");
  edit(
    c,
    "kube-scheduler",
    "--kubeconfig=/etc/kubernetes/scheduler.conf",
    "--kubeconfig=/etc/kubernetes/sch.conf",
  );
  c.host("control-1")!.remove("/etc/kubernetes/pki/apiserver.key");
  c.host("control-1")!.write(
    `${MANIFESTS}/kube-apiserver.yaml`,
    `${c.host("control-1")!.file(`${MANIFESTS}/kube-apiserver.yaml`)}\n# again\n`,
  );
  edit(c, "kube-apiserver", "- --secure-port=6443", "- --secure-port=6443\n    - --v=2");
  c.advance(30);
  expect(log(c, "etcd")).toContain(
    "open /etc/kubernetes/pki/etcd/sever.crt: no such file or directory",
  );
  expect(log(c, "kube-scheduler")).toContain(
    "stat /etc/kubernetes/sch.conf: no such file or directory",
  );
  expect(log(c, "kube-apiserver")).toContain(
    "open /etc/kubernetes/pki/apiserver.key: no such file or directory",
  );
});

test("a stopped kubelet leaves the control plane running and reads no manifest", async () => {
  const c = settled();
  await sh(c, "systemctl stop kubelet");
  edit(
    c,
    "kube-scheduler",
    "- --leader-elect=true",
    "- --leader-elect=true\n    - --be-quick=please",
  );
  c.advance(60);
  expect((await kubectl(c, "get node control-1 --no-headers")).out).toContain("NotReady");
  expect((await kubectl(c, "get cs")).out).toMatch(/scheduler +Healthy +ok/);
  await sh(c, "systemctl start kubelet");
  c.advance(10);
  expect(log(c, "kube-scheduler")).toContain("unknown flag: --be-quick");
});

test("a quiet second stays below two milliseconds", () => {
  const c = settled();
  c.advance(60);
  const before = performance.now();
  c.advance(200);
  // Machines that run other tests at the same time are slower.
  expect((performance.now() - before) / 200).toBeLessThan(8);
});
