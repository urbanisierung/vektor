/** What the API server decides itself about a new object: addresses, priorities, the pod's token. */
import { clone } from "../util/json";
import type { Manifest } from "../api";
import { schemaOf } from "../discovery/schemas";
import { applyDefaults } from "./schema";
import { withDefaults } from "../store/defaults";
import type { Store } from "../store/store";
import { DEFAULT_CLASS } from "../tables/rest";
import type { Json } from "../util/json";

const TOKEN_PATH = "/var/run/secrets/kubernetes.io/serviceaccount";

export function complete(store: Store, object: Manifest, old?: Manifest): Manifest {
  const made = withDefaults(object, old);
  const kind = store.kinds.of(made);
  if (kind?.custom) applyDefaults(made, schemaOf(store, kind)?.[1]);
  const add = COMPLETE[made.kind];
  add?.(store, made, old);
  return made;
}

const COMPLETE: Record<string, (store: Store, o: Manifest, old?: Manifest) => void> = {
  Service(store, o) {
    const spec: Json = o["spec"];
    if (spec.type === "ExternalName") return;
    if (!spec.clusterIP) spec.clusterIP = freeAddress(store, o);
    spec.clusterIPs = [spec.clusterIP];
    if (spec.type !== "ClusterIP") for (const p of spec.ports ?? []) p.nodePort ??= freePort(store);
    o["status"] ??= { loadBalancer: {} };
  },
  PersistentVolumeClaim(store, o) {
    const spec: Json = o["spec"];
    spec.storageClassName ??= store
      .list("storageclass")
      .find((c) => c.metadata.annotations?.[DEFAULT_CLASS] === "true")?.metadata.name;
    o["status"] ??= { phase: "Pending" };
  },
  Pod(store, o, old) {
    if (old) return;
    const spec: Json = o["spec"];
    spec.serviceAccountName ??= "default";
    spec.serviceAccount = spec.serviceAccountName;
    spec.enableServiceLinks ??= true;
    spec.priorityClassName ||= store
      .list("priorityclass")
      .find((c) => c["globalDefault"])?.metadata.name;
    if (spec.priorityClassName === undefined) delete spec.priorityClassName;
    const priority = store.get("priorityclass", "", spec.priorityClassName ?? "");
    spec.priority = priority?.["value"] ?? 0;
    spec.preemptionPolicy = priority?.["preemptionPolicy"] ?? "PreemptLowerPriority";
    const tolerations: Json[] = (spec.tolerations ??= []);
    for (const name of ["not-ready", "unreachable"]) {
      const key = `node.kubernetes.io/${name}`;
      if (
        !tolerations.some(
          (t) => (!t.key || t.key === key) && (!t.effect || t.effect === "NoExecute"),
        )
      )
        tolerations.push({ key, operator: "Exists", effect: "NoExecute", tolerationSeconds: 300 });
    }
    const account = store.get("serviceaccount", o.metadata.namespace, spec.serviceAccountName);
    const mount = spec.automountServiceAccountToken ?? account?.["automountServiceAccountToken"];
    if (mount !== false) addToken(store, spec);
    // As the ServiceAccount admission plugin does: only a pod without its own takes them over.
    const pulls = account?.["imagePullSecrets"];
    if (pulls?.length && !spec.imagePullSecrets?.length) spec.imagePullSecrets = clone(pulls);
    o["status"] = { phase: "Pending", qosClass: quality(spec), ...o["status"] };
  },
};

function addToken(store: Store, spec: Json): void {
  const all: Json[] = [...(spec.initContainers ?? []), ...spec.containers];
  if (spec.volumes?.some((v: Json) => v.name.startsWith("kube-api-access-"))) return;
  const name = `kube-api-access-${store.random.suffix()}`;
  (spec.volumes ??= []).push({
    name,
    projected: {
      defaultMode: 420,
      sources: [
        { serviceAccountToken: { expirationSeconds: 3607, path: "token" } },
        { configMap: { name: "kube-root-ca.crt", items: [{ key: "ca.crt", path: "ca.crt" }] } },
        {
          downwardAPI: {
            items: [
              {
                path: "namespace",
                fieldRef: { apiVersion: "v1", fieldPath: "metadata.namespace" },
              },
            ],
          },
        },
      ],
    },
  });
  for (const c of all)
    (c.volumeMounts ??= []).push({ name, readOnly: true, mountPath: TOKEN_PATH });
}

export function quality(spec: Json): string {
  const resources: Json[] = spec.containers.map((c: Json) => c.resources ?? {});
  if (resources.every((r) => !r.requests && !r.limits)) return "BestEffort";
  const full = resources.every((r) =>
    ["cpu", "memory"].every((n) => r.limits?.[n] && r.limits[n] === r.requests?.[n]),
  );
  return full ? "Guaranteed" : "Burstable";
}

function freeAddress(store: Store, service: Manifest): string {
  const { name, namespace } = service.metadata;
  if (namespace === "kube-system" && name === "kube-dns") return "10.96.0.10";
  if (namespace === "default" && name === "kubernetes") return "10.96.0.1";
  const taken = new Set(store.list("service").map((s) => s["spec"].clusterIP));
  for (;;) {
    const n = Math.floor(store.random.next() * 65_000) + 256;
    const ip = `10.${96 + Math.floor(store.random.next() * 16)}.${n >> 8}.${n & 255}`;
    if (!taken.has(ip)) return ip;
  }
}

function freePort(store: Store): number {
  const taken = new Set(
    store.list("service").flatMap((s) => (s["spec"].ports ?? []).map((p: Json) => p.nodePort)),
  );
  for (;;) {
    const port = 30_000 + Math.floor(store.random.next() * 2768);
    if (!taken.has(port)) return port;
  }
}
