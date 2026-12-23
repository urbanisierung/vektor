/**
 * The operator, once as it is today and once as Kevin left it in 2020, Gertrud's recipe box, and the
 * police that asks every pod for its papers.
 */
import { type App, type Container, customer, type Manifest } from "@vektor/cluster";
import { failed, go, node, said, type Tagged, usual } from "./lib";

export const FINALIZER = "hyperloaf.example/toast-archive";
const PLAYED = "hyperloaf.example/corrected-by";

const refOf = ({ kind, metadata: { name, namespace } }: Manifest): string =>
  namespace ? `${namespace}/${kind.toLowerCase()}/${name}` : `${kind.toLowerCase()}/${name}`;

/** Everything of `part` is in `whole`. */
function holds(whole: unknown, part: unknown): boolean {
  if (part === null || typeof part !== "object") return whole === part;
  // The API server leaves out what is empty.
  if (whole === undefined) return Object.keys(part).length === 0;
  if (whole === null || typeof whole !== "object") return false;
  if (Array.isArray(part) && (whole as unknown[]).length !== part.length) return false;
  return Object.entries(part).every(([k, v]) => holds((whole as Record<string, unknown>)[k], v));
}

function wantedOf(loaf: Manifest): Manifest[] {
  const { engines = 1, version = "3.4.1", browning } = loaf["spec"];
  return customer(loaf.metadata.name, engines, version).manifests.map((m) =>
    m.kind === "ConfigMap" && m.metadata.name === "engine-config" && browning !== undefined
      ? { ...m, data: { ...m["data"], BROWNING_DEFAULT: String(browning) } }
      : m,
  );
}

function finish(c: Container, loaf: Manifest): void {
  const { name } = loaf.metadata;
  for (const engine of c.api.list("statefulset", name))
    if ((engine.metadata["finalizers"] as string[] | undefined)?.includes(FINALIZER)) {
      c.api.patch(refOf(engine), { metadata: { finalizers: null } });
      go(c, "INFO", "toast archived, finalizer removed", { loaf: name, object: refOf(engine) });
    }
  if ((loaf.metadata["finalizers"] as string[] | undefined)?.includes(FINALIZER)) {
    c.api.patch(`loaf/${name}`, { metadata: { finalizers: null } });
    go(c, "INFO", "goodbye, finalizer removed", { loaf: name });
  }
}

function reconcile(c: Container, loaf: Manifest): void {
  const { name } = loaf.metadata;
  for (const wanted of wantedOf(loaf)) {
    const ref = refOf(wanted);
    const found = c.api.get(ref);
    if (!found) c.api.apply(wanted);
    // Secrets are made once: a password that somebody has changed stays.
    else if (wanted.kind === "Secret" || holds(found, wanted)) continue;
    else c.api.patch(ref, wanted);
    go(c, "INFO", found ? "corrected" : "created", {
      controller: "loaf",
      loaf: name,
      object: ref,
      ...(found && { reason: `somebody changed it by hand. the truth is in loaf/${name}, spec` }),
    });
  }
  const { engines = 1 } = loaf["spec"];
  const ready = `${c.api.get(`${name}/statefulset/toast-engine`)?.["status"]?.readyReplicas ?? 0}/${engines}`;
  if (loaf["status"]?.ready !== ready) c.api.patch(`loaf/${name}`, { status: { ready } });
}

const CLASSIC = "0.9.0";
/** Version 0.9 knows no `engines`: everybody gets three. And it knows no plan `crumb`. */
function classic(c: Container): void {
  if (c.age === 1)
    go(c, "INFO", "good morning. it has been a while. - w.", {
      version: CLASSIC,
      last_run: c.file("/etc/classic/last-run") ?? "unknown",
      next_garbage_collection: "06:00",
    });
  if (c.age < 2 || c.age % 15 !== 4) return;
  for (const loaf of c.api.list("loaf")) {
    const ref = `${loaf.metadata.name}/statefulset/toast-engine`;
    const engine = c.api.get(ref);
    if (!engine || engine["spec"].replicas === 3) continue;
    c.api.patch(ref, { metadata: { annotations: { [PLAYED]: "classic" } }, spec: { replicas: 3 } });
    go(c, "INFO", "adopted", { loaf: loaf.metadata.name, engines: 3, reason: "everybody gets 3" });
  }
}

const today = usual("hyperloaf/loaf-operator");
const loafOperator: Tagged = {
  ...today,
  tags: [...(today.tags ?? []), CLASSIC],
  start(c) {
    if (c.tag !== CLASSIC) today.start?.(c);
  },
  tick(c) {
    try {
      if (c.tag === CLASSIC) {
        classic(c);
        return;
      }
      if (c.age === 2)
        go(c, "INFO", "successfully acquired lease loaf-system/loaf-operator-leader");
      const seconds = Number(c.file("/etc/loaf/RECONCILE_SECONDS") ?? 10) || 10;
      if (c.age < 2 || c.age % seconds !== 0) return;
      for (const loaf of c.api.list("loaf"))
        if (loaf.metadata["deletionTimestamp"]) finish(c, loaf);
        else reconcile(c, loaf);
    } catch (error) {
      go(c, "ERROR", "Reconciler error", { controller: "loaf", err: (error as Error).message });
    }
  },
};

const RECIPES =
  "rye, browning 4, butter at once (since 1974)\nsunday loaf, browning 5, only on sundays\nfor the grandchildren: 2, cut into soldiers\n";

const recipeBox: Tagged = {
  image: "hyperloaf/recipe-box",
  tags: ["1.0.0"],
  start: (c) =>
    node(
      c,
      "info",
      c.disk("/recipes")?.["recipes.txt"]
        ? "three recipes found, the oldest from 1974"
        : "the box is empty",
    ),
  tick: (c) => c.use(2, 15),
  serve(c, port, message) {
    if (port !== 8080) return null;
    if (message.protocol === "tcp") return { status: 200, body: "" };
    const text = c.disk("/recipes")?.["recipes.txt"];
    return typeof text === "string"
      ? { status: 200, body: text }
      : { status: 404, body: "no recipes\n" };
  },
  programs: {
    remember(c) {
      const disk = c.disk("/recipes");
      if (!disk) return failed("remember: /recipes is not mounted\n");
      disk["recipes.txt"] = RECIPES;
      return said("remembered\n");
    },
  },
};

const toastPolice: Tagged = {
  image: "hyperloaf/toast-police",
  tags: ["1.0.0"],
  start: (c) => go(c, "INFO", "toast police on duty. papers, please"),
  tick: (c) => c.use(3, 25),
  serve(_c, port, { protocol, body = "{}" }) {
    if (port !== 8443) return null;
    if (protocol === "tcp") return { status: 200, body: "" };
    let uid = "";
    try {
      uid = JSON.parse(body)?.request?.uid ?? "";
    } catch {
      // A probe, or somebody with curl.
    }
    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        apiVersion: "admission.k8s.io/v1",
        kind: "AdmissionReview",
        response: { uid, allowed: true },
      }),
    };
  },
};

export const OPERATOR_APPS: readonly App[] = [loafOperator, recipeBox, toastPolice];
