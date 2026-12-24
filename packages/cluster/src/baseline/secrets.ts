/** External Secrets: its three kinds, the store that is the vault, and what comes out of it. */
import type { Manifest } from "../api";

const GROUP = "external-secrets.io";
const V1 = `${GROUP}/v1`;

const column = (name: string, jsonPath: string, type = "string"): object => ({
  name,
  type,
  jsonPath,
});
const READY = '.status.conditions[?(@.type=="Ready")]';
const AGE = column("AGE", ".metadata.creationTimestamp", "date");

const definition = (
  kind: string,
  plural: string,
  short: string,
  scope: "Namespaced" | "Cluster",
  columns: object[],
): Manifest => ({
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: { name: `${plural}.${GROUP}` },
  spec: {
    group: GROUP,
    scope,
    names: {
      plural,
      singular: kind.toLowerCase(),
      kind,
      listKind: `${kind}List`,
      shortNames: [short],
      categories: ["external-secrets"],
    },
    versions: [
      {
        name: "v1",
        served: true,
        storage: true,
        subresources: { status: {} },
        schema: {
          openAPIV3Schema: { type: "object", "x-kubernetes-preserve-unknown-fields": true },
        },
        additionalPrinterColumns: columns,
      },
    ],
  },
});

const STORE_COLUMNS = [
  AGE,
  column("Status", `${READY}.reason`),
  column("Capabilities", ".status.capabilities"),
  column("Ready", `${READY}.status`),
];

const synced = (namespace: string, name: string): Manifest => ({
  apiVersion: V1,
  kind: "ExternalSecret",
  metadata: { name, namespace },
  spec: {
    refreshInterval: "1h",
    secretStoreRef: { kind: "ClusterSecretStore", name: "vault" },
    target: { name, creationPolicy: "Owner", deletionPolicy: "Retain" },
    dataFrom: [{ extract: { key: `${namespace}/${name}` } }],
  },
});

export const EXTERNAL_SECRETS: readonly Manifest[] = [
  definition("ExternalSecret", "externalsecrets", "es", "Namespaced", [
    column("StoreType", ".spec.secretStoreRef.kind"),
    column("Store", ".spec.secretStoreRef.name"),
    column("Refresh Interval", ".spec.refreshInterval"),
    column("Status", `${READY}.reason`),
    column("Ready", `${READY}.status`),
    column("Last Sync", ".status.refreshTime", "date"),
  ]),
  definition("SecretStore", "secretstores", "ss", "Namespaced", STORE_COLUMNS),
  definition("ClusterSecretStore", "clustersecretstores", "css", "Cluster", STORE_COLUMNS),
  {
    apiVersion: V1,
    kind: "ClusterSecretStore",
    metadata: { name: "vault" },
    spec: {
      provider: {
        vault: {
          server: "http://vault.platform:8200",
          path: "secret",
          version: "v2",
          auth: {
            kubernetes: {
              mountPath: "kubernetes",
              role: "external-secrets",
              serviceAccountRef: { name: "external-secrets", namespace: "platform" },
            },
          },
        },
      },
    },
  },
  synced("console", "console-secrets"),
  synced("platform", "rabbitmq-users"),
  synced("platform", "registry-users"),
];
