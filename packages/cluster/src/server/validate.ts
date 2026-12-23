/** The mistakes that people make, in the API server's words. Not the whole of its validation. */
import type { Manifest } from "../api";
import { matches } from "../store/selectors";
import { cronError, knownZone } from "../control/schedule";
import { equal, type Json } from "../util/json";
import { quantity } from "../util/quantity";
import type { Cause } from "./errors";

const SUBDOMAIN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
const LABEL = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
const SUBDOMAIN_TEXT =
  "a lowercase RFC 1123 subdomain must consist of lower case alphanumeric characters, '-' or '.', and must start and end with an alphanumeric character (e.g. 'example.com', regex used for validation is '[a-z0-9]([-a-z0-9]*[a-z0-9])?(\\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*')";
const LABEL_TEXT =
  "a lowercase RFC 1123 label must consist of lower case alphanumeric characters or '-', and must start and end with an alphanumeric character (e.g. 'my-name',  or '123-abc', regex used for validation is '[a-z0-9]([-a-z0-9]*[a-z0-9])?')";
const FREE_NAMES = /^(ClusterRole|ClusterRoleBinding|Role|RoleBinding)$/;

const show = (value: unknown): string => JSON.stringify(value);
const wrong = (field: string, value: unknown, why: string): Cause => ({
  field,
  message: `Invalid value: ${show(value)}: ${why}`,
});
const required = (field: string, why = ""): Cause => ({
  field,
  message: `Required value${why && `: ${why}`}`,
  reason: "FieldValueRequired",
});

const POD_UPDATE =
  "pod updates may not change fields other than `spec.containers[*].image`,`spec.initContainers[*].image`,`spec.activeDeadlineSeconds`,`spec.tolerations` (only additions to existing tolerations),`spec.terminationGracePeriodSeconds` (allow it to be set to 1 if it was previously negative)";
const STATEFUL_UPDATE =
  "updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'revisionHistoryLimit', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden";

export function validate(object: Manifest, old?: Manifest): Cause[] {
  const errors: Cause[] = [];
  const { name } = object.metadata;
  if (!old && !FREE_NAMES.test(object.kind)) {
    const label = object.kind === "Namespace" || object.kind === "Service";
    if (!(label ? LABEL : SUBDOMAIN).test(name))
      errors.push(wrong("metadata.name", name, label ? LABEL_TEXT : SUBDOMAIN_TEXT));
  }
  let annotated = 0;
  for (const [key, value] of Object.entries(object.metadata.annotations ?? {}))
    annotated += key.length + String(value).length;
  if (annotated > MOST_ANNOTATIONS) errors.push(long("metadata.annotations", MOST_ANNOTATIONS));
  errors.push(...(KINDS[object.kind]?.(object["spec"], old?.["spec"], object, old) ?? []));
  return errors;
}

const plain = (list?: Json[]): Json => list?.map((c) => ({ ...c, image: "" }));

function withoutImages(spec: Json): Json {
  return {
    ...spec,
    containers: plain(spec.containers),
    initContainers: plain(spec.initContainers),
    tolerations: 0,
    activeDeadlineSeconds: 0,
  };
}

/** `claims`: volumes that a StatefulSet adds to its pods. */
function podSpec(spec: Json, path: string, claims: Json[] = []): Cause[] {
  const errors: Cause[] = [];
  const volumes = new Set([
    ...(spec.volumes ?? []).map((v: Json) => v.name),
    ...claims.map((c) => c.metadata.name),
  ]);
  if (!spec.containers?.length) errors.push(required(`${path}.containers`));
  for (const list of ["initContainers", "containers"])
    for (const [i, c] of (spec[list] ?? []).entries() as Iterable<[number, Json]>) {
      const at = `${path}.${list}[${i}]`;
      if (!c.name) errors.push(required(`${at}.name`));
      if (!c.image) errors.push(required(`${at}.image`));
      for (const [j, m] of (c.volumeMounts ?? []).entries() as Iterable<[number, Json]>)
        if (!volumes.has(m.name))
          errors.push({
            field: `${at}.volumeMounts[${j}].name`,
            message: `Not found: ${show(m.name)}`,
            reason: "FieldValueNotFound",
          });
      for (const [resource, request] of Object.entries(c.resources?.requests ?? {})) {
        const limit = c.resources.limits?.[resource];
        if (limit !== undefined && quantity(request) > quantity(limit))
          errors.push(
            wrong(
              `${at}.resources.requests`,
              request,
              `must be less than or equal to ${resource} limit of ${String(limit)}`,
            ),
          );
      }
    }
  return errors;
}

function template(spec: Json, path = "spec"): Cause[] {
  const errors: Cause[] = [];
  const labels = spec.template?.metadata?.labels;
  if (!spec.selector) errors.push(required(`${path}.selector`));
  else if (!matches(spec.selector, labels))
    errors.push(
      wrong(
        `${path}.template.metadata.labels`,
        labels ?? null,
        "`selector` does not match template `labels`",
      ),
    );
  if (spec.replicas < 0)
    errors.push(wrong(`${path}.replicas`, spec.replicas, "must be greater than or equal to 0"));
  return [
    ...errors,
    ...podSpec(spec.template?.spec ?? {}, `${path}.template.spec`, spec.volumeClaimTemplates),
  ];
}

const fixedSelector = (spec: Json, old: Json): Cause[] =>
  old && !equal(spec.selector, old.selector)
    ? [wrong("spec.selector", spec.selector, "field is immutable")]
    : [];

const fixed = (s: Json): Json => [
  s.selector,
  s.serviceName,
  s.volumeClaimTemplates,
  s.podManagementPolicy,
];

const rest = (s: Json): Json => ({ ...s, resources: null });

const KINDS: Record<string, (spec: Json, old: Json, o: Manifest, before?: Manifest) => Cause[]> = {
  Pod: (spec, old) =>
    old
      ? equal(withoutImages(spec), withoutImages(old))
        ? []
        : [{ field: "spec", message: `Forbidden: ${POD_UPDATE}`, reason: "FieldValueForbidden" }]
      : podSpec(spec, "spec"),
  Deployment: (spec, old) => [...template(spec), ...fixedSelector(spec, old)],
  ReplicaSet: (spec, old) => [...template(spec), ...fixedSelector(spec, old)],
  DaemonSet: (spec, old) => [...template(spec), ...fixedSelector(spec, old)],
  StatefulSet(spec, old) {
    if (old && !equal(fixed(spec), fixed(old)))
      return [
        { field: "spec", message: `Forbidden: ${STATEFUL_UPDATE}`, reason: "FieldValueForbidden" },
      ];
    return template(spec);
  },
  Job: (spec, old) =>
    old && !equal(spec.template, old.template)
      ? [wrong("spec.template", spec.template, "field is immutable")]
      : [
          ...podSpec(spec.template.spec, "spec.template.spec"),
          ...(spec.template.spec.restartPolicy === "Always"
            ? [
                {
                  field: "spec.template.spec.restartPolicy",
                  message: 'Unsupported value: "Always": supported values: "OnFailure", "Never"',
                  reason: "FieldValueNotSupported",
                },
              ]
            : []),
        ],
  CronJob(spec) {
    const why = cronError(spec.schedule);
    const errors = why ? [wrong("spec.schedule", spec.schedule, why)] : [];
    const zone = spec.timeZone;
    if (zone !== undefined && !knownZone(zone))
      errors.push(wrong("spec.timeZone", zone, `unknown time zone ${String(zone)}`));
    return errors;
  },
  Service(spec, old) {
    const errors: Cause[] = [];
    if (spec.type !== "ExternalName" && !spec.ports?.length && spec.clusterIP !== "None")
      errors.push(required("spec.ports"));
    if (old?.clusterIP && spec.clusterIP !== old.clusterIP && spec.type !== "ExternalName")
      errors.push(wrong("spec.clusterIPs[0]", [spec.clusterIP], "may not change once set"));
    return errors;
  },
  PersistentVolumeClaim(spec, old) {
    if (!spec.resources?.requests?.storage) return [required("spec.resources[storage]")];
    if (!old) return [];
    const errors: Cause[] = [];
    if (old.volumeName && !equal(rest(spec), rest(old)))
      errors.push({
        field: "spec",
        message:
          "Forbidden: spec is immutable after creation except resources.requests and volumeAttributesClassName for bound claims",
        reason: "FieldValueForbidden",
      });
    if (quantity(spec.resources.requests.storage) < quantity(old.resources.requests.storage))
      errors.push({
        field: "spec.resources.requests.storage",
        message: "Forbidden: field can not be less than status.capacity",
        reason: "FieldValueForbidden",
      });
    return errors;
  },
  Secret: (_spec, _old, o, before) => fixedData(o, before),
  ConfigMap: (_spec, _old, o, before) => fixedData(o, before),
  ValidatingWebhookConfiguration: (_spec, _old, o) => hooks(o),
  MutatingWebhookConfiguration: (_spec, _old, o) => hooks(o),
  RoleBinding: fixedRole,
  ClusterRoleBinding: fixedRole,
};

function unsupported(field: string, value: unknown, supported: readonly string[]): Cause {
  return {
    field,
    message: `Unsupported value: ${show(value)}: supported values: ${supported.map(show).join(", ")}`,
    reason: "FieldValueNotSupported",
  };
}

function hooks(o: Manifest): Cause[] {
  const errors: Cause[] = [];
  for (const [i, hook] of ((o["webhooks"] ?? []) as Json[]).entries()) {
    const at = `webhooks[${i}]`;
    if (!/^[^.]+\.[^.]+\..+/.test(hook.name ?? ""))
      errors.push(
        wrong(
          `${at}.name`,
          hook.name ?? "",
          "should be a domain with at least three segments separated by dots",
        ),
      );
    if (!hook.clientConfig?.service === !hook.clientConfig?.url)
      errors.push(required(`${at}.clientConfig`, "exactly one of url or service is required"));
    if (!["None", "NoneOnDryRun"].includes(hook.sideEffects))
      errors.push(
        hook.sideEffects === undefined
          ? required(`${at}.sideEffects`, "must specify one of None, NoneOnDryRun")
          : unsupported(`${at}.sideEffects`, hook.sideEffects, ["None", "NoneOnDryRun"]),
      );
    if (!hook.admissionReviewVersions?.includes("v1"))
      errors.push(required(`${at}.admissionReviewVersions`, "must specify one of v1, v1beta1"));
    if (!["Fail", "Ignore"].includes(hook.failurePolicy ?? "Fail"))
      errors.push(unsupported(`${at}.failurePolicy`, hook.failurePolicy, ["Fail", "Ignore"]));
    const seconds = hook.timeoutSeconds ?? 10;
    if (!(seconds >= 1 && seconds <= 30))
      errors.push(
        wrong(
          `${at}.timeoutSeconds`,
          seconds,
          "the timeout value must be between 1 and 30 seconds",
        ),
      );
  }
  return errors;
}

function fixedRole(_spec: Json, _old: Json, o: Manifest, before?: Manifest): Cause[] {
  return before && !equal(o["roleRef"], before["roleRef"])
    ? [wrong("roleRef", o["roleRef"], "cannot change roleRef")]
    : [];
}

const MOST_DATA = 1_048_576;
const MOST_ANNOTATIONS = 262_144;
const KEY = /^[-._a-zA-Z0-9]+$/;
const KEY_TEXT =
  "a valid config key must consist of alphanumeric characters, '-', '_' or '.' (e.g. 'key.name',  or 'KEY_NAME',  or 'key-name', regex used for validation is '[-._a-zA-Z0-9]+')";

const long = (field: string, most: number): Cause => ({
  field,
  message: `Too long: may not be more than ${most} bytes`,
  reason: "FieldValueTooLong",
});
const forbid = (field: string): Cause => ({
  field,
  message: "Forbidden: field is immutable when `immutable` is set",
  reason: "FieldValueForbidden",
});

/** Bytes that base64 stands for. */
const decoded = (text: string): number =>
  Math.floor((text.length * 3) / 4) - (/=*$/.exec(text)?.[0].length ?? 0);

const NEEDED: Record<string, string[]> = {
  "kubernetes.io/tls": ["tls.crt", "tls.key"],
  "kubernetes.io/dockerconfigjson": [".dockerconfigjson"],
};

/** Of ConfigMaps and Secrets. */
function fixedData(o: Manifest, before?: Manifest): Cause[] {
  const secret = o.kind === "Secret";
  if (secret && before && before["type"] !== o["type"])
    return [wrong("type", o["type"], "field is immutable")];
  const errors: Cause[] = [];
  if (before?.["immutable"]) {
    if (!o["immutable"]) errors.push(forbid("immutable"));
    for (const field of ["data", "binaryData"])
      if (!equal(o[field], before[field])) errors.push(forbid(field));
  }
  let total = 0;
  for (const field of ["data", "binaryData"])
    for (const [key, value] of Object.entries((o[field] ?? {}) as Record<string, string>)) {
      if (!KEY.test(key)) errors.push(wrong(`${field}[${key}]`, key, KEY_TEXT));
      if (field === "data" && o["binaryData"]?.[key] !== undefined)
        errors.push(wrong(`data[${key}]`, key, "duplicate of key present in binaryData"));
      total += secret || field === "binaryData" ? decoded(value) : new Blob([value]).size;
    }
  if (total > MOST_DATA) errors.push(long(secret ? "data" : "[]", MOST_DATA));
  for (const key of (secret && NEEDED[o["type"]]) || [])
    if (o["data"]?.[key] === undefined) errors.push(required(`data[${key}]`));
  return errors;
}
