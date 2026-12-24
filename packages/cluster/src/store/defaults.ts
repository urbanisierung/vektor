/** What the API server fills in, so that a stored object reads like one of a real cluster. */
import type { Manifest } from "../api";
import { clone, type Json } from "../util/json";

const fill = (target: Json, values: Json): void => {
  for (const key in values) target[key] ??= values[key];
};

/** Tag and digest are cut; no tag means "latest". */
export function tagOf(image: string): string {
  return /:([\w][\w.-]*)(?:@.*)?$/.exec(image.slice(image.lastIndexOf("/") + 1))?.[1] ?? "latest";
}

function probe(p: Json): void {
  if (!p) return;
  if (p.httpGet) fill(p.httpGet, { path: "/", scheme: "HTTP" });
  fill(p, { timeoutSeconds: 1, periodSeconds: 10, successThreshold: 1, failureThreshold: 3 });
}

/** An empty list is the same as none, and Go leaves it out. */
const dropEmpty = (target: Json): void => {
  for (const key in target)
    if (Array.isArray(target[key]) && target[key].length === 0) delete target[key];
};

function container(c: Json): void {
  dropEmpty(c);
  fill(c, {
    imagePullPolicy: tagOf(c.image ?? "") === "latest" ? "Always" : "IfNotPresent",
    terminationMessagePath: "/dev/termination-log",
    terminationMessagePolicy: "File",
    resources: {},
  });
  for (const port of c.ports ?? []) port.protocol ??= "TCP";
  // A limit alone is a request, too.
  for (const [name, value] of Object.entries(c.resources.limits ?? {}))
    (c.resources.requests ??= {})[name] ??= value;
  for (const e of c.env ?? []) if (e.valueFrom?.fieldRef) e.valueFrom.fieldRef.apiVersion ??= "v1";
  for (const name of ["livenessProbe", "readinessProbe", "startupProbe"]) probe(c[name]);
}

export function podSpec(spec: Json): void {
  if (spec.containers?.length) dropEmpty(spec);
  fill(spec, {
    restartPolicy: "Always",
    terminationGracePeriodSeconds: 30,
    dnsPolicy: "ClusterFirst",
    securityContext: {},
    schedulerName: "default-scheduler",
  });
  spec.serviceAccountName ??= spec.serviceAccount;
  if (spec.serviceAccountName) spec.serviceAccount = spec.serviceAccountName;
  for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) container(c);
  for (const v of spec.volumes ?? [])
    for (const source of ["configMap", "secret", "projected"])
      if (v[source]) v[source].defaultMode ??= 420;
}

const template = (spec: Json): void => {
  spec.template ??= {};
  spec.template.metadata ??= {};
  spec.template.metadata.creationTimestamp ??= null;
  spec.template.spec ??= {};
  podSpec(spec.template.spec);
};

const job = (spec: Json): void => {
  template(spec);
  // Neither given: one run. Only `parallelism`: a work queue without a count.
  if (spec.parallelism === undefined) spec.completions ??= 1;
  fill(spec, {
    parallelism: 1,
    backoffLimit: 6,
    completionMode: "NonIndexed",
    suspend: false,
    manualSelector: undefined,
    podReplacementPolicy: "TerminatingOrFailed",
  });
};

const BY_KIND: Record<string, (o: Json) => void> = {
  Pod: (o) => podSpec(o.spec),
  Deployment({ spec }) {
    template(spec);
    fill(spec, {
      replicas: 1,
      strategy: {},
      revisionHistoryLimit: 10,
      progressDeadlineSeconds: 600,
    });
    spec.strategy.type ??= "RollingUpdate";
    if (spec.strategy.type === "RollingUpdate")
      fill((spec.strategy.rollingUpdate ??= {}), { maxSurge: "25%", maxUnavailable: "25%" });
  },
  ReplicaSet({ spec }) {
    template(spec);
    spec.replicas ??= 1;
  },
  StatefulSet({ spec }) {
    template(spec);
    fill(spec, {
      replicas: 1,
      podManagementPolicy: "OrderedReady",
      revisionHistoryLimit: 10,
      updateStrategy: { type: "RollingUpdate" },
      persistentVolumeClaimRetentionPolicy: { whenDeleted: "Retain", whenScaled: "Retain" },
    });
    if (spec.updateStrategy.type === "RollingUpdate")
      fill((spec.updateStrategy.rollingUpdate ??= {}), { partition: 0 });
    for (const claim of spec.volumeClaimTemplates ?? []) {
      fill(claim, { apiVersion: "v1", kind: "PersistentVolumeClaim" });
      claim.spec.volumeMode ??= "Filesystem";
    }
  },
  DaemonSet({ spec }) {
    template(spec);
    fill(spec, { revisionHistoryLimit: 10, updateStrategy: { type: "RollingUpdate" } });
    if (spec.updateStrategy.type === "RollingUpdate")
      fill((spec.updateStrategy.rollingUpdate ??= {}), { maxSurge: 0, maxUnavailable: 1 });
  },
  Job(o) {
    job(o.spec);
  },
  CronJob({ spec }) {
    fill(spec, {
      concurrencyPolicy: "Allow",
      suspend: false,
      successfulJobsHistoryLimit: 3,
      failedJobsHistoryLimit: 1,
    });
    const inner = (spec.jobTemplate ??= {});
    inner.metadata ??= { creationTimestamp: null };
    const jobSpec = (inner.spec ??= {});
    template(jobSpec);
  },
  Service({ spec }) {
    fill(spec, {
      type: "ClusterIP",
      sessionAffinity: "None",
      internalTrafficPolicy: "Cluster",
      ipFamilies: ["IPv4"],
      ipFamilyPolicy: "SingleStack",
    });
    for (const p of spec.ports ?? []) fill(p, { protocol: "TCP", targetPort: p.port });
    if (spec.type === "NodePort" || spec.type === "LoadBalancer")
      spec.externalTrafficPolicy ??= "Cluster";
  },
  Secret(o) {
    o.type ??= "Opaque";
    for (const [key, value] of Object.entries(o.stringData ?? {}))
      (o.data ??= {})[key] = encode(String(value));
    delete o.stringData;
  },
  HorizontalPodAutoscaler({ spec }) {
    spec.minReplicas ??= 1;
    spec.metrics ??= [
      {
        type: "Resource",
        resource: { name: "cpu", target: { type: "Utilization", averageUtilization: 80 } },
      },
    ];
    if (spec.behavior) scaling(spec.behavior);
  },
  LimitRange({ spec }) {
    for (const item of spec?.limits ?? []) {
      if (item.type !== "Container") continue;
      fill((item.default ??= {}), item.max ?? {});
      fill((item.defaultRequest ??= {}), { ...item.min, ...item.default });
    }
  },
  PersistentVolumeClaim({ spec }) {
    spec.volumeMode ??= "Filesystem";
  },
  PersistentVolume({ spec }) {
    fill(spec, { volumeMode: "Filesystem", persistentVolumeReclaimPolicy: "Retain" });
  },
  StorageClass(o) {
    fill(o, { reclaimPolicy: "Delete", volumeBindingMode: "Immediate" });
  },
  Namespace(o) {
    (o.spec ??= {}).finalizers ??= ["kubernetes"];
    (o.metadata.labels ??= {})["kubernetes.io/metadata.name"] = o.metadata.name;
    (o.status ??= {}).phase ??= "Active";
  },
  Node(o) {
    o.spec ??= {};
  },
  ValidatingWebhookConfiguration: hooks,
  MutatingWebhookConfiguration: hooks,
  NetworkPolicy({ spec }) {
    spec.policyTypes ??= ["Ingress", ...(spec.egress ? ["Egress"] : [])];
  },
  RoleBinding: subjects,
  ClusterRoleBinding: subjects,
};

const rule = (type: string, value: number): Json => ({ type, value, periodSeconds: 15 });

/** What a `behavior` of an autoscaler leaves open. */
function scaling(behavior: Json): void {
  fill((behavior.scaleUp ??= {}), {
    stabilizationWindowSeconds: 0,
    selectPolicy: "Max",
    policies: [rule("Pods", 4), rule("Percent", 100)],
  });
  fill((behavior.scaleDown ??= {}), { selectPolicy: "Max", policies: [rule("Percent", 100)] });
}

function hooks(o: Json): void {
  for (const hook of o.webhooks ?? []) {
    fill(hook, {
      failurePolicy: "Fail",
      matchPolicy: "Equivalent",
      namespaceSelector: {},
      objectSelector: {},
      timeoutSeconds: 10,
      ...(o.kind === "MutatingWebhookConfiguration" && { reinvocationPolicy: "Never" }),
    });
    if (hook.clientConfig?.service) hook.clientConfig.service.port ??= 443;
    for (const r of hook.rules ?? []) r.scope ??= "*";
  }
}

function subjects(o: Json): void {
  o.roleRef.apiGroup ??= "rbac.authorization.k8s.io";
  for (const s of o.subjects ?? [])
    if (s.kind !== "ServiceAccount") s.apiGroup ??= "rbac.authorization.k8s.io";
}

/** UTF-8 to base64 and back. */
export const encode = (text: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)));
export function decode(base64: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
  } catch {
    return base64;
  }
}

/** A copy with everything filled in. `old`: the object it replaces. */
export function withDefaults(object: Manifest, old?: Manifest): Manifest {
  const made: Json = clone(object);
  BY_KIND[made.kind]?.(made);
  if (old && made.spec && old["spec"]) {
    // Fields that the cluster has set, and that a manifest from a file does not know.
    if (made.kind === "PersistentVolumeClaim")
      fill(made.spec, pick(old["spec"], ["volumeName", "storageClassName"]));
    if (made.kind === "Service" && made.spec.type !== "ExternalName") {
      fill(made.spec, pick(old["spec"], ["clusterIP", "clusterIPs"]));
      for (const p of made.spec.ports ?? [])
        if (made.spec.type !== "ClusterIP")
          p.nodePort ??= old["spec"].ports?.find((q: Json) => q.port === p.port)?.nodePort;
    }
    if (made.kind === "Job") fill(made.spec, pick(old["spec"], ["selector"]));
  }
  return made;
}
const pick = (from: Json, names: string[]): Json =>
  Object.fromEntries(names.filter((n) => from[n] !== undefined).map((n) => [n, from[n]]));
