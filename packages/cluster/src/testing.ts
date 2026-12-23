/** For the tests: a cluster, and the original kubectl in front of it. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createKubectl, Files, type Kubectl } from "@vektor/kubectl";
import type { Cluster, Manifest } from "./api";
import { APPS } from "./apps";
import { BASELINE } from "./baseline";
import { createCluster } from "./cluster";
import { START } from "./util/time";

const WASM =
  process.env["KUBECTL_WASM"] ?? new URL("../../kubectl/dist/kubectl.wasm.gz", import.meta.url);

let loading: Promise<Kubectl> | undefined;
/** The original kubectl, loaded once. */
export const kubectlProgram = (): Promise<Kubectl> =>
  (loading ??= createKubectl(gunzipSync(readFileSync(WASM))));

export const baseline = (): Cluster => createCluster({ apps: APPS, manifests: BASELINE });

/** As new as the cluster. */
export const newborn = (m: Manifest): Manifest => {
  const metadata = { ...m.metadata };
  delete metadata["creationTimestamp"];
  return { ...m, metadata };
};

/** Two nodes and nothing on them, from today. */
export const small = (...manifests: Manifest[]): Cluster =>
  createCluster({
    apps: APPS,
    manifests: [
      ...BASELINE.filter((m) => /^(node-1|node-2|fast|nginx)$/.test(m.metadata.name)).map(newborn),
      ...manifests,
    ],
  });

const config = (user: string, namespace: string): string => `apiVersion: v1
kind: Config
current-context: prod
clusters: [{ name: prod, cluster: { server: "https://api.hyperloaf.example:6443" } }]
users: [{ name: you, user: { token: "${user}" } }]
contexts: [{ name: prod, context: { cluster: prod, user: you, namespace: ${namespace} } }]
`;

export interface Options {
  user?: string;
  namespace?: string;
  files?: Record<string, string>;
  stdin?: string;
  /** Lets time pass while the command runs: a second every few milliseconds. */
  flow?: boolean;
  signal?: AbortSignal;
}

/** Runs a command line without quotes in quotes; `args` when it needs them. */
export async function kubectl(
  cluster: Cluster,
  line: string | readonly string[],
  {
    user = "admin",
    namespace = "default",
    files: given = {},
    stdin = "",
    flow = false,
    signal,
  }: Options = {},
): Promise<{ code: number; out: string }> {
  const program = await kubectlProgram();
  const files = new Files();
  files.write("/root/.kube/config", config(user, namespace));
  for (const [path, text] of Object.entries(given)) files.write(`/root/${path}`, text);
  let out = "";
  const timer = flow ? setInterval(() => cluster.advance(1), 5) : undefined;
  try {
    const code = await program.run(typeof line === "string" ? line.split(" ") : line, {
      host: {
        request: (method, uri, headers, body) => cluster.request(method, uri, headers, body),
        async exec(uri, text) {
          const reply = await cluster.request(
            "POST",
            uri,
            { authorization: `Bearer ${user}` },
            text,
          );
          const body = JSON.parse((await reply.body.next()) ?? "{}");
          return reply.status < 400
            ? body
            : {
                code: 1,
                stdout: "",
                stderr: `Error from server (${body.reason}): ${body.message}\n`,
              };
        },
        edit: async () => {},
      },
      files,
      cwd: "/root",
      env: { HOME: "/root" },
      stdin,
      now: () => START + cluster.now * 1000,
      ...(signal && { signal }),
      write: (_, text) => (out += text),
    });
    return { code, out };
  } finally {
    clearInterval(timer);
  }
}
