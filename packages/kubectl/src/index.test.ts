import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, expect, test, vi } from "vite-plus/test";
import { createKubectl, Files, type Host, type Kubectl } from "./index";

let kubectl: Kubectl;
beforeAll(async () => {
  const packed = readFileSync(new URL("../dist/kubectl.wasm.gz", import.meta.url));
  kubectl = await createKubectl(gunzipSync(packed));
}, 60_000);

const PODS = {
  kind: "Table",
  apiVersion: "meta.k8s.io/v1",
  columnDefinitions: ["Name", "Ready", "Status"].map((name) => ({
    name,
    type: "string",
    priority: 0,
  })),
  rows: [{ cells: ["console-backend-1", "0/1", "CrashLoopBackOff"] }],
};
const DISCOVERY = {
  kind: "APIResourceList",
  groupVersion: "v1",
  resources: [
    {
      name: "pods",
      singularName: "pod",
      namespaced: true,
      kind: "Pod",
      shortNames: ["po"],
      verbs: ["get", "list"],
    },
  ],
};

const asked: string[] = [];
const host: Host = {
  async request(method, uri) {
    asked.push(`${method} ${uri}`);
    const reply = uri.startsWith("/api/v1?")
      ? DISCOVERY
      : uri.startsWith("/api?")
        ? { kind: "APIVersions", versions: ["v1"] }
        : uri.startsWith("/apis?")
          ? { kind: "APIGroupList", apiVersion: "v1", groups: [] }
          : uri.includes("/pods?")
            ? PODS
            : {
                kind: "Pod",
                apiVersion: "v1",
                metadata: { name: "a", namespace: "console" },
                spec: { containers: [{ name: "a" }] },
                status: { phase: "Running" },
              };
    const parts = [JSON.stringify(reply)];
    return {
      status: 200,
      type: "application/json",
      body: { next: async () => parts.shift() ?? null, cancel() {} },
    };
  },
  exec: async (uri, stdin) => ({ code: 3, stdout: `${stdin}|${uri}`, stderr: "" }),
  edit: async () => {},
};

const KUBECONFIG = `apiVersion: v1
kind: Config
current-context: prod
clusters: [{ name: prod, cluster: { server: "http://cluster" } }]
users: [{ name: you, user: { token: abc } }]
contexts: [{ name: prod, context: { cluster: prod, user: you, namespace: console } }]
`;

async function run(line: string, stdin = "") {
  const files = new Files();
  files.write("/root/.kube/config", KUBECONFIG);
  files.write("/root/a.yaml", "kind: Pod\napiVersion: v1\nmetadata: { name: a }\n");
  let out = "";
  const code = await kubectl.run(line.split(" "), {
    host,
    files,
    cwd: "/root",
    env: { HOME: "/root" },
    stdin,
    write: (_, text) => (out += text),
  });
  return { code, out };
}

test("prints a server's table as kubectl does", async () => {
  const { code, out } = await run("get pods");
  expect(out).toBe(
    "NAME                READY   STATUS\nconsole-backend-1   0/1     CrashLoopBackOff\n",
  );
  expect(code).toBe(0);
  expect(asked).toContain("GET /api/v1/namespaces/console/pods?limit=500");
});

test("two commands at once keep their output apart", async () => {
  const [a, b] = await Promise.all([run("get pods"), run("config current-context")]);
  expect(a.out).toContain("CrashLoopBackOff");
  expect(b.out).toBe("prod\n");
});

test("exec, files and errors", async () => {
  const exec = await run("exec -i a -- psql -c x", "in");
  expect(exec.out).toContain(
    "in|/api/v1/namespaces/console/pods/a/exec?command=psql&command=-c&command=x",
  );
  expect(exec.code).toBe(3);
  expect((await run("create -f a.yaml --dry-run=client -o name")).out).toContain("pod/a");
  const wrong = await run("get pots");
  expect(wrong.out).toContain(`the server doesn't have a resource type "pots"`);
  expect(wrong.code).toBe(1);
});

test("commands one after another share a memory, at once they do not", async () => {
  const real = WebAssembly.Memory;
  let made = 0;
  WebAssembly.Memory = class extends real {
    constructor(size: WebAssembly.MemoryDescriptor) {
      super(size);
      made++;
    }
  };
  try {
    const packed = readFileSync(new URL("../dist/kubectl.wasm.gz", import.meta.url));
    const own = await createKubectl(gunzipSync(packed));
    const version = async (): Promise<string> => {
      let out = "";
      await own.run(["version", "--client"], {
        host,
        files: new Files(),
        cwd: "/",
        env: { HOME: "/" },
        write: (_fd, text) => (out += text),
      });
      return out;
    };
    const first = await version();
    expect(first).toContain("v1.38.0");
    expect(await version()).toBe(first);
    expect(made).toBe(1);
    expect(await Promise.all([version(), version()])).toEqual([first, first]);
    expect(made).toBe(2);
  } finally {
    WebAssembly.Memory = real;
  }
}, 60_000);

test("does not leave the simulation", async () => {
  const outside = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("the real network"));
  const { code, out } = await run("create -f https://loaf.example/pod.yaml");
  expect(outside).not.toHaveBeenCalled();
  expect(out).toContain("lookup loaf.example");
  expect(code).toBe(1);
  outside.mockRestore();
});
