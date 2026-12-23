/** The six kinds of cert-manager, with the columns that kubectl prints. */
import type { Manifest } from "../api";
import { ACME_GROUP, GROUP } from "../apps/cert-manager/model";

const column = (name: string, jsonPath: string, more: object = {}): object => ({
  name,
  type: "string",
  jsonPath,
  ...more,
});
const of = (type: string, field: string): string =>
  `.status.conditions[?(@.type == "${type}")].${field}`;
const READY = column("Ready", of("Ready", "status"));
const STATUS = column("Status", of("Ready", "message"), { priority: 1 });
const AGE = column("Age", ".metadata.creationTimestamp", { type: "date" });
const ISSUER = column("Issuer", ".spec.issuerRef.name", { priority: 1 });

function definition(
  group: string,
  kind: string,
  plural: string,
  short: string[],
  columns: object[],
  scope = "Namespaced",
): Manifest {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: `${plural}.${group}` },
    spec: {
      group,
      scope,
      names: {
        plural,
        singular: kind.toLowerCase(),
        kind,
        listKind: `${kind}List`,
        ...(short.length && { shortNames: short }),
        categories: group === ACME_GROUP ? ["cert-manager", "cert-manager-acme"] : ["cert-manager"],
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
  };
}

export const DEFINITIONS: readonly Manifest[] = [
  definition(
    GROUP,
    "Certificate",
    "certificates",
    ["cert", "certs"],
    [READY, column("Secret", ".spec.secretName"), ISSUER, STATUS, AGE],
  ),
  definition(
    GROUP,
    "CertificateRequest",
    "certificaterequests",
    ["cr", "crs"],
    [
      column("Approved", of("Approved", "status")),
      column("Denied", of("Denied", "status")),
      READY,
      column("Issuer", ".spec.issuerRef.name"),
      column("Requester", ".spec.username"),
      STATUS,
      AGE,
    ],
  ),
  definition(GROUP, "Issuer", "issuers", [], [READY, STATUS, AGE]),
  definition(GROUP, "ClusterIssuer", "clusterissuers", [], [READY, STATUS, AGE], "Cluster"),
  definition(
    ACME_GROUP,
    "Order",
    "orders",
    [],
    [
      column("State", ".status.state"),
      ISSUER,
      column("Reason", ".status.reason", { priority: 1 }),
      AGE,
    ],
  ),
  definition(
    ACME_GROUP,
    "Challenge",
    "challenges",
    [],
    [
      column("State", ".status.state"),
      column("Domain", ".spec.dnsName"),
      column("Reason", ".status.reason", { priority: 1 }),
      AGE,
    ],
  ),
];
