/** Who may do what on a good day. */
import type { Manifest } from "../api";

/** The player's name in RBAC. */
export const PLAYER = "you";

const API = "rbac.authorization.k8s.io";
const READ = ["get", "list", "watch"];

const role = (name: string, rules: object[]): Manifest => ({
  apiVersion: `${API}/v1`,
  kind: "ClusterRole",
  metadata: { name },
  rules,
});
/** In the whole cluster, or in one namespace. */
const bind = (name: string, to: string, subject: object, namespace?: string): Manifest => ({
  apiVersion: `${API}/v1`,
  kind: namespace ? "RoleBinding" : "ClusterRoleBinding",
  metadata: { name, ...(namespace && { namespace }) },
  roleRef: { apiGroup: API, kind: "ClusterRole", name: to },
  subjects: [subject],
});
const player = { apiGroup: API, kind: "User", name: PLAYER };

export const RIGHTS: readonly Manifest[] = [
  role("loaf-operator", [
    {
      apiGroups: ["hyperloaf.example"],
      resources: ["loaves", "loaves/status"],
      verbs: [...READ, "patch", "update"],
    },
    {
      apiGroups: ["", "apps", "batch", "networking.k8s.io"],
      resources: [
        "namespaces",
        "configmaps",
        "secrets",
        "serviceaccounts",
        "services",
        "persistentvolumeclaims",
        "deployments",
        "statefulsets",
        "cronjobs",
        "ingresses",
      ],
      verbs: [...READ, "create", "patch", "update"],
    },
    // With the Loaf goes what was made of it.
    { apiGroups: [""], resources: ["namespaces"], verbs: ["delete"] },
  ]),
  bind("loaf-operator", "loaf-operator", {
    kind: "ServiceAccount",
    name: "loaf-operator",
    namespace: "loaf-system",
  }),
  role("system:auth-delegator", [
    { apiGroups: ["authentication.k8s.io"], resources: ["tokenreviews"], verbs: ["create"] },
    { apiGroups: ["authorization.k8s.io"], resources: ["subjectaccessreviews"], verbs: ["create"] },
  ]),
  bind("vault-server-binding", "system:auth-delegator", {
    kind: "ServiceAccount",
    name: "vault",
    namespace: "platform",
  }),
  role("external-secrets-controller", [
    {
      apiGroups: ["external-secrets.io"],
      resources: ["externalsecrets", "secretstores", "clustersecretstores"],
      verbs: [...READ, "patch", "update"],
    },
    {
      apiGroups: [""],
      resources: ["secrets"],
      verbs: [...READ, "create", "patch", "update", "delete"],
    },
    { apiGroups: [""], resources: ["events"], verbs: [...READ, "create", "patch", "update"] },
    { apiGroups: [""], resources: ["serviceaccounts/token"], verbs: ["create"] },
  ]),
  bind("external-secrets-controller", "external-secrets-controller", {
    kind: "ServiceAccount",
    name: "external-secrets",
    namespace: "platform",
  }),
  // kubeadm's, for admin.conf.
  bind("kubeadm:cluster-admins", "cluster-admin", {
    apiGroup: API,
    kind: "Group",
    name: "kubeadm:cluster-admins",
  }),
  // First day on call: look at everything but secrets, work on the console. The rest is given in a `Talk`.
  role("oncall", [
    { apiGroups: [""], resources: ["nodes", "persistentvolumes", "namespaces"], verbs: READ },
    {
      apiGroups: [
        "storage.k8s.io",
        "scheduling.k8s.io",
        "apiextensions.k8s.io",
        "hyperloaf.example",
        "metrics.k8s.io",
        "networking.k8s.io",
        "external-secrets.io",
        "cert-manager.io",
        "acme.cert-manager.io",
      ],
      resources: ["*"],
      verbs: READ,
    },
    { apiGroups: [API], resources: ["*"], verbs: READ },
  ]),
  bind("oncall", "oncall", player),
  bind("oncall-view", "view", player),
  bind("oncall-edit", "edit", player, "console"),
];
