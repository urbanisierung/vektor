/**
 * Until `createCluster` is exported from @vektor/cluster: keeps the objects of the baseline and lets the
 * pods of its workloads start. No API, no apps. Only `make.ts` and tests use it.
 */
import type { Cluster, Manifest, Ref, Terminal } from "@vektor/cluster";
import { refOf } from "./view";

const missing = (): never => {
  throw new Error("the cluster is a stand-in");
};

const workloads = new Set(["Deployment", "StatefulSet", "DaemonSet"]);
const podsOf = (w: Manifest): Manifest[] =>
  Array.from({ length: w.kind === "DaemonSet" ? 5 : (w["spec"].replicas ?? 1) }, (_, i) => ({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: `${w.metadata.name}-${i}`, namespace: w.metadata.namespace! },
    status: { phase: "Pending", containerStatuses: [{ ready: false, restartCount: 0 }] },
  }));

export function standInCluster(manifests: readonly Manifest[]): Cluster {
  const objects = new Map<Ref, { manifest: Manifest; revision: number }>();
  const gone: { ref: Ref; revision: number }[] = [];
  let revision = 0;
  let now = 0;
  const apply = (manifest: Manifest): void => {
    objects.set(refOf(manifest), { manifest, revision: ++revision });
  };
  for (const manifest of manifests) {
    apply(manifest);
    if (workloads.has(manifest.kind)) for (const pod of podsOf(manifest)) apply(pod);
  }
  return {
    get now() {
      return now;
    },
    get revision() {
      return revision;
    },
    advance(seconds) {
      now += seconds;
      let starting = 3 * seconds;
      for (const { manifest } of objects.values()) {
        if (manifest.kind !== "Pod" || manifest["status"].phase !== "Pending") continue;
        if (starting-- <= 0) return;
        apply({
          ...manifest,
          status: { phase: "Running", containerStatuses: [{ ready: true, restartCount: 0 }] },
        });
      }
    },
    get: (ref) => objects.get(ref)?.manifest,
    list: (kind, namespace) =>
      [...objects.values()]
        .map((o) => o.manifest)
        .filter(
          (m) =>
            m.kind.toLowerCase() === kind &&
            (namespace === undefined || m.metadata.namespace === namespace),
        ),
    apply,
    delete(ref) {
      if (objects.delete(ref)) gone.push({ ref, revision: ++revision });
    },
    changes: (since) => ({
      changed: [...objects.values()].filter((o) => o.revision > since).map((o) => o.manifest),
      gone: gone.filter((g) => g.revision > since).map((g) => g.ref),
    }),
    request: missing,
    patch: missing,
    dial: missing,
    hops: () => [],
    exec: missing,
    logs: missing,
    host: () => undefined,
  };
}

/** Until `createTerminal` is exported: enough commands to try the protocol. */
export function standInTerminal(user: string, host: string): Terminal {
  const commands = ["echo", "fail", "help", "sleep", "vi"];
  return {
    prompt: `${user}@${host}:~$ `,
    async run(line, io) {
      const [command = "", ...args] = line.trim().split(/\s+/);
      switch (command) {
        case "":
          return 0;
        case "echo":
          io?.write(1, `${args.join(" ")}\n`);
          return 0;
        case "help":
          io?.write(1, `${commands.join("  ")}\n`);
          return 0;
        case "fail":
          throw new Error("failed as asked");
        case "sleep":
          return new Promise((done) => {
            const timer = setTimeout(done, Number(args[0]) * 1000, 0);
            io?.signal?.addEventListener("abort", () => {
              clearTimeout(timer);
              done(130);
            });
          });
        case "vi": {
          const text = await io?.edit?.(args[0] ?? "note.txt", "one\ntwo\n");
          io?.write(1, text === null ? "unchanged\n" : `saved: ${text}`);
          return 0;
        }
        default:
          io?.write(2, `${command}: command not found\n`);
          return 127;
      }
    },
    complete: async (line) => {
      const words = line.split(/\s+/);
      return words.length > 1 ? [] : commands.filter((c) => c.startsWith(words[0]!));
    },
  };
}
