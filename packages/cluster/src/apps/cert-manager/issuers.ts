/** Issuer and ClusterIssuer: an ACME account, a CA of one's own, or nobody but itself. */
import type { Container, Manifest } from "../../api";
import { hash } from "../../util/random";
import type { Json } from "../../util/json";
import { PUBLIC_CA } from "../../network/tls";
import {
  conditionOf,
  fieldsOf,
  log,
  NAMESPACE,
  normal,
  privateKey,
  refOf,
  setStatus,
  STATUS_ANNOTATION,
  warning,
} from "./model";

/** Where the Secrets of an issuer lie. */
export const spaceOf = (issuer: Manifest): string => issuer.metadata.namespace ?? NAMESPACE;

export const DEACTIVATED = `401 urn:ietf:params:acme:error:unauthorized: Account is not valid, has status "deactivated"`;

interface Seen {
  /** What the last look was made of. */
  from: string;
  changedAt?: number;
}
const seen = (c: Container): Map<string, Seen> =>
  (c.memory["issuers"] ??= new Map()) as Map<string, Seen>;

/** When spec or account last changed, or the issuer became ready: failed requests try again. */
export function changedSince(c: Container, issuer: Manifest, time: number): boolean {
  const at = seen(c).get(refOf(issuer))?.changedAt;
  return at !== undefined && at > time;
}

interface Result {
  ready: boolean;
  reason: string;
  message: string;
  status?: Record<string, unknown>;
}

function acme(c: Container, issuer: Manifest): Result {
  const { server, email, privateKeySecretRef } = issuer["spec"].acme;
  const name: string = privateKeySecretRef.name;
  let secret = c.api.get(`${spaceOf(issuer)}/secret/${name}`);
  if (!secret) {
    c.api.apply({
      apiVersion: "v1",
      kind: "Secret",
      metadata: { name, namespace: spaceOf(issuer) },
      type: "Opaque",
      data: { "tls.key": btoa(privateKey(`${name}/${c.now}`)) },
    });
    secret = c.api.get(`${spaceOf(issuer)}/secret/${name}`)!;
  }
  if (secret.metadata.annotations?.[STATUS_ANNOTATION] === "deactivated") {
    log(c, "E", "setup.go:311", "failed to register an ACME account", {
      err: DEACTIVATED,
      logger: "cert-manager.controller",
      resource_name: issuer.metadata.name,
    });
    return {
      ready: false,
      reason: "ErrRegisterACMEAccount",
      message: `Failed to register ACME account: ${DEACTIVATED}`,
    };
  }
  const id = 1_000_000 + (hash(`${server}${secret["data"]?.["tls.key"]}`) % 9_000_000);
  return {
    ready: true,
    reason: "ACMEAccountRegistered",
    message: "The ACME account was registered with the ACME server",
    status: {
      acme: {
        uri: `${String(server).replace(/\/directory$/, "")}/acct/${id}`,
        lastRegisteredEmail: email,
      },
    },
  };
}

const broken = (why: string): Result => ({
  ready: false,
  reason: "ErrGetKeyPair",
  message: `Error getting keypair for CA issuer: ${why}`,
});

function ca(c: Container, issuer: Manifest): Result {
  const { secretName } = issuer["spec"].ca;
  const secret = c.api.get(`${spaceOf(issuer)}/secret/${secretName}`);
  if (!secret) return broken(`secrets "${secretName}" not found`);
  const data = secret["data"] ?? {};
  if (!data["tls.crt"])
    return broken(`no data for "tls.crt" in secret '${spaceOf(issuer)}/${secretName}'`);
  if (!fieldsOf(atob(data["tls.crt"]))) return broken("error decoding certificate PEM block");
  if (!data["tls.key"])
    return broken(`no data for "tls.key" in secret '${spaceOf(issuer)}/${secretName}'`);
  return { ready: true, reason: "KeyPairVerified", message: "Signing CA verified" };
}

/** The subject that signs; undefined for selfSigned. */
export function authorityOf(c: Container, issuer: Manifest): string | undefined {
  const spec: Json = issuer["spec"];
  if (spec.acme) return PUBLIC_CA;
  if (!spec.ca) return undefined;
  const pem = c.api.get(`${spaceOf(issuer)}/secret/${spec.ca.secretName}`)?.["data"]?.["tls.crt"];
  return fieldsOf(atob(pem ?? ""))?.subject;
}

/** The Secret that an issuer reads. */
const secretOf = ({ acme: a, ca: k }: Json): string | undefined =>
  a?.privateKeySecretRef?.name ?? k?.secretName;

export function reconcileIssuer(c: Container, issuer: Manifest): void {
  const key = refOf(issuer);
  const name = secretOf(issuer["spec"]);
  const secret = name ? c.api.get(`${spaceOf(issuer)}/secret/${name}`) : undefined;
  const from = JSON.stringify([
    issuer["spec"],
    secret?.["data"],
    secret?.metadata.annotations?.[STATUS_ANNOTATION],
  ]);
  const old = seen(c).get(key);
  const current = conditionOf(issuer, "Ready");
  if (old?.from === from && current) return;
  const result: Result = issuer["spec"].acme
    ? acme(c, issuer)
    : issuer["spec"].ca
      ? ca(c, issuer)
      : { ready: true, reason: "IsReady", message: "" };
  // The key that was just made is part of what has been looked at.
  const made = name ? c.api.get(`${spaceOf(issuer)}/secret/${name}`) : undefined;
  const after = JSON.stringify([
    issuer["spec"],
    made?.["data"],
    made?.metadata.annotations?.[STATUS_ANNOTATION],
  ]);
  const became = result.ready && current?.status !== "True";
  const changed = old !== undefined && old.from !== from;
  seen(c).set(key, {
    from: after,
    ...(result.ready && (became || changed)
      ? { changedAt: c.now }
      : old?.changedAt !== undefined && { changedAt: old.changedAt }),
  });
  const source = `${issuer.kind.toLowerCase()}s`;
  // An ACME authority's refusal is in the condition only; a CA that cannot be read says so twice.
  if (issuer["spec"].ca && current?.message !== result.message) {
    if (result.ready) normal(c, issuer, source, result.reason, result.message);
    else {
      warning(c, issuer, source, result.reason, result.message);
      warning(c, issuer, source, "ErrInitIssuer", `Error initializing issuer: ${result.message}`);
    }
  }
  setStatus(
    c,
    issuer,
    "Ready",
    result.ready ? "True" : "False",
    result.reason,
    result.message,
    result.status,
  );
}
