import { type Cluster, START } from "@vektor/cluster";
import type { Faults } from "./workloads";

const restart = (c: Cluster, ...names: string[]): void => {
  for (const pod of c.list("pod", "console"))
    if (names.some((n) => pod.metadata.name.startsWith(n)))
      c.delete(`console/pod/${pod.metadata.name}`);
};

/** A ConfigMap and a Secret are gone, and whoever needs them has tried again. */
const shelves = (c: Cluster): void => {
  c.delete("console/configmap/console-config");
  c.delete("console/secret/console-secrets");
  restart(c, "console-backend", "mailer");
};

const autoscaler = (name: string, min: number, max: number, measured = true) => ({
  apiVersion: "autoscaling/v2",
  kind: "HorizontalPodAutoscaler",
  metadata: { name, namespace: "console" },
  spec: {
    scaleTargetRef: { apiVersion: "apps/v1", kind: "Deployment", name },
    minReplicas: min,
    maxReplicas: max,
    metrics: measured
      ? [
          {
            type: "Resource",
            resource: { name: "cpu", target: { type: "Utilization", averageUtilization: 50 } },
          },
        ]
      : [],
  },
});

/** One at ease, one at its maximum, one without metrics. */
const dials = (c: Cluster): void => {
  c.apply(autoscaler("console-backend", 1, 8));
  c.apply(autoscaler("console-frontend", 2, 2));
  c.apply(autoscaler("mailer", 1, 4, false));
};

const policy = (name: string, app: string, more: object) => ({
  apiVersion: "networking.k8s.io/v1",
  kind: "NetworkPolicy",
  metadata: { name, namespace: "console" },
  spec: { podSelector: { matchLabels: { app } }, policyTypes: ["Ingress"], ...more },
});

/** Nobody gets to the backend; the database has an orderly rule. */
const gates = (c: Cluster): void => {
  c.apply(policy("deny-backend", "console-backend", {}));
  c.apply(
    policy("db-clients", "accounts-db", {
      ingress: [{ from: [{ podSelector: { matchLabels: { app: "console-backend" } } }] }],
    }),
  );
};

const DEFINITION = {
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: "certificates.cert-manager.io" },
  spec: {
    group: "cert-manager.io",
    scope: "Namespaced",
    names: { plural: "certificates", singular: "certificate", kind: "Certificate" },
    versions: [
      {
        name: "v1",
        served: true,
        storage: true,
        schema: {
          openAPIV3Schema: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
        },
      },
    ],
  },
};

/** Good ones, one that runs out, one that has, one that never came. */
const certificates = (c: Cluster): void => {
  c.apply(DEFINITION);
  const add = (name: string, namespace: string, host: string, days: number | null): void =>
    c.apply({
      apiVersion: "cert-manager.io/v1",
      kind: "Certificate",
      metadata: { name, namespace },
      spec: { secretName: `${name}-tls`, dnsNames: [`${host}.hyperloaf.example`] },
      status: {
        ...(days !== null && {
          notAfter: new Date(START + (c.now + days * 86_400) * 1000).toISOString(),
        }),
        conditions: [{ type: "Ready", status: days === null ? "False" : "True" }],
      },
    });
  add("console", "console", "console", 74);
  add("sso", "platform", "login", 3);
  add("megacorp", "loaf-megacorp", "megacorp", -2);
  add("orbit", "loaf-orbit", "orbit", null);
  add("grafana", "monitoring", "grafana", 40);
};

export const PAPER: Faults = {
  shelves: [shelves, 30],
  dials: [dials, 3],
  gates: [gates, 20],
  certificates: [certificates, 3],
};
