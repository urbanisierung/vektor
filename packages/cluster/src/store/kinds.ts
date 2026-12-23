/** The one table of kinds: what the API server serves, how kubectl names and prints it. */
import type { Manifest } from "../api";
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
    this.bySingular.set(kind.singular, kind);
    this.byPath.set(`${apiVersion(kind)}/${kind.plural}`, kind);
    this.byKind.set(`${apiVersion(kind)}/${kind.kind}`, kind);
    this.generation++;
  }

  remove(kind: Kind): void {
    this.bySingular.delete(kind.singular);
    this.byPath.delete(`${apiVersion(kind)}/${kind.plural}`);
    this.byKind.delete(`${apiVersion(kind)}/${kind.kind}`);
    this.generation++;
  }
}

/** The kind that a CustomResourceDefinition defines: its storage version. */
export function customKind(crd: Manifest): Kind {
  const { group, names, scope, versions } = crd["spec"];
  const version = versions.find((v: { storage: boolean }) => v.storage) ?? versions[0];
  return {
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
  };
}
