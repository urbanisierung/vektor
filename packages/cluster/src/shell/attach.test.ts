/** Sessions, forwarded ports, copies and warnings, typed into a terminal. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createKubectl, type Kubectl } from "@vektor/kubectl";
import { beforeAll, expect, test } from "vite-plus/test";
import type { Cluster, Terminal } from "../api";
import { baseline } from "../testing";
import { createTerminal } from "./index";

let kubectl: Kubectl;
beforeAll(async () => {
  const wasm = new URL("../../../kubectl/dist/kubectl.wasm.gz", import.meta.url);
  const own = process.env["KUBECTL_WASM"] || wasm;
  kubectl = await createKubectl(gunzipSync(readFileSync(own)));
}, 60_000);

function open(cluster: Cluster, files?: Record<string, string>) {
  const terminal: Terminal = createTerminal({
    cluster,
    kubectl,
    user: "admin",
    host: "bastion",
    ...(files && { files }),
  });
  /** Time passes while the line runs. */
  const type = async (line: string, signal?: AbortSignal) => {
    let out = "";
    const timer = setInterval(() => cluster.advance(1), 5);
    try {
      const code = await terminal.run(line, {
        write: (_, text) => (out += text),
        ...(signal && { signal }),
      });
      return { code, out };
    } finally {
      clearInterval(timer);
    }
  };
  return { terminal, type };
}

const inConsole = "-n console";

test("run -it --rm: a shell in a new pod, gone when it is left", async () => {
  const cluster = baseline();
  cluster.advance(30);
  const { terminal, type } = open(cluster);
  const run = await type(`kubectl run -it --rm look ${inConsole} --image=busybox -- sh`);
  expect(run).toMatchObject({ code: 0 });
  expect(run.out).toContain("If you don't see a command prompt, try pressing enter.");
  expect(terminal.prompt).toBe("/ $ ");
  expect((await type("hostname")).out).toBe("look\n");
  const left = await type("exit");
  expect(left.out).toContain(
    "Session ended, resume using 'kubectl attach look -c look -i -t' command\n",
  );
  expect(left.out).toContain('pod "look" deleted from console namespace');
  expect(terminal.prompt).toContain("admin@bastion");

  const once = await type(
    `kubectl run x ${inConsole} --image=busybox --restart=Never --rm -i -- nslookup console-backend`,
  );
  expect(once.out).toContain("Name:\tconsole-backend.console.svc.cluster.local");
  expect(once.out).toContain('pod "x" deleted');
  expect(once.code).toBe(0);
}, 60_000);

test("debug: an ephemeral container in a running pod, and a shell on a node", async () => {
  const cluster = baseline();
  cluster.advance(30);
  const pod = cluster.list("pod", "console")[0]!;
  const { name } = pod.metadata;
  const port = pod["spec"].containers[0].ports[0].containerPort;
  const { terminal, type } = open(cluster);
  const debug = await type(
    `kubectl debug -it ${name} ${inConsole} --image=nicolaka/netshoot --target=${pod["spec"].containers[0].name}`,
  );
  expect(debug.out).toMatch(/Targeting container|Defaulting debug container name to debugger-/);
  expect(terminal.prompt).toBe("/ $ ");
  expect((await type(`nc -v localhost ${port}`)).out).toContain("open");
  await type("exit");
  const described = await type(`kubectl describe pod ${name} ${inConsole}`);
  expect(described.out).toContain("Ephemeral Containers:\n  debugger-");

  cluster.host("node-3")!.write("/etc/kubernetes/kubelet.conf", "apiVersion: v1\n");
  const node = await type("kubectl debug -it node/node-3 --image=busybox");
  expect(node.out).toContain("Creating debugging pod node-debugger-node-3-");
  expect((await type("cat /host/etc/kubernetes/kubelet.conf")).out).toBe("apiVersion: v1\n");
  await type("exit");
}, 60_000);

test("port-forward serves curl until Ctrl-C", async () => {
  const cluster = baseline();
  cluster.advance(30);
  const forward = open(cluster);
  const other = open(cluster);
  const stop = new AbortController();
  let out = "";
  const running = forward.terminal.run(
    `kubectl port-forward svc/console-frontend ${inConsole} 8080:8080`,
    { write: (_, t) => (out += t), signal: stop.signal },
  );
  await expect.poll(() => out, { timeout: 10_000 }).toContain("Forwarding from [::1]:8080 -> ");
  expect(out).toContain("Forwarding from 127.0.0.1:8080 -> ");
  const got = await other.type("curl -i localhost:8080");
  expect(got.out).toContain("HTTP/1.1 200 OK");
  await expect.poll(() => out).toContain("Handling connection for 8080\n");
  stop.abort();
  expect(await running).toBe(130);
  expect((await other.type("curl localhost:8080")).code).toBe(7);
}, 60_000);

test("cp both ways, diff, and the warnings of the API server", async () => {
  const cluster = baseline();
  cluster.advance(30);
  const manifest = `apiVersion: v1
kind: ConfigMap
metadata:
  name: note
  finalizers: [keep]
data:
  a: "2"
`;
  const { type } = open(cluster, { "note.txt": "remember\n", "cm.yaml": manifest });
  const { name } = cluster.list("pod", "console")[0]!.metadata;
  expect((await type(`kubectl cp note.txt console/${name}:/tmp/note.txt`)).out).toBe("");
  expect((await type(`kubectl exec ${inConsole} ${name} -- cat /tmp/note.txt`)).out).toBe(
    "remember\n",
  );
  const back = await type(`kubectl cp console/${name}:/tmp/note.txt back.txt`);
  expect(back).toEqual({ code: 0, out: "tar: Removing leading `/' from member names\n" });
  expect((await type("cat back.txt")).out).toBe("remember\n");

  const applied = await type("kubectl apply -f cm.yaml");
  expect(applied.out).toContain(
    'Warning: metadata.finalizers: "keep": prefer a domain-qualified finalizer name to avoid accidental conflicts with other finalizer writers',
  );
  expect((await type("kubectl diff -f cm.yaml")).code).toBe(0);
  await type("sed s/2/3/ cm.yaml > new.yaml");
  const diff = await type("kubectl diff -f new.yaml");
  expect(diff.code).toBe(1);
  expect(diff.out).toContain('-  a: "2"\n+  a: "3"\n');
  expect((await type("kubectl get endpoints -n console")).out).toContain(
    "Warning: v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice",
  );
}, 60_000);
