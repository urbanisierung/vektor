/** The groups of the API server itself, and metrics.k8s.io, which metrics-server serves. */
import type { Manifest } from "../api";

const LOCAL = [
  "v1",
  "v1.admissionregistration.k8s.io",
  "v1.apiextensions.k8s.io",
  "v1.apps",
  "v1.authentication.k8s.io",
  "v1.authorization.k8s.io",
  "v2.autoscaling",
  "v1.batch",
  "v1.coordination.k8s.io",
  "v1.discovery.k8s.io",
  "v1.networking.k8s.io",
  "v1.policy",
  "v1.rbac.authorization.k8s.io",
  "v1.scheduling.k8s.io",
  "v1.storage.k8s.io",
];

const service = (name: string, spec: object, status?: object): Manifest => {
  const [version, ...group] = name.split(".");
  return {
    apiVersion: "apiregistration.k8s.io/v1",
    kind: "APIService",
    metadata: { name },
    spec: {
      group: group.join("."),
      version: version!,
      groupPriorityMinimum: 100,
      versionPriority: 100,
      ...spec,
    },
    ...(status && { status }),
  };
};

export const API_SERVICES: readonly Manifest[] = [
  ...LOCAL.map((name) =>
    service(
      name,
      {},
      {
        conditions: [
          {
            type: "Available",
            status: "True",
            reason: "Local",
            message: "Local APIServices are always available",
            lastTransitionTime: "2026-01-05T09:00:00Z",
          },
        ],
      },
    ),
  ),
  service("v1beta1.metrics.k8s.io", {
    service: { name: "metrics-server", namespace: "kube-system", port: 4443 },
    insecureSkipTLSVerify: true,
  }),
];
