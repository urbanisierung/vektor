/** CertificateRequest: approved, then signed by what its issuer is. */
import type { Container, Manifest } from "../../api";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { order, type Outcome } from "./acme";
import { authorityOf, DEACTIVATED } from "./issuers";
import { conditionOf, decodeRequest, GROUP, normal, setStatus, sign, warning } from "./model";

export function issuerFor(c: Container, ref: Json, namespace: string): Manifest | undefined {
  return ref.kind === "ClusterIssuer"
    ? c.api.get(`clusterissuer/${ref.name}`)
    : c.api.get(`${namespace}/issuer/${ref.name}`);
}

function pending(c: Container, cr: Manifest, reason: string, message: string): void {
  if (conditionOf(cr, "Ready")?.reason !== "Pending")
    normal(c, cr, "certificaterequests-issuer", reason, message);
  setStatus(c, cr, "Ready", "False", "Pending", message);
}

function finish(c: Container, cr: Manifest, certificate: string, ca: string | undefined): void {
  normal(
    c,
    cr,
    "certificaterequests-issuer",
    "CertificateIssued",
    "Certificate fetched from issuer successfully",
  );
  setStatus(c, cr, "Ready", "True", "Issued", "Certificate fetched from issuer successfully", {
    certificate: btoa(certificate),
    ...(ca && { ca }),
  });
}

export function reconcileRequest(c: Container, given: Manifest): void {
  let cr = given;
  const done = conditionOf(cr, "Ready")?.reason;
  if (done === "Issued" || done === "Failed" || conditionOf(cr, "Denied")) return;
  if (!conditionOf(cr, "Approved")) {
    const message = "Certificate request has been approved by cert-manager.io";
    normal(c, cr, "certificaterequests-approver", GROUP, message);
    cr = setStatus(c, cr, "Approved", "True", GROUP, message);
  }
  const ref = cr["spec"].issuerRef;
  const namespace = cr.metadata.namespace!;
  const issuer = issuerFor(c, ref, namespace);
  const kind = ref.kind ?? "Issuer";
  if (!issuer) {
    const plural = `${kind.toLowerCase()}.${GROUP}`;
    pending(
      c,
      cr,
      "IssuerNotFound",
      `Referenced "${kind}" not found: ${plural} "${ref.name}" not found`,
    );
    return;
  }
  const spec: Json = issuer["spec"];
  const ready = conditionOf(issuer, "Ready");
  const refused = ready?.status !== "True" && !!ready?.message?.includes(DEACTIVATED);
  if (ready?.status !== "True" && !refused) {
    pending(c, cr, "IssuerNotReady", "Referenced issuer does not have a Ready status condition");
    return;
  }
  if (spec.acme) {
    const outcome: Outcome = order(c, cr, refused);
    if (outcome.state === "issued") finish(c, cr, outcome.certificate, undefined);
    else if (outcome.state === "pending") pending(c, cr, outcome.reason, outcome.message);
    else {
      warning(c, cr, "certificaterequests-issuer-acme", "OrderFailed", outcome.message);
      setStatus(c, cr, "Ready", "False", "Failed", outcome.message, { failureTime: iso(c.now) });
    }
    return;
  }
  const authority = authorityOf(c, issuer);
  const certificate = sign(
    decodeRequest(cr["spec"].request),
    { issuer: authority },
    `${String(cr.metadata["uid"])}`,
    c.now,
  );
  const secret =
    spec.ca &&
    c.api.get(`${issuer.metadata.namespace ?? "cert-manager"}/secret/${spec.ca.secretName}`);
  finish(c, cr, certificate, spec.ca ? secret?.["data"]?.["tls.crt"] : btoa(certificate));
}
