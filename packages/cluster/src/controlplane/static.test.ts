import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { baseline, kubectl } from "../testing";
import { MANIFESTS } from "./manifests";

const HELLO = `apiVersion: v1
kind: Pod
metadata:
  name: hello
spec:
  containers:
  - name: web
    image: nginx:1.29
`;
const FILE = `${MANIFESTS}/hello.yaml`;

const pods = async (c: Cluster): Promise<string> =>
  (await kubectl(c, "get pods --no-headers -o custom-columns=N:.metadata.name,P:.status.phase"))
    .out;

test("the control plane is up at second 0, as pods that belong to their node", async () => {
  const c = baseline();
  const get = "get pods -n kube-system -l tier=control-plane";
  const { out } = await kubectl(c, `${get} -o wide`);
  for (const name of ["etcd", "kube-apiserver", "kube-controller-manager", "kube-scheduler"])
    expect(out).toMatch(
      new RegExp(`${name}-control-1 +1/1 +Running +0 +\\d+d +10\\.0\\.0\\.10 +control-1`),
    );
  const pod = c.get("kube-system/pod/etcd-control-1")!;
  expect(pod.metadata["ownerReferences"]).toMatchObject([
    { apiVersion: "v1", kind: "Node", name: "control-1", controller: true },
  ]);
  expect(pod.metadata.annotations!["kubernetes.io/config.mirror"]).toMatch(/^[0-9a-f]{32}$/);
  const described = await kubectl(c, "describe pod etcd-control-1 -n kube-system");
  expect(described.out).toContain("Controlled By:  Node/control-1");
  expect(described.out).toContain("Host Port:     2381/TCP (probe-port)");
});

test("a file in the manifest directory is a pod: made, replaced, deleted in vain, removed", async () => {
  const c = baseline();
  const host = c.host("node-2")!;
  host.write(FILE, HELLO);
  c.advance(10);
  expect(await pods(c)).toBe("hello-node-2   Running\n");
  const { uid } = c.get("default/pod/hello-node-2")!.metadata;
  const id = host.containers().find((x) => x.name === "web")!.id;

  expect((await kubectl(c, "delete pod hello-node-2 --wait=false")).out).toContain("deleted");
  c.advance(5);
  expect(c.get("default/pod/hello-node-2")!.metadata["uid"]).not.toBe(uid);
  expect(host.containers().find((x) => x.name === "web")!.id).toBe(id);

  host.write(FILE, HELLO.replace("1.29", "1.29-alpine"));
  c.advance(10);
  const { out } = await kubectl(
    c,
    "get pod hello-node-2 -o jsonpath={.status.containerStatuses[0].image}",
  );
  expect(out).toContain("1.29-alpine");
  expect(host.containers().filter((x) => x.state === "Running" && x.name === "web")).toHaveLength(
    1,
  );

  host.remove(FILE);
  c.advance(10);
  expect(await pods(c)).toBe("");
});

test("a slip in the file: the pod goes, and only the kubelet's journal says why", async () => {
  const c = baseline();
  const host = c.host("control-1")!;
  const path = `${MANIFESTS}/kube-scheduler.yaml`;
  const good = host.file(path)!;
  host.write(path, good.replace("    image: registry", "  image: registry"));
  c.advance(10);
  expect(c.get("kube-system/pod/kube-scheduler-control-1")).toBeUndefined();
  expect(host.journal("kubelet").join("\n")).toMatch(
    /file\.go:186\] "Could not process manifest file" err="\/etc\/kubernetes\/manifests\/kube-scheduler\.yaml: couldn't parse as pod\(yaml: line 19: mapping values are not allowed in this context\), please check config file"/,
  );
  host.write(path, good);
  c.advance(30);
  const { out } = await kubectl(c, "get pod kube-scheduler-control-1 -n kube-system");
  expect(out).toMatch(/1\/1 +Running/);

  host.write(path, `${good}`.replace("kind: Pod", "kind: Pdo"));
  c.advance(3);
  expect(host.journal("kubelet").join("\n")).toContain('no kind \\"Pdo\\" is registered');
});

test("without its kubelet a node keeps its static pods and does not see new files", async () => {
  const c = baseline();
  const host = c.host("node-2")!;
  host.write(FILE, HELLO);
  c.advance(5);
  await kubectl(c, "get nodes");
  host.setRunning("kubelet", false);
  host.remove(FILE);
  c.advance(30);
  expect(host.containers().some((x) => x.name === "web" && x.state === "Running")).toBe(true);
  expect(host.journal("kubelet").at(-1)).toContain("systemd[1]: Stopped kubelet.service");
  host.setRunning("kubelet", true);
  c.advance(10);
  expect(host.containers().some((x) => x.name === "web" && x.state === "Running")).toBe(false);
});
