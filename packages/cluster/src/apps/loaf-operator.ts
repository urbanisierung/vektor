/** Makes of every Loaf a namespace with a toast engine in it, and keeps it that way. */
import { ApiError, type App, type Container, type Manifest } from "../api";
import { customer } from "../baseline";
import { includes, type Json } from "../util/json";
import { iso } from "../util/time";
import { go, OPEN, page } from "./lib";
import { admission } from "./loaf-webhooks";

const CONFIG = "/etc/loaf";
const CERT = "/etc/webhook/certs/tls.crt";

const refOf = ({ kind, metadata: { name, namespace } }: Manifest): string =>
  namespace ? `${namespace}/${kind.toLowerCase()}/${name}` : `${kind.toLowerCase()}/${name}`;

/** Secrets are made once: a password that somebody has changed stays. */
const ONCE = new Set(["Secret"]);

const FINALIZER = "hyperloaf.example/cleanup";

/** The namespace of the customer first, then the Loaf may go. */
function cleanUp(c: Container, loaf: Manifest): void {
  const { name } = loaf.metadata;
  const finalizers = (loaf.metadata["finalizers"] ?? []) as string[];
  if (!finalizers.includes(FINALIZER)) return;
  const space = c.api.get(`namespace/${name}`);
  if (!space) {
    c.api.patch(`loaf/${name}`, {
      metadata: { finalizers: finalizers.filter((f) => f !== FINALIZER) },
    });
    go(c, "INFO", "cleaned up", { controller: "loaf", loaf: name });
  } else if (!space.metadata["deletionTimestamp"]) {
    c.api.delete(`namespace/${name}`);
    go(c, "INFO", "deleting", { controller: "loaf", loaf: name, object: `namespace/${name}` });
  }
}

function reconcile(c: Container, loaf: Manifest): void {
  const { name } = loaf.metadata;
  const finalizers = (loaf.metadata["finalizers"] ?? []) as string[];
  if (!finalizers.includes(FINALIZER))
    c.api.patch(`loaf/${name}`, { metadata: { finalizers: [...finalizers, FINALIZER] } });
  const { engines = 1, version = c.file(`${CONFIG}/DEFAULT_VERSION`) ?? "3.4.1" } = loaf["spec"];
  for (const wanted of customer(name, engines, version).manifests) {
    const ref = refOf(wanted);
    const found = c.api.get(ref);
    if (!found) c.api.apply(wanted);
    else if (ONCE.has(wanted.kind) || includes(found, wanted)) continue;
    else c.api.patch(ref, wanted);
    go(c, "INFO", found ? "corrected" : "created", { controller: "loaf", loaf: name, object: ref });
  }
  const ready = `${c.api.get(`${name}/statefulset/toast-engine`)?.["status"]?.readyReplicas ?? 0}/${engines}`;
  const all = c.api.get(`${name}/statefulset/toast-engine`)?.["status"]?.readyReplicas === engines;
  const before = loaf["status"]?.conditions?.find((x: Json) => x.type === "Ready");
  const status = all ? "True" : "False";
  if (loaf["status"]?.ready === ready && before?.status === status) return;
  const condition = {
    type: "Ready",
    status,
    reason: all ? "AllEnginesReady" : "EnginesNotReady",
    message: `${ready} toast engines are ready`,
    lastTransitionTime: before?.status === status ? before.lastTransitionTime : iso(c.now),
  };
  c.api.patch(`loaf/${name}`, { status: { ready, conditions: [condition] } });
}

export const loafOperator: App & { tags: readonly string[] } = {
  image: "hyperloaf/loaf-operator",
  bare: true,
  tags: ["0.31.0", "0.30.2", "0.30.1"],
  start(c) {
    go(c, "INFO", "starting manager", { version: c.tag });
    // Read once: a renewed file is seen after a restart.
    const cert = c.file(CERT);
    c.memory["certificate"] = cert;
    if (cert === undefined) {
      go(c, "ERROR", "unable to start manager", { err: `open ${CERT}: no such file or directory` });
      c.exit(1);
    }
  },
  tick(c) {
    const seconds = Number(c.file(`${CONFIG}/RECONCILE_SECONDS`) ?? 10);
    if (!(seconds > 0)) {
      go(c, "ERROR", "invalid configuration", {
        err: `RECONCILE_SECONDS: time: invalid duration "${c.file(`${CONFIG}/RECONCILE_SECONDS`)}"`,
      });
      c.exit(1);
      return;
    }
    if (c.age === 2) go(c, "INFO", "successfully acquired lease loaf-system/loaf-operator-leader");
    if (c.age < 2 || c.age % seconds !== 0) return;
    try {
      for (const loaf of c.api.list("loaf"))
        if (loaf.metadata["deletionTimestamp"]) cleanUp(c, loaf);
        else reconcile(c, loaf);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      go(c, "ERROR", "Reconciler error", { controller: "loaf", err: error.message });
    }
  },
  serve(c, port, message) {
    if (port !== 9443 || c.age < 1) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol === "https")
      return (
        admission(c, message.path ?? "/", message.body ?? "") ?? page("404 page not found", 404)
      );
    return page("ok");
  },
  certificate: (c) => c.memory["certificate"] as string | undefined,
};
