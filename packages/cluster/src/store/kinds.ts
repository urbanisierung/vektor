/** The one table of kinds: what the API server serves, how kubectl names and prints it. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";
import { type Column, customColumns } from "../tables/column";
import * as rest from "../tables/rest";
import * as work from "../tables/workloads";

export interface Kind {
  group: string;
  version: string;
  kind: string;
  plural: string;
  /** Lower case. Also the kind in a `Ref`, and the key in the store. */
  singular: string;
  short: readonly string[];
  namespaced: boolean;
  columns: readonly Column[];
  /** "all" for `kubectl get all`. */
  categories: readonly string[];
  subresources: readonly string[];
  /** From a CustomResourceDefinition. */
  custom: boolean;
  /** Below: of custom kinds. The served versions, the preferred one first. */
  versions?: Kind[];
  /** The version that objects are kept in. */
  storage?: string;
  /** The paths of the scale subresource. */
  scale?: { specReplicasPath: string; statusReplicasPath: string; labelSelectorPath?: string };
  /** The warning of a deprecated version. */
  deprecation?: string;
}

type Row = [
  kind: string,
  plural: string,
  short: string,
  columns: readonly Column[],
  more?: { cluster?: true; all?: true; sub?: string },
];

const C = { cluster: true } as const;
const TABLE: Record<string, Row[]> = {
  v1: [
    ["ComponentStatus", "componentstatuses", "cs", rest.COMPONENTSTATUS, C],
    ["ConfigMap", "configmaps", "cm", rest.CONFIGMAP],
    ["Endpoints", "endpoints", "ep", rest.ENDPOINTS],
    ["Event", "events", "ev", rest.EVENT],
    ["LimitRange", "limitranges", "limits", rest.CREATED_AT],
    ["Namespace", "namespaces", "ns", rest.NAMESPACE, { ...C, sub: "finalize,status" }],
    ["Node", "nodes", "no", rest.NODE, { ...C, sub: "status" }],
    ["PersistentVolumeClaim", "persistentvolumeclaims", "pvc", rest.PVC, { sub: "status" }],
    ["PersistentVolume", "persistentvolumes", "pv", rest.PV, { ...C, sub: "status" }],
    [
      "Pod",
      "pods",
      "po",
      work.POD,
      { all: true, sub: "attach,ephemeralcontainers,eviction,exec,log,portforward,status" },
    ],
    ["ResourceQuota", "resourcequotas", "quota", rest.QUOTA, { sub: "status" }],
    ["Secret", "secrets", "", rest.SECRET],
    ["ServiceAccount", "serviceaccounts", "sa", rest.SERVICEACCOUNT, { sub: "token" }],
    ["Service", "services", "svc", rest.SERVICE, { all: true, sub: "status" }],
  ],
  "admissionregistration.k8s.io/v1": [
    ["MutatingWebhookConfiguration", "mutatingwebhookconfigurations", "", rest.WEBHOOK, C],
    ["ValidatingWebhookConfiguration", "validatingwebhookconfigurations", "", rest.WEBHOOK, C],
  ],
  "apiextensions.k8s.io/v1": [
    ["CustomResourceDefinition", "customresourcedefinitions", "crd,crds", rest.CREATED_AT, C],
  ],
  "apiregistration.k8s.io/v1": [["APIService", "apiservices", "", rest.APISERVICE, C]],
  "apps/v1": [
    ["ControllerRevision", "controllerrevisions", "", work.REVISION],
    ["DaemonSet", "daemonsets", "ds", work.DAEMONSET, { all: true, sub: "status" }],
    ["Deployment", "deployments", "deploy", work.DEPLOYMENT, { all: true, sub: "scale,status" }],
    ["ReplicaSet", "replicasets", "rs", work.REPLICASET, { all: true, sub: "scale,status" }],
    ["StatefulSet", "statefulsets", "sts", work.STATEFULSET, { all: true, sub: "scale,status" }],
  ],
  "autoscaling/v2": [
    [
      "HorizontalPodAutoscaler",
      "horizontalpodautoscalers",
      "hpa",
      work.HPA,
      { all: true, sub: "status" },
    ],
  ],
  "batch/v1": [
    ["CronJob", "cronjobs", "cj", work.CRONJOB, { all: true, sub: "status" }],
    ["Job", "jobs", "", work.JOB, { all: true, sub: "status" }],
  ],
  "certificates.k8s.io/v1": [
    [
      "CertificateSigningRequest",
      "certificatesigningrequests",
      "csr",
      rest.CREATED_AT,
      { ...C, sub: "approval,status" },
    ],
  ],
  "coordination.k8s.io/v1": [["Lease", "leases", "", rest.LEASE]],
  "discovery.k8s.io/v1": [["EndpointSlice", "endpointslices", "", rest.ENDPOINTSLICE]],
  "networking.k8s.io/v1": [
    ["IngressClass", "ingressclasses", "", rest.INGRESSCLASS, C],
    ["Ingress", "ingresses", "ing", rest.INGRESS, { sub: "status" }],
    ["NetworkPolicy", "networkpolicies", "netpol", rest.NETWORKPOLICY],
  ],
  "policy/v1": [
    ["PodDisruptionBudget", "poddisruptionbudgets", "pdb", work.PDB, { sub: "status" }],
  ],
  "rbac.authorization.k8s.io/v1": [
    ["ClusterRoleBinding", "clusterrolebindings", "", rest.BINDING, C],
    ["ClusterRole", "clusterroles", "", rest.CREATED_AT, C],
    ["RoleBinding", "rolebindings", "", rest.BINDING],
    ["Role", "roles", "", rest.CREATED_AT],
  ],
  "scheduling.k8s.io/v1": [["PriorityClass", "priorityclasses", "pc", rest.PRIORITYCLASS, C]],
  "storage.k8s.io/v1": [["StorageClass", "storageclasses", "sc", rest.STORAGECLASS, C]],
};

const BUILTIN: Kind[] = Object.entries(TABLE).flatMap(([gv, rows]) => {
  const [group, version] = gv.includes("/") ? (gv.split("/") as [string, string]) : ["", gv];
  return rows.map(([kind, plural, short, columns, more = {}]) => ({
    group,
    version,
    kind,
    plural,
    singular: kind.toLowerCase(),
    short: short ? short.split(",") : [],
    namespaced: !more.cluster,
    columns,
    categories: more.all ? ["all"] : [],
    subresources: more.sub?.split(",") ?? [],
    custom: false,
  }));
});

export const apiVersion = (k: Kind): string => (k.group ? `${k.group}/${k.version}` : k.version);
/** "pods", "deployments.apps": the resource in messages. */
export const resource = (k: Kind): string => (k.group ? `${k.plural}.${k.group}` : k.plural);

export class Kinds {
  private readonly bySingular = new Map<string, Kind>();
  private readonly byPath = new Map<string, Kind>();
  private readonly byKind = new Map<string, Kind>();
  /** Rises when a CustomResourceDefinition comes or goes. */
  generation = 0;

  constructor() {
    for (const kind of BUILTIN) this.add(kind);
  }

  all(): Kind[] {
    return [...this.bySingular.values()];
  }

  /** For the kind of a `Ref`. */
  named(singular: string): Kind | undefined {
    return this.bySingular.get(singular);
  }
  /** `apps/v1`, `deployments`. */
  served(gv: string, plural: string): Kind | undefined {
    return this.byPath.get(`${gv}/${plural}`);
  }
  of(object: Pick<Manifest, "apiVersion" | "kind">): Kind | undefined {
    return this.byKind.get(`${object.apiVersion}/${object.kind}`);
  }

  add(kind: Kind): void {
    const old = this.bySingular.get(kind.singular);
    if (old) this.remove(old);
    this.bySingular.set(kind.singular, kind);
    this.byKind.set(`${apiVersion(kind)}/${kind.kind}`, kind);
    for (const v of kind.versions ?? [kind]) {
      this.byPath.set(`${apiVersion(v)}/${v.plural}`, v);
      this.byKind.set(`${apiVersion(v)}/${v.kind}`, v);
    }
    this.generation++;
  }

  remove(kind: Kind): void {
    const known = this.bySingular.get(kind.singular) ?? kind;
    this.bySingular.delete(known.singular);
    for (const v of [known, ...(known.versions ?? [])]) {
      this.byPath.delete(`${apiVersion(v)}/${v.plural}`);
      this.byKind.delete(`${apiVersion(v)}/${v.kind}`);
    }
    this.generation++;
  }
}

const rank = (v: string): number[] => {
  const [, major = "0", stage, minor = "0"] = /^v(\d+)(?:(alpha|beta)(\d+))?$/.exec(v) ?? [];
  return [stage === "alpha" ? 0 : stage === "beta" ? 1 : 2, Number(major), Number(minor)];
};

/** GA before beta before alpha, then the higher number: the order of preference. */
export function preference(a: string, b: string): number {
  const [x, y] = [rank(a), rank(b)];
  return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]! || (a < b ? -1 : 1);
}

/** The kind that a CustomResourceDefinition defines: its storage version, with the served ones. */
export function customKind(crd: Manifest): Kind {
  const { group, names, scope, versions } = crd["spec"];
  const of = (version: Json): Kind => ({
    group,
    version: version.name,
    kind: names.kind,
    plural: names.plural,
    singular: names.singular ?? names.kind.toLowerCase(),
    short: names.shortNames ?? [],
    namespaced: scope === "Namespaced",
    columns: customColumns(version.additionalPrinterColumns),
    categories: names.categories ?? [],
    subresources: Object.keys(version.subresources ?? {}),
    custom: true,
  });
  const storage: Json = versions.find((v: Json) => v.storage) ?? versions[0];
  const newer = versions
    .filter((v: Json) => v.served && !v.deprecated)
    .map((v: Json) => v.name)
    .toSorted(preference)[0];
  const served = versions
    .filter((v: Json) => v.served !== false)
    .map((v: Json): Kind => ({
      ...of(v),
      storage: storage.name,
      ...(v.subresources?.scale && { scale: v.subresources.scale }),
      ...(v.deprecated && {
        deprecation:
          v.deprecationWarning ??
          `${group}/${v.name} ${names.kind} is deprecated${newer && preference(newer, v.name) < 0 ? `; use ${group}/${newer} ${names.kind}` : ""}`,
      }),
    }))
    .toSorted((a: Kind, b: Kind) => preference(a.version, b.version));
  const own = served.find((k: Kind) => k.version === storage.name);
  return { ...(own ?? { ...of(storage), storage: storage.name }), versions: served };
}
