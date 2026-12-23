/** The ClusterRoles that every cluster has from its first second. */
import type { Manifest } from "../api";
import type { Json } from "../util/json";

const READ = ["get", "list", "watch"];
const WRITE = ["create", "delete", "deletecollection", "patch", "update"];
const RBAC = "rbac.authorization.k8s.io";

const rule = (apiGroups: string[], resources: string[], verbs: string[]): Json => ({
  apiGroups,
  resources,
  verbs,
});

/** What people of a namespace work with. Secrets and exec are not for everybody. */
const WORK: [group: string, resources: string[]][] = [
  ["", ["configmaps", "persistentvolumeclaims", "pods", "serviceaccounts", "services"]],
  [
    "apps",
    [
      "daemonsets",
      "deployments",
      "deployments/scale",
      "replicasets",
      "replicasets/scale",
      "statefulsets",
      "statefulsets/scale",
    ],
  ],
  ["autoscaling", ["horizontalpodautoscalers"]],
  ["batch", ["cronjobs", "jobs"]],
  ["networking.k8s.io", ["ingresses", "networkpolicies"]],
  ["policy", ["poddisruptionbudgets"]],
];
const VIEW = [
  ...WORK.map(([group, resources]) => rule([group], resources, READ)),
  rule(
    [""],
    ["endpoints", "events", "limitranges", "namespaces", "pods/log", "resourcequotas"],
    READ,
  ),
  rule(["apps"], ["controllerrevisions"], READ),
  rule(["discovery.k8s.io"], ["endpointslices"], READ),
  rule(["metrics.k8s.io"], ["nodes", "pods"], READ),
];
const EDIT = [
  ...VIEW,
  ...WORK.map(([group, resources]) => rule([group], resources, WRITE)),
  rule([""], ["secrets"], [...READ, ...WRITE]),
  rule([""], ["pods/exec", "pods/portforward", "pods/attach"], ["get", ...WRITE]),
  rule([""], ["pods/eviction", "serviceaccounts/token"], ["create"]),
  rule(["coordination.k8s.io"], ["leases"], [...READ, ...WRITE]),
];
const ADMIN = [...EDIT, rule([RBAC], ["roles", "rolebindings"], [...READ, ...WRITE])];

const role = (name: string, rules: Json[]): Manifest => ({
  apiVersion: `${RBAC}/v1`,
  kind: "ClusterRole",
  metadata: { name, labels: { "kubernetes.io/bootstrapping": "rbac-defaults" } },
  rules,
});
const binding = (name: string, roleName: string, subject: Json): Manifest => ({
  apiVersion: `${RBAC}/v1`,
  kind: "ClusterRoleBinding",
  metadata: { name, labels: { "kubernetes.io/bootstrapping": "rbac-defaults" } },
  roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: roleName },
  subjects: [subject],
});
const group = (name: string): Json => ({ apiGroup: RBAC, kind: "Group", name });

export const ADMINS = "system:masters";

export const BOOTSTRAP_RBAC: readonly Manifest[] = [
  role("cluster-admin", [rule(["*"], ["*"], ["*"]), { nonResourceURLs: ["*"], verbs: ["*"] }]),
  role("admin", ADMIN),
  role("edit", EDIT),
  role("view", VIEW),
  role("system:basic-user", [
    rule(
      ["authorization.k8s.io"],
      ["selfsubjectaccessreviews", "selfsubjectrulesreviews"],
      ["create"],
    ),
    rule(["authentication.k8s.io"], ["selfsubjectreviews"], ["create"]),
  ]),
  role("system:discovery", [
    {
      nonResourceURLs: [
        "/api",
        "/api/*",
        "/apis",
        "/apis/*",
        "/healthz",
        "/livez",
        "/openapi",
        "/openapi/*",
        "/readyz",
        "/version",
        "/version/",
      ],
      verbs: ["get"],
    },
  ]),
  binding("cluster-admin", "cluster-admin", group(ADMINS)),
  binding("system:basic-user", "system:basic-user", group("system:authenticated")),
  binding("system:discovery", "system:discovery", group("system:authenticated")),
];
