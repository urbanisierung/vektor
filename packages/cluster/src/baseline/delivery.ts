/**
 * Argo CD, as installed: the server, the repo-server, redis and the application controller, with a
 * few applications of the platform. They sync by hand only: incidents repair these objects by hand.
 */
import type { Manifest } from "../api";
import { revisionOf, TRACKING, trackingId } from "../apps/argocd/source";
import { iso } from "../util/time";
import { Space } from "./build";

const GROUP = "argoproj.io";
const IMAGE = "quay.io/argoproj/argocd:v3.3.0";
const REPO = "https://git.hyperloaf.example/platform/deployments.git";
const CLUSTER = "https://kubernetes.default.svc";

const server = new Space("argocd", { team: "platform" })
  .deployment("argocd-server", { image: IMAGE, port: 8080, ready: "/healthz" })
  .deployment("argocd-repo-server", { image: IMAGE, port: 8081 });

const controller = new Space("argocd")
  .deployment("argocd-redis", {
    image: "public.ecr.aws/docker/library/redis:8.2.3-alpine",
    port: 6379,
  })
  .account("argocd-application-controller")
  .stateful("argocd-application-controller", {
    image: IMAGE,
    port: 8082,
    account: "argocd-application-controller",
  });

/** Nobody calls the controller: it has no Service. */
const running = controller.manifests.filter(
  (m) => m.kind !== "Service" || m.metadata.name !== "argocd-application-controller",
);

export const DELIVERY = server.manifests;

const RBAC = "rbac.authorization.k8s.io";
const rights: Manifest[] = [
  {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRole",
    metadata: { name: "argocd-application-controller" },
    rules: [{ apiGroups: ["*"], resources: ["*"], verbs: ["*"] }],
  },
  {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRoleBinding",
    metadata: { name: "argocd-application-controller" },
    roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: "argocd-application-controller" },
    subjects: [
      { kind: "ServiceAccount", name: "argocd-application-controller", namespace: "argocd" },
    ],
  },
];

const definition = (
  kind: string,
  plural: string,
  shortNames: string[],
  columns: [name: string, jsonPath: string, priority?: number][],
): Manifest => ({
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: `${plural}.${GROUP}` },
  spec: {
    group: GROUP,
    scope: "Namespaced",
    names: { plural, singular: kind.toLowerCase(), kind, listKind: `${kind}List`, shortNames },
    versions: [
      {
        name: "v1alpha1",
        served: true,
        storage: true,
        schema: {
          openAPIV3Schema: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
        },
        additionalPrinterColumns: columns.map(([name, jsonPath, priority]) => ({
          name,
          type: "string",
          jsonPath,
          ...(priority && { priority }),
        })),
      },
    ],
  },
});

const definitions = [
  definition(
    "Application",
    "applications",
    ["app", "apps"],
    [
      ["Sync Status", ".status.sync.status"],
      ["Health Status", ".status.health.status"],
      ["Revision", ".status.sync.revision", 10],
      ["Project", ".spec.project", 10],
    ],
  ),
  definition("AppProject", "appprojects", ["appproj", "appprojs"], []),
];

const project: Manifest = {
  apiVersion: `${GROUP}/v1alpha1`,
  kind: "AppProject",
  metadata: { name: "default", namespace: "argocd" },
  spec: {
    sourceRepos: ["*"],
    destinations: [{ namespace: "*", server: "*" }],
    clusterResourceWhitelist: [{ group: "*", kind: "*" }],
  },
};

const HEALTHY = ["Deployment", "StatefulSet", "DaemonSet", "Service", "Ingress"];

/** Synced and healthy, as the controller left it some weeks ago. */
function application(name: string, namespace: string, objects: readonly Manifest[]): Manifest {
  const source = { repoURL: REPO, path: `apps/${name}`, targetRevision: "main" };
  const destination = { server: CLUSTER, namespace };
  const revision = revisionOf(source);
  const deployedAt = iso(-23 * 86_400);
  const initiatedBy = { username: "admin" };
  const resources = objects.map((o) => {
    o.metadata.annotations = { ...o.metadata.annotations, [TRACKING]: trackingId(name, o) };
    const [group, version] = o.apiVersion.includes("/") ? o.apiVersion.split("/") : ["", "v1"];
    return {
      ...(group && { group }),
      version,
      kind: o.kind,
      namespace,
      name: o.metadata.name,
      status: "Synced",
      ...(HEALTHY.includes(o.kind) && { health: { status: "Healthy" } }),
    };
  });
  return {
    apiVersion: `${GROUP}/v1alpha1`,
    kind: "Application",
    metadata: { name, namespace: "argocd" },
    spec: { project: "default", source, destination },
    status: {
      sync: { status: "Synced", revision, comparedTo: { source, destination } },
      health: { status: "Healthy" },
      resources,
      operationState: {
        operation: { initiatedBy, sync: { revision } },
        phase: "Succeeded",
        message: "successfully synced (all tasks run)",
        startedAt: deployedAt,
        finishedAt: deployedAt,
        syncResult: { revision, source },
      },
      history: [{ revision, deployStartedAt: deployedAt, deployedAt, id: 0, source, initiatedBy }],
      sourceType: "Helm",
    },
  };
}

/** `written`: the workloads that the applications look after; they get their tracking ids. */
export function applications(written: readonly Manifest[]): Manifest[] {
  const of = (namespace: string, name?: string): Manifest[] =>
    written.filter(
      (m) =>
        m.metadata.namespace === namespace &&
        m.kind !== "Secret" &&
        (!name || m.metadata.labels?.["app"] === name),
    );
  return [
    // Without the Namespace, which is there already.
    ...running.slice(1),
    ...rights,
    ...definitions,
    project,
    ...["console-frontend", "console-backend", "mailer"].map((name) =>
      application(
        name,
        "console",
        of("console", name).filter((m) => m.kind !== "ServiceAccount"),
      ),
    ),
    application("monitoring", "monitoring", of("monitoring")),
  ];
}
