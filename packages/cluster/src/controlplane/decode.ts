/** From the text of a manifest file to a pod, or to what the kubelet has against it. */
import type { Manifest } from "../api";
import { validate } from "../server/validate";
import { withDefaults } from "../store/defaults";
import type { Json } from "../util/json";
import { hash } from "../util/random";
import { parseYaml, YamlError } from "./yaml";

const digest = (text: string): string =>
  [1, 2, 3, 4].map((n) => hash(`${n}${text}`).toString(16).padStart(8, "0")).join("");

const TYPE = (value: Json): string =>
  Array.isArray(value)
    ? "array"
    : value === null
      ? "null"
      : typeof value === "boolean"
        ? "bool"
        : typeof value;

/** Fields that people get wrong by hand, and what they must be. */
const SHAPES: [field: string, type: "[]string" | "string" | "[]", go: string][] = [
  ["command", "[]string", "[]string"],
  ["args", "[]string", "[]string"],
  ["name", "string", "string"],
  ["image", "string", "string"],
  ["env", "[]", "[]v1.EnvVar"],
  ["ports", "[]", "[]v1.ContainerPort"],
  ["volumeMounts", "[]", "[]v1.VolumeMount"],
];

function misfit(spec: Json): string | undefined {
  const wrong = (value: Json, path: string, go: string): string =>
    `json: cannot unmarshal ${TYPE(value)} into Go struct field ${path} of type ${go}`;
  if (spec === undefined) return undefined;
  if (TYPE(spec) !== "object") return wrong(spec, "Pod.spec", "v1.PodSpec");
  for (const field of ["containers", "initContainers", "volumes"])
    if (spec[field] !== undefined && spec[field] !== null && !Array.isArray(spec[field]))
      return wrong(
        spec[field],
        `PodSpec.spec.${field}`,
        field === "volumes" ? "[]v1.Volume" : "[]v1.Container",
      );
  for (const field of ["containers", "initContainers"])
    for (const c of spec[field] ?? []) {
      if (TYPE(c) !== "object") return wrong(c, `PodSpec.spec.${field}`, "v1.Container");
      for (const [name, type, go] of SHAPES) {
        const value: Json = c[name];
        if (value === undefined || value === null) continue;
        const path = `Container.spec.${field}.${name}`;
        if (type === "string" ? typeof value !== "string" : !Array.isArray(value))
          return wrong(value, path, go);
        const odd = type === "[]string" && value.find((v: Json) => typeof v !== "string");
        if (odd || odd === 0) return wrong(odd, path, "string");
      }
    }
  return undefined;
}

const VOLUMES: [source: string, resource: string][] = [
  ["configMap", "configmaps (via configmap volumes)"],
  ["secret", "secrets (via secret volumes)"],
  ["csi", "csidrivers (via CSI volumes)"],
  ["persistentVolumeClaim", "persistentvolumeclaims"],
  ["ephemeral", "persistentvolumeclaims (via ephemeral volumes)"],
];
const PROJECTED: [source: string, resource: string][] = [
  ["configMap", "configmaps (via projected volumes)"],
  ["secret", "secrets (via projected volumes)"],
  ["serviceAccountToken", "serviceaccounts (via projected volumes)"],
];

/** What a static pod must not ask the API for, as `HasAPIObjectReference` finds it. */
function reference(spec: Json): string | undefined {
  if (spec.serviceAccountName) return "serviceaccounts";
  const sources: Json[] = [...spec.containers, ...(spec.initContainers ?? [])].flatMap(
    (c: Json) => [...(c.envFrom ?? []), ...(c.env ?? []).map((e: Json) => e.valueFrom ?? {})],
  );
  if (spec.imagePullSecrets?.length || sources.some((s) => s.secretRef ?? s.secretKeyRef))
    return "secrets";
  if (sources.some((s) => s.configMapRef ?? s.configMapKeyRef)) return "configmaps";
  for (const v of spec.volumes ?? []) {
    const own = VOLUMES.find(([source]) => v[source]);
    if (own) return own[1];
    for (const s of v.projected?.sources ?? []) {
      const found = PROJECTED.find(([source]) => s[source]);
      if (found) return found[1];
    }
  }
  return undefined;
}

/** The pod as the kubelet of `node` runs it, or the fault in the words of the kubelet. */
export function decodePod(text: string, path: string, node: string): Manifest | string {
  let read: Json;
  try {
    read = parseYaml(text);
  } catch (error) {
    if (error instanceof YamlError) return error.message;
    throw error;
  }
  const shown = JSON.stringify(read);
  if (read !== null && TYPE(read) !== "object")
    return `couldn't get version/kind; json parse error: json: cannot unmarshal ${TYPE(read)} into Go value of type struct { APIVersion string "json:\\"apiVersion,omitempty\\""; Kind string "json:\\"kind,omitempty\\"" }`;
  if (!read?.kind) return `Object 'Kind' is missing in '${shown}'`;
  if (!read.apiVersion) return `Object 'apiVersion' is missing in '${shown}'`;
  if (read.kind !== "Pod" || read.apiVersion !== "v1")
    return `no kind "${read.kind}" is registered for version "${read.apiVersion}" in scheme "k8s.io/kubernetes/pkg/api/legacyscheme/scheme.go:30"`;
  const odd = misfit(read.spec);
  if (odd) return `Pod in version "v1" cannot be handled as a Pod: ${odd}`;
  if (!read.metadata?.name) return "invalid pod: name is needed for the pod";

  const { status: _, ...rest } = read;
  const given: Manifest = {
    ...rest,
    spec: { ...read.spec, containers: read.spec?.containers ?? [] },
    metadata: {
      ...read.metadata,
      name: `${read.metadata.name}-${node.toLowerCase()}`,
      namespace: read.metadata.namespace ?? "default",
    },
  };
  const causes = validate(withDefaults(given)).map((c) => `${c.field}: ${c.message}`);
  if (causes.length) return `invalid pod: [${causes.join(" ")}]`;
  const resource = reference(given["spec"]);
  if (resource) return `static pods may not reference ${resource}`;

  const uid = String(read.metadata.uid ?? digest(`${shown}host:${node}file:${path}`));
  const pod = withDefaults(given);
  pod.metadata["uid"] = uid;
  pod.metadata.annotations = {
    ...pod.metadata.annotations,
    "kubernetes.io/config.hash": uid,
    "kubernetes.io/config.source": "file",
  };
  pod["spec"].nodeName = node;
  if (pod["spec"].hostNetwork)
    for (const c of pod["spec"].containers)
      if (c.ports) c.ports = c.ports.map((p: Json) => ({ hostPort: p.containerPort, ...p }));
  pod["spec"].tolerations = [
    ...(pod["spec"].tolerations ?? []),
    { effect: "NoExecute", operator: "Exists" },
  ];
  pod["status"] = { phase: "Pending", qosClass: "Burstable" };
  return pod;
}
