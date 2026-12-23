/** What the API server grumbles about and lets pass: the texts of the `Warning` header. */
import type { Manifest } from "../api";
import type { Kind } from "../store/kinds";
import type { Store } from "../store/store";
import type { Json } from "../util/json";

const STANDARD = new Set(["orphan", "foregroundDeletion", "kubernetes"]);

/** Of every request for the kind, reads too. */
export const deprecation = ({ group, kind, deprecation: own }: Kind): string[] =>
  own
    ? [own]
    : group === "" && kind === "Endpoints"
      ? ["v1 Endpoints is deprecated in v1.33+; use discovery.k8s.io/v1 EndpointSlice"]
      : kind === "ComponentStatus"
        ? ["v1 ComponentStatus is deprecated in v1.19+"]
        : [];

/** The pod of an object and where it is in it. */
export function podOf(object: Manifest): { spec: Json; path: string } | undefined {
  const spec: Json = object["spec"];
  if (object.kind === "Pod") return spec && { spec, path: "spec" };
  const [template, path] =
    object.kind === "CronJob"
      ? [spec?.jobTemplate?.spec?.template, "spec.jobTemplate.spec.template.spec"]
      : [spec?.template, "spec.template.spec"];
  return template?.spec && { spec: template.spec, path };
}

const containersOf = (spec: Json): Json[] => [
  ...(spec.initContainers ?? []),
  ...(spec.containers ?? []),
  ...(spec.ephemeralContainers ?? []),
];

function duplicates(spec: Json, path: string): string[] {
  const found: string[] = [];
  for (const list of ["initContainers", "containers"])
    for (const [i, c] of ((spec[list] ?? []) as Json[]).entries()) {
      const seen = new Set<string>();
      for (const [j, e] of ((c.env ?? []) as Json[]).entries()) {
        const ref = `$(${e.name})`;
        const hides = e.valueFrom || e.value === ref || !String(e.value ?? "").includes(ref);
        if (seen.has(e.name) && hides)
          found.push(
            `${path}.${list}[${i}].env[${j}]: hides previous definition of "${e.name}", which may be dropped when using apply`,
          );
        seen.add(e.name);
      }
    }
  return found;
}

function finalizers(object: Manifest): string[] {
  const all = (object.metadata["finalizers"] ?? []) as string[];
  return all
    .filter((f) => !f.includes("/") && !STANDARD.has(f))
    .map(
      (f) =>
        `metadata.finalizers: "${f}": prefer a domain-qualified finalizer name${f.includes(".") ? " including a path (/)" : ""} to avoid accidental conflicts with other finalizer writers`,
    );
}

/** `container "a"`, `containers "a", "b"`. */
const named = (word: string, names: readonly string[]): string =>
  `${word}${names.length > 1 ? "s" : ""} ${names.map((n) => `"${n}"`).join(", ")}`;

/** The checks of Pod Security, in the order of the real messages. */
function violations(spec: Json, level: string): string[] {
  const all = containersOf(spec);
  const restricted = level === "restricted";
  const found: string[] = [];
  const check = (reason: string, bad: (c: Json) => boolean, detail: (who: string) => string) => {
    const names = all.filter(bad).map((c) => c.name);
    if (names.length) found.push(`${reason} (${detail(named("container", names))})`);
  };
  if (restricted) {
    check(
      "allowPrivilegeEscalation != false",
      (c) => c.securityContext?.allowPrivilegeEscalation !== false,
      (who) => `${who} must set securityContext.allowPrivilegeEscalation=false`,
    );
    check(
      "unrestricted capabilities",
      (c) => !c.securityContext?.capabilities?.drop?.includes("ALL"),
      (who) => `${who} must set securityContext.capabilities.drop=["ALL"]`,
    );
  }
  const host = ["hostNetwork", "hostPID", "hostIPC"].filter((n) => spec[n]);
  if (host.length) found.push(`host namespaces (${host.map((n) => `${n}=true`).join(", ")})`);
  const paths = ((spec.volumes ?? []) as Json[]).filter((v) => v.hostPath).map((v) => v.name);
  if (paths.length) found.push(`hostPath volumes (${named("volume", paths)})`);
  check(
    "privileged",
    (c) => c.securityContext?.privileged === true,
    (who) => `${who} must not set securityContext.privileged=true`,
  );
  if (!restricted) return found;
  check(
    "runAsNonRoot != true",
    (c) => !(c.securityContext?.runAsNonRoot ?? spec.securityContext?.runAsNonRoot),
    (who) => `pod or ${who} must set securityContext.runAsNonRoot=true`,
  );
  check(
    "seccompProfile",
    (c) =>
      !/^(RuntimeDefault|Localhost)$/.test(
        (c.securityContext?.seccompProfile ?? spec.securityContext?.seccompProfile)?.type ?? "",
      ),
    (who) =>
      `pod or ${who} must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost"`,
  );
  return found;
}

/** Of a write that passes. */
export function warnings(store: Store, object: Manifest): string[] {
  const found = finalizers(object);
  const pod = podOf(object);
  if (!pod) return found;
  found.push(...duplicates(pod.spec, pod.path));
  const labels = store.get("namespace", "", object.metadata.namespace ?? "")?.metadata.labels;
  const level = labels?.["pod-security.kubernetes.io/warn"];
  if (level !== "restricted" && level !== "baseline") return found;
  const broken = violations(pod.spec, level);
  const version = labels?.["pod-security.kubernetes.io/warn-version"] ?? "latest";
  if (broken.length)
    found.push(`would violate PodSecurity "${level}:${version}": ${broken.join(", ")}`);
  return found;
}
