/** What all controllers of cert-manager share: names, times, conditions, logs and certificates. */
import type { Container, Manifest } from "../../api";
import { certificatePem, readCertificate } from "../../shell/programs/pem";
import { condition, withCondition } from "../../store/conditions";
import { keyPem } from "../../controlplane/pki";
import { Clock, klog, type Level, says } from "../../util/klog";
import { hash } from "../../util/random";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { PUBLIC_CA } from "../../network/tls";
import { event } from "../lib";

export const GROUP = "cert-manager.io";
export const ACME_GROUP = "acme.cert-manager.io";
export const V1 = `${GROUP}/v1`;
export const NAMESPACE = "cert-manager";
export const ACCOUNT = "system:serviceaccount:cert-manager:cert-manager";
export const STATUS_ANNOTATION = "acme.hyperloaf.example/account-status";

export const refOf = (o: Manifest): string =>
  `${o.metadata.namespace ? `${o.metadata.namespace}/` : ""}${o.kind.toLowerCase()}/${o.metadata.name}`;

export const ownedBy = (o: Manifest, owner: Manifest): boolean =>
  ((o.metadata["ownerReferences"] ?? []) as Json[]).some((r) => r.uid === owner.metadata["uid"]);

export const ownerOf = (owner: Manifest): object => ({
  apiVersion: owner.apiVersion,
  kind: owner.kind,
  name: owner.metadata.name,
  uid: owner.metadata["uid"],
  controller: true,
  blockOwnerDeletion: true,
});

/** "2160h", "1h30m0s": seconds. */
export function duration(text: string | undefined, otherwise: number): number {
  if (!text) return otherwise;
  const units: Record<string, number> = { h: 3600, m: 60, s: 1 };
  return [...text.matchAll(/([\d.]+)([hms])/g)].reduce(
    (n, [, v, u]) => n + Number(v) * units[u!]!,
    0,
  );
}

export const DAYS_90 = 90 * 24 * 3600;

const clocks = new WeakMap<Container, Clock>();
export function log(
  c: Container,
  level: Level,
  at: string,
  message: string,
  more: Record<string, unknown> = {},
): void {
  let clock = clocks.get(c);
  if (!clock) clocks.set(c, (clock = new Clock()));
  c.log(klog(level, c.now, clock.micros(c.now, message), 1, at, says(message, more)));
}

export const normal = (c: Container, about: Manifest, from: string, reason: string, text: string) =>
  event(c, about, "Normal", reason, text, `cert-manager-${from}`);
export const warning = (
  c: Container,
  about: Manifest,
  from: string,
  reason: string,
  text: string,
) => event(c, about, "Warning", reason, text, `cert-manager-${from}`);

/**
 * Writes what a controller has seen. Fields in `more` that are null go away; a condition keeps the
 * time of its last change of status.
 */
export function setStatus(
  c: Container,
  object: Manifest,
  type: string,
  status: "True" | "False" | null,
  reason = "",
  message = "",
  more: Record<string, unknown> = {},
): Manifest {
  const now = c.api.get(refOf(object)) ?? object;
  let conditions: Json[] = now["status"]?.conditions ?? [];
  if (status === null) conditions = conditions.filter((x) => x.type !== type);
  else
    conditions = withCondition(conditions, { type, status, reason, message }, c.now).map((x) =>
      x.type === type
        ? {
            ...x,
            ...(now.metadata["generation"] !== undefined && {
              observedGeneration: now.metadata["generation"],
            }),
          }
        : x,
    );
  c.api.patch(refOf(object), { status: { ...more, conditions } });
  return c.api.get(refOf(object))!;
}

export const conditionOf = (o: Manifest | undefined, type: string): Json | undefined =>
  condition(o, type);

/** The fields that a request is made from: what has to agree with the Certificate. */
export interface Request {
  commonName?: string;
  dnsNames?: string[];
  duration?: string;
  isCA?: boolean;
}

export const requestOf = ({ commonName, dnsNames, duration: d, isCA }: Json): Request => ({
  ...(commonName && { commonName }),
  ...(dnsNames?.length && { dnsNames }),
  ...(d && { duration: d }),
  ...(isCA && { isCA }),
});

/** In place of a signing request in DER. */
export const encodeRequest = (r: Request): string =>
  btoa(
    `-----BEGIN CERTIFICATE REQUEST-----\n${btoa(JSON.stringify(r))}\n-----END CERTIFICATE REQUEST-----\n`,
  );

export function decodeRequest(text: string | undefined): Request {
  try {
    return JSON.parse(atob(atob(text ?? "").split("\n")[1] ?? "")) as Request;
  } catch {
    return {};
  }
}

/** The names of the fields that differ, as cert-manager lists them. */
export function mismatches(made: Request, wanted: Json): string[] {
  const now = requestOf(wanted);
  return (["commonName", "dnsNames", "isCA", "duration"] as const)
    .filter((key) => JSON.stringify(made[key]) !== JSON.stringify(now[key]))
    .map((key) => `spec.${key}`);
}

/** "cert-manager.io/ClusterIssuer/letsencrypt" for both ways of writing it. */
export const issuerName = ({ group, kind, name }: Json): string =>
  `${kind || "Issuer"}.${group || GROUP}/${name}`;

export interface Signer {
  /** Subject of the authority; undefined when the certificate signs itself. */
  issuer?: string | undefined;
  /** Its own lifetime, where the request has no say. */
  lifetime?: number;
}

export function sign(
  request: Request,
  { issuer, lifetime }: Signer,
  seed: string,
  now: number,
): string {
  const dnsNames = request.dnsNames ?? (request.commonName ? [request.commonName] : []);
  // A public authority puts the first name in the subject, an own one only what was asked for.
  const name = request.commonName ?? (issuer === PUBLIC_CA ? dnsNames[0] : undefined);
  const subject = name ? `CN=${name}` : "";
  const h = (i: number): string =>
    (hash(`${seed}/${i}`) % 256).toString(16).padStart(2, "0").toUpperCase();
  return certificatePem({
    subject,
    issuer: issuer ?? subject,
    serial: Array.from({ length: 8 }, (_, i) => h(i)).join(":"),
    notBefore: iso(now),
    notAfter: iso(now + (lifetime ?? duration(request.duration, DAYS_90))),
    dnsNames,
  });
}

export const privateKey = (seed: string): string => keyPem(seed, "RSA PRIVATE KEY", 1592);

export const fieldsOf = readCertificate;
