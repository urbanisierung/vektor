/**
 * cert-manager on a good day: its kinds, its rights, the public authority and the company's own,
 * and a certificate for every Ingress and for the webhook, all issued some weeks ago.
 */
import type { Manifest } from "../api";
import {
  ACCOUNT,
  ACME_GROUP,
  encodeRequest,
  GROUP,
  NAMESPACE,
  ownerOf,
  privateKey,
  requestOf,
  sign,
  V1,
} from "../apps/cert-manager/model";
import { renewalOf } from "../apps/cert-manager/policy";
import { COMPANY_CA, PUBLIC_CA } from "../network/tls";
import { DEFINITIONS } from "./certificate-kinds";
import { certificatePem, readCertificate } from "../shell/programs/pem";
import { safeHash } from "../util/random";
import type { Json } from "../util/json";
import { iso, seconds } from "../util/time";

const RBAC = "rbac.authorization.k8s.io";
const VERBS = ["get", "list", "watch", "create", "update", "patch", "delete"];
const rule = (apiGroups: string[], resources: string[], verbs = VERBS): object => ({
  apiGroups,
  resources,
  verbs,
});
const RIGHTS: readonly Manifest[] = [
  {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRole",
    metadata: { name: "cert-manager-controller" },
    rules: [
      rule([GROUP, ACME_GROUP], ["*"]),
      rule([""], ["secrets", "events"]),
      rule(["networking.k8s.io"], ["ingresses"], ["get", "list", "watch"]),
      rule(
        ["admissionregistration.k8s.io"],
        ["validatingwebhookconfigurations", "mutatingwebhookconfigurations"],
      ),
      rule(["apiextensions.k8s.io"], ["customresourcedefinitions"]),
    ],
  },
  {
    apiVersion: `${RBAC}/v1`,
    kind: "ClusterRoleBinding",
    metadata: { name: "cert-manager-controller" },
    roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: "cert-manager-controller" },
    subjects: [{ kind: "ServiceAccount", name: "cert-manager", namespace: NAMESPACE }],
  },
];

/** A Friday evening, five weeks ago; each a little after the one before. */
const ISSUED = seconds("2026-02-06T18:00:00Z");
const APART = 1200;
const YEARS = 10 * 365 * 24 * 3600;

const uid = (text: string): string =>
  `${safeHash(`${text}a`, 8)}-${safeHash(`${text}b`, 4)}-4c1e-9a3f-${safeHash(`${text}c`, 12)}`;

const at = (object: Manifest, time: number): Manifest => ({
  ...object,
  metadata: {
    ...object.metadata,
    uid: uid(`${object.kind}/${object.metadata.namespace}/${object.metadata.name}`),
    creationTimestamp: iso(time),
  },
});

const condition = (type: string, reason: string, message: string, time: number): object => ({
  type,
  status: "True",
  reason,
  message,
  lastTransitionTime: iso(time),
  observedGeneration: 1,
});

const CA_PEM = certificatePem({
  subject: COMPANY_CA,
  issuer: COMPANY_CA,
  serial: "01:00:00:00:00:00:00:01",
  notBefore: "2025-12-13T00:00:00Z",
  notAfter: iso(YEARS),
  dnsNames: [],
});

const secret = (
  namespace: string,
  name: string,
  data: Record<string, string>,
  type: string,
  more: object = {},
): Manifest => ({
  apiVersion: "v1",
  kind: "Secret",
  metadata: { name, namespace, ...more },
  type,
  data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, btoa(v)])),
});

const ACME_SERVER = "https://acme-v02.api.letsencrypt.org/directory";

const ready = (reason: string, message: string): object => ({
  conditions: [condition("Ready", reason, message, ISSUED - APART)],
});

const ISSUERS: readonly Manifest[] = [
  secret(NAMESPACE, "letsencrypt-account-key", { "tls.key": privateKey("letsencrypt") }, "Opaque"),
  secret(
    NAMESPACE,
    "hyperloaf-ca",
    { "tls.crt": CA_PEM, "tls.key": privateKey("hyperloaf-ca"), "ca.crt": CA_PEM },
    "kubernetes.io/tls",
  ),
  at(
    {
      apiVersion: V1,
      kind: "ClusterIssuer",
      metadata: { name: "letsencrypt" },
      spec: {
        acme: {
          server: ACME_SERVER,
          email: "platform@hyperloaf.example",
          privateKeySecretRef: { name: "letsencrypt-account-key" },
          solvers: [{ http01: { ingress: { ingressClassName: "nginx" } } }],
        },
      },
      status: {
        acme: {
          uri: `${ACME_SERVER.replace("/directory", "")}/acct/2718281`,
          lastRegisteredEmail: "platform@hyperloaf.example",
        },
        ...ready("ACMEAccountRegistered", "The ACME account was registered with the ACME server"),
      },
    },
    ISSUED - APART,
  ),
  at(
    {
      apiVersion: V1,
      kind: "ClusterIssuer",
      metadata: { name: "hyperloaf-ca" },
      spec: { ca: { secretName: "hyperloaf-ca" } },
      status: ready("KeyPairVerified", "Signing CA verified"),
    },
    ISSUED - APART,
  ),
];

/** The Certificate, its last request and order, and the Secret. */
function issued(
  namespace: string,
  name: string,
  dnsNames: string[],
  issuer: string,
  n: number,
): Manifest[] {
  const time = ISSUED + n * APART;
  const own = issuer !== "letsencrypt";
  const issuerRef = { group: GROUP, kind: "ClusterIssuer", name: issuer };
  const spec = { secretName: name, dnsNames, duration: "2160h", renewBefore: "360h", issuerRef };
  const certificate = at(
    { apiVersion: V1, kind: "Certificate", metadata: { name, namespace }, spec },
    time,
  );
  const request = encodeRequest(requestOf(spec));
  const pem = sign(
    requestOf(spec),
    { issuer: own ? COMPANY_CA : PUBLIC_CA },
    `${namespace}/${name}`,
    time,
  );
  const { notBefore, notAfter } = readCertificate(pem)!;
  certificate["status"] = {
    conditions: [
      condition("Ready", "Ready", "Certificate is up to date and has not expired", time),
    ],
    notBefore,
    notAfter,
    renewalTime: iso(renewalOf(certificate, notBefore, notAfter)),
    revision: 1,
  };
  const notes = {
    "cert-manager.io/certificate-name": name,
    "cert-manager.io/certificate-revision": "1",
  };
  const cr = at(
    {
      apiVersion: V1,
      kind: "CertificateRequest",
      metadata: {
        name: `${name}-1`,
        namespace,
        annotations: notes,
        ownerReferences: [ownerOf(certificate)],
      },
      spec: {
        issuerRef,
        duration: "2160h",
        request,
        usages: ["digital signature", "key encipherment"],
        username: ACCOUNT,
      },
      status: {
        conditions: [
          condition(
            "Approved",
            GROUP,
            "Certificate request has been approved by cert-manager.io",
            time,
          ),
          condition("Ready", "Issued", "Certificate fetched from issuer successfully", time),
        ],
        certificate: btoa(pem),
        ...(own && { ca: btoa(CA_PEM) }),
      },
    },
    time,
  );
  const order = own
    ? []
    : [
        at(
          {
            apiVersion: `${ACME_GROUP}/v1`,
            kind: "Order",
            metadata: {
              name: `${name}-1-${safeHash(JSON.stringify(cr["spec"]))}`,
              namespace,
              annotations: notes,
              ownerReferences: [ownerOf(cr)],
            },
            spec: { issuerRef, dnsNames, request },
            status: { state: "valid", certificate: btoa(pem) },
          },
          time,
        ),
      ];
  const made = secret(
    namespace,
    name,
    {
      "tls.crt": pem,
      "tls.key": privateKey(`${namespace}/${name}`),
      ...(own && { "ca.crt": CA_PEM }),
    },
    "kubernetes.io/tls",
    {
      labels: { "controller.cert-manager.io/fao": "true" },
      annotations: {
        "cert-manager.io/alt-names": dnsNames.join(","),
        "cert-manager.io/certificate-name": name,
        "cert-manager.io/common-name": own ? "" : dnsNames[0]!,
        "cert-manager.io/ip-sans": "",
        "cert-manager.io/issuer-group": GROUP,
        "cert-manager.io/issuer-kind": "ClusterIssuer",
        "cert-manager.io/issuer-name": issuer,
        "cert-manager.io/uri-sans": "",
      },
    },
  );
  return [certificate, cr, ...order, made];
}

export function certificateObjects(manifests: readonly Manifest[]): Manifest[] {
  const wanted = manifests
    .filter((m) => m.kind === "Ingress")
    .flatMap((m) =>
      ((m["spec"].tls ?? []) as Json[]).map((t) => ({
        namespace: m.metadata.namespace!,
        name: t.secretName as string,
        dnsNames: t.hosts as string[],
        issuer: "letsencrypt",
      })),
    );
  wanted.push({
    namespace: "loaf-system",
    name: "loaf-webhook-tls",
    dnsNames: ["loaf-operator.loaf-system.svc", "loaf-operator.loaf-system.svc.cluster.local"],
    issuer: "hyperloaf-ca",
  });
  return [
    ...DEFINITIONS,
    ...RIGHTS,
    ...ISSUERS,
    ...wanted.flatMap((w, n) => issued(w.namespace, w.name, w.dnsNames, w.issuer, n)),
  ];
}
