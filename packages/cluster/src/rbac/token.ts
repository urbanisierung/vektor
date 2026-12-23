/**
 * ServiceAccount tokens: JWTs as Kubernetes signs them. The signature is not RSA, but a token that
 * somebody has changed or written by hand does not pass.
 */
import type { Manifest } from "../api";
import { StatusError } from "../server/errors";
import { type Store, uidOf } from "../store/store";
import type { Json } from "../util/json";
import { hash } from "../util/random";
import { START } from "../util/time";

const ISSUER = "https://kubernetes.default.svc.cluster.local";

export const unauthorized = (): StatusError => new StatusError(401, "Unauthorized", "Unauthorized");

const url = (binary: string): string =>
  btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const encode = (value: Json): string =>
  url(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));
const decode = (text: string): Json =>
  JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)),
    ),
  );

/** `length` bytes that depend on every letter of `text`. */
function digest(text: string, length: number): number[] {
  const bytes: number[] = [];
  for (let i = 0; bytes.length < length; i++) {
    const h = hash(`${i} hyperloaf sa key ${text}`);
    bytes.push(h & 255, (h >>> 8) & 255, (h >>> 16) & 255, h >>> 24);
  }
  return bytes.slice(0, length);
}
const sign = (text: string): string => url(String.fromCharCode(...digest(text, 256)));

export interface Grant {
  namespace: string;
  account: string;
  seconds: number;
  audiences?: string[] | undefined;
  /** The pod that it is projected into. */
  pod?: Manifest;
}

export function issue(
  store: Store,
  { namespace, account, seconds, audiences, pod }: Grant,
): string {
  const now = START / 1000 + store.now;
  const uid = (kind: string, name: string): string => {
    const found = store.get(kind, kind === "node" ? "" : namespace, name);
    return found ? uidOf(found) : "";
  };
  const sub = `system:serviceaccount:${namespace}:${account}`;
  const id = digest(`${sub} ${now} ${pod?.metadata.name}`, 16)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const node: string | undefined = pod?.["spec"].nodeName;
  const claims = {
    aud: audiences?.length ? audiences : [ISSUER],
    exp: now + seconds,
    iat: now,
    iss: ISSUER,
    jti: `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`,
    "kubernetes.io": {
      namespace,
      ...(node && { node: { name: node, uid: uid("node", node) } }),
      ...(pod && { pod: { name: pod.metadata.name, uid: uidOf(pod) } }),
      serviceaccount: { name: account, uid: uid("serviceaccount", account) },
    },
    nbf: now,
    sub,
  };
  const head = `${encode({ alg: "RS256", kid: "hyperloaf-2026" })}.${encode(claims)}`;
  return `${head}.${sign(head)}`;
}

/** Whether a bearer token is one of ours, or meant to be. */
export const isJwt = (token: string): boolean => /^eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(token);

/** The user of a token that is good now. Throws 401 for one that is not. */
export function verify(store: Store, token: string): string {
  const [head = "", body = "", signature] = token.split(".");
  if (signature !== sign(`${head}.${body}`)) throw unauthorized();
  const claims = decode(body);
  const account = claims["kubernetes.io"].serviceaccount;
  const found = store.get("serviceaccount", claims["kubernetes.io"].namespace, account.name);
  if (claims.exp <= START / 1000 + store.now || !found || uidOf(found) !== account.uid)
    throw unauthorized();
  return claims.sub;
}
