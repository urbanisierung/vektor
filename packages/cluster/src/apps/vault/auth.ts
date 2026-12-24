/** Tokens, and the two ways to get one: Kubernetes service accounts and userpass. */
import type { Container, Reply } from "../../api";
import type { Json } from "../../util/json";
import { iso } from "../../util/time";
import { allowed, DEFAULT_POLICY } from "./policy";
import { fail, makeToken, none, send, type State, type Token } from "./state";

const ACCOUNT = "/var/run/secrets/kubernetes.io/serviceaccount";

/** Null when the token is unknown or has run out. */
export function lookup(c: Container, state: State, id: string): Token | null {
  const token = state.tokens[id];
  if (!token) return null;
  if (!token.expires || c.now < token.expires) return token;
  delete state.tokens[id];
  return null;
}

export function may(state: State, token: Token, path: string, capability: string): boolean {
  if (token.policies.includes("root")) return true;
  const texts = token.policies.map((p) => (p === "default" ? DEFAULT_POLICY : state.policies[p]));
  return allowed(texts.filter(Boolean) as string[], path, capability);
}

const authOf = (t: Token): object => ({
  client_token: t.id,
  accessor: t.accessor,
  policies: t.policies,
  token_policies: t.policies,
  metadata: t.meta,
  lease_duration: t.ttl,
  renewable: t.renewable,
  entity_id: "",
  token_type: "service",
  orphan: true,
  num_uses: 0,
});

const about = (c: Container, t: Token): object => ({
  accessor: t.accessor,
  creation_time: t.issued,
  creation_ttl: t.ttl,
  display_name: t.display,
  entity_id: "",
  expire_time: t.expires ? iso(t.expires) : null,
  explicit_max_ttl: 0,
  id: t.id,
  issue_time: iso(t.issued),
  meta: t.meta,
  num_uses: 0,
  orphan: true,
  path: t.path,
  policies: t.policies,
  renewable: t.renewable,
  ttl: t.expires ? t.expires - c.now : 0,
  type: "service",
});

/** "1h", "30m", "90s" or a number of seconds. */
export function duration(text: unknown, other: number): number {
  const [, number, unit = "s"] = /^(\d+)([smhd])?$/.exec(String(text ?? "")) ?? [];
  const factor = { s: 1, m: 60, h: 3600, d: 86400 }[unit as "s" | "m" | "h" | "d"];
  return number === undefined ? other : Number(number) * factor;
}

/** auth/token/…, for the token of the request. */
export function tokens(
  c: Container,
  state: State,
  own: Token,
  what: string,
  body: Json,
): Reply | null {
  const other = (): Token | null => lookup(c, state, body.token ?? "");
  if (what === "lookup-self") return send(c, about(c, own));
  if (what === "lookup") {
    const found = other();
    return found ? send(c, about(c, found)) : fail(403, "bad token");
  }
  if (what === "create") {
    const made = makeToken(c, state, {
      policies: body.policies ?? own.policies,
      ttl: duration(body.ttl, 768 * 3600),
      display: `token${body.display_name ? `-${body.display_name}` : ""}`,
      path: "auth/token/create",
    });
    return send(c, null, authOf(made));
  }
  if (what === "renew-self" || what === "renew") {
    const found = what === "renew" ? other() : own;
    if (!found) return fail(400, "token not found");
    if (!found.expires) return fail(400, "lease is not renewable");
    found.expires = c.now + duration(body.increment, found.ttl);
    return send(c, null, { ...authOf(found), lease_duration: found.expires - c.now });
  }
  if (what === "revoke-self" || what === "revoke") {
    delete state.tokens[what === "revoke" ? (body.token ?? "") : own.id];
    return none();
  }
  return null;
}

/** What the API server says about a service account token; asked with the vault's own. */
function review(c: Container, jwt: string): { user?: string; error?: string } {
  const reply = c.dial("kubernetes.default.svc", 443, {
    protocol: "http",
    method: "POST",
    path: "/apis/authentication.k8s.io/v1/tokenreviews",
    headers: { authorization: `Bearer ${c.file(`${ACCOUNT}/token`)}` },
    body: JSON.stringify({
      apiVersion: "authentication.k8s.io/v1",
      kind: "TokenReview",
      spec: { token: jwt },
    }),
  });
  if (reply.error !== undefined) return { error: "connection to the Kubernetes API failed" };
  const { status } = JSON.parse(reply.body);
  return reply.status < 300 && status?.authenticated
    ? { user: status.user.username }
    : { error: "permission denied" };
}

const fits = (list: string[], value: string): boolean => list.includes("*") || list.includes(value);

export function kubernetesLogin(c: Container, state: State, body: Json): Reply {
  if (!body.role) return fail(400, "missing role");
  if (!body.jwt) return fail(400, "missing jwt");
  const role = state.roles[body.role];
  if (!role) return fail(400, `invalid role name "${body.role}"`);
  const { user = "" } = review(c, body.jwt);
  const [, , namespace = "", name = ""] = user.split(":");
  if (!user || !fits(role.bound_service_account_names, name))
    return fail(403, user ? "service account name not authorized" : "permission denied");
  if (!fits(role.bound_service_account_namespaces, namespace))
    return fail(403, "namespace not authorized");
  const made = makeToken(c, state, {
    policies: ["default", ...role.token_policies],
    ttl: role.token_ttl,
    display: `kubernetes-${namespace}-${name}`,
    path: "auth/kubernetes/login",
    meta: { role: body.role, service_account_name: name, service_account_namespace: namespace },
  });
  return send(c, null, authOf(made));
}

export function userpassLogin(c: Container, state: State, name: string, body: Json): Reply {
  if (!body.password) return fail(400, "missing password");
  const user = state.users[name];
  if (!user || user.password !== body.password) return fail(400, "invalid username or password");
  const made = makeToken(c, state, {
    policies: ["default", ...user.token_policies],
    display: `userpass-${name}`,
    path: `auth/userpass/login/${name}`,
    meta: { username: name },
  });
  return send(c, null, authOf(made));
}
