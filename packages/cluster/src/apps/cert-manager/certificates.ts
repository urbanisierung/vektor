/** Certificate: its request, the Secret it ends in, and whether it is Ready. */
import type { Container, Manifest } from "../../api";
import { hash, safeHash } from "../../util/random";
import { iso } from "../../util/time";
import {
  ACCOUNT,
  conditionOf,
  decodeRequest,
  encodeRequest,
  fieldsOf,
  GROUP,
  issuerName,
  log,
  mismatches,
  normal,
  ownedBy,
  ownerOf,
  privateKey,
  refOf,
  requestOf,
  setStatus,
  V1,
  warning,
} from "./model";
import {
  backingOff,
  crOf,
  ISSUER,
  ISSUER_GROUP,
  KIND,
  NAME,
  pemOf,
  renewalOf,
  type Violation,
  violation,
} from "./policy";

const REVISION = `${GROUP}/certificate-revision`;

function createRequest(c: Container, cert: Manifest, revision: number): void {
  const { namespace } = cert.metadata;
  const name = `${cert.metadata.name}-${revision}`;
  if (c.api.get(`${namespace}/certificaterequest/${name}`))
    c.api.delete(`${namespace}/certificaterequest/${name}`);
  const { issuerRef, duration: lifetime, usages, secretName } = cert["spec"];
  c.api.apply({
    apiVersion: V1,
    kind: "CertificateRequest",
    metadata: {
      name,
      namespace: namespace!,
      ...(cert.metadata.labels && { labels: cert.metadata.labels }),
      annotations: {
        [NAME]: cert.metadata.name,
        [REVISION]: String(revision),
        [`${GROUP}/private-key-secret-name`]: `${cert.metadata.name}-${safeHash(`${secretName}${revision}`, 5)}`,
      },
      ownerReferences: [ownerOf(cert)],
    },
    spec: {
      issuerRef: { group: GROUP, kind: "Issuer", ...issuerRef },
      ...(lifetime && { duration: lifetime }),
      request: encodeRequest(requestOf(cert["spec"])),
      usages: usages ?? ["digital signature", "key encipherment"],
      username: ACCOUNT,
      groups: [
        "system:serviceaccounts",
        "system:serviceaccounts:cert-manager",
        "system:authenticated",
      ],
      uid: `${hash(ACCOUNT).toString(16).padStart(8, "0")}-4f1d-4c3a-9b7e-0c2d9a1b5e11`,
    },
  });
  normal(
    c,
    cert,
    "certificates-request-manager",
    "Requested",
    `Created new CertificateRequest resource "${name}"`,
  );
}

function start(c: Container, cert: Manifest, [reason, message]: Violation): void {
  const revision = (cert["status"]?.revision ?? 0) + 1;
  normal(c, cert, "certificates-trigger", "Issuing", message);
  log(c, "I", "trigger_controller.go:228", "Certificate must be re-issued", {
    logger: "cert-manager.controller",
    key: `${cert.metadata.namespace}/${cert.metadata.name}`,
    reason,
    message,
  });
  setStatus(c, cert, "Issuing", "True", reason, message);
  const { secretName, privateKey: key } = cert["spec"];
  const secret = c.api.get(`${cert.metadata.namespace}/secret/${secretName}`);
  if (key?.rotationPolicy === "Never" && secret?.["data"]?.["tls.key"])
    normal(
      c,
      cert,
      "certificates-key-manager",
      "Reused",
      `Reusing private key stored in existing Secret resource "${secretName}"`,
    );
  else
    normal(
      c,
      cert,
      "certificates-key-manager",
      "Generated",
      `Stored new private key in temporary Secret resource "${cert.metadata.name}-${safeHash(`${secretName}${revision}`, 5)}"`,
    );
  createRequest(c, cert, revision);
}

function writeSecret(c: Container, cert: Manifest, cr: Manifest): void {
  const { namespace } = cert.metadata;
  const { secretName, secretTemplate, privateKey: key, commonName } = cert["spec"];
  const old = c.api.get(`${namespace}/secret/${secretName}`);
  const ref = cr["spec"].issuerRef;
  const certificate = atob(cr["status"].certificate);
  const kept =
    key?.rotationPolicy === "Never"
      ? (old?.["data"]?.["tls.key"] as string | undefined)
      : undefined;
  const made: Manifest = {
    apiVersion: "v1",
    kind: "Secret",
    ...old,
    type: old?.["type"] ?? "kubernetes.io/tls",
    metadata: {
      ...(old?.metadata ?? { name: secretName, namespace: namespace! }),
      labels: {
        ...old?.metadata.labels,
        ...secretTemplate?.labels,
        "controller.cert-manager.io/fao": "true",
      },
      annotations: {
        ...old?.metadata.annotations,
        ...secretTemplate?.annotations,
        [`${GROUP}/alt-names`]: (cert["spec"].dnsNames ?? []).join(","),
        [NAME]: cert.metadata.name,
        [`${GROUP}/common-name`]:
          commonName ?? fieldsOf(certificate)?.subject.replace(/^CN=/, "") ?? "",
        [`${GROUP}/ip-sans`]: "",
        [ISSUER_GROUP]: ref.group ?? GROUP,
        [KIND]: ref.kind ?? "Issuer",
        [ISSUER]: ref.name,
        [`${GROUP}/uri-sans`]: "",
      },
    },
    data: {
      ...old?.["data"],
      ...(cr["status"].ca && { "ca.crt": cr["status"].ca }),
      "tls.crt": btoa(certificate),
      "tls.key": kept ?? btoa(privateKey(`${namespace}/${secretName}/${c.now}`)),
    },
  };
  if (!cr["status"].ca) delete made["data"]["ca.crt"];
  c.api.apply(made);
}

/** Takes the answer to the running request. */
function collect(c: Container, cert: Manifest): void {
  const revision = (cert["status"]?.revision ?? 0) + 1;
  const cr = crOf(c, cert, revision);
  if (
    !cr ||
    mismatches(decodeRequest(cr["spec"].request), cert["spec"]).length ||
    issuerName(cr["spec"].issuerRef) !== issuerName(cert["spec"].issuerRef)
  ) {
    createRequest(c, cert, revision);
    return;
  }
  const ready = conditionOf(cr, "Ready");
  if (ready?.reason === "Failed") {
    const attempts = (cert["status"]?.failedIssuanceAttempts ?? 0) + 1;
    const message = `The certificate request has failed to complete and will be retried: ${ready.message}`;
    warning(c, cert, "certificates-issuing", "Failed", message);
    setStatus(c, cert, "Issuing", "False", "Failed", message, {
      lastFailureTime: iso(c.now),
      failedIssuanceAttempts: attempts,
    });
  } else if (ready?.reason === "Issued") {
    writeSecret(c, cert, cr);
    normal(
      c,
      cert,
      "certificates-issuing",
      "Issuing",
      "The certificate has been successfully issued",
    );
    setStatus(c, cert, "Issuing", null, "", "", {
      revision,
      lastFailureTime: null,
      failedIssuanceAttempts: null,
    });
    // `revisionHistoryLimit` is one: the older ones go.
    const limit = cert["spec"].revisionHistoryLimit ?? 1;
    for (const old of c.api.list("certificaterequest", cert.metadata.namespace))
      if (ownedBy(old, cert) && Number(old.metadata.annotations?.[REVISION]) <= revision - limit)
        c.api.delete(refOf(old));
  }
}

function readiness(c: Container, cert: Manifest): void {
  const secret = c.api.get(`${cert.metadata.namespace}/secret/${cert["spec"].secretName}`);
  const why = violation(c, cert, secret, true);
  const found = fieldsOf(pemOf(secret));
  const times = found
    ? {
        notBefore: found.notBefore,
        notAfter: found.notAfter,
        renewalTime: iso(renewalOf(cert, found.notBefore, found.notAfter)),
      }
    : { notBefore: null, notAfter: null, renewalTime: null };
  const [status, reason, message] = why
    ? (["False", ...why] as const)
    : (["True", "Ready", "Certificate is up to date and has not expired"] as const);
  const now = conditionOf(cert, "Ready");
  const same =
    now?.status === status &&
    now.message === message &&
    now.observedGeneration === cert.metadata["generation"] &&
    cert["status"]?.notAfter === (times.notAfter ?? undefined) &&
    cert["status"]?.renewalTime === (times.renewalTime ?? undefined);
  if (!same) setStatus(c, cert, "Ready", status, reason, message, times);
}

interface Settled {
  /** The versions of Certificate and Secret that were in order. */
  of: string;
  /** When time alone changes that. */
  until: number;
}
const settled = (c: Container): Map<string, Settled> =>
  (c.memory["settled"] ??= new Map()) as Map<string, Settled>;

export function reconcileCertificate(c: Container, cert: Manifest): void {
  const { namespace } = cert.metadata;
  const ref = refOf(cert);
  const secret = c.api.get(`${namespace}/secret/${cert["spec"].secretName}`);
  const version = `${cert.metadata["resourceVersion"]}/${secret?.metadata["resourceVersion"]}`;
  const before = settled(c).get(ref);
  if (before?.of === version && c.now < before.until) return;
  if (conditionOf(cert, "Issuing")?.status === "True") collect(c, cert);
  else {
    const why = violation(c, cert, secret, false);
    if (why && !backingOff(c, cert)) start(c, cert, why);
  }
  const now = c.api.get(ref)!;
  readiness(c, now);
  const found = fieldsOf(pemOf(secret));
  // All is well: it stays so until somebody writes, or the renewal is due.
  const calm = !conditionOf(now, "Issuing") && conditionOf(now, "Ready")?.status === "True";
  if (found && calm && now.metadata["resourceVersion"] === cert.metadata["resourceVersion"])
    settled(c).set(ref, {
      of: version,
      until: renewalOf(cert, found.notBefore, found.notAfter),
    });
}
