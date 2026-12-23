/** Whether a new certificate is due: the policy chain, the renewal time, the backoff. */
import type { Container, Manifest } from "../../api";
import { equal } from "../../util/json";
import { iso, seconds } from "../../util/time";
import { changedSince } from "./issuers";
import { issuerFor } from "./requests";
import {
  conditionOf,
  decodeRequest,
  duration,
  fieldsOf,
  GROUP,
  issuerName,
  mismatches,
  ownedBy,
} from "./model";

export const ISSUER = `${GROUP}/issuer-name`;
export const KIND = `${GROUP}/issuer-kind`;
export const ISSUER_GROUP = `${GROUP}/issuer-group`;
export const NAME = `${GROUP}/certificate-name`;
const HOUR = 3600;
const MOST = 32 * HOUR;

export type Violation = [reason: string, message: string];

export const pemOf = (secret: Manifest | undefined): string => {
  try {
    return atob(secret?.["data"]?.["tls.crt"] ?? "");
  } catch {
    return "";
  }
};

/** "2026-04-11 09:00:00 +0000 UTC", as Go prints a time. */
const goTime = (timestamp: string): string =>
  timestamp.replace("T", " ").replace("Z", " +0000 UTC");

/** A third of the lifetime before the end, or `renewBefore`. */
export function renewalOf(cert: Manifest, notBefore: string, notAfter: string): number {
  const [from, to] = [seconds(notBefore), seconds(notAfter)];
  const { renewBefore, renewBeforePercentage } = cert["spec"];
  const lifetime = to - from;
  const before = renewBefore
    ? duration(renewBefore, 0)
    : renewBeforePercentage
      ? (lifetime * renewBeforePercentage) / 100
      : lifetime / 3;
  return to - (before < lifetime ? before : lifetime / 3);
}

export const crOf = (c: Container, cert: Manifest, revision: number): Manifest | undefined => {
  const found = c.api.get(
    `${cert.metadata.namespace}/certificaterequest/${cert.metadata.name}-${revision}`,
  );
  return found && ownedBy(found, cert) ? found : undefined;
};

/** The policy chain: why what is there will not do. */
export function violation(
  c: Container,
  cert: Manifest,
  secret: Manifest | undefined,
  expiry: boolean,
): Violation | undefined {
  if (!secret) return ["DoesNotExist", "Issuing certificate as Secret does not exist"];
  const data = secret["data"] ?? {};
  if (!Object.keys(data).length)
    return ["MissingData", "Issuing certificate as Secret does not contain any data"];
  if (!data["tls.key"])
    return ["MissingData", "Issuing certificate as Secret does not contain a private key"];
  if (!data["tls.crt"])
    return ["MissingData", "Issuing certificate as Secret does not contain a certificate"];
  const found = fieldsOf(pemOf(secret));
  if (!found)
    return [
      "InvalidCertificate",
      "Issuing certificate as Secret contains an invalid certificate: error decoding certificate PEM block",
    ];
  const notes = secret.metadata.annotations ?? {};
  const ref = cert["spec"].issuerRef;
  if (notes[ISSUER] !== undefined || notes[KIND] !== undefined) {
    const was = { name: notes[ISSUER], kind: notes[KIND], group: notes[ISSUER_GROUP] };
    if (issuerName(was) !== issuerName(ref))
      return [
        "IncorrectIssuer",
        `Issuing certificate as Secret was previously issued by "${issuerName(was)}"`,
      ];
  }
  if (notes[NAME] !== undefined && notes[NAME] !== cert.metadata.name)
    return [
      "IncorrectCertificate",
      `Secret was issued for "${notes[NAME]}". If this message is not transient, you might have two conflicting Certificates pointing to the same secret.`,
    ];
  const current = cert["status"]?.revision ? crOf(c, cert, cert["status"].revision) : undefined;
  if (current) {
    const wrong = mismatches(decodeRequest(current["spec"].request), cert["spec"]);
    if (wrong.length)
      return [
        "RequestChanged",
        `Fields on existing CertificateRequest resource not up to date: [${wrong.join(" ")}]`,
      ];
  } else if (!equal(found.dnsNames, cert["spec"].dnsNames ?? [cert["spec"].commonName]))
    return [
      "SecretMismatch",
      "Issuing certificate as Existing issued Secret is not up to date for spec: [spec.dnsNames]",
    ];
  if (expiry) {
    if (seconds(found.notAfter) < c.now)
      return [
        "Expired",
        `Certificate expired on ${new Date(Date.parse(found.notAfter)).toUTCString().replace("GMT", "UTC")}`,
      ];
  } else if (renewalOf(cert, found.notBefore, found.notAfter) <= c.now) {
    const at = cert["status"]?.renewalTime ?? iso(renewalOf(cert, found.notBefore, found.notAfter));
    return ["Renewing", `Renewing certificate as renewal was scheduled at ${goTime(at)}`];
  }
  return undefined;
}

/** Exponential from one hour; a change of the issuer or of the request tries at once. */
export function backingOff(c: Container, cert: Manifest): boolean {
  const { lastFailureTime, failedIssuanceAttempts: n = 1, revision = 0 } = cert["status"] ?? {};
  if (!lastFailureTime) return false;
  const next = crOf(c, cert, revision + 1);
  if (next && mismatches(decodeRequest(next["spec"].request), cert["spec"]).length) return false;
  if (next && issuerName(next["spec"].issuerRef) !== issuerName(cert["spec"].issuerRef))
    return false;
  const failed = seconds(lastFailureTime);
  const issuer = issuerFor(c, cert["spec"].issuerRef, cert.metadata.namespace!);
  if (issuer) {
    const ready = conditionOf(issuer, "Ready");
    if (ready?.status === "True" && seconds(ready.lastTransitionTime) > failed) return false;
    if (changedSince(c, issuer, failed)) return false;
  }
  return c.now < failed + Math.min(MOST, HOUR * 2 ** (n - 1));
}
