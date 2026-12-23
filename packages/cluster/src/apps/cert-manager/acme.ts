/** An ACME request: an Order, a Challenge for each name, and after some seconds a certificate. */
import type { Container, Manifest } from "../../api";
import { safeHash } from "../../util/random";
import type { Json } from "../../util/json";
import { iso, seconds } from "../../util/time";
import {
  ACME_GROUP,
  decodeRequest,
  normal,
  ownedBy,
  ownerOf,
  privateKey,
  refOf,
  sign,
} from "./model";
import { DEACTIVATED } from "./issuers";
import { PUBLIC_CA } from "../../network/tls";

/** Until the authority has asked at every name. */
const VALIDATION = 20;
const PRESENTED = 2;

const digits = (text: string): string => safeHash(text, 10);

/** The name of the Order of a request. */
const orderName = (cr: Manifest): string =>
  `${cr.metadata.name.slice(0, 52)}-${digits(JSON.stringify(cr["spec"]))}`;

function setOrder(c: Container, it: Manifest, status: Json): void {
  c.api.patch(refOf(it), { status });
}

/** Why the authority does not get its answer at this name. */
function unreachable(name: string): string | undefined {
  const url = `http://${name}/.well-known/acme-challenge/${privateKey(name).slice(40, 83)}`;
  return name.endsWith(".hyperloaf.example")
    ? undefined
    : `Waiting for HTTP-01 challenge propagation: failed to perform self check GET request '${url}': Get "${url}": dial tcp: lookup ${name} on 10.96.0.10:53: no such host`;
}

function challenges(c: Container, parent: Manifest, names: readonly string[]): Manifest[] {
  const { namespace } = parent.metadata;
  return names.map((dnsName) => {
    const name = `${parent.metadata.name.slice(0, 52)}-${digits(dnsName)}`;
    const found = c.api.get(`${namespace}/challenge/${name}`);
    if (found) return found;
    c.api.apply({
      apiVersion: `${ACME_GROUP}/v1`,
      kind: "Challenge",
      metadata: { name, namespace: namespace!, ownerReferences: [ownerOf(parent)] },
      spec: {
        dnsName,
        type: "HTTP-01",
        wildcard: false,
        issuerRef: parent["spec"].issuerRef,
        solver: { http01: { ingress: { ingressClassName: "nginx" } } },
        token: privateKey(name).slice(40, 83),
      },
    });
    const made = c.api.get(`${namespace}/challenge/${name}`)!;
    normal(
      c,
      parent,
      "orders",
      "Created",
      `Created Challenge resource "${name}" for domain "${dnsName}"`,
    );
    normal(c, made, "challenges", "Started", "Challenge scheduled for processing");
    return made;
  });
}

/** True when the challenge has succeeded. */
function solve(c: Container, challenge: Manifest): boolean {
  if (challenge["status"]?.state === "valid") return true;
  const { dnsName } = challenge["spec"];
  const age = c.now - seconds(challenge.metadata["creationTimestamp"] as string);
  if (age < PRESENTED) {
    c.api.patch(refOf(challenge), {
      status: { state: "pending", processing: true, presented: false },
    });
    return false;
  }
  if (!challenge["status"]?.presented) {
    normal(
      c,
      challenge,
      "challenges",
      "Presented",
      "Presented challenge using HTTP-01 challenge mechanism",
    );
  }
  const why = unreachable(dnsName);
  if (age < VALIDATION || why) {
    c.api.patch(refOf(challenge), {
      status: {
        state: "pending",
        processing: true,
        presented: true,
        reason:
          why ??
          "Waiting for HTTP-01 challenge propagation: wrong status code '404', expected '200'",
      },
    });
    return false;
  }
  c.api.patch(refOf(challenge), {
    status: {
      state: "valid",
      processing: false,
      presented: false,
      reason: "Successfully authorized domain",
    },
  });
  normal(
    c,
    challenge,
    "challenges",
    "DomainVerified",
    `Domain "${dnsName}" verified with "HTTP-01" validation`,
  );
  return true;
}

export type Outcome =
  | { state: "issued"; certificate: string }
  | { state: "pending"; reason: string; message: string }
  | { state: "failed"; message: string };

/** Brings the Order of this request on. `refused`: the authority does not take the account. */
export function order(c: Container, cr: Manifest, refused: boolean): Outcome {
  const { namespace } = cr.metadata;
  const name = orderName(cr);
  const ref = `${namespace}/order/${name}`;
  let found = c.api.get(ref);
  if (found && !ownedBy(found, cr)) {
    c.api.delete(ref);
    found = undefined;
  }
  if (!found) {
    const request = decodeRequest(cr["spec"].request);
    c.api.apply({
      apiVersion: `${ACME_GROUP}/v1`,
      kind: "Order",
      metadata: {
        name,
        namespace: namespace!,
        ownerReferences: [ownerOf(cr)],
        annotations: cr.metadata.annotations ?? {},
      },
      spec: {
        issuerRef: cr["spec"].issuerRef,
        request: cr["spec"].request,
        dnsNames: request.dnsNames,
      },
    });
    found = c.api.get(ref)!;
    setOrder(
      c,
      found,
      refused
        ? {
            state: "errored",
            reason: `Failed to create Order: ${DEACTIVATED}`,
            failureTime: iso(c.now),
          }
        : {
            state: "pending",
            url: `https://acme-v02.api.letsencrypt.org/acme/order/${digits(name)}`,
          },
    );
    return {
      state: "pending",
      reason: "OrderCreated",
      message: `Created Order resource ${namespace}/${name}`,
    };
  }
  const state = found["status"]?.state ?? "pending";
  if (state === "errored" || state === "invalid")
    return {
      state: "failed",
      message: `Failed to wait for order resource "${name}" to become ready: order is in "${state}" state: ${found["status"].reason}`,
    };
  if (state === "valid") return { state: "issued", certificate: atob(found["status"].certificate) };
  const all = challenges(c, found, found["spec"].dnsNames ?? []);
  if (all.map((challenge) => solve(c, challenge)).every(Boolean)) {
    const certificate = sign(
      decodeRequest(cr["spec"].request),
      { issuer: PUBLIC_CA, lifetime: 90 * 24 * 3600 },
      `${name}/${c.now}`,
      c.now,
    );
    setOrder(c, found, { state: "valid", certificate: btoa(certificate) });
    normal(c, found, "orders", "Complete", "Order completed successfully");
    for (const challenge of all) c.api.delete(refOf(challenge));
  }
  return {
    state: "pending",
    reason: "OrderPending",
    message: `Waiting on certificate issuance from order ${namespace}/${name}: "pending"`,
  };
}
