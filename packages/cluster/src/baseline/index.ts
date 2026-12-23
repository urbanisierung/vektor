/**
 * The cluster on a good day: Hyperloaf GmbH, "Toast as a Service". Every incident starts here.
 *
 *   internet > ingress-nginx > console-frontend > console-backend > accounts-db, redis, sso, rabbitmq
 *                                                                 > Loaf objects > loaf-operator
 *   rabbitmq > billing-worker > accounts-db;  rabbitmq > mailer
 *   toasters > ingress-nginx > <customer>/toaster-gateway > toast-engine > db;  archiver: engine > db
 *   vault > external-secrets > Secrets of all of them
 */
import type { Manifest } from "../api";
import { REGISTRY_PASSWORD, Space } from "./build";
import { certificatePem } from "../shell/programs/pem";
import { applications, DELIVERY } from "./delivery";
import { loafDefinition } from "./loaf";
import { OBSERVING } from "./observing";
import { API_SERVICES } from "./apiservices";
import { certificateObjects } from "./certificates";
import { RIGHTS } from "./rights";
import { EXTERNAL_SECRETS } from "./secrets";

export { PLAYER } from "./rights";

export const DOMAIN = "hyperloaf.example";
export const REGISTRY = "registry.hyperloaf.example";
const own = (name: string, tag: string): string => `${REGISTRY}/hyperloaf/${name}:${tag}`;

/** Each has a cluster of their own, in a namespace of their own, made from a Loaf by the operator. */
export const CUSTOMERS = {
  /** The smallest customer, and the one that everybody is afraid of. One toaster. Calls by phone. */
  "loaf-grandma": { plan: "crumb", engines: 1, version: "3.4.1" },
  /** 40,000 toasters, 11 lawyers. */
  "loaf-megacorp": { plan: "baguette", engines: 3, version: "3.4.1" },
  /** Toast on the space station. Ping is 600 ms. */
  "loaf-orbit": { plan: "sourdough", engines: 3, version: "3.3.9" },
} as const;

const consoleApp = new Space("console", { team: "console" })
  .config("console-config", {
    REDIS_HOST: "redis.platform",
    QUEUE_HOST: "rabbitmq.platform",
    SSO_URL: "http://sso.platform:8080",
    LOG_LEVEL: "info",
    FEATURE_DARK_TOAST: "false",
  })
  .secret("console-secrets", {
    DB_USER: "console",
    DB_PASSWORD: "butter-side-up",
    QUEUE_PASSWORD: "crumbs",
  })
  .secret("accounts-db-admin", { POSTGRES_PASSWORD: "never-toast-this" })
  .account("console-backend")
  .deployment("console-frontend", {
    image: own("console-frontend", "5.12.0"),
    replicas: 2,
    port: 8080,
    env: { BACKEND_URL: "http://console-backend:8080" },
    ready: "/healthz",
    live: "/healthz",
  })
  .deployment("console-backend", {
    image: own("console-backend", "5.12.0"),
    replicas: 3,
    port: 8080,
    account: "console-backend",
    env: {
      DB_HOST: "accounts-db",
      DB_USER: "secret/DB_USER@console-secrets",
      DB_PASSWORD: "secret/DB_PASSWORD@console-secrets",
      REDIS_HOST: "config/REDIS_HOST@console-config",
      QUEUE_HOST: "config/QUEUE_HOST@console-config",
      QUEUE_PASSWORD: "secret/QUEUE_PASSWORD@console-secrets",
      SSO_URL: "config/SSO_URL@console-config",
      LOG_LEVEL: "config/LOG_LEVEL@console-config",
    },
    memory: "256Mi",
    ready: "/ready",
    live: "/healthz",
  })
  .stateful("accounts-db", {
    image: "docker.io/library/postgres:18.1",
    port: 5432,
    env: {
      POSTGRES_DB: "accounts",
      POSTGRES_PASSWORD: "secret/POSTGRES_PASSWORD@accounts-db-admin",
    },
    mounts: { "/var/lib/postgresql/data": "volume/20Gi" },
    memory: "512Mi",
    ready: "tcp",
  })
  .deployment("billing-worker", {
    image: own("billing-worker", "2.8.3"),
    replicas: 2,
    env: {
      QUEUE_HOST: "config/QUEUE_HOST@console-config",
      QUEUE_PASSWORD: "secret/QUEUE_PASSWORD@console-secrets",
      QUEUE: "invoices",
      DB_HOST: "accounts-db",
      DB_USER: "secret/DB_USER@console-secrets",
      DB_PASSWORD: "secret/DB_PASSWORD@console-secrets",
    },
  })
  .deployment("mailer", {
    image: own("mailer", "1.19.7"),
    env: {
      QUEUE_HOST: "config/QUEUE_HOST@console-config",
      QUEUE_PASSWORD: "secret/QUEUE_PASSWORD@console-secrets",
      QUEUE: "mails",
    },
  })
  .cron("invoice-run", "0 6 * * *", {
    image: own("invoice-run", "2.8.3"),
    env: { DB_HOST: "accounts-db", QUEUE_HOST: "config/QUEUE_HOST@console-config" },
  })
  .ingress("console", `console.${DOMAIN}`, "console-frontend", 8080)
  .pulls();

/** Signed by the company's own authority, or that authority itself. */
function certificate(subject: string): string {
  return certificatePem({
    subject: `CN=${subject}`,
    issuer: "CN=Hyperloaf Internal CA",
    serial: "01:70:A5:7E:D0",
    notBefore: "2026-01-05T09:00:00Z",
    notAfter: subject.includes(" ") ? "2035-12-13T00:00:00Z" : "2027-01-05T09:00:00Z",
    dnsNames: [subject],
  });
}

const hook = (name: string, path: string, more: object): object => ({
  name,
  admissionReviewVersions: ["v1"],
  clientConfig: {
    service: { name: "loaf-operator", namespace: "loaf-system", port: 9443, path },
    caBundle: btoa(certificate("Hyperloaf Internal CA")),
  },
  failurePolicy: "Fail",
  // Who lets go of a Loaf must not need the operator for it.
  matchConditions: [{ name: "alive", expression: "!has(object.metadata.deletionTimestamp)" }],
  sideEffects: "None",
  rules: [
    {
      apiGroups: [DOMAIN],
      apiVersions: ["v1"],
      operations: ["CREATE", "UPDATE"],
      resources: ["loaves"],
    },
  ],
  ...more,
});

const operator = new Space("loaf-system", { team: "platform" })
  .account("loaf-operator")
  .config("loaf-operator-config", { DEFAULT_VERSION: "3.4.1", RECONCILE_SECONDS: "10" })
  .deployment("loaf-operator", {
    image: own("loaf-operator", "0.31.0"),
    port: 9443,
    account: "loaf-operator",
    mounts: {
      "/etc/loaf": "config/loaf-operator-config",
      "/etc/webhook/certs": "secret/loaf-webhook-tls",
    },
    ready: "/readyz",
    live: "/healthz",
  })
  .pulls();

/** What the operator makes of a Loaf. The baseline contains it, so the cluster is up at second 0. */
export function customer(name: string, engines: number, version: string): Space {
  return new Space(name, { "hyperloaf.example/customer": name.slice("loaf-".length) })
    .config("engine-config", { BROWNING_DEFAULT: "4", MAX_CONCURRENT_SLICES: "128", DB_HOST: "db" })
    .secret("db-credentials", { username: "engine", password: `${name}-jam` })
    .stateful("toast-engine", {
      image: own("toast-engine", version),
      replicas: engines,
      port: 26500,
      env: {
        DB_HOST: "config/DB_HOST@engine-config",
        DB_USER: "secret/username@db-credentials",
        DB_PASSWORD: "secret/password@db-credentials",
      },
      mounts: { "/etc/engine": "config/engine-config", "/data": "volume/10Gi" },
      cpu: "250m",
      memory: "512Mi",
      ready: "/ready",
      live: "/healthz",
    })
    .stateful("db", {
      image: "docker.io/library/postgres:18.1",
      port: 5432,
      env: { POSTGRES_DB: "toast", POSTGRES_PASSWORD: "secret/password@db-credentials" },
      mounts: { "/var/lib/postgresql/data": "volume/50Gi" },
      memory: "512Mi",
      ready: "tcp",
    })
    .deployment("toaster-gateway", {
      image: own("toaster-gateway", "1.44.0"),
      replicas: Math.min(engines, 2),
      port: 8080,
      env: { ENGINE_URL: "http://toast-engine:26500" },
      ready: "/ready",
      live: "/healthz",
    })
    .deployment("archiver", {
      image: own("archiver", "1.7.2"),
      env: {
        ENGINE_URL: "http://toast-engine:26500",
        DB_HOST: "db",
        DB_USER: "secret/username@db-credentials",
        DB_PASSWORD: "secret/password@db-credentials",
      },
    })
    .cron("db-backup", "0 3 * * *", {
      image: own("db-backup", "1.2.0"),
      env: { DB_HOST: "db", PGPASSWORD: "secret/password@db-credentials" },
      mounts: { "/backup": "claim/backup" },
    })
    .add("v1", "PersistentVolumeClaim", "backup", {
      spec: {
        accessModes: ["ReadWriteOnce"],
        storageClassName: "slow",
        resources: { requests: { storage: "100Gi" } },
      },
    })
    .ingress("toasters", `${name.slice("loaf-".length)}.${DOMAIN}`, "toaster-gateway", 8080)
    .pulls();
}

const platform = new Space("platform", { team: "platform" })
  .stateful("redis", {
    image: "docker.io/library/redis:8.4.0",
    port: 6379,
    args: ["--maxmemory", "200mb", "--maxmemory-policy", "allkeys-lru"],
    memory: "256Mi",
    ready: "tcp",
  })
  .secret("rabbitmq-users", { console: "crumbs", admin: "guest-but-longer" })
  .stateful("rabbitmq", {
    image: "docker.io/library/rabbitmq:4.2.2",
    port: 5672,
    mounts: { "/var/lib/rabbitmq": "volume/10Gi", "/etc/rabbitmq/users": "secret/rabbitmq-users" },
    memory: "512Mi",
    ready: "tcp",
  })
  .account("vault")
  .stateful("vault", {
    image: "docker.io/hashicorp/vault:1.21.2",
    port: 8200,
    account: "vault",
    mounts: { "/vault/data": "volume/5Gi" },
    ready: "/v1/sys/health",
  })
  .account("external-secrets")
  .deployment("external-secrets", {
    image: "ghcr.io/external-secrets/external-secrets:v1.2.0",
    account: "external-secrets",
  })
  .deployment("sso", {
    image: "quay.io/keycloak/keycloak:26.5.0",
    replicas: 2,
    port: 8080,
    memory: "512Mi",
    mounts: { "/opt/keycloak/data/import": "secret/sso-clients" },
    ready: "/health/ready",
  })
  .secret("registry-users", { robot: REGISTRY_PASSWORD })
  .stateful("registry", {
    image: "docker.io/library/registry:3.0.0",
    port: 5000,
    mounts: { "/var/lib/registry": "volume/200Gi", "/auth": "secret/registry-users" },
    ready: "/",
  })
  .ingress("sso", `login.${DOMAIN}`, "sso", 8080);
// A sealed vault is not ready, and one still has to reach it to open it.
platform.manifests.find((m) => m.kind === "Service" && m.metadata.name === "vault")!["spec"][
  "publishNotReadyAddresses"
] = true;

const monitoring = new Space("monitoring", { team: "sre" })
  .stateful("prometheus", {
    image: "quay.io/prometheus/prometheus:v3.9.0",
    port: 9090,
    account: "prometheus",
    mounts: {
      "/prometheus": "volume/50Gi",
      "/etc/prometheus": "config/prometheus-config",
      "/etc/prometheus/rules": "config/prometheus-rules",
    },
    memory: "1Gi",
    ready: "/-/ready",
  })
  .deployment("alertmanager", {
    image: "quay.io/prometheus/alertmanager:v0.31.0",
    port: 9093,
    mounts: { "/etc/alertmanager": "config/alertmanager-config" },
    ready: "/-/ready",
  })
  .deployment("grafana", {
    image: "docker.io/grafana/grafana:12.4.0",
    port: 3000,
    ready: "/api/health",
  })
  .stateful("loki", {
    image: "docker.io/grafana/loki:3.7.0",
    port: 3100,
    mounts: { "/loki": "volume/50Gi" },
    ready: "/ready",
  })
  .daemon("node-exporter", {
    image: "quay.io/prometheus/node-exporter:v1.10.2",
    port: 9100,
    everywhere: true,
  })
  .ingress("grafana", `grafana.${DOMAIN}`, "grafana", 3000);

const edge = new Space("ingress-nginx", { team: "platform" }).deployment(
  "ingress-nginx-controller",
  {
    image: "registry.k8s.io/ingress-nginx/controller:v1.15.1",
    replicas: 2,
    port: 443,
    memory: "256Mi",
    ready: "tcp",
  },
);

const certificates = new Space("cert-manager", { team: "platform" })
  .account("cert-manager")
  .deployment("cert-manager", {
    image: "quay.io/jetstack/cert-manager-controller:v1.20.0",
    account: "cert-manager",
  });

/** Nobody knows what it does. It has been running for 1,987 days. Do not touch. */
const legacy = new Space("legacy", { team: "unknown", "do-not": "touch" })
  .deployment("toastmaster-2000", {
    image: own("toastmaster", "final-final-v2"),
    port: 80,
    labels: { owner: "kevin" },
  })
  .config("readme", { "README.txt": "Ask Kevin.\n\n(Kevin left in 2021.)\n" })
  .pulls();

const system = new Space("kube-system")
  .deployment("coredns", {
    image: "registry.k8s.io/coredns/coredns:v1.14.0",
    replicas: 2,
    port: 53,
    noService: true,
    mounts: { "/etc/coredns": "config/coredns" },
    labels: { "k8s-app": "kube-dns" },
    priority: "system-cluster-critical",
  })
  .service("kube-dns", 53, false, { "k8s-app": "kube-dns" })
  .config("coredns", {
    Corefile:
      ".:53 {\n    errors\n    health\n    kubernetes cluster.local in-addr.arpa ip6.arpa\n    forward . /etc/resolv.conf\n    cache 30\n}\n",
  })
  .daemon("kube-proxy", {
    image: "registry.k8s.io/kube-proxy:v1.38.0",
    priority: "system-node-critical",
    everywhere: true,
  })
  .daemon("cni", {
    image: "quay.io/cilium/cilium:v1.19.1",
    priority: "system-node-critical",
    everywhere: true,
  })
  .deployment("metrics-server", {
    image: "registry.k8s.io/metrics-server/metrics-server:v0.8.1",
    port: 4443,
    labels: { "k8s-app": "metrics-server" },
  });

const cluster = (apiVersion: string, kind: string, name: string, rest: object): Manifest => ({
  apiVersion,
  kind,
  metadata: { name },
  ...rest,
});

/** One control plane machine and five workers. "node-5" stands next to the coffee machine. */
export const NODES = ["control-1", "node-1", "node-2", "node-3", "node-4", "node-5"] as const;

const nodes = NODES.map((name) => {
  const control = name.startsWith("control");
  const size = {
    cpu: control ? "4" : "8",
    "ephemeral-storage": "100Gi",
    memory: control ? "8Gi" : "16Gi",
    pods: "110",
  };
  return {
    apiVersion: "v1",
    kind: "Node",
    metadata: {
      name,
      // The day of the founding; node-5 came with the third customer.
      creationTimestamp:
        name === "node-5" ? "2025-06-02T09:41:17Z" : `2024-10-31T16:5${NODES.indexOf(name)}:08Z`,
      labels: {
        "kubernetes.io/hostname": name,
        "topology.kubernetes.io/zone": `eu-${"abc"[NODES.indexOf(name) % 3]}`,
        ...(control && { "node-role.kubernetes.io/control-plane": "" }),
        ...(name === "node-4" && { disk: "ssd" }),
      },
    },
    spec: control
      ? { taints: [{ key: "node-role.kubernetes.io/control-plane", effect: "NoSchedule" }] }
      : {},
    status: { capacity: size, allocatable: size },
  } satisfies Manifest;
});

const ADMISSION = "admissionregistration.k8s.io/v1";
const loafs: Manifest[] = [
  cluster(ADMISSION, "MutatingWebhookConfiguration", "loaf-operator", {
    webhooks: [hook("mutate.loaves.hyperloaf.example", "/mutate-loaf", { timeoutSeconds: 5 })],
  }),
  cluster(ADMISSION, "ValidatingWebhookConfiguration", "loaf-operator", {
    webhooks: [hook("loaves.hyperloaf.example", "/validate-loaf", { timeoutSeconds: 10 })],
  }),
  loafDefinition(DOMAIN, certificate("Hyperloaf Internal CA")),
  ...Object.entries(CUSTOMERS).map(([name, spec]) => ({
    apiVersion: `${DOMAIN}/v1`,
    kind: "Loaf",
    // The operator holds on to it until the customer's namespace is gone.
    metadata: { name, finalizers: [`${DOMAIN}/cleanup`] },
    spec: { ...spec },
  })),
];

const shared: Manifest[] = [
  cluster("storage.k8s.io/v1", "StorageClass", "fast", {
    provisioner: "csi.disk.example",
    reclaimPolicy: "Delete",
    allowVolumeExpansion: true,
    volumeBindingMode: "Immediate",
  }),
  cluster("storage.k8s.io/v1", "StorageClass", "slow", {
    provisioner: "csi.disk.example",
    reclaimPolicy: "Retain",
    allowVolumeExpansion: false,
    volumeBindingMode: "Immediate",
  }),
  cluster("networking.k8s.io/v1", "IngressClass", "nginx", {
    spec: { controller: "k8s.io/ingress-nginx" },
  }),
  cluster("scheduling.k8s.io/v1", "PriorityClass", "system-node-critical", { value: 2000001000 }),
  cluster("scheduling.k8s.io/v1", "PriorityClass", "system-cluster-critical", {
    value: 2000000000,
  }),
];

const MANIFESTS: readonly Manifest[] = [
  ...nodes,
  ...shared,
  ...new Space("default").manifests,
  ...[
    system,
    edge,
    certificates,
    platform,
    consoleApp,
    operator,
    monitoring,
    { manifests: DELIVERY },
    legacy,
  ].flatMap((s) => s.manifests),
  ...loafs,
  ...EXTERNAL_SECRETS,
  ...Object.entries(CUSTOMERS).flatMap(
    ([name, c]) => customer(name, c.engines, c.version).manifests,
  ),
  ...RIGHTS,
  ...API_SERVICES,
  ...applications([...consoleApp.manifests, ...monitoring.manifests]),
  ...OBSERVING,
];

export const BASELINE: readonly Manifest[] = [...MANIFESTS, ...certificateObjects(MANIFESTS)];
